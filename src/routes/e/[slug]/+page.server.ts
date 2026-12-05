import { m } from '#lib/paraglide/messages.js';
import { error, fail, redirect } from '@sveltejs/kit';
import { and, count, eq, inArray } from 'drizzle-orm';
import { utcToZoned } from '#lib/datetime.js';
import { COMMENT_MAX, type LegInput, type TravelInput } from '#lib/registration.js';
import {
	allDays,
	attendingSpan,
	daysFor,
	isReply,
	onlyLess,
	parseDays,
	replyOf,
	type DayAnswers
} from '#lib/attendance.js';
import { isBlankContact } from '#lib/contacts.js';
import { db } from '#lib/server/db/index.js';
import {
	eventOrganizer,
	registration,
	travelLeg,
	user,
	type Event
} from '#lib/server/db/schema.js';
import {
	getEventBySlug,
	listFields,
	listOrganizers,
	registrationState
} from '#lib/server/events.js';
import {
	addContact,
	listContacts,
	listPlaces,
	parseContact,
	parseName
} from '#lib/server/profile.js';
import { eventDays } from '#lib/server/planning.js';
import { attendeeList, canSeeAttendees } from '#lib/server/attendees.js';
import { normalizeEmail } from '#lib/server/auth/validation.js';
import { loadRideData } from '#lib/server/rides.js';
import { rideOutlook } from '#lib/server/rides-page.js';
import { dropGuestReply, guestReplyFromCookie, saveGuestReply } from '#lib/server/guest-replies.js';
import { parseAnswers, parseTravel } from '#lib/server/registration-rules.js';
import {
	countActiveRegistrations,
	getRegistration,
	hasWaitlist,
	isFull,
	promoteWaitlist,
	saveRegistration,
	saveReply,
	waitlistPosition,
	type FullRegistration
} from '#lib/server/registrations.js';
import {
	notifyPromoted,
	sendConfirmation,
	sendWaitlistConfirmation
} from '#lib/server/notifications.js';
import { createSession, validateSession } from '#lib/server/auth/index.js';
import { createRateLimiter } from '#lib/server/auth/rate-limit.js';
import { guestAccount, parseGuest } from '#lib/server/guests.js';
import { recordVisit } from '#lib/server/visits.js';
import type { Actions, PageServerLoad } from './$types';

/**
 * Registering without an account creates accounts and sends mails – keep that from being
 * automated. Generous per network (a whole youth group on one Wi-Fi, scanning the poster's QR
 * code), strict per address (nobody gets flooded with confirmations).
 */
const guestsPerIp = createRateLimiter(60, 60 * 60 * 1000);
const guestsPerEmail = createRateLimiter(3, 60 * 60 * 1000);

function isOrganizer(eventId: string, userId: string | undefined) {
	if (!userId) return false;
	return !!db
		.select()
		.from(eventOrganizer)
		.where(and(eq(eventOrganizer.eventId, eventId), eq(eventOrganizer.userId, userId)))
		.get();
}

function loadEvent(slug: string, userId: string | undefined) {
	const e = getEventBySlug(slug);
	if (!e) error(404);
	const organizer = isOrganizer(e.id, userId);
	// Drafts are only visible to the team (as preview).
	if (e.status === 'draft' && !organizer) error(404);
	return { e, organizer };
}

type Saved = ReturnType<typeof listPlaces>;

/** People with a car and free seats on the way there – the number that makes the idea tangible. */
function countDrivers(eventId: string) {
	return (
		db
			.select({ n: count() })
			.from(travelLeg)
			.innerJoin(registration, eq(registration.id, travelLeg.registrationId))
			.where(
				and(
					eq(registration.eventId, eventId),
					eq(registration.status, 'active'),
					eq(travelLeg.direction, 'to'),
					inArray(travelLeg.mode, ['car', 'flexible']),
					eq(travelLeg.carStatus, 'offering')
				)
			)
			.get()?.n ?? 0
	);
}

