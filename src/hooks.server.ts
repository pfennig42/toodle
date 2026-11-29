import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { redirect } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { ORIGIN } from '$app/env/private';
import { eq } from 'drizzle-orm';
import { getTextDirection } from '#lib/paraglide/runtime.js';
import { paraglideMiddleware } from '#lib/paraglide/server.js';
import { db, runMigrations } from '#lib/server/db/index.js';
import { user } from '#lib/server/db/schema.js';
import { validateSession } from '#lib/server/auth/index.js';
import { startNotificationJob } from '#lib/server/notifications.js';
import { startRetentionJob } from '#lib/server/retention-job.js';
import { backupNow, startBackupJob } from '#lib/server/backup-job.js';
import { parseTheme, THEME_COOKIE } from '#lib/theme/index.js';
import { isCsrfForbidden } from '#lib/server/csrf.js';

export const init: ServerInit = async () => {
	if (!import.meta.env.DEV && /^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(ORIGIN)) {
		console.warn(
			`[config] ORIGIN is ${ORIGIN} – behind a public domain every form will be refused (403). ` +
				'Set ORIGIN to the public URL, e.g. https://toodle.lu.'
		);
	}
	// before the migrations: an update that goes wrong can be undone
	await backupNow('before start');
	runMigrations();
	startNotificationJob();
	startRetentionJob();
	startBackupJob();
};

const handleParaglide: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request, locale }) => {
		event.locals.locale = locale;
		return resolve(
			{ ...event, request },
			{
				transformPageChunk: ({ html }) =>
					html
						.replace('%paraglide.lang%', locale)
						.replace('%paraglide.dir%', getTextDirection(locale))
			}
		);
	});

/** Renders the chosen theme into <html data-theme> so there is no flash on load. */
const handleTheme: Handle = ({ event, resolve }) => {
	const theme = parseTheme(event.cookies.get(THEME_COOKIE));
	event.locals.theme = theme;
	return resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%toodle.theme%', theme)
	});
};

/** CSRF protection – see #lib/server/csrf.ts (SvelteKit's own check is switched off). */
const handleCsrf: Handle = ({ event, resolve }) => {
	if (isCsrfForbidden(event.request, event.url)) {
		const message = `Cross-site ${event.request.method} form submissions are forbidden`;
		// logged so a wrong ORIGIN (every form refused) shows up in the container logs
		console.warn(
			`[csrf] refused ${event.request.method} ${event.url.pathname}: ` +
				`Origin ${event.request.headers.get('origin') ?? '(none)'}, expected ${event.url.origin}`
		);
		return event.request.headers.get('accept') === 'application/json'
			? Response.json({ message }, { status: 403 })
			: new Response(message, { status: 403 });
	}
	return resolve(event);
};

/** Pages that need a logged-in user. */
// The address search (/api/geocode) is open: guests register without an account.
const PROTECTED = ['/onboarding', '/profile', '/api/push', '/events', '/invite'];
/** Pages a not-yet-onboarded user may visit. */
const ONBOARDING_ALLOWED = [
	'/onboarding',
	'/logout',
	'/auth',
	'/api',
	'/healthz',
	'/unsubscribe',
	'/about',
	'/privacy',
	'/imprint'
];

const startsWithAny = (path: string, prefixes: string[]) =>
	prefixes.some((p) => path === p || path.startsWith(p + '/'));

const handleAuth: Handle = ({ event, resolve }) => {
	const current = validateSession(event.cookies);
	event.locals.user = current;
	const path = event.url.pathname;

	if (!current && startsWithAny(path, PROTECTED)) {
		if (path.startsWith('/api/')) return new Response('Unauthorized', { status: 401 });
		redirect(303, `/login?next=${encodeURIComponent(path + event.url.search)}`);
	}
	if (current && !current.onboardedAt && !startsWithAny(path, ONBOARDING_ALLOWED)) {
		redirect(303, `/onboarding?next=${encodeURIComponent(path + event.url.search)}`);
	}
	return resolve(event);
};

/** Remember the UI language on the account (used for mails sent later, e.g. notifications). */
const handleUserLocale: Handle = ({ event, resolve }) => {
	const current = event.locals.user;
	if (current && current.locale !== event.locals.locale) {
		db.update(user).set({ locale: event.locals.locale }).where(eq(user.id, current.id)).run();
	}
	return resolve(event);
};

/**
 * Security headers for every response (the CSP itself is configured in vite.config.ts).
 * Set here rather than in the reverse proxy, so every self-hosted instance has them.
 */
const SECURITY_HEADERS: Record<string, string> = {
	'x-content-type-options': 'nosniff',
	// no embedding in other sites (clickjacking) – older browsers; CSP frame-ancestors for the rest
	'x-frame-options': 'DENY',
	// links to messengers and maps don't learn which event page somebody came from
	'referrer-policy': 'same-origin',
	'cross-origin-opener-policy': 'same-origin',
	'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
};

const handleSecurityHeaders: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
		if (!response.headers.has(name)) response.headers.set(name, value);
	}
	if (event.url.protocol === 'https:' && !response.headers.has('strict-transport-security')) {
		response.headers.set('strict-transport-security', 'max-age=31536000');
	}
	return response;
};

export const handle: Handle = sequence(
	handleCsrf,
	handleSecurityHeaders,
	handleTheme,
	handleParaglide,
	handleAuth,
	handleUserLocale
);
