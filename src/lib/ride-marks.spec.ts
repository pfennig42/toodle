import { describe, expect, it } from 'vitest';
import { markState } from './ride-marks.js';

describe('markState', () => {
	it('fills your options: cars with room when you look, people looking when you drive', () => {
		expect(markState('seeker', 'driver', false)).toBe('open');
		expect(markState('seeker', 'seeker', false)).toBe('other');
		expect(markState('driver', 'seeker', false)).toBe('open');
		expect(markState('driver', 'driver', false)).toBe('other');
	});

	it('greys out whoever is sorted out already', () => {
		expect(markState('seeker', 'driver', true)).toBe('done');
		expect(markState('driver', 'seeker', true)).toBe('done');
	});

	it('shows everyone open to flexible people and organizers', () => {
		expect(markState('flexible', 'seeker', false)).toBe('open');
		expect(markState('other', 'driver', false)).toBe('open');
		expect(markState('seeker', 'flexible', false)).toBe('open');
	});
});