function outlookFor(e: Event, userId: string) {
	const travel = listFields(e.id).find((f) => f.type === 'travel');
	if (!travel || e.lat === null || e.lon === null) return null;
	const { participants, links } = loadRideData(e.id);
	return rideOutlook({
		eventPoint: { lat: e.lat, lon: e.lon },
		rideVisibility: e.rideVisibility,
		participants,
		links,
		me: participants.find((p) => p.userId === userId) ?? null,
		directions: travel.config.directions ?? ['to', 'from']
	});
}

/**
 * „Mich in der Liste zeigen“ – only asked when the event has the list; otherwise undefined
 * (leave it as it is).
 */
function parseShowInList(form: FormData): boolean | undefined {
	return form.get('showInListAsked') ? form.get('showInList') === 'on' : undefined;
}

/** The event's days – only for events over several days (one day: no per-day answers). */
function multiDays(e: Event): string[] {
	const days = eventDays(e.startsAt, e.endsAt, e.timezone);
	return days.length > 1 ? days : [];
}

/** Turns a stored registration back into the form's input shape. */
function toTravelInput(reg: FullRegistration, e: Event, saved: Saved): TravelInput {
	const input: TravelInput = {};
	for (const leg of reg.legs) {
		const match = saved.find((p) => p.address === leg.placeAddress && p.label === leg.placeLabel);
		input[leg.direction] = {
			mode: leg.mode,
			time: leg.time
				? leg.hasClock
					? utcToZoned(leg.time, e.timezone)
					: utcToZoned(leg.time, e.timezone).slice(0, 10)
				: '',
			place: match
				? { kind: 'saved', id: match.id }
				: leg.placeAddress && leg.lat !== null && leg.lon !== null
					? {
							kind: 'custom',
							label: leg.placeLabel ?? '',
							save: false,
							point: {
								name: leg.placeLabel ?? leg.placeArea ?? '',
								address: leg.placeAddress,
								area: leg.placeArea ?? '',
								lat: leg.lat,
								lon: leg.lon
							}
						}
					: null,
			carStatus: leg.carStatus ?? 'offering',
			carNote: leg.carNote,
			pickups: leg.pickups.map((p) => ({
				// the stored label already is the public one (see publicName)
				point: {
					name: p.label,
					address: p.label,
					area: p.area,
					lat: p.lat,
					lon: p.lon,
					shareName: true
				},
				time: p.time ? utcToZoned(p.time, e.timezone) : ''
			}))
		};
	}
	return input;
}

/**
 * A fresh leg: the day prefilled from the event (arrival → first day, departure → last day).
 * The time only where it is known: leaving when the event ends; arriving is up to the guest.
 */
function defaultLeg(
	e: Event,
	saved: Saved,
	direction: 'to' | 'from',
	span: { first: string; last: string } | null
): LegInput {
	const startDay = utcToZoned(e.startsAt, e.timezone).slice(0, 10);
	const end = utcToZoned(e.endsAt, e.timezone);
	const lastDay = end.slice(0, 10);
	return {
		mode: null,
		time:
			direction === 'to'
				? (span?.first ?? startDay)
				: span && span.last !== lastDay
					? span.last
					: e.endHasTime
						? end
						: lastDay,
		// no saved places yet: straight to the address search
		place: saved[0]
			? { kind: 'saved', id: saved[0].id }
			: { kind: 'custom', label: m.place_default_home(), point: null, save: true },
		carStatus: 'offering',
		carNote: '',
		pickups: []
	};
}

