/**
 * The example event behind /demo: made-up people on their way to a wine festival in the Palatinate, computed by the real
 * ride matching. Nothing of it is in the database; what a visitor does there (who rides with
 * whom, a full car) lives in one cookie and only for them.
 */
import type { Cookies } from '@sveltejs/kit';
import { m } from '#lib/paraglide/messages.js';
import type { TravelDirection } from '#lib/forms.js';
import { addLocalDays, zonedToUtc, utcToZoned } from '#lib/datetime.js';
import { CAR_STATUSES, type CarStatus, type TravelMode } from '#lib/registration.js';
import type { Link, Participant, Point, RideLeg, Stop } from './ride-matching.js';
import type { Attendee } from './rides-page.js';

export const DEMO_TIMEZONE = 'Europe/Berlin';
export const DEMO_PERSONAS = ['lena', 'jonas'] as const;
export type DemoPersona = (typeof DEMO_PERSONAS)[number];

/** Hambach, below the castle: wine villages are where no tram goes. Whoever drives drinks juice. */
export const DEMO_POINT: Point = { lat: 49.33, lon: 8.134 };
export const DEMO_PLACE = { name: 'Festplatz', area: 'Neustadt-Hambach' };

type Seed = {
	id: string;
	name: string;
	area: string;
	at: Point;
	mode: TravelMode;
	/** local clock time of the trip there, "HH:MM" */
	to: string;
	/** … and back */
	from: string;
	/** a message, so it's in the visitor's language */
	note?: () => string;
	status?: CarStatus;
	/** further places to be picked up, besides home (people looking for a ride) */
	alsoAt?: { name: string; at: Point }[];
};

/* Everyone reachable by e-mail at example.org – no real numbers in a demo. */
const PEOPLE: Seed[] = [
	{
		id: 'lena',
		name: 'Lena',
		area: 'Heidelberg-Weststadt',
		at: { lat: 49.402, lon: 8.687 },
		mode: 'seeking',
		to: '14:00',
		from: '23:00',
		// the bus goes there in ten minutes – a meeting point for drivers from the south-west
		alsoAt: [{ name: 'Eppelheim', at: { lat: 49.4015, lon: 8.6335 } }]
	},
	{
		id: 'jonas',
		name: 'Jonas',
		area: 'Mannheim-Neckarstadt',
		at: { lat: 49.497, lon: 8.474 },
		mode: 'car',
		to: '14:00',
		from: '23:30',
		note: m.demo_note_jonas
	},
	{
		id: 'kemal',
		name: 'Kemal',
		area: 'Heidelberg-Handschuhsheim',
		at: { lat: 49.425, lon: 8.684 },
		mode: 'car',
		to: '13:45',
		from: '22:30'
	},
	{
		id: 'sara',
		name: 'Sara',
		area: 'Schwetzingen',
		at: { lat: 49.383, lon: 8.572 },
		mode: 'car',
		to: '14:15',
		from: '23:00',
		note: m.demo_note_sara
	},
	{
		id: 'paul',
		name: 'Paul',
		area: 'Karlsruhe',
		at: { lat: 49.009, lon: 8.404 },
		mode: 'car',
		to: '13:30',
		from: '21:00'
	},
	{
		id: 'mia',
		name: 'Mia',
		area: 'Mannheim-Lindenhof',
		at: { lat: 49.478, lon: 8.457 },
		mode: 'seeking',
		to: '14:00',
		from: '23:00'
	},
	{
		id: 'greta',
		name: 'Greta',
		area: 'Bruchsal',
		at: { lat: 49.124, lon: 8.598 },
		mode: 'seeking',
		to: '14:30',
		from: '23:30'
	},
	{
		id: 'ida',
		name: 'Ida',
		area: 'Karlsruhe-Durlach',
		at: { lat: 48.999, lon: 8.473 },
		mode: 'seeking',
		to: '14:00',
		from: '22:00'
	},
	{
		id: 'lukas',
		name: 'Lukas',
		area: 'Mannheim-Käfertal',
		at: { lat: 49.51, lon: 8.517 },
		mode: 'seeking',
		to: '13:30',
		from: '23:00'
	},
	{
		id: 'noah',
		name: 'Noah',
		area: 'Mainz',
		at: { lat: 49.993, lon: 8.247 },
		mode: 'flexible',
		to: '14:00',
		from: '23:00',
		note: m.demo_note_noah
	},
	{
		id: 'ben',
		name: 'Ben',
		area: 'Ludwigshafen',
		at: { lat: 49.481, lon: 8.435 },
		mode: 'transit',
		to: '14:30',
		from: '22:00'
	}
];

/** Who answered without coming along (yet) – for the table under the map. */
const ANSWERED_ONLY: { id: string; name: string; status: 'maybe' | 'declined' }[] = [
	{ id: 'tom', name: 'Tom', status: 'maybe' },
	{ id: 'lea', name: 'Lea', status: 'declined' }
];

/** Already settled before the visitor arrives: Jonas takes Mia (both ways). */
const PRESET: [TravelDirection, string, string][] = [
	['to', 'jonas', 'mia'],
	['from', 'jonas', 'mia']
];

