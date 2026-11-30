/** Organizer view of all registrations of an event (docs/konzept.md 4.6). */
import { and, asc, eq, inArray } from 'drizzle-orm';
import type { DayAnswers } from '../attendance.js';
import type { ContactOption } from '../contacts.js';
import type { TravelDirection } from '../forms.js';
import type { AnswerValue, CarStatus, TravelMode } from '../registration.js';
import { db } from './db/index.js';
import {
	answer,
	contact,
	pickupOption,
	registration,
	rideLink,
	travelLeg,
	user,
	type RegistrationStatus
} from './db/schema.js';
import { listGuestReplies } from './guest-replies.js';
import { cleanupRideLinks } from './rides.js';

export type OrgaLeg = {
	direction: TravelDirection;
	mode: TravelMode;
	time: Date | null;
	/** false: only the day was given */
	hasClock: boolean;
	placeLabel: string | null;
	placeArea: string | null;
	lat: number | null;
	lon: number | null;
	carStatus: CarStatus | null;
	carNote: string;
	pickups: { label: string; area: string; time: Date | null }[];
	/** name of the driver this person rides with (soft signal) */
	ridesWith: string | null;
	/** names of passengers when driving */
	passengers: string[];
};

export type OrgaParticipant = {
	/** for name-only answers (no account): "guest:<id>" */
	registrationId: string;
	userId: string;
	name: string;
	email: string;
	status: RegistrationStatus;
	/** „klär ich noch“ / „leider nicht“ with only a name – no account, e-mail or form */
	nameOnly: boolean;
	/** per-day answers (events over several days) */
	days: DayAnswers | null;
	/** shown by name in „Wer kommt?“ */
	showInList: boolean;
	/** false: the account has no name – `name` is made up from the e-mail address */
	named: boolean;
	/** 1-based place on the waiting list (null unless waiting) */
	waitlistPosition: number | null;
	comment: string;
	createdAt: Date;
	updatedAt: Date;
	contacts: ContactOption[];
	answers: Record<string, AnswerValue>;
	legs: OrgaLeg[];
};

export const GUEST_PREFIX = 'guest:';

/**
 * All registrations (any status) with answers, travel and ride links – plus the name-only
 * answers of people without an account.
 */
