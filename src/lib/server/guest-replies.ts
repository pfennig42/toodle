/**
 * „Klär ich noch“ / „leider nicht“ with only a name (docs/konzept.md 4.8): no account, no
 * e-mail. The device keeps a cookie with a random token – only it (or the organizers) can
 * change the answer later.
 */
import type { Cookies } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import { dev } from '$app/env';
import type { DayAnswers } from '../attendance.js';
import { generateToken, hashToken } from './auth/crypto.js';
import { db } from './db/index.js';
import { guestReply, type GuestReply } from './db/schema.js';

const cookieName = (eventId: string) => `toodle-reply-${eventId}`;
const YEAR = 365 * 24 * 60 * 60;

/** The answer this device gave for the event, if any. */
export function guestReplyFromCookie(eventId: string, cookies: Cookies): GuestReply | null {
	const token = cookies.get(cookieName(eventId));
	if (!token) return null;
	return (
		db
			.select()
			.from(guestReply)
			.where(and(eq(guestReply.eventId, eventId), eq(guestReply.tokenHash, hashToken(token))))
			.get() ?? null
	);
}

/** Creates the answer for this device – or updates the one it already gave. */
export function saveGuestReply(
	cookies: Cookies,
	input: {
		eventId: string;
		name: string;
		status: 'maybe' | 'declined';
		days: DayAnswers | null;
		comment: string;
		showInList?: boolean;
	}
) {
	const existing = guestReplyFromCookie(input.eventId, cookies);
	const values = {
		name: input.name,
		status: input.status,
		days: input.days,
		comment: input.comment,
		...(input.showInList === undefined ? {} : { showInList: input.showInList }),
		updatedAt: new Date()
	};
	if (existing) {
		db.update(guestReply).set(values).where(eq(guestReply.id, existing.id)).run();
		return;
	}
	const token = generateToken();
	db.insert(guestReply)
		.values({ eventId: input.eventId, tokenHash: hashToken(token), ...values })
		.run();
	cookies.set(cookieName(input.eventId), token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		maxAge: YEAR
	});
}

/** The person registered properly after all: the name-only answer goes. */
export function dropGuestReply(eventId: string, cookies: Cookies) {
	const existing = guestReplyFromCookie(eventId, cookies);
	if (existing) db.delete(guestReply).where(eq(guestReply.id, existing.id)).run();
	cookies.delete(cookieName(eventId), { path: '/' });
}

export function listGuestReplies(eventId: string): GuestReply[] {
	return db
		.select()
		.from(guestReply)
		.where(eq(guestReply.eventId, eventId))
		.orderBy(asc(guestReply.createdAt))
		.all();
}

/** Organizers remove a name-only answer. */
export function deleteGuestReply(eventId: string, id: string): boolean {
	return (
		db
			.delete(guestReply)
			.where(and(eq(guestReply.id, id), eq(guestReply.eventId, eventId)))
			.run().changes > 0
	);
}