export const load: PageServerLoad = ({ params, locals, url, cookies }) => {
	const me = locals.user;
	const { e, organizer } = loadEvent(params.slug, me?.id);
	const fields = listFields(e.id).map(({ id, type, label, help, required, config }) => ({
		id,
		type,
		label,
		help,
		required,
		config
	}));
	const state = registrationState(e);
	const saved = me ? listPlaces(me.id) : [];
	const reg = me ? getRegistration(e.id, me.id) : null;
	// not registered yet: the start page offers to finish it later (e.g. after a detour)
	if (me && !organizer && !reg && state === 'open') recordVisit(me.id, e.id);
	const days = multiDays(e);
	const regDays = daysFor(reg?.days, days);
	// Picked in the grid on the event page (a GET form: ?day_2026-12-11=yes&…) – it decides
	// which form comes next, with these days filled in. Days left open count as ✗.
	const allEventDays = eventDays(e.startsAt, e.endsAt, e.timezone);
	const picked = allEventDays.some((d) => isReply(url.searchParams.get(`day_${d}`)))
		? (Object.fromEntries(
				allEventDays.map((d) => {
					const v = url.searchParams.get(`day_${d}`);
					return [d, isReply(v) ? v : 'no'];
				})
			) as DayAnswers)
		: null;
	const presetDays = picked && days.length ? picked : null;
	const travelInput = reg ? toTravelInput(reg, e, saved) : {};
	for (const dir of ['to', 'from'] as const)
		travelInput[dir] ??= defaultLeg(e, saved, dir, attendingSpan(presetDays ?? regDays ?? {}));
	// name-only answer from this device (no account)
	const reply = me ? null : guestReplyFromCookie(e.id, cookies);
	const answer = url.searchParams.get('answer');
	// „Wer kommt?“ – for the organizers, and as the event says (docs/konzept.md 4.9)
	const answered = !!reply || (!!reg && reg.status !== 'withdrawn');
	const attendees = canSeeAttendees(e.attendeeVisibility, { organizer, answered })
		? attendeeList(e)
		: null;

	return {
		event: {
			id: e.id,
			slug: e.slug,
			title: e.title,
			description: e.description,
			locationName: e.locationName,
			locationArea: e.locationArea,
			locationAddress: e.locationAddress,
			lat: e.lat,
			lon: e.lon,
			startsAt: e.startsAt,
			endsAt: e.endsAt,
			timezone: e.timezone,
			registrationDeadline: e.registrationDeadline,
			startHasTime: e.startHasTime,
			endHasTime: e.endHasTime,
			deadlineHasTime: e.deadlineHasTime,
			capacity: e.capacity,
			rideVisibility: e.rideVisibility,
			state
		},
		fields,
		// display names of the team: a face to the invitation, no e-mail addresses
		hosts: listOrganizers(e.id)
			.map((o) => o.name?.trim())
			.filter((n): n is string => !!n),
		going: countActiveRegistrations(e.id),
		drivers: countDrivers(e.id),
		/** registered: the next step with the rides, in one line */
		rideOutlook: reg?.status === 'active' ? outlookFor(e, me!.id) : null,
		isOrganizer: organizer,
		loggedIn: !!me,
		// full – or people are already waiting: newcomers queue up behind them
		full:
			(me
				? isFull(e, me.id)
				: e.capacity !== null && countActiveRegistrations(e.id) >= e.capacity) || hasWaitlist(e.id),
		// guests are asked for a contact option in the form, like accounts without one
		hasContact: me ? listContacts(me.id).length > 0 : false,
		/** shown (read-only) next to name and e-mail in the form */
		contacts: me
			? listContacts(me.id).map(({ kind, value, label }) => ({ kind, value, label }))
			: [],
		/** "Continue without logging in" – the form with name and e-mail at its end */
		guest: !me && url.searchParams.has('guest'),
		// own places only – with coordinates for the map
		savedPlaces: saved.map(({ id, label, area, lat, lon }) => ({ id, label, area, lat, lon })),
		/** place on the waiting list (1 = next to move up) */
		waitlistPosition: reg?.status === 'waitlisted' ? waitlistPosition(e.id, me!.id) : null,
		registration: reg && {
			status: reg.status,
			days: regDays,
			comment: reg.comment,
			answers: reg.answers,
			legs: reg.legs.map((l) => ({
				direction: l.direction,
				mode: l.mode,
				time: l.time,
				hasClock: l.hasClock,
				placeLabel: l.placeLabel,
				placeArea: l.placeArea,
				carStatus: l.carStatus,
				carNote: l.carNote,
				pickups: l.pickups.map((p) => ({ label: p.label, area: p.area, time: p.time }))
			}))
		},
		travelInput,
		/** the event's days when it spans several (per-day answers), else [] */
		days,
		/** the answer picked via the three buttons (?answer=yes|maybe|no) */
		answer: isReply(answer) ? answer : picked ? replyOf(picked) : null,
		/** all days of the event (also a single one) – the grid to answer with */
		entryDays: allEventDays,
		/** days picked in that grid – prefill the form that follows */
		presetDays,
		/** names and days of who is coming – null when this visitor may not see them */
		attendees,
		/** the list exists: the forms ask whether to be in it */
		attendeeVisibility: e.attendeeVisibility,
		/** in the list so far (new answers: yes) */
		showInList: reg ? reg.showInList : (reply?.showInList ?? true),
		guestReply: reply && {
			name: reply.name,
			status: reply.status,
			days: daysFor(reply.days, days),
			comment: reply.comment
		}
	};
};

