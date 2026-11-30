import { describe, expect, it } from 'vitest';
import { allDays, attendingSpan, daysFor, onlyLess, parseDays, replyOf } from './attendance';
import { widensAttendees } from './attendee-visibility';
import { daysText } from './attendance-labels';
import type { DayAnswers } from './attendance';
import { canSeeAttendees } from './server/attendees-rules';

const fd = (entries: [string, string][]) => {
	const f = new FormData();
	for (const [k, v] of entries) f.append(k, v);
	return f;
};

describe('replyOf', () => {
	it('is yes as soon as one day is yes', () => {
		expect(replyOf({ a: 'no', b: 'maybe', c: 'yes' })).toBe('yes');
	});
	it('is maybe without yes but with a maybe', () => {
		expect(replyOf({ a: 'no', b: 'maybe' })).toBe('maybe');
	});
	it('is no when all days are no', () => {
		expect(replyOf({ a: 'no', b: 'no' })).toBe('no');
	});
});

describe('parseDays', () => {
	const days = ['2026-12-11', '2026-12-12'];
	it('reads one answer per day', () => {
		expect(
			parseDays(
				fd([
					['day_2026-12-11', 'yes'],
					['day_2026-12-12', 'maybe']
				]),
				days,
				['yes', 'maybe', 'no']
			)
		).toEqual({ '2026-12-11': 'yes', '2026-12-12': 'maybe' });
	});
	it('rejects missing days and answers that are not offered', () => {
		expect(parseDays(fd([['day_2026-12-11', 'yes']]), days, ['yes', 'maybe', 'no'])).toBeNull();
		expect(
			parseDays(
				fd([
					['day_2026-12-11', 'yes'],
					['day_2026-12-12', 'no']
				]),
				days,
				['maybe', 'no']
			)
		).toBeNull();
	});
});

describe('onlyLess', () => {
	it('allows answering less and ? → ✓', () => {
		expect(onlyLess({ a: 'yes', b: 'maybe' }, { a: 'maybe', b: 'yes' })).toBe(true);
		expect(onlyLess({ a: 'yes', b: 'yes' }, { a: 'no', b: 'no' })).toBe(true);
	});
	it('keeps a ✗ day a ✗ day', () => {
		expect(onlyLess({ a: 'yes', b: 'no' }, { a: 'yes', b: 'maybe' })).toBe(false);
	});
	it('has nothing to compare without earlier days', () => {
		expect(onlyLess(null, { a: 'yes' })).toBe(true);
	});
});

describe('attendingSpan', () => {
	it('spans the days with ✓ or ?', () => {
		expect(attendingSpan({ c: 'maybe', a: 'no', b: 'yes' })).toEqual({ first: 'b', last: 'c' });
		expect(attendingSpan(allDays(['a', 'b'], 'no'))).toBeNull();
	});
});

describe('daysFor', () => {
	it('only returns stored answers that cover all days', () => {
		expect(daysFor({ a: 'yes', b: 'no' }, ['a', 'b'])).toEqual({ a: 'yes', b: 'no' });
		expect(daysFor({ a: 'yes' }, ['a', 'b'])).toBeNull();
		expect(daysFor({ a: 'yes' }, ['a'])).toBeNull();
		expect(daysFor(null, ['a', 'b'])).toBeNull();
	});
});

describe('attendee visibility', () => {
	it('widens from off to participants to public', () => {
		expect(widensAttendees('off', 'participants')).toBe(true);
		expect(widensAttendees('participants', 'public')).toBe(true);
		expect(widensAttendees('public', 'off')).toBe(false);
	});
	it('shows the list to organizers always, otherwise as set', () => {
		const stranger = { organizer: false, answered: false };
		const answered = { organizer: false, answered: true };
		expect(canSeeAttendees('off', { organizer: true, answered: false })).toBe(true);
		expect(canSeeAttendees('off', answered)).toBe(false);
		expect(canSeeAttendees('participants', stranger)).toBe(false);
		expect(canSeeAttendees('participants', answered)).toBe(true);
		expect(canSeeAttendees('public', stranger)).toBe(true);
	});
});

describe('daysText', () => {
	const all = ['2026-12-11', '2026-12-12', '2026-12-13']; // Fr, Sa, So
	const d = (a: string, b: string, c: string) =>
		({ [all[0]]: a, [all[1]]: b, [all[2]]: c }) as DayAnswers;
	it('writes ranges and the days still open', () => {
		expect(daysText(d('yes', 'yes', 'yes'), all, 'de')).toBe('Fr–So');
		expect(daysText(d('yes', 'no', 'yes'), all, 'de')).toBe('Fr, So');
		expect(daysText(d('yes', 'yes', 'maybe'), all, 'de')).toBe('Fr–Sa (So ?)');
		expect(daysText(d('no', 'maybe', 'maybe'), all, 'de')).toBe('Sa–So ?');
	});
});
