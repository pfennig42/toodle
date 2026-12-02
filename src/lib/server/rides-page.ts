import type { TravelDirection } from '#lib/forms.js';
import type { RideVisibility } from '#lib/ride-visibility.js';
import {
	buildDirectionView,
	isDriver,
	isSeeker,
	restrictView,
	straightLine,
	type Link,
	type Participant,
	type Point,
	type TravelTime
} from './ride-matching.js';
import { publicView } from './ride-view.js';

/**
 * What the ride page shows one viewer: the lists for one direction, cut down to what the
 * event's visibility allows. Shared by /e/[slug]/rides and the demo (which has no database).
 */
export function buildRidesPage(input: {
	event: { id: string; slug: string; title: string; timezone: string };
	eventPoint: Point | null;
	rideVisibility: RideVisibility;
	isOrganizer: boolean;
	participants: Participant[];
	links: Link[];
	me: Participant | null;
	directions: TravelDirection[];
	requested: string | null;
	travel?: TravelTime;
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
	const counts = Object.fromEntries(
		directions.map((d) => [
			d,
			{
				drivers: participants.filter((p) => isDriver(p.legs[d])).length,
				seekers: participants.filter((p) => isSeeker(p.legs[d])).length
			}
		])
	) as Record<TravelDirection, { drivers: number; seekers: number }>;

	return {
		allowed: true as const,
		event,
		directions,
		direction,
		counts,
		isOrganizer,
		/** What this viewer gets (organizers: everything) and what the event is set to */
		visibility,
		eventVisibility: rideVisibility,
		registered: !!me,
		myRegistrationId: me?.registrationId ?? null,
		view: view && { ...publicView(view), hidden: view.hidden },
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
