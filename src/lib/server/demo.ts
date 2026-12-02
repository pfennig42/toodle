/**
 * The example event behind /demo: made-up people around a made-up farm, computed by the real
 * ride matching. Nothing of it is in the database; what a visitor does there (who rides with
 * whom, a full car) lives in one cookie and only for them.
 */
import type { Cookies } from '@sveltejs/kit';
import { m } from '#lib/paraglide/messages.js';
import type { TravelDirection } from '#lib/forms.js';
import { addLocalDays, zonedToUtc, utcToZoned } from '#lib/datetime.js';
import { CAR_STATUSES, type CarStatus, type TravelMode } from '#lib/registration.js';
import type { Link, Participant, Point, RideLeg } from './ride-matching.js';

export const DEMO_TIMEZONE = 'Europe/Berlin';
export const DEMO_PERSONAS = ['lena', 'jonas'] as const;
export type DemoPersona = (typeof DEMO_PERSONAS)[number];

/** The farm – somewhere in the Eifel, where the bus runs twice a day */
export const DEMO_POINT: Point = { lat: 50.6905, lon: 6.4802 };
export const DEMO_PLACE = { name: 'Hof Linde', area: 'Nideggen' };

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
};

/* Everyone reachable by e-mail at example.org – no real numbers in a demo. */
const PEOPLE: Seed[] = [
	{
		id: 'lena',
		name: 'Lena',
		area: 'Köln-Ehrenfeld',
		at: { lat: 50.951, lon: 6.917 },
		mode: 'seeking',
		to: '14:00',
		from: '23:00'
	},
	{
		id: 'jonas',
		name: 'Jonas',
		area: 'Köln-Sülz',
		at: { lat: 50.922, lon: 6.92 },
		mode: 'car',
		to: '14:00',
		from: '23:30',
		note: m.demo_note_jonas
	},
	{
		id: 'kemal',
		name: 'Kemal',
		area: 'Köln-Nippes',
		at: { lat: 50.965, lon: 6.952 },
		mode: 'car',
		to: '13:45',
		from: '22:30'
	},
	{
		id: 'sara',
		name: 'Sara',
		area: 'Brühl',
		at: { lat: 50.829, lon: 6.904 },
		mode: 'car',
		to: '14:15',
		from: '23:00',
		note: m.demo_note_sara
	},
	{
		id: 'paul',
		name: 'Paul',
		area: 'Bonn',
		at: { lat: 50.735, lon: 7.1 },
		mode: 'car',
		to: '13:30',
		from: '21:00'
	},
	{
		id: 'mia',
		name: 'Mia',
		area: 'Köln-Lindenthal',
		at: { lat: 50.931, lon: 6.906 },
		mode: 'seeking',
		to: '14:00',
		from: '23:00'
	},
	{
		id: 'greta',
		name: 'Greta',
		area: 'Frechen',
		at: { lat: 50.912, lon: 6.811 },
		mode: 'seeking',
		to: '14:30',
		from: '23:30'
	},
	{
		id: 'ida',
		name: 'Ida',
		area: 'Euskirchen',
		at: { lat: 50.661, lon: 6.787 },
		mode: 'seeking',
		to: '14:00',
		from: '22:00'
	},
	{
		id: 'lukas',
		name: 'Lukas',
		area: 'Köln-Kalk',
		at: { lat: 50.94, lon: 6.998 },
		mode: 'seeking',
		to: '13:30',
		from: '23:00'
	},
	{
		id: 'noah',
		name: 'Noah',
		area: 'Aachen',
		at: { lat: 50.776, lon: 6.084 },
		mode: 'flexible',
		to: '14:00',
		from: '23:00'
	},
	{
		id: 'ben',
		name: 'Ben',
		area: 'Zülpich',
		at: { lat: 50.692, lon: 6.652 },
		mode: 'transit',
		to: '14:30',
		from: '22:00'
	}
];

/** Already settled before the visitor arrives: Jonas takes Mia (both ways). */
const PRESET: [TravelDirection, string, string][] = [
	['to', 'jonas', 'mia'],
	['from', 'jonas', 'mia']
];

const toLink = ([direction, driver, passenger]: [TravelDirection, string, string]): Link => ({
	id: `${direction}-${driver}-${passenger}`,
	direction,
	driverRegistrationId: driver,
	passengerRegistrationId: passenger
});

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
				(l: unknown): l is [TravelDirection, string, string] =>
					Array.isArray(l) && (l[0] === 'to' || l[0] === 'from') && ids.has(l[1]) && ids.has(l[2])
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
		l.passengerRegistrationId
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
		pickups: []
	});
	const participants: Participant[] = PEOPLE.map((p) => ({
		registrationId: p.id,
		userId: p.id,
		name: p.name,
		contacts: [{ kind: 'email', value: `${p.id}@example.org` }],
		legs: { to: leg(p, 'to'), from: leg(p, 'from') }
	}));
	return { participants, links: state.links };
}