type LinkTuple = [TravelDirection, string, string, Stop?];

const toLink = ([direction, driver, passenger, meet]: LinkTuple): Link => ({
	id: `${direction}-${driver}-${passenger}`,
	direction,
	driverRegistrationId: driver,
	passengerRegistrationId: passenger,
	meet: meet ?? null
});

/** A meeting point out of the cookie – only what a real one could be. */
const isStop = (v: unknown): v is Stop => {
	if (!v || typeof v !== 'object') return false;
	const { label, lat, lon } = v as Record<string, unknown>;
	return (
		typeof label === 'string' &&
		label.length > 0 &&
		label.length <= 120 &&
		typeof lat === 'number' &&
		typeof lon === 'number' &&
		Math.abs(lat) <= 90 &&
		Math.abs(lon) <= 180
	);
};

/** How the example starts – also after „start over“. */
export const freshDemoState = (as: DemoPersona = 'lena'): DemoState => ({
	as,
	links: PRESET.map(toLink),
	status: null
});

/** Always a Saturday about five weeks ahead, so the example never lies in the past. */
export function demoDates(now = new Date()) {
	const today = utcToZoned(now, DEMO_TIMEZONE).slice(0, 10);
	const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
	const noon = zonedToUtc(`${today}T12:00`, DEMO_TIMEZONE)!;
	const saturday = utcToZoned(
		addLocalDays(noon, 35 + ((6 - weekday + 7) % 7), DEMO_TIMEZONE),
		DEMO_TIMEZONE
	).slice(0, 10);
	const at = (hhmm: string) => zonedToUtc(`${saturday}T${hhmm}`, DEMO_TIMEZONE)!;
	return { at, startsAt: at('15:00'), endsAt: at('23:00') };
}

export type DemoState = { as: DemoPersona; links: Link[]; status: CarStatus | null };

const COOKIE = 'toodle-demo';

export function readDemoState(cookies: Cookies): DemoState {
	const fallback = freshDemoState();
	try {
		const raw = JSON.parse(cookies.get(COOKIE) ?? 'null');
		if (!raw || typeof raw !== 'object') return fallback;
		const ids = new Set(PEOPLE.map((p) => p.id));
		const links: Link[] = (Array.isArray(raw.links) ? raw.links : [])
			.filter(
				(l: unknown): l is LinkTuple =>
					Array.isArray(l) &&
					(l[0] === 'to' || l[0] === 'from') &&
					ids.has(l[1]) &&
					ids.has(l[2]) &&
					(l[3] === undefined || isStop(l[3]))
			)
			.slice(0, 20)
			.map(toLink);
		return {
			as: DEMO_PERSONAS.includes(raw.as) ? raw.as : 'lena',
			links,
			status: CAR_STATUSES.includes(raw.status) ? raw.status : null
		};
	} catch {
		return fallback;
	}
}

export function writeDemoState(cookies: Cookies, state: DemoState) {
	const links = state.links.map((l) => [
		l.direction,
		l.driverRegistrationId,
		l.passengerRegistrationId,
		...(l.meet ? [{ label: l.meet.label, lat: l.meet.lat, lon: l.meet.lon }] : [])
	]);
	cookies.set(COOKIE, JSON.stringify({ as: state.as, links, status: state.status }), {
		path: '/demo',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: 60 * 60 * 24
	});
}

/** The example's people and links, with what this visitor has changed. */
export function demoRides(state: DemoState, now = new Date()) {
	const { at } = demoDates(now);
	const leg = (p: Seed, direction: TravelDirection): RideLeg => ({
		mode: p.mode,
		time: at(direction === 'to' ? p.to : p.from),
		hasClock: true,
		placeLabel: p.area,
		placeArea: p.area,
		lat: p.at.lat,
		lon: p.at.lon,
		carStatus:
			p.mode === 'car' || p.mode === 'flexible'
				? p.id === 'jonas' && state.status
					? state.status
					: (p.status ?? 'offering')
				: null,
		carNote: p.note?.() ?? '',
		// like the form stores it: home first, then the other places
		pickups: p.alsoAt
			? [{ name: p.area, at: p.at }, ...p.alsoAt].map((x) => ({
					label: x.name,
					area: x.name,
					lat: x.at.lat,
					lon: x.at.lon,
					time: at(direction === 'to' ? p.to : p.from)
				}))
			: []
	});
	const participants: Participant[] = PEOPLE.map((p) => ({
		registrationId: p.id,
		userId: p.id,
		name: p.name,
		contacts: [{ kind: 'email', value: `${p.id}@example.org` }],
		legs: { to: leg(p, 'to'), from: leg(p, 'from') }
	}));
	const attendees: Attendee[] = [
		...PEOPLE.map((p) => ({
			registrationId: p.id,
			name: p.name,
			status: 'active' as const,
			showInList: true
		})),
		...ANSWERED_ONLY.map((p) => ({
			registrationId: p.id,
			name: p.name,
			status: p.status,
			showInList: true
		}))
	];
	return { participants, links: state.links, attendees };
}
