import { error, fail, redirect } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { TravelDirection } from '#lib/forms.js';
import { CAR_STATUSES, type CarStatus } from '#lib/registration.js';
import { db } from '#lib/server/db/index.js';
import { eventOrganizer, travelLeg } from '#lib/server/db/schema.js';
import { getEventBySlug, listFields } from '#lib/server/events.js';
import {
	buildDirectionView,
	canLink,
	canUnlink,
	isDriver,
	linkVisible,
	restrictView
} from '#lib/server/ride-matching.js';
import { buildRidesPage, type Attendee } from '#lib/server/rides-page.js';
import { canSeeAttendees } from '#lib/server/attendees.js';
import { listParticipants } from '#lib/server/participants.js';
import { m } from '#lib/paraglide/messages.js';
import { getLink, linkRide, loadRideData, setRideMeet, unlinkRide } from '#lib/server/rides.js';
import { parseMeet } from '#lib/server/ride-meet.js';
import { notifyRideLink } from '#lib/server/notifications.js';
import { RIDE_NOTIFY_DELAY } from '$app/env/private';
import { rideTravelTime } from '#lib/server/routing.js';
import type { Actions, PageServerLoad } from './$types';

function access(slug: string, userId: string) {
	const e = getEventBySlug(slug);
	if (!e) error(404);
	const isOrganizer = !!db
		.select()
		.from(eventOrganizer)
		.where(and(eq(eventOrganizer.eventId, e.id), eq(eventOrganizer.userId, userId)))
		.get();
	if (e.status === 'draft' && !isOrganizer) error(404);
	const data = loadRideData(e.id);
	const me = data.participants.find((p) => p.userId === userId) ?? null;
	return { e, isOrganizer, data, me };
}

const directionsOf = (eventId: string): TravelDirection[] =>
	listFields(eventId).find((f) => f.type === 'travel')?.config.directions ?? [];

/** The direction view as this person may see it – organizers see everything. */
async function viewFor(
	{ e, isOrganizer, data, me }: ReturnType<typeof access>,
	direction: TravelDirection
) {
	const eventPoint = e.lat !== null && e.lon !== null ? { lat: e.lat, lon: e.lon } : null;
	if (!eventPoint) return null;
	const travel = await rideTravelTime(data.participants, eventPoint);
	const full = buildDirectionView(
		data.participants,
		data.links,
		me?.registrationId ?? null,
		direction,
		eventPoint,
		travel
	);
	return restrictView(full, isOrganizer ? 'public' : e.rideVisibility);
}

export const load: PageServerLoad = async ({ params, locals, url }) => {
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);
	const { e, isOrganizer, data, me } = access(params.slug, locals.user.id);
	const event = { id: e.id, slug: e.slug, title: e.title, timezone: e.timezone };
	if (!me && !isOrganizer) return { allowed: false as const, event };
	// the table below the map: everyone who answered – as far as „Wer kommt?“ may show them
	const attendees = canSeeAttendees(e.attendeeVisibility, {
		organizer: isOrganizer,
		answered: true
	})
		? listParticipants(e.id).flatMap((p): Attendee[] =>
				p.status === 'active' || p.status === 'maybe' || p.status === 'declined'
					? [
							{
								registrationId: p.registrationId,
								name: p.named ? p.name : m.attendees_no_name(),
								status: p.status,
								showInList: p.showInList
							}
						]
					: []
			)
		: null;

	return buildRidesPage({
		event,
		eventPoint: e.lat !== null && e.lon !== null ? { lat: e.lat, lon: e.lon } : null,
		place: e.locationName || null,
		rideVisibility: e.rideVisibility,
		isOrganizer,
		participants: data.participants,
		links: data.links,
		me,
		directions: directionsOf(e.id),
		requested: url.searchParams.get('dir'),
		attendees,
		travel: await rideTravelTime(
			data.participants,
			e.lat !== null && e.lon !== null ? { lat: e.lat, lon: e.lon } : null
		)
	});
};

