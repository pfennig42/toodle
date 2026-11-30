/**
 * When to mail whom (docs/konzept.md 4.7) – pure functions, no database, no mail.
 *
 * - Seekers hear about drivers whose way passes by (detour ≤ GOOD_DETOUR_MIN, time fits).
 * - Drivers hear about seekers on their route.
 * - Everybody hears about each other person at most once (tracked by the caller).
 */
import type { TravelDirection } from '../forms.js';
import type { TravelMode } from '../registration.js';
import {
	bestMatch,
	drivesNow,
	isGoodMatch,
	seeksNow,
	searchPoints,
	type Link,
	type Participant,
	type Point,
	type TravelTime,
	straightLine
} from './ride-matching.js';

export type MatchNotice = {
	/** recipient */
	userId: string;
	registrationId: string;
	direction: TravelDirection;
	role: 'seeker' | 'driver';
	other: {
		registrationId: string;
		name: string;
		/** area of the driver's home, or the station/area of the seeker */
		place: string | null;
		detourMin: number;
	};
};

/** Stable key so the same pair is only announced once per direction. */
export const matchRef = (n: Pick<MatchNotice, 'direction' | 'other'>) =>
	`${n.direction}:${n.other.registrationId}`;

/** All good matches right now, from both perspectives. */
export function rideMatchNotices(
	participants: Participant[],
	links: Link[],
	eventPoint: Point,
	directions: TravelDirection[],
	travel: TravelTime = straightLine
): MatchNotice[] {
	const out: MatchNotice[] = [];
	for (const direction of directions) {
		const dirLinks = links.filter((l) => l.direction === direction);
		const taken = new Set(dirLinks.map((l) => l.passengerRegistrationId));
		const drivers = participants.filter(
			(p) => drivesNow(p, direction, dirLinks) && p.legs[direction]!.carStatus === 'offering'
		);
		const seekers = participants.filter(
			(p) => seeksNow(p, direction, dirLinks) && !taken.has(p.registrationId)
		);
		for (const s of seekers) {
			const points = searchPoints(s.legs[direction]);
			for (const d of drivers) {
				if (d.userId === s.userId) continue;
				const match = bestMatch(d.legs[direction]!, points, eventPoint, direction, travel);
				if (!isGoodMatch(match)) continue;
				out.push({
					userId: s.userId,
					registrationId: s.registrationId,
					direction,
					role: 'seeker',
					other: {
						registrationId: d.registrationId,
						name: d.name,
						place: d.legs[direction]!.placeArea,
						detourMin: match.detourMin
					}
				});
				out.push({
					userId: d.userId,
					registrationId: d.registrationId,
					direction,
					role: 'driver',
					other: {
						registrationId: s.registrationId,
						name: s.name,
						place: match.via.label || null,
						detourMin: match.detourMin
					}
				});
			}
		}
	}
	// Two flexible people meet twice (each as driver and as seeker) – announce each pair once.
	const seen = new Set<string>();
	return out.filter((n) => {
		const key = `${n.userId}|${matchRef(n)}`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

/** Directions that still lie ahead – nobody needs ride offers for a trip in the past. */
export function openDirections(
	directions: TravelDirection[],
	ev: { startsAt: Date; endsAt: Date },
	now: Date
): TravelDirection[] {
	return directions.filter((d) => (d === 'to' ? now < ev.startsAt : now < ev.endsAt));
}

export const MATCH_MAIL_GAP_MS = 3 * 60 * 60 * 1000;

/** Group pending notices per recipient and event; respects a minimum gap between mails. */
export function groupNotices(
	notices: MatchNotice[],
	known: Set<string>,
	lastMailAt: Map<string, Date>,
	now: Date
): Map<string, MatchNotice[]> {
	const groups = new Map<string, MatchNotice[]>();
	for (const n of notices) {
		if (known.has(`${n.userId}|${matchRef(n)}`)) continue;
		const last = lastMailAt.get(n.userId);
		if (last && now.getTime() - last.getTime() < MATCH_MAIL_GAP_MS) continue;
		const list = groups.get(n.userId) ?? [];
		list.push(n);
		groups.set(n.userId, list);
	}
	for (const list of groups.values()) list.sort((a, b) => a.other.detourMin - b.other.detourMin);
	return groups;
}

const DAY = 24 * 60 * 60 * 1000;

/** "It's soon": this long before the start. */
export const EVENT_SOON_DAYS = 2;

/**
 * Reminder that the event is coming up – for everybody registered, once. Not for people who
 * registered within that window: their confirmation just told them everything.
 */
export function eventSoonDue(ev: { startsAt: Date }, reg: { createdAt: Date }, now: Date): boolean {
	const from = ev.startsAt.getTime() - EVENT_SOON_DAYS * DAY;
	return now.getTime() >= from && now < ev.startsAt && reg.createdAt.getTime() < from;
}

/**
 * Reminder for open travel plans: 7 days before the start, or 2 days before the registration
 * deadline if that comes earlier. Not for registrations younger than a day.
 */
export function travelReminderDue(
	ev: { startsAt: Date; registrationDeadline: Date | null },
	reg: { updatedAt: Date; legs: Partial<Record<TravelDirection, { mode: TravelMode }>> },
	directions: TravelDirection[],
	now: Date
): boolean {
	if (!directions.length || now >= ev.startsAt) return false;
	let trigger = ev.startsAt.getTime() - 7 * DAY;
	if (ev.registrationDeadline && ev.registrationDeadline > now) {
		trigger = Math.min(trigger, ev.registrationDeadline.getTime() - 2 * DAY);
	}
	if (now.getTime() < trigger) return false;
	if (now.getTime() - reg.updatedAt.getTime() < DAY) return false;
	return directions.some((d) => !reg.legs[d] || reg.legs[d]!.mode === 'undecided');
}

/**
 * „Weißt du schon mehr?“ for people still deciding (docs/konzept.md 4.7/4.8): 3 days before the
 * registration deadline, or 7 days before the start without one. Not right after answering.
 */
export function maybeReminderDue(
	ev: { startsAt: Date; registrationDeadline: Date | null },
	reg: { updatedAt: Date },
	now: Date
): boolean {
	const end = ev.registrationDeadline ?? ev.startsAt;
	if (now >= end || now >= ev.startsAt) return false;
	const trigger = ev.registrationDeadline
		? ev.registrationDeadline.getTime() - 3 * DAY
		: ev.startsAt.getTime() - 7 * DAY;
	if (now.getTime() < trigger) return false;
	return now.getTime() - reg.updatedAt.getTime() >= DAY;
}
