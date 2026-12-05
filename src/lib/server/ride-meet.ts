import { parsePoint, publicName } from './registration-rules.js';
import { searchPoints, type RideLeg, type Stop } from './ride-matching.js';

/**
 * Where the two of a ride meet, from the form: nothing, one of the passenger's own
 * pick-up points (`pickup:<n>`), or another place they searched (`point:<json>`).
 * Others may see it, so a searched place keeps only its public name (station, town).
 * `undefined`: not understood – the caller refuses.
 */
export function parseMeet(
	value: FormDataEntryValue | null,
	passengerLeg: RideLeg | undefined
): Stop | null | undefined {
	if (value === null || value === '') return null;
	if (typeof value !== 'string') return undefined;
	const pickup = /^pickup:(\d+)$/.exec(value);
	if (pickup) {
		const p = searchPoints(passengerLeg)[Number(pickup[1])];
		return p ? { label: p.label, lat: p.lat, lon: p.lon } : undefined;
	}
	if (value.startsWith('point:')) {
		let raw: unknown;
		try {
			raw = JSON.parse(value.slice('point:'.length));
		} catch {
			return undefined;
		}
		const point = parsePoint(raw);
		return point ? { label: publicName(point), lat: point.lat, lon: point.lon } : undefined;
	}
	return undefined;
}