const dirParam = (v: FormDataEntryValue | null): TravelDirection | null =>
	v === 'to' || v === 'from' ? v : null;

export const actions: Actions = {
	link: async ({ params, locals, request }) => {
		if (!locals.user) redirect(303, '/login');
		const ctx = access(params.slug, locals.user.id);
		const { e, isOrganizer, data, me } = ctx;
		const form = await request.formData();
		const direction = dirParam(form.get('direction'));
		const driver = data.participants.find((p) => p.registrationId === form.get('driver'));
		const passenger = data.participants.find((p) => p.registrationId === form.get('passenger'));
		const actor = { registrationId: me?.registrationId ?? null, isOrganizer };
		if (!direction || !canLink(actor, driver, passenger, direction, data.links))
			return fail(403, { error: 'forbidden' as const });
		// Only with people this participant actually sees (event visibility)
		if (
			!isOrganizer &&
			e.rideVisibility !== 'public' &&
			!linkVisible(
				actor,
				e.rideVisibility,
				await viewFor(ctx, direction),
				driver!.registrationId,
				passenger!.registrationId
			)
		)
			return fail(403, { error: 'forbidden' as const });
		const meet = parseMeet(form.get('meet'), passenger!.legs[direction]);
		if (meet === undefined) return fail(400, { error: 'meet' as const });
		const id = linkRide(
			e.id,
			direction,
			driver!.registrationId,
			passenger!.registrationId,
			locals.user.id,
			meet
		);
		const actorId = locals.user.id;
		// Told a little later, so „undo“ in the toast reaches nobody's inbox.
		setTimeout(() => {
			if (!getLink(e.id, id)) return;
			void notifyRideLink(
				e.id,
				direction,
				driver!.registrationId,
				passenger!.registrationId,
				actorId,
				meet?.label ?? null
			);
		}, RIDE_NOTIFY_DELAY * 1000);
		return { linked: id };
	},

	unlink: async ({ params, locals, request }) => {
		if (!locals.user) redirect(303, '/login');
		const { e, isOrganizer, me } = access(params.slug, locals.user.id);
		const link = getLink(e.id, String((await request.formData()).get('link')));
		if (!link || !canUnlink({ registrationId: me?.registrationId ?? null, isOrganizer }, link))
			return fail(403, { error: 'forbidden' as const });
		unlinkRide(link.id);
		return { unlinked: true };
	},

	/** Where the two of a ride meet – either of them (or the organizers) may set or change it. */
	meet: async ({ params, locals, request }) => {
		if (!locals.user) redirect(303, '/login');
		const { e, isOrganizer, data, me } = access(params.slug, locals.user.id);
		const form = await request.formData();
		const link = getLink(e.id, String(form.get('link')));
		if (!link || !canUnlink({ registrationId: me?.registrationId ?? null, isOrganizer }, link))
			return fail(403, { error: 'forbidden' as const });
		const passenger = data.participants.find(
			(p) => p.registrationId === link.passengerRegistrationId
		);
		const meet = parseMeet(form.get('meet'), passenger?.legs[link.direction]);
		if (meet === undefined) return fail(400, { error: 'meet' as const });
		setRideMeet(link.id, meet);
		return { meet: true };
	},

	/** Drivers can switch "take people / full / nobody" right here – one tap. */
	carStatus: async ({ params, locals, request }) => {
		if (!locals.user) redirect(303, '/login');
		const { me } = access(params.slug, locals.user.id);
		const form = await request.formData();
		const direction = dirParam(form.get('direction'));
		const status = form.get('status') as CarStatus;
		if (!me || !direction || !CAR_STATUSES.includes(status) || !isDriver(me.legs[direction]))
			return fail(403, { error: 'forbidden' as const });
		db.update(travelLeg)
			.set({ carStatus: status })
			.where(
				and(eq(travelLeg.registrationId, me.registrationId), eq(travelLeg.direction, direction))
			)
			.run();
		return { status };
	}
};
