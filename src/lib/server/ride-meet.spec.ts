import { describe, expect, it } from 'vitest';
import { parseMeet } from './ride-meet';
import type { RideLeg } from './ride-matching';

const lena: RideLeg = {
	mode: 'seeking',
	time: null,
	hasClock: false,
	placeLabel: null,
	placeArea: null,
	lat: null,
	lon: null,
	carStatus: null,
	carNote: '',
	pickups: [
		{
			label: 'Heidelberg-Weststadt',
			area: 'Heidelberg-Weststadt',
			lat: 49.402,
			lon: 8.687,
			time: null
		},
		{ label: 'Eppelheim', area: 'Eppelheim', lat: 49.4015, lon: 8.6335, time: null }
	]
};

describe('parseMeet', () => {
	it('is optional', () => {
		expect(parseMeet(null, lena)).toBeNull();
		expect(parseMeet('', lena)).toBeNull();
	});

	it('takes one of the passenger’s own places', () => {
		expect(parseMeet('pickup:1', lena)).toEqual({ label: 'Eppelheim', lat: 49.4015, lon: 8.6335 });
		expect(parseMeet('pickup:5', lena)).toBeUndefined();
	});

	it('keeps only the public name of a searched place', () => {
		const station = {
			name: 'Schwetzingen Bahnhof',
			address: 'Bahnhofsanlage 1, Schwetzingen',
			area: 'Schwetzingen',
			lat: 49.38,
			lon: 8.57
		};
		expect(parseMeet(`point:${JSON.stringify({ ...station, shareName: true })}`, lena)).toEqual({
			label: 'Schwetzingen Bahnhof',
			lat: 49.38,
			lon: 8.57
		});
		// a street address: only the town
		expect(parseMeet(`point:${JSON.stringify(station)}`, lena)?.label).toBe('Schwetzingen');
	});

	it('refuses what it does not understand', () => {
		expect(parseMeet('point:{nope', lena)).toBeUndefined();
		expect(parseMeet('point:{}', lena)).toBeUndefined();
		expect(parseMeet('somewhere', lena)).toBeUndefined();
	});
});