export const actions: Actions = {
	register: async ({ params, locals, request, cookies, getClientAddress }) => {
		const me = locals.user;
		const { e } = loadEvent(params.slug, me?.id);
		const form = await request.formData();

		// Not logged in: a guest, who gives name and e-mail at the end of the form.
		const guest = me ? null : parseGuest(form);
		const guestBack = guest && { guestName: guest.name, guestEmail: guest.email };
		// Every attempt counts per device; per address only what reaches it – a confirmation, or
		// „already signed up“. Fixing a mistake in the form must not use up the address's tries.
		if (guest && !guestsPerIp.take(getClientAddress()))
			return fail(429, { error: 'rate' as const, answer: 'yes' as const, ...guestBack });
		// a known address: its account – but this device is not logged in (see guestAccount)
		const knownId =
			guest?.ok &&
			db.select({ id: user.id }).from(user).where(eq(user.email, guest.email)).get()?.id;
		const userId = me?.id ?? (knownId || undefined);

		const state = registrationState(e);
		const existing = userId ? getRegistration(e.id, userId) : null;
		const isActive = existing?.status === 'active';
		const isWaiting = existing?.status === 'waitlisted';
		// Somebody typing an address must not be able to change that person's registration –
		// nor bring back one they withdrew.
		if (guest?.ok && existing)
			return guestsPerEmail.take(guest.email)
				? fail(400, { error: 'guest_taken' as const, answer: 'yes' as const, ...guestBack })
				: fail(429, { error: 'rate' as const, answer: 'yes' as const, ...guestBack });

		// New registrations only while open – onto the waiting list when the event is full.
		// Existing ones (also waiting) may update travel details until the end.
		const canRegister = state === 'open';
		const status: 'active' | 'waitlisted' = isActive
			? 'active'
			: isWaiting || isFull(e, userId ?? '') || hasWaitlist(e.id)
				? 'waitlisted'
				: 'active';
		const canUpdateTravel =
			(isActive || isWaiting) && (state === 'open' || state === 'deadline' || state === 'closed');
		if (!canRegister && !canUpdateTravel) return fail(400, { error: 'closed' as const });
		const answersEditable = canRegister;

		const fields = listFields(e.id);
		const comment = String(form.get('comment') ?? '')
			.trim()
			.slice(0, COMMENT_MAX);

		const answers = answersEditable ? parseAnswers(fields, form) : null;
		// several days: at least one ✓ – otherwise it's „klär ich noch“ or „leider nicht“
		// Several days – or, when changing a registration, also the one day of a short event: that's
		// where „doch nicht“ / „weiß nicht mehr“ is said (docs/konzept.md 4.8).
		const allEventDays = eventDays(e.startsAt, e.endsAt, e.timezone);
		const days = allEventDays.some((d) => form.has(`day_${d}`)) ? allEventDays : multiDays(e);
		const dayAnswers = days.length ? parseDays(form, days, ['yes', 'maybe', 'no']) : null;
		// after the deadline: a day answered ✗ stays ✗ (docs/konzept.md 4.8)
		if (dayAnswers && !canRegister && !onlyLess(existing?.days, dayAnswers))
			return fail(400, { error: 'closed' as const, answer: 'yes' as const });
		// only stored for events over several days
		const storedDays = dayAnswers && allEventDays.length > 1 ? dayAnswers : null;
		// A registration changed to only ? or ✗ days: that is „klär ich noch“ or „leider nicht“.
		if (me && dayAnswers && (isActive || isWaiting) && replyOf(dayAnswers) !== 'yes') {
			const was = saveReply({
				eventId: e.id,
				userId: me.id,
				status: replyOf(dayAnswers) === 'no' ? 'declined' : 'maybe',
				days: storedDays,
				comment: String(form.get('comment') ?? '')
					.trim()
					.slice(0, COMMENT_MAX),
				showInList: parseShowInList(form)
			});
			// a place is free: the waiting list moves up
			if (was === 'active') void notifyPromoted(e.id, promoteWaitlist(e.id));
			redirect(303, `/e/${e.slug}#registration`);
		}
		const daysError = !!dayAnswers && replyOf(dayAnswers) !== 'yes';
		const travelField = fields.find((f) => f.type === 'travel');
		let travelRaw: unknown = {};
		try {
			travelRaw = JSON.parse(String(form.get('travel') ?? '{}'));
		} catch {
			/* treated as empty */
		}
		const travel = travelField
			? parseTravel(travelRaw, {
					directions: travelField.config.directions ?? ['to', 'from'],
					required: travelField.required,
					timezone: e.timezone,
					savedPlaces: me ? listPlaces(me.id) : []
				})
			: { ok: true as const, legs: [], placesToSave: [] };

		// optional contact option, asked in the form when the person has none yet
		const contactValue = String(form.get('value') ?? '').trim();
		const filled = !isBlankContact(contactValue);
		const contact = filled ? parseContact(form) : null;
		const contactError = filled && !contact;

		if (
			(answers && !answers.ok) ||
			!travel.ok ||
			contactError ||
			daysError ||
			(guest && !guest.ok)
		) {
			return fail(400, {
				error: 'invalid' as const,
				answer: 'yes' as const,
				daysError,
				answerErrors: answers && !answers.ok ? answers.errors : {},
				travelErrors: !travel.ok ? travel.errors : {},
				contactError,
				guestErrors: guest && !guest.ok ? guest.errors : {},
				...guestBack
			});
		}

		if (guest?.ok && !guestsPerEmail.take(guest.email))
			return fail(429, { error: 'rate' as const, answer: 'yes' as const, ...guestBack });

		let uid: string;
		let ownsAccount = !!me; // may add places and contacts to the profile
		if (guest?.ok) {
			const account = guestAccount(guest.name, guest.email, locals.locale);
			uid = account.userId;
			ownsAccount = account.created;
		} else uid = me!.id;

		saveRegistration({
			eventId: e.id,
			userId: uid,
			comment,
			answers: answers?.ok ? answers.answers : null,
			legs: travel.legs,
			placesToSave: ownsAccount ? travel.placesToSave : [],
			status,
			days: storedDays,
			showInList: parseShowInList(form)
		});
		// registered properly now: an earlier name-only answer from this device goes
		if (guest) dropGuestReply(e.id, cookies);
		if (ownsAccount && contact && listContacts(uid).length === 0) addContact(uid, contact);
		// Confirmation only for new (or renewed) registrations, not for every edit. Guests always
		// get it: it's their only receipt – and tells account owners if somebody used their address.
		const waitlisted = status === 'waitlisted';
		if (waitlisted && !isWaiting)
			void sendWaitlistConfirmation(e.id, uid, waitlistPosition(e.id, uid) ?? 1);
		else if (!isActive && !waitlisted) void sendConfirmation(e.id, uid, { guest: !!guest });

		if (guest?.ok) {
			if (!ownsAccount) return { guestSaved: true, sentTo: guest.email, waitlisted };
			// the new silent account: this device stays logged in (also for the page rendered now)
			createSession(uid, cookies);
			locals.user = validateSession(cookies);
			return { saved: true, wasRegistered: false, sentTo: guest.email, waitlisted };
		}
		return { saved: true, wasRegistered: isActive || isWaiting, waitlisted };
	},

	/**
	 * „Muss ich noch klären“ or „leider nicht“ (docs/konzept.md 4.8). Without an account only a
	 * name is needed; with an e-mail address („klär ich noch“) it works like a guest registration.
	 */
	reply: async ({ params, locals, request, cookies, getClientAddress }) => {
		const me = locals.user;
		const { e } = loadEvent(params.slug, me?.id);
		const form = await request.formData();
		const answer = form.get('answer');
		if (answer !== 'maybe' && answer !== 'no') return fail(400, { error: 'invalid' as const });
		const state = registrationState(e);
		if (state !== 'open' && state !== 'deadline' && state !== 'closed')
			return fail(400, { error: 'closed' as const, answer });
		const comment = String(form.get('comment') ?? '')
			.trim()
			.slice(0, COMMENT_MAX);
		const showInList = parseShowInList(form);

		// Not logged in: a name – and for „klär ich noch“ optionally an e-mail for the reminder.
		const rawName = String(form.get('guestName') ?? '');
		const rawEmail = answer === 'maybe' ? String(form.get('guestEmail') ?? '').trim() : '';
		const name = me ? null : parseName(rawName);
		const email = me || !rawEmail ? null : normalizeEmail(rawEmail);
		const back = { answer, guestName: rawName.trim(), guestEmail: rawEmail };
		if (!me && !guestsPerIp.take(getClientAddress()))
			return fail(429, { error: 'rate' as const, ...back });
		if (!me && (!name || (rawEmail && !email)))
			return fail(400, {
				error: 'invalid' as const,
				guestErrors: {
					...(name ? {} : { name: true }),
					...(rawEmail && !email ? { email: true } : {})
				},
				...back
			});

		// The earlier answer – the account's (logged in, or the typed address) or this device's.
		const knownId = email
			? db.select({ id: user.id }).from(user).where(eq(user.email, email)).get()?.id
			: undefined;
		const userId = me?.id ?? knownId;
		const existing = userId ? getRegistration(e.id, userId) : null;
		// typing an address must not change somebody else's answer
		if (!me && existing)
			return email && guestsPerEmail.take(email)
				? fail(400, { error: 'guest_taken' as const, ...back })
				: fail(429, { error: 'rate' as const, ...back });
		const before = me ? existing : email ? null : guestReplyFromCookie(e.id, cookies);

		const days = multiDays(e);
		let dayAnswers: DayAnswers | null = null;
		if (days.length) {
			dayAnswers = answer === 'no' ? allDays(days, 'no') : parseDays(form, days, ['maybe', 'no']);
			// all ✗ in the „klär ich noch“ grid: that's a „leider nicht“
			if (!dayAnswers || replyOf(dayAnswers) === 'yes')
				return fail(400, { error: 'invalid' as const, daysError: true, ...back });
		}
		const status: 'maybe' | 'declined' =
			dayAnswers && replyOf(dayAnswers) === 'no'
				? 'declined'
				: answer === 'no'
					? 'declined'
					: 'maybe';

		// After the deadline only less: „leider nicht“ always; „klär ich noch“ only for people who
		// answered before, and no ✗ day comes back (docs/konzept.md 4.8).
		if (state !== 'open' && status === 'maybe') {
			const wasIn =
				before &&
				(before.status === 'active' || before.status === 'waitlisted' || before.status === 'maybe');
			if (!wasIn || (dayAnswers && !onlyLess(before.days, dayAnswers)))
				return fail(400, { error: 'closed' as const, ...back });
		}

		if (me) {
			const was = saveReply({
				eventId: e.id,
				userId: me.id,
				status,
				days: dayAnswers,
				comment,
				showInList
			});
			// a place is free: the waiting list moves up
			if (was === 'active') void notifyPromoted(e.id, promoteWaitlist(e.id));
		} else if (email) {
			// counted only now, when it reaches the address (see register)
			if (!guestsPerEmail.take(email)) return fail(429, { error: 'rate' as const, ...back });
			const account = guestAccount(name!, email, locals.locale);
			saveReply({
				eventId: e.id,
				userId: account.userId,
				status,
				days: dayAnswers,
				comment,
				showInList
			});
			dropGuestReply(e.id, cookies);
			// a new silent account: this device stays logged in. An existing one: not (see guests.ts) –
			// the answer is saved there, the person logs in to change it.
			if (!account.created) return { replied: status, knownAccount: true };
			createSession(account.userId, cookies);
		} else {
			saveGuestReply(cookies, {
				eventId: e.id,
				name: name!,
				status,
				days: dayAnswers,
				comment,
				showInList
			});
		}
		redirect(303, `/e/${e.slug}#registration`);
	}
};
