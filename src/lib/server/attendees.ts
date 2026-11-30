/**
 * „Wer kommt?“ (docs/konzept.md 4.9): names and days only – no places, times, contacts or
 * answers. Who may see it is decided here, on the server.
 */
import { m } from '../paraglide/messages.js';
import type { DayAnswers } from '../attendance.js';
import type { Event } from './db/schema.js';
import { listParticipants } from './participants.js';
import { attendanceDays, eventDays } from './planning.js';

export { canSeeAttendees } from './attendees-rules.js';

export type AttendeeList = {
	/** dabei – with the days they are there (several days only) */
	coming: { name: string; days: DayAnswers | null }[];
	/** klärt noch */
	maybe: { name: string; days: DayAnswers | null }[];
	/** kann nicht */
	declined: string[];
	/** dabei, but not listed by name */
	hidden: number;
	/** the event's days when it spans several */
	days: string[];
};

export function attendeeList(e: Event): AttendeeList {
	const all = eventDays(e.startsAt, e.endsAt, e.timezone);
	const days = all.length > 1 ? all : [];
	const ev = {
		startsAt: e.startsAt,
		endsAt: e.endsAt,
		timezone: e.timezone,
		point: e.lat !== null && e.lon !== null ? { lat: e.lat, lon: e.lon } : null
	};
	const people = listParticipants(e.id);
	const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
	// accounts without a name: never (a part of) the e-mail address
	const nameOf = (p: (typeof people)[number]) => (p.named ? p.name : m.attendees_no_name());

	const coming = people.filter((p) => p.status === 'active');
	return {
		coming: coming
			.filter((p) => p.showInList)
			.map((p) => ({
				name: nameOf(p),
				days: days.length
					? attendanceDays(
							{ days: p.days, legs: Object.fromEntries(p.legs.map((l) => [l.direction, l])) },
							ev
						)
					: null
			}))
			.sort(byName),
		maybe: people
			.filter((p) => p.status === 'maybe' && p.showInList)
			.map((p) => ({ name: nameOf(p), days: days.length ? p.days : null }))
			.sort(byName),
		declined: people
			.filter((p) => p.status === 'declined' && p.showInList)
			.map(nameOf)
			.sort((a, b) => a.localeCompare(b)),
		hidden: coming.filter((p) => !p.showInList).length,
		days
	};
}
