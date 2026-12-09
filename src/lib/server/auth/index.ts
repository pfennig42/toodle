import type { Cookies } from '@sveltejs/kit';
import { and, desc, eq, gt, isNull, lt, or } from 'drizzle-orm';
import { randomInt, timingSafeEqual } from 'node:crypto';
import { dev } from '$app/env';
import { db } from '../db/index.js';
import { loginToken, session, user, type LoginToken, type User } from '../db/schema.js';
import { generateToken, hashToken } from './crypto.js';

export const SESSION_COOKIE = 'toodle-session';
const SESSION_DAYS = 60;
const RENEW_BELOW_DAYS = 30;
const LOGIN_TOKEN_MINUTES = 15;
/** Wrong codes per mail before the code stops working (the link still does) */
export const MAX_CODE_ATTEMPTS = 5;
const DAY = 24 * 60 * 60 * 1000;

export type SessionUser = Pick<User, 'id' | 'email' | 'name' | 'locale' | 'onboardedAt'> & {
	hasPassword: boolean;
	/** Proved the address via magic link – silent guest accounts haven't (docs/konzept.md 5) */
	emailVerified: boolean;
};

export function createSession(userId: string, cookies: Cookies) {
	const token = generateToken();
	const expiresAt = new Date(Date.now() + SESSION_DAYS * DAY);
	db.insert(session)
		.values({ id: hashToken(token), userId, expiresAt })
		.run();
	setSessionCookie(cookies, token, expiresAt);
}

function setSessionCookie(cookies: Cookies, token: string, expiresAt: Date) {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		expires: expiresAt
	});
}

export function validateSession(cookies: Cookies): SessionUser | null {
	const token = cookies.get(SESSION_COOKIE);
	if (!token) return null;
	const id = hashToken(token);
	const row = db
		.select({ session, user })
		.from(session)
		.innerJoin(user, eq(session.userId, user.id))
		.where(eq(session.id, id))
		.get();
	const now = Date.now();
	if (!row || row.session.expiresAt.getTime() <= now) {
		if (row) db.delete(session).where(eq(session.id, id)).run();
		cookies.delete(SESSION_COOKIE, { path: '/' });
		return null;
	}
	if (row.session.expiresAt.getTime() - now < RENEW_BELOW_DAYS * DAY) {
		const expiresAt = new Date(now + SESSION_DAYS * DAY);
		db.update(session).set({ expiresAt }).where(eq(session.id, id)).run();
		setSessionCookie(cookies, token, expiresAt);
	}
	const { id: userId, email, name, locale, onboardedAt, passwordHash, emailVerifiedAt } = row.user;
	return {
		id: userId,
		email,
		name,
		locale,
		onboardedAt,
		hasPassword: passwordHash !== null,
		emailVerified: emailVerifiedAt !== null
	};
}

export function destroySession(cookies: Cookies) {
	const token = cookies.get(SESSION_COOKIE);
	if (token)
		db.delete(session)
			.where(eq(session.id, hashToken(token)))
			.run();
	cookies.delete(SESSION_COOKIE, { path: '/' });
}

/** Log out everywhere else, e.g. after a password change. */
export function destroyOtherSessions(userId: string, cookies: Cookies) {
	const token = cookies.get(SESSION_COOKIE);
	const keep = token ? hashToken(token) : '';
	for (const s of db.select().from(session).where(eq(session.userId, userId)).all()) {
		if (s.id !== keep) db.delete(session).where(eq(session.id, s.id)).run();
	}
}

/** The code is bound to the address – the same digits for another address are worthless. */
const codeHash = (email: string, code: string) => hashToken(`${email}:${code}`);

/**
 * Creates a single-use login: a magic-link token and a 6-digit code for the same mail (typed in
 * the tab where the login started – the link often opens in another browser). Returns both raw.
 */
export function createLoginToken(
	email: string,
	next: string | null
): { token: string; code: string } {
	const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
	const token = insertLoginToken(
		email,
		next,
		codeHash(email, code),
		LOGIN_TOKEN_MINUTES * 60 * 1000
	);
	return { token, code };
}