export function listParticipants(eventId: string): OrgaParticipant[] {
	const regs = db
		.select({
			id: registration.id,
			userId: user.id,
			name: user.name,
			email: user.email,
			status: registration.status,
			days: registration.days,
			showInList: registration.showInList,
			queuedAt: registration.queuedAt,
			comment: registration.comment,
			createdAt: registration.createdAt,
			updatedAt: registration.updatedAt
		})
		.from(registration)
		.innerJoin(user, eq(user.id, registration.userId))
		.where(eq(registration.eventId, eventId))
		.orderBy(asc(registration.createdAt))
		.all();
	const nameOnly: OrgaParticipant[] = listGuestReplies(eventId).map((r) => ({
		registrationId: GUEST_PREFIX + r.id,
		userId: '',
		name: r.name,
		email: '',
		status: r.status,
		nameOnly: true,
		days: r.days,
		showInList: r.showInList,
		named: true,
		waitlistPosition: null,
		comment: r.comment,
		createdAt: r.createdAt,
		updatedAt: r.updatedAt,
		contacts: [],
		answers: {},
		legs: []
	}));
	if (!regs.length) return nameOnly;

	const regIds = regs.map((r) => r.id);
	// waiting list order: who joined first moves up first
	const queue = new Map(
		regs
			.filter((r) => r.status === 'waitlisted')
			.sort(
				(a, b) =>
					(a.queuedAt?.getTime() ?? 0) - (b.queuedAt?.getTime() ?? 0) ||
					a.createdAt.getTime() - b.createdAt.getTime()
			)
			.map((r, i) => [r.id, i + 1])
	);
	const answers = db.select().from(answer).where(inArray(answer.registrationId, regIds)).all();
	const legs = db.select().from(travelLeg).where(inArray(travelLeg.registrationId, regIds)).all();
	const pickups = legs.length
		? db
				.select()
				.from(pickupOption)
				.where(
					inArray(
						pickupOption.legId,
						legs.map((l) => l.id)
					)
				)
				.orderBy(asc(pickupOption.position))
				.all()
		: [];
	const contacts = db
		.select()
		.from(contact)
		.where(
			inArray(
				contact.userId,
				regs.map((r) => r.userId)
			)
		)
		.orderBy(asc(contact.createdAt))
		.all();
	const active = new Set(regs.filter((r) => r.status === 'active').map((r) => r.id));
	const links = db
		.select()
		.from(rideLink)
		.where(eq(rideLink.eventId, eventId))
		.all()
		.filter((l) => active.has(l.driverRegistrationId) && active.has(l.passengerRegistrationId));

	const displayName = (r: { name: string | null; email: string }) =>
		r.name ?? r.email.split('@')[0];
	const nameOf = new Map(regs.map((r) => [r.id, displayName(r)]));

	const withAccount: OrgaParticipant[] = regs.map((r) => ({
		registrationId: r.id,
		userId: r.userId,
		name: displayName(r),
		email: r.email,
		status: r.status,
		nameOnly: false,
		days: r.days,
		showInList: r.showInList,
		named: r.name !== null,
		waitlistPosition: queue.has(r.id) ? queue.get(r.id)! : null,
		comment: r.comment,
		createdAt: r.createdAt,
		updatedAt: r.updatedAt,
		contacts: contacts
			.filter((c) => c.userId === r.userId)
			.map(({ kind, value, label }) => ({ kind, value, label })),
		answers: Object.fromEntries(
			answers.filter((a) => a.registrationId === r.id).map((a) => [a.fieldId, a.value])
		),
		legs: legs
			.filter((l) => l.registrationId === r.id)
			.sort((a, b) => (a.direction === b.direction ? 0 : a.direction === 'to' ? -1 : 1))
			.map((l) => {
				const ridesWith = links.find(
					(k) => k.passengerRegistrationId === r.id && k.direction === l.direction
				);
				return {
					direction: l.direction,
					mode: l.mode,
					time: l.time,
					hasClock: l.hasClock,
					placeLabel: l.placeLabel,
					placeArea: l.placeArea,
					lat: l.lat,
					lon: l.lon,
					carStatus: l.carStatus,
					carNote: l.carNote,
					pickups: pickups
						.filter((p) => p.legId === l.id)
						.map(({ label, area, time }) => ({ label, area, time })),
					ridesWith: ridesWith ? (nameOf.get(ridesWith.driverRegistrationId) ?? null) : null,
					passengers: links
						.filter((k) => k.driverRegistrationId === r.id && k.direction === l.direction)
						.map((k) => nameOf.get(k.passengerRegistrationId) ?? '?')
				};
			})
	}));
	return [...withAccount, ...nameOnly];
}

function setStatus(eventId: string, registrationId: string, status: 'active' | 'withdrawn') {
	const res = db
		.update(registration)
		.set({ status, queuedAt: null, updatedAt: new Date() })
		.where(and(eq(registration.id, registrationId), eq(registration.eventId, eventId)))
		.run();
	if (status === 'withdrawn') cleanupRideLinks(eventId);
	return res.changes > 0;
}

/** Organizer removes someone (reversible – the registration is kept as withdrawn). */
export const withdrawByOrganizer = (eventId: string, registrationId: string) =>
	setStatus(eventId, registrationId, 'withdrawn');

export const reactivateByOrganizer = (eventId: string, registrationId: string) =>
	setStatus(eventId, registrationId, 'active');

/**
 * The organizers register somebody themselves (docs/konzept.md 4.6) – also beyond the capacity,
 * that's their call. Brings back a withdrawn registration; 'exists' if already registered.
 */
export function addByOrganizer(eventId: string, userId: string): 'added' | 'exists' {
	const existing = db
		.select()
		.from(registration)
		.where(and(eq(registration.eventId, eventId), eq(registration.userId, userId)))
		.get();
	if (existing?.status === 'active') return 'exists';
	if (existing) {
		db.update(registration)
			.set({ status: 'active', queuedAt: null, updatedAt: new Date() })
			.where(eq(registration.id, existing.id))
			.run();
	} else {
		db.insert(registration).values({ eventId, userId }).run();
	}
	return 'added';
}

/** Deletes a withdrawn or declined registration for good (answers and travel data go with it). */
export function deleteWithdrawn(eventId: string, registrationId: string): boolean {
	const res = db
		.delete(registration)
		.where(
			and(
				eq(registration.id, registrationId),
				eq(registration.eventId, eventId),
				inArray(registration.status, ['withdrawn', 'declined'])
			)
		)
		.run();
	return res.changes > 0;
}
