import { describe, expect, it } from 'vitest';
import { hue, initials } from './avatar.js';

describe('initials', () => {
	it('takes first and last name', () => {
		expect(initials('Anna Maria Berger')).toBe('AB');
		expect(initials('ben')).toBe('B');
		expect(initials('  ')).toBe('?');
		expect(initials(null)).toBe('?');
		expect(initials('Élodie Ørsted')).toBe('ÉØ');
	});
});

describe('hue', () => {
	it('is stable and ignores case and spaces', () => {
		expect(hue('Anna')).toBe(hue(' anna '));
		expect(hue('Anna') % 30).toBe(0);
		expect(hue('Anna')).toBeLessThan(360);
	});
});