/**
 * A magic link for a reminder mail: the button logs the recipient in and lands on `next` – on
 * every click, until `expiresAt` (the end of the event). People click reminders again just before
 * the event, maybe on another device; asking them to log in again there would be odd.
 */
export function createMailLoginToken(email: string, next: string, expiresAt: Date): string {
	return insertLoginToken(email, next, null, expiresAt.getTime() - Date.now(), true);
}

function insertLoginToken(
	email: string,
	next: string | null,
	code: string | null,
	ms: number,
	reusable = false
) {
	const token = generateToken();
	db.delete(loginToken).where(lt(loginToken.expiresAt, new Date())).run();
	db.insert(loginToken)
		.values({
			id: hashToken(token),
			email,
			next,
			codeHash: code,
			reusable,
			expiresAt: new Date(Date.now() + ms)
		})
		.run();
	return token;
}

function findUsableToken(token: string) {
	return db
		.select()
		.from(loginToken)
		.where(
			and(
				eq(loginToken.id, hashToken(token)),
				or(isNull(loginToken.usedAt), eq(loginToken.reusable, true)),
				gt(loginToken.expiresAt, new Date())
			)
		)
		.get();
}

export function isLoginTokenUsable(token: string): boolean {
	return findUsableToken(token) !== undefined;
}

/** Who a token was for and where it leads – also once used or expired (to forward the owner). */
export function loginTokenTarget(token: string): { email: string; next: string | null } | null {
	const row = db
		.select({ email: loginToken.email, next: loginToken.next })
		.from(loginToken)
		.where(eq(loginToken.id, hashToken(token)))
		.get();
	return row ?? null;
}

type LoginResult = { user: User; next: string | null } | null;

/** Consumes the token and returns the (possibly newly created) user plus redirect target. */
export function consumeLoginToken(token: string): LoginResult {
	return db.transaction((tx) => {
		const row = findUsableToken(token);
		return row ? useLogin(tx, row) : null;
	});
}

/**
 * Logs in with the code from the mail. Wrong codes count against every open login of the
 * address; after MAX_CODE_ATTEMPTS a code is dead (the link in the same mail still works).
 */
export function consumeLoginCode(email: string, code: string): LoginResult {
	return db.transaction((tx) => {
		const open = tx
			.select()
			.from(loginToken)
			.where(
				and(
					eq(loginToken.email, email),
					isNull(loginToken.usedAt),
					gt(loginToken.expiresAt, new Date())
				)
			)
			.orderBy(desc(loginToken.createdAt))
			.all()
			.filter((r) => r.codeHash && r.codeAttempts < MAX_CODE_ATTEMPTS);
		const wanted = Buffer.from(codeHash(email, code));
		const row = open.find((r) => timingSafeEqual(Buffer.from(r.codeHash!), wanted));
		if (row) return useLogin(tx, row);
		for (const r of open)
			tx.update(loginToken)
				.set({ codeAttempts: r.codeAttempts + 1 })
				.where(eq(loginToken.id, r.id))
				.run();
		return null;
	});
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function useLogin(tx: Tx, row: LoginToken): LoginResult {
	tx.update(loginToken).set({ usedAt: new Date() }).where(eq(loginToken.id, row.id)).run();
	const now = new Date();
	let account = tx.select().from(user).where(eq(user.email, row.email)).get();
	if (!account) {
		account = tx.insert(user).values({ email: row.email, emailVerifiedAt: now }).returning().get();
	} else if (!account.emailVerifiedAt) {
		// A silent guest account (docs/konzept.md 5): anyone could have typed this address. Now
		// that the owner proved it, whoever created it loses access – sessions and any password
		// set before go; registrations and profile stay.
		tx.delete(session).where(eq(session.userId, account.id)).run();
		account = tx
			.update(user)
			.set({ emailVerifiedAt: now, passwordHash: null })
			.where(eq(user.id, account.id))
			.returning()
			.get();
	}
	return { user: account, next: row.next };
}

/** Where to go after login: onboarding first, then the requested page. */
export function afterLoginTarget(account: Pick<User, 'onboardedAt'>, next: string | null) {
	if (!account.onboardedAt)
		return next ? `/onboarding?next=${encodeURIComponent(next)}` : '/onboarding';
	return next ?? '/';
}
