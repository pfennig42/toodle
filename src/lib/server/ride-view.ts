import type {
	DirectionView,
	DriverEntry,
	PersonRef,
	RideLeg,
	SeekerEntry
} from './ride-matching.js';

/** Edge of the grid other people's start points are rounded to, in km. */
export const COARSE_KM = 0.5;

/**
 * Where someone starts, as the map shows it to others: the middle of the ~500 m square the
 * point lies in. Always the same square for the same point, so looking twice reveals nothing more.
 */
export function coarsePoint(p: { lat: number; lon: number }) {
	const latStep = COARSE_KM / 111.32;
	const lat = (Math.floor(p.lat / latStep) + 0.5) * latStep;
	const lonStep = COARSE_KM / (111.32 * Math.cos((lat * Math.PI) / 180));
	const lon = (Math.floor(p.lon / lonStep) + 0.5) * lonStep;
	return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5 };
}

/**
 * What the browser gets in the lists: no coordinates, no addresses – only areas and station
 * names. The map gets rounded points (`rideMap`).
 */
export function publicLeg(leg: RideLeg) {
	return {
		mode: leg.mode,
		time: leg.time,
		hasClock: leg.hasClock,
		placeArea: leg.placeArea,
		carStatus: leg.carStatus,
		carNote: leg.carNote,
		pickups: leg.pickups.map((p) => ({ label: p.label, time: p.time })),
		unsure: !!leg.unsure
	};
}

export type PublicLeg = ReturnType<typeof publicLeg>;

const person = (p: PersonRef) => ({
	registrationId: p.registrationId,
	name: p.name,
	contacts: p.contacts
});

const match = (m: DriverEntry['match']) =>
	m && {
		detourMin: m.detourMin,
		via: m.via.isPickup ? m.via.label : null,
		timeGapMin: m.timeGapMin
	};

export function publicView(v: DirectionView) {
	return {
		role: v.role,
		myLeg: v.myLeg && publicLeg(v.myLeg),
		myDriver: v.myDriver && person(v.myDriver),
		/** where you meet your driver / your passengers – names only, the map has the points */
		myMeet: v.myMeet?.label ?? null,
		myPassengers: v.myPassengers.map(person),
		passengerMeets: Object.fromEntries(
			Object.entries(v.passengerMeets).map(([id, stop]) => [id, stop.label])
		),
		drivers: v.drivers.map((d: DriverEntry) => ({
			...person(d),
			leg: publicLeg(d.leg),
			passengers: d.passengers.map((p) => ({ registrationId: p.registrationId, name: p.name })),
			stops: [...new Set(d.stops.map((x) => x.label))],
			match: match(d.match)
		})),
		seekers: v.seekers.map((s: SeekerEntry) => ({
			...person(s),
			leg: publicLeg(s.leg),
			driver: s.driver && { registrationId: s.driver.registrationId, name: s.driver.name },
			match: match(s.match),
			distanceKm: s.distanceKm
		}))
	};
}

export type PublicView = ReturnType<typeof publicView>;

/**
 * The map next to the lists: exactly the people in the (restricted) view, each at a rounded
 * point; the viewer's own start as it is – it's their own. Someone in both lists (flexible)
 * is one dot. `with` is the driver someone already rides with, so the map can draw it.
 */
export function rideMap(
	v: DirectionView,
	event: { lat: number; lon: number; label?: string | null }
) {
	const at = (leg: RideLeg) =>
		leg.lat !== null && leg.lon !== null ? coarsePoint({ lat: leg.lat, lon: leg.lon }) : null;
	type Dot = {
		id: string;
		name: string;
		kind: 'driver' | 'seeker' | 'flexible';
		/** a full car, or someone who already has a ride */
		settled: boolean;
		with: string | null;
		area: string | null;
		lat: number;
		lon: number;
		/** where a driver meets someone on the way – rounded like everybody's points */
		stops: { label: string; lat: number; lon: number }[];
	};
	const byId = new Map<string, Dot>();
	for (const d of v.drivers) {
		const point = at(d.leg);
		if (!point) continue;
		byId.set(d.registrationId, {
			id: d.registrationId,
			name: d.name,
			kind: 'driver',
			settled: (d.leg.carStatus ?? 'offering') !== 'offering',
			with: null,
			area: d.leg.placeArea,
			...point,
			stops: d.stops.map((x) => ({ label: x.label, ...coarsePoint(x) }))
		});
	}
	for (const s of v.seekers) {
		const point = at(s.leg);
		if (!point) continue;
		const known = byId.get(s.registrationId);
		if (known) {
			known.kind = 'flexible';
			known.settled = !!s.driver;
			known.with = s.driver?.registrationId ?? null;
			continue;
		}
		byId.set(s.registrationId, {
			id: s.registrationId,
			name: s.name,
			kind: 'seeker',
			settled: !!s.driver,
			with: s.driver?.registrationId ?? null,
			area: s.leg.placeArea,
			...point,
			stops: []
		});
	}
	const me =
		v.myLeg && v.myLeg.lat !== null && v.myLeg.lon !== null
			? { lat: v.myLeg.lat, lon: v.myLeg.lon }
			: null;
	// your other pick-up places (a station, a spot on the way) – yours, so not rounded
	const spots = (v.myLeg?.pickups ?? [])
		.filter((p) => !me || Math.abs(p.lat - me.lat) + Math.abs(p.lon - me.lon) > 0.003)
		.map((p) => ({ label: p.label, lat: p.lat, lon: p.lon }));
	return {
		event: { lat: event.lat, lon: event.lon, label: event.label ?? null },
		me,
		spots,
		myDriver: v.myDriver?.registrationId ?? null,
		myPassengers: v.myPassengers.map((p) => p.registrationId),
		// where you meet your own rides: yours to know exactly
		myMeet: v.myMeet,
		passengerMeets: v.passengerMeets,
		people: [...byId.values()]
	};
}

export type RideMapData = ReturnType<typeof rideMap>;
