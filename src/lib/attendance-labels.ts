/** Display helpers for per-day answers (docs/konzept.md 4.8) – shared by pages, mails and CSV. */
import type { DayAnswer, DayAnswers } from './attendance.js';
import { getLocale } from './paraglide/runtime.js';

const SYMBOL: Record<DayAnswer, string> = { yes: '✓', maybe: '?', no: '✗' };

export const dayAnswerSymbol = (a: DayAnswer) => SYMBOL[a];

/** "2026-12-11" → "Fr., 11.12." (weekday and date – the day is a calendar day, no time zone) */
export function dayLabel(day: string, locale = getLocale()): string {
	return new Intl.DateTimeFormat(locale, {
		weekday: 'short',
		day: 'numeric',
		month: 'numeric',
		timeZone: 'UTC'
	}).format(new Date(`${day}T00:00:00Z`));
}

/** Only the weekday: "Fr." – for compact rows */
export function weekday(day: string, locale = getLocale()): string {
	return new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(
		new Date(`${day}T00:00:00Z`)
	);
}

/** Weekdays repeat after a week – longer events need the date. */
export const shortDay = (day: string, all: string[], locale = getLocale()) =>
	all.length > 7 ? dayLabel(day, locale) : weekday(day, locale);

/** "Fr. ✓ · Sa. ✓ · So. ?" */
export function daysLine(days: DayAnswers, locale = getLocale()): string {
	const all = Object.keys(days).sort();
	return all.map((d) => `${shortDay(d, all, locale)} ${SYMBOL[days[d]]}`).join(' · ');
}
