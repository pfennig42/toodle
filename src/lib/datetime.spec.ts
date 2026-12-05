import { describe, expect, it } from 'vitest';
import {
	addLocalDays,
	dayDifference,
	formatRange,
	untilText,
	utcToZoned,
	zonedToUtc
} from './datetime';

describe('zonedToUtc / utcToZoned', () => {
	it('converts summer time (CEST, UTC+2)', () => {
		expect(zonedToUtc('2027-07-16T18:00', 'Europe/Berlin')?.toISOString()).toBe(
			'2027-07-16T16:00:00.000Z'
		);
	});

	it('converts winter time (CET, UTC+1)', () => {
		expect(zonedToUtc('2027-01-15T09:30', 'Europe/Berlin')?.toISOString()).toBe(
			'2027-01-15T08:30:00.000Z'
		);
	});

	it('handles the day of the DST switch', () => {
		// 2027-03-28: clocks jump from 02:00 to 03:00 in Berlin
		expect(zonedToUtc('2027-03-28T12:00', 'Europe/Berlin')?.toISOString()).toBe(
			'2027-03-28T10:00:00.000Z'
		);
	});

	it('works for other zones', () => {
		expect(zonedToUtc('2027-07-16T18:00', 'Europe/London')?.toISOString()).toBe(
			'2027-07-16T17:00:00.000Z'
		);
	});

	it('round-trips', () => {
		const utc = zonedToUtc('2027-10-03T07:45', 'Europe/Berlin')!;
		expect(utcToZoned(utc, 'Europe/Berlin')).toBe('2027-10-03T07:45');
	});

	it('rejects malformed input', () => {
		expect(zonedToUtc('16.07.2027 18:00', 'Europe/Berlin')).toBeNull();
		expect(zonedToUtc('', 'Europe/Berlin')).toBeNull();
	});
});

describe('formatRange', () => {
	it('shows the end date only when it differs', () => {
		const tz = 'Europe/Berlin';
		const sameDay = formatRange(
			zonedToUtc('2027-07-16T10:00', tz)!,
			zonedToUtc('2027-07-16T16:00', tz)!,
			tz,
			'de'
		);
		expect(sameDay).toMatch(/16\. Juli 2027.*10:00 – 16:00$/);
		const weekend = formatRange(
			zonedToUtc('2027-07-16T18:00', tz)!,
			zonedToUtc('2027-07-18T14:00', tz)!,
			tz,
			'de'
		);
		expect(weekend).toContain('18. Juli');
	});

	it('leaves out times that were not given', () => {
		const tz = 'Europe/Berlin';
		const start = zonedToUtc('2027-07-16T00:00', tz)!;
		const end = zonedToUtc('2027-07-18T23:59', tz)!;
		const noTimes = { startHasTime: false, endHasTime: false };
		// Intl uses thin spaces around the dash
		const plain = (x: string) => x.replace(/\s/g, ' ');
		expect(plain(formatRange(start, end, tz, 'de', noTimes))).toBe('Fr., 16. – So., 18. Juli 2027');
		expect(formatRange(start, zonedToUtc('2027-07-16T23:59', tz)!, tz, 'de', noTimes)).toBe(
			'Fr., 16. Juli 2027'
		);
		const startOnly = formatRange(zonedToUtc('2027-07-16T18:00', tz)!, end, tz, 'de', {
			endHasTime: false
		});
		expect(startOnly).toMatch(/16\. Juli 2027.*18:00 – So\., 18\. Juli$/);
	});
});

describe('dayDifference / addLocalDays', () => {
	const tz = 'Europe/Luxembourg';
	const at = (local: string) => zonedToUtc(local, tz)!;

	it('counts calendar days, not 24-hour blocks', () => {
		expect(dayDifference(at('2027-07-16T23:30'), at('2027-07-17T00:30'), tz)).toBe(1);
		expect(dayDifference(at('2027-07-16T18:00'), at('2027-07-16T09:00'), tz)).toBe(0);
		expect(dayDifference(at('2027-07-23T10:00'), at('2027-07-16T10:00'), tz)).toBe(-7);
	});

	it('keeps the time of day across the switch to winter time', () => {
		// 30/31 October 2027: CEST → CET
		const moved = addLocalDays(at('2027-10-29T14:00'), 3, tz);
		expect(utcToZoned(moved, tz)).toBe('2027-11-01T14:00');
	});
});

describe('untilText', () => {
	const tz = 'Europe/Berlin';
	const at = (local: string) => zonedToUtc(local, tz)!;
	const now = at('2027-07-16T22:00');

	it('counts calendar days, then weeks, then months', () => {
		expect(untilText(at('2027-07-16T23:00'), tz, 'de', now)).toBe('heute');
		expect(untilText(at('2027-07-17T09:00'), tz, 'de', now)).toBe('morgen');
		expect(untilText(at('2027-07-21T09:00'), tz, 'en', now)).toBe('in 5 days');
		expect(untilText(at('2027-08-06T09:00'), tz, 'en', now)).toBe('in 3 weeks');
		expect(untilText(at('2027-11-20T09:00'), tz, 'en', now)).toBe('in 4 months');
	});

	it('says nothing once it has begun', () => {
		expect(untilText(at('2027-07-16T18:00'), tz, 'de', now)).toBeNull();
		expect(untilText(at('2027-07-10T18:00'), tz, 'de', now)).toBeNull();
	});
});
