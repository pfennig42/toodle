import type { TravelDirection } from '#lib/forms.js';
import type { TravelMode } from '#lib/registration.js';
import type { RideVisibility } from '#lib/ride-visibility.js';
import {
	buildDirectionView,
	restrictView,
	straightLine,
	type Link,
	type Participant,
	type Point,
	type TravelTime
} from './ride-matching.js';
import { publicView, rideMap } from './ride-view.js';

/**
 * What the ride page shows one viewer: the lists for one direction, cut down to what the
 * event's visibility allows. Shared by /e/[slug]/rides and the demo (which has no database).
 */
export function buildRidesPage(input: {
	event: { id: string; slug: string; title: string; timezone: string };
	eventPoint: Point | null;
	/** what the map calls the destination – the place's name */
	place?: string | null;
	rideVisibility: RideVisibility;
	isOrganizer: boolean;
	participants: Participant[];
	links: Link[];
	me: Participant | null;
	directions: TravelDirection[];
	requested: string | null;
	travel?: TravelTime;
	/**
	 * Everyone who answered – only when this viewer may see „Wer kommt?“ (null: not allowed).
	 * Fills the rest of the table: who comes another way, who isn't sure yet, who can't come.
	 */
	attendees?: Attendee[] | null;
}) {
	const { event, eventPoint, rideVisibility, isOrganizer, participants, links, me, directions } =
		input;
	const direction = directions.includes(input.requested as TravelDirection)
		? (input.requested as TravelDirection)
		: (directions[0] ?? 'to');
	const visibility: RideVisibility = isOrganizer ? 'public' : rideVisibility;
	const view = eventPoint
		? restrictView(
				buildDirectionView(
					participants,
					links,
					me?.registrationId ?? null,
					direction,
					eventPoint,
					input.travel ?? straightLine
				),
				visibility
			)
		: null;
	return {
		allowed: true as const,
		/** everyone else in the table: names, and how they travel only when rides are public */
		others: view
			? otherPeople(input.attendees ?? null, view, participants, me, direction, visibility)
			: [],
		event,
		directions,
		direction,
		isOrganizer,
		/** What this viewer gets (organizers: everything) and what the event is set to */
		visibility,
		eventVisibility: rideVisibility,
		registered: !!me,
		myRegistrationId: me?.registrationId ?? null,
		view: view && { ...publicView(view), hidden: view.hidden },
		/** the same people as the lists, at rounded points */
		map: view && eventPoint ? rideMap(view, { ...eventPoint, label: input.place }) : null,
		// Unless rides are public, only the viewer's own links (who rides with whom stays private)
		links: links
			.filter(
				(l) =>
					l.direction === direction &&
					(visibility === 'public' ||
						l.driverRegistrationId === me?.registrationId ||
						l.passengerRegistrationId === me?.registrationId)
			)
			.map(({ id, driverRegistrationId, passengerRegistrationId }) => ({
				id,
				driverRegistrationId,
				passengerRegistrationId
			}))
	};
}

export type RidesPage = ReturnType<typeof buildRidesPage>;

export type Attendee = {
	registrationId: string;
	name: string;
	status: 'active' | 'maybe' | 'declined';
	/** false: only counted in „Wer kommt?“, not named */
	showInList: boolean;
};

export type OtherPerson = {
	id: string;
	name: string;
	status: 'coming' | 'maybe' | 'declined';
	/** how they travel – only when the rides are public, never where from or when */
	mode: TravelMode | null;
};

/**
 * The people of „Wer kommt?“ who are not in the ride lists: coming another way (public rides
 * only), still deciding, or not coming. Only who may be named there; nothing more than the
 * name – and how someone coming travels.
 */
function otherPeople(
	attendees: Attendee[] | null,
	view: { drivers: { registrationId: string }[]; seekers: { registrationId: string }[] },
	participants: Participant[],
	me: Participant | null,
	direction: TravelDirection,
	visibility: RideVisibility
): OtherPerson[] {
	if (!attendees) return [];
	const shown = new Set([...view.drivers, ...view.seekers].map((p) => p.registrationId));
	const order = { coming: 0, maybe: 1, declined: 2 };
	return attendees
		.filter(
			(a) =>
				a.showInList &&
				a.registrationId !== me?.registrationId &&
				!shown.has(a.registrationId) &&
				// unless rides are public, whoever is left out of the lists isn't named here either
				(a.status !== 'active' || visibility === 'public')
		)
		.map((a) => {
			const leg = participants.find((p) => p.registrationId === a.registrationId)?.legs[direction];
			return {
				id: a.registrationId,
				name: a.name,
				status: a.status === 'active' ? ('coming' as const) : a.status,
				mode: a.status === 'active' ? (leg?.mode ?? null) : null
			};
		})
		.sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name));
}

/**
 * Right after signing up, one line about what's next with the rides: how many drivers still
 * have room for someone looking, how many people look for a ride for someone driving, or
 * that the organizers sort it out. Counts only what this person may see. Null when there's
 * nothing to say (no location, already riding with someone, not driving anyone).
 */
export function rideOutlook(input: {
	eventPoint: Point | null;
	rideVisibility: RideVisibility;
	participants: Participant[];
	links: Link[];
	me: Participant | null;
	directions: TravelDirection[];
}): { kind: 'drivers' | 'seekers'; count: number } | { kind: 'organizers' } | null {
	const { eventPoint, rideVisibility, participants, links, me, directions } = input;
	if (!eventPoint || !me) return null;
	for (const direction of directions) {
		const view = restrictView(
			buildDirectionView(participants, links, me.registrationId, direction, eventPoint),
			rideVisibility
		);
		if (view.myDriver) continue;
		if (view.role === 'seeker' || view.role === 'flexible') {
			if (rideVisibility === 'internal') return { kind: 'organizers' };
			return {
				kind: 'drivers',
				count: view.drivers.filter((d) => d.leg.carStatus === 'offering').length
			};
		}
		if (view.role === 'driver' && view.myLeg?.carStatus === 'offering') {
			if (rideVisibility === 'internal') continue;
			const count = view.seekers.filter((s) => !s.driver).length;
			if (count) return { kind: 'seekers', count };
		}
	}
	return null;
}
