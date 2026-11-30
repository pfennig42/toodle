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

/**
 * The days someone is there, short: consecutive ✓ days as a range, „?“ days in brackets –
 * "Fr–So", "Fr, So", "Fr–Sa (So ?)". `all`: the event's days in order.
 */
export function daysText(days: DayAnswers, all: string[], locale = getLocale()): string {
	const label = (d: string) => shortDay(d, all, locale);
	const runs = (answer: DayAnswer) => {
		const out: string[] = [];
		let start: number | null = null;
		all.forEach((d, i) => {
			const hit = days[d] === answer;
			if (hit && start === null) start = i;
			if (start !== null && (!hit || i === all.length - 1)) {
				const end = hit ? i : i - 1;
				out.push(end > start ? `${label(all[start])}–${label(all[end])}` : label(all[start]));
				start = null;
			}
		});
		return out.join(', ');
	};
	const yes = runs('yes');
	const maybe = runs('maybe');
	if (!maybe) return yes;
	return yes ? `${yes} (${maybe} ?)` : `${maybe} ?`;
}

/** Every day ✓ */
export const allYes = (days: DayAnswers, all: string[]) => all.every((d) => days[d] === 'yes');
