import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { user } from '#lib/server/db/schema.js';
import {
	afterLoginTarget,
	consumeLoginCode,
	createSession,
	destroySession
} from '#lib/server/auth/index.js';
import { sendLoginLink } from '#lib/server/auth/login-link.js';
import { DUMMY_HASH, verifyPassword } from '#lib/server/auth/crypto.js';
import { createRateLimiter } from '#lib/server/auth/rate-limit.js';
import { normalizeEmail, safeNext } from '#lib/server/auth/validation.js';
import { getEventBySlug, registrationState } from '#lib/server/events.js';
import type { Actions, PageServerLoad } from './$types';

const QUARTER_HOUR = 15 * 60 * 1000;
const linkPerEmail = createRateLimiter(3, QUARTER_HOUR);
const linkPerIp = createRateLimiter(10, QUARTER_HOUR);
const passwordPerEmail = createRateLimiter(10, QUARTER_HOUR);
const passwordPerIp = createRateLimiter(30, QUARTER_HOUR);
/** Step 1 tells whether an account has a password – limit how fast that can be probed. */
const lookupPerIp = createRateLimiter(30, QUARTER_HOUR);
/** Codes are short – on top of the per-code limit, few tries per network. */
const codePerIp = createRateLimiter(20, QUARTER_HOUR);

export const load: PageServerLoad = ({ locals, url }) => {
	const next = safeNext(url.searchParams.get('next'));
	if (locals.user) redirect(303, next ?? '/');
	return { next, event: invitingEvent(next) };
};

/**
 * Coming from an event's page: welcome people to it and offer to go on without an account
 * (docs/konzept.md 5). Only for events open for registration.
 */
function invitingEvent(next: string | null) {
	const slug = next?.match(/^\/e\/([^/?#]+)/)?.[1];
	const e = slug ? getEventBySlug(slug) : null;
	if (!e || registrationState(e) !== 'open') return null;
	return { title: e.title, slug: e.slug };
}

export const actions: Actions = {
	/**
	 * Step 1: only the email. Accounts with a password continue with the password step;
	 * everyone else (no password, or new) gets a login link right away. New and
	 * password-less accounts look the same, so this doesn't reveal who has an account.
	 */
	email: async ({ request, url, getClientAddress }) => {
		const form = await request.formData();
		const email = normalizeEmail(form.get('email'));
		const next = safeNext(form.get('next'));
		if (!email)
			return fail(400, { email: String(form.get('email') ?? ''), next, error: 'email' as const });
		if (!lookupPerIp.take(getClientAddress()))
			return fail(429, { email, next, error: 'rate' as const });

		const account = db
			.select({ passwordHash: user.passwordHash })
			.from(user)
			.where(eq(user.email, email))
			.get();
		if (account?.passwordHash) return { step: 'password' as const, email, next };
		return sendLink(email, next, url.origin, getClientAddress());
	},

	/** Step 2 for accounts with a password. */
	password: async ({ request, cookies, url, getClientAddress }) => {
		const form = await request.formData();
		const email = normalizeEmail(form.get('email'));
		const password = form.get('password');
		const next = safeNext(form.get('next'));
		if (!email)
			return fail(400, { email: String(form.get('email') ?? ''), next, error: 'email' as const });

		// Empty password → fall back to the magic link
		if (typeof password !== 'string' || password === '') {
			return sendLink(email, next, url.origin, getClientAddress());
		}

		if (!passwordPerEmail.take(email) || !passwordPerIp.take(getClientAddress())) {
			return fail(429, { step: 'password' as const, email, next, error: 'rate' as const });
		}
		const account = db.select().from(user).where(eq(user.email, email)).get();
		const ok = await verifyPassword(password, account?.passwordHash ?? DUMMY_HASH);
		if (!account?.passwordHash || !ok)
			return fail(400, { step: 'password' as const, email, next, error: 'credentials' as const });

		createSession(account.id, cookies);
		redirect(303, afterLoginTarget(account, next));
	},

	/**
	 * The code from the login mail, typed where the login started (docs/konzept.md 5) – the link
	 * in the mail often opens in another browser. Stays on the "check your inbox" step on errors.
	 */
	code: async ({ request, cookies, getClientAddress }) => {
		const form = await request.formData();
		const email = normalizeEmail(form.get('email'));
		const next = safeNext(form.get('next'));
		if (!email) return fail(400, { email: '', next, error: 'email' as const });
		const code = String(form.get('code') ?? '').replace(/\D/g, '');
		if (!codePerIp.take(getClientAddress()))
			return fail(429, { sent: email, next, error: 'rate' as const });
		const result = code.length === 6 ? consumeLoginCode(email, code) : null;
		if (!result) return fail(400, { sent: email, next, error: 'code' as const });
		destroySession(cookies);
		createSession(result.user.id, cookies);
		// one-time "you're logged in" banner, as after the link (onboarding greets on its own)
		if (result.user.onboardedAt) cookies.set('toodle-flash', 'login', { path: '/', maxAge: 60 });
		redirect(303, afterLoginTarget(result.user, result.next));
	},

	/** "Send me a link instead" (also the way out of a forgotten password). */
	link: async ({ request, url, getClientAddress }) => {
		const form = await request.formData();
		const email = normalizeEmail(form.get('email'));
		const next = safeNext(form.get('next'));
		if (!email)
			return fail(400, { email: String(form.get('email') ?? ''), next, error: 'email' as const });
		return sendLink(email, next, url.origin, getClientAddress());
	}
};

async function sendLink(email: string, next: string | null, origin: string, ip: string) {
	if (!linkPerEmail.take(email) || !linkPerIp.take(ip)) {
		return fail(429, { email, next, error: 'rate' as const });
	}
	try {
		await sendLoginLink(email, next, origin);
	} catch (err) {
		console.error('[login] could not send mail', err);
		return fail(500, { email, next, error: 'mail' as const });
	}
	return { sent: email, next };
}
