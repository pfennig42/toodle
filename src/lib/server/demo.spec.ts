import { describe, expect, it } from 'vitest';
import { DEMO_TIMEZONE, demoDates, demoRides, freshDemoState } from './demo.js';
import { utcToZoned } from '#lib/datetime.js';

describe('demo event', () => {
	it('is always on a Saturday a few weeks ahead, 15:00 local time', () => {
		for (const now of ['2026-12-02T10:00:00Z', '2027-03-27T23:30:00Z', '2027-10-30T12:00:00Z']) {
			const { startsAt } = demoDates(new Date(now));
			const local = utcToZoned(startsAt, DEMO_TIMEZONE);
			expect(new Date(`${local.slice(0, 10)}T12:00:00Z`).getUTCDay()).toBe(6);
			expect(local.slice(11)).toBe('15:00');
			const days = (startsAt.getTime() - new Date(now).getTime()) / 86400000;
			expect(days).toBeGreaterThan(30);
			expect(days).toBeLessThan(43);
		}
	});

	it('starts with Jonas taking Mia, both ways', () => {
		const { links } = demoRides(freshDemoState());
		expect(
			links.map((l) => [l.direction, l.driverRegistrationId, l.passengerRegistrationId])
		).toEqual([
			['to', 'jonas', 'mia'],
			['from', 'jonas', 'mia']
		]);
	});
});
