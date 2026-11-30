/**
 * The three-way answer – dabei · klär ich noch · leider nicht – and, for events over several
 * days, the same per day (docs/konzept.md 4.8). Shared by the form and the server.
 */

export const DAY_ANSWERS = ['yes', 'maybe', 'no'] as const;
export type DayAnswer = (typeof DAY_ANSWERS)[number];
/** Per event day ("2026-12-11") */
export type DayAnswers = Record<string, DayAnswer>;
/** The answer as a whole – the same three values */
export type Reply = DayAnswer;

export const isReply = (v: unknown): v is Reply => DAY_ANSWERS.includes(v as Reply);

/** At least one ✓ → yes; otherwise at least one ? → maybe; all ✗ → no. */
export function replyOf(days: DayAnswers): Reply {
	const values = Object.values(days);
	if (values.includes('yes')) return 'yes';
	if (values.includes('maybe')) return 'maybe';
	return 'no';
}

/** Every day the same answer */
export const allDays = (days: string[], answer: DayAnswer): DayAnswers =>
	Object.fromEntries(days.map((d) => [d, answer]));

/**
 * Reads `day_<date>` inputs for the event's days. Only `allowed` answers count; anything else
 * (or a missing day) makes it invalid.
 */
export function parseDays(
	form: FormData,
	days: string[],
	allowed: readonly DayAnswer[]
): DayAnswers | null {
	const out: DayAnswers = {};
	for (const day of days) {
		const v = form.get(`day_${day}`);
		if (!allowed.includes(v as DayAnswer)) return null;
		out[day] = v as DayAnswer;
	}
	return out;
}

/**
 * After the registration deadline people may only answer less: a day once answered ✗ stays ✗.
 * (✓ → ? → ✗ is fine, and so is ? → ✓ for people who are there anyway.) Without earlier
 * per-day answers there's nothing to compare.
 */
export function onlyLess(before: DayAnswers | null | undefined, after: DayAnswers): boolean {
	if (!before) return true;
	return Object.entries(after).every(([day, a]) => before[day] !== 'no' || a === 'no');
}

/** First and last day someone is (maybe) there – presets the days of arrival and departure. */
export function attendingSpan(days: DayAnswers): { first: string; last: string } | null {
	const there = Object.keys(days)
		.filter((d) => days[d] !== 'no')
		.sort();
	return there.length ? { first: there[0], last: there[there.length - 1] } : null;
}

/** Earlier answers for exactly these days – or null when they don't fit (event moved, single day). */
export function daysFor(stored: DayAnswers | null | undefined, days: string[]): DayAnswers | null {
	if (!stored || days.length < 2) return null;
	return days.every((d) => isReply(stored[d]))
		? Object.fromEntries(days.map((d) => [d, stored[d]]))
		: null;
}
