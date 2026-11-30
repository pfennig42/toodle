import { createHash, randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { expect, type BrowserContext, type Page } from '@playwright/test';

const DB_PATH = 'e2e/.tmp/test.db';
const BASE = 'http://localhost:4317';

/** Creates an onboarded user with a session directly in the test database and logs the context in. */
export async function loginAs(context: BrowserContext, name: string, onboarded = true) {
	const db = new Database(DB_PATH);
	const userId = randomUUID();
	const email = `${name.toLowerCase().replace(/\W+/g, '.')}.${randomBytes(3).toString('hex')}@example.org`;
	const now = Math.floor(Date.now() / 1000);
	db.prepare(
		'insert into user (id, email, name, onboarded_at, email_verified_at, created_at) values (?, ?, ?, ?, ?, ?)'
	).run(userId, email, onboarded ? name : null, onboarded ? now : null, now, now);
	const token = randomBytes(32).toString('base64url');
	const id = createHash('sha256').update(token).digest('hex');
	db.prepare('insert into session (id, user_id, expires_at) values (?, ?, ?)').run(
		id,
		userId,
		now + 86400
	);
	db.close();
	await context.addCookies([
		{ name: 'toodle-session', value: token, url: BASE, httpOnly: true, sameSite: 'Lax' }
	]);
	return { userId, email };
}

const GEO_FIXTURES = [
	{
		match: /tal/i,
		name: 'Talhausen Bf',
		address: 'Talhausen Bf, Bahnhofstr. 2, 57010 Talhausen, Deutschland',
		area: 'Talhausen',
		lat: 50.95,
		lon: 8.2
	},
	{
		match: /bahnhof|bf/i,
		name: 'Waldheim Bahnhof',
		address: 'Waldheim Bahnhof, Bahnhofstr. 1, 57000 Waldheim, Deutschland',
		area: 'Waldheim',
		lat: 50.91,
		lon: 8.11
	},
	{
		match: /.*/,
		name: 'Jugendhof Waldheim',
		address: 'Jugendhof Waldheim, Am Wald 3, 57000 Waldheim, Deutschland',
		area: 'Waldheim',
		lat: 50.9,
		lon: 8.1
	}
];

/** Geocoding is mocked so tests don't depend on the public Photon service. */
export async function mockGeocoder(page: Page) {
	await page.route('**/api/geocode?**', (route) => {
		const q = new URL(route.request().url()).searchParams.get('q') ?? '';
		const hit = GEO_FIXTURES.find((f) => f.match.test(q))!;
		const { name, address, area, lat, lon } = hit;
		// all fixtures are named places (stations, venues) – their names may be shown to others
		return route.fulfill({ json: [{ name, address, area, lat, lon, shareName: true }] });
	});
}

/** Adds a saved place to a user (like the onboarding would). */
export function addPlace(userId: string, label: string, area: string, lat: number, lon: number) {
	const db = new Database(DB_PATH);
	db.prepare(
		'insert into place (id, user_id, label, address, area, lat, lon, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)'
	).run(
		randomUUID(),
		userId,
		label,
		`${label}straße 1, ${area}`,
		area,
		lat,
		lon,
		Math.floor(Date.now() / 1000)
	);
	db.close();
}

type FieldSpec = { type: string; label: string; required?: boolean; config?: object };

/** Creates a published event owned by `ownerId` directly in the database. Returns its slug. */
export function createEvent(
	ownerId: string,
	opts: {
		title: string;
		fields: FieldSpec[];
		capacity?: number | null;
		rideVisibility?: 'public' | 'matched' | 'internal';
		deadlinePassed?: boolean;
		startsInDays?: number;
		attendeeVisibility?: 'off' | 'participants' | 'public';
	}
) {
	const db = new Database(DB_PATH);
	const id = randomUUID();
	const slug = randomBytes(5).toString('hex');
	const now = Math.floor(Date.now() / 1000);
	const day = 86400;
	db.prepare(
		`insert into event (id, slug, title, description, location_name, location_address, location_area, lat, lon,
		 starts_at, ends_at, timezone, registration_deadline, registration_closed, capacity, contact_email, ride_visibility, attendee_visibility, status, created_by, created_at, updated_at)
		 values (?, ?, ?, '', 'Jugendhof Waldheim', 'Am Wald 3, 57000 Waldheim', 'Waldheim', 50.9, 8.1,
		 ?, ?, 'Europe/Berlin', ?, 0, ?, 'orga@example.org', ?, ?, 'published', ?, ?, ?)`
	).run(
		id,
		slug,
		opts.title,
		now + (opts.startsInDays ?? 20) * day,
		now + ((opts.startsInDays ?? 20) + 2) * day,
		opts.deadlinePassed ? now - day : null,
		opts.capacity ?? null,
		opts.rideVisibility ?? 'public',
		opts.attendeeVisibility ?? 'off',
		ownerId,
		now,
		now
	);
	db.prepare('insert into event_organizer (event_id, user_id, created_at) values (?, ?, ?)').run(
		id,
		ownerId,
		now
	);
	opts.fields.forEach((f, i) =>
		db
			.prepare(
				'insert into form_field (id, event_id, position, type, label, help, required, config) values (?, ?, ?, ?, ?, ?, ?, ?)'
			)
			.run(
				randomUUID(),
				id,
				i,
				f.type,
				f.label,
				'',
				f.required ? 1 : 0,
				JSON.stringify(f.config ?? {})
			)
	);
	db.close();
	return slug;
}

/** Sets the registration deadline of an event into the past. */
export function passDeadline(slug: string) {
	const db = new Database(DB_PATH);
	db.prepare('update event set registration_deadline = ? where slug = ?').run(
		Math.floor(Date.now() / 1000) - 60,
		slug
	);
	db.close();
}

/** "YYYY-MM-DDTHH:mm" n days from now at the given hour (for datetime-local inputs). */
export function localDateTime(daysFromNow: number, hour: number) {
	const d = new Date();
	d.setDate(d.getDate() + daysFromNow);
	d.setHours(hour, 0, 0, 0);
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

/** Picks a date range ("YYYY-MM-DD") in the event form's range calendar – like a person would. */
export async function pickDates(page: Page, start: string, end: string) {
	await page.getByRole('button', { name: /^Zeitraum/ }).click();
	const calendar = page.getByRole('dialog', { name: 'Zeitraum' });
	for (const date of [start, end]) {
		for (let i = 0; i < 24 && !(await calendar.locator(`[data-date="${date}"]`).count()); i++) {
			const back =
				date < (await calendar.locator('[data-date]').first().getAttribute('data-date'))!;
			await calendar
				.getByRole('button', { name: back ? 'Vorheriger Monat' : 'Nächster Monat' })
				.click();
		}
		await calendar.locator(`[data-date="${date}"]`).click();
	}
	await expect(calendar).toBeHidden();
}

/** Waits until the app is interactive (set in the root layout's onMount). */
export async function ready(page: Page) {
	await page.waitForSelector('html[data-hydrated]');
}

type LegSpec = {
	mode: 'car' | 'transit' | 'seeking' | 'undecided';
	area?: string;
	lat?: number;
	lon?: number;
	carStatus?: 'offering' | 'full' | 'not_offering';
	pickups?: { label: string; area: string; lat: number; lon: number }[];
};

/** Registers a user for an event directly in the database (travel legs, contacts, answers by field label). */
export function registerDirect(
	slug: string,
	userId: string,
	legs: Partial<Record<'to' | 'from', LegSpec>>,
	contact?: { kind: string; value: string },
	answers: Record<string, unknown> = {}
) {
	const db = new Database(DB_PATH);
	const now = Math.floor(Date.now() / 1000);
	const ev = db.prepare('select id from event where slug = ?').get(slug) as { id: string };
	const regId = randomUUID();
	db.prepare(
		"insert into registration (id, event_id, user_id, status, comment, created_at, updated_at) values (?, ?, ?, 'active', '', ?, ?)"
	).run(regId, ev.id, userId, now, now);
	for (const [direction, leg] of Object.entries(legs)) {
		const legId = randomUUID();
		db.prepare(
			`insert into travel_leg (id, registration_id, direction, time, mode, place_label, place_address, place_area, lat, lon, car_status, car_note)
			 values (?, ?, ?, null, ?, ?, ?, ?, ?, ?, ?, '')`
		).run(
			legId,
			regId,
			direction,
			leg.mode,
			leg.area ? 'Zuhause' : null,
			leg.area ? `Geheimstraße 1, ${leg.area}` : null,
			leg.area ?? null,
			leg.lat ?? null,
			leg.lon ?? null,
			leg.mode === 'car' ? (leg.carStatus ?? 'offering') : null
		);
		(leg.pickups ?? []).forEach((p, i) =>
			db
				.prepare(
					'insert into pickup_option (id, leg_id, position, label, area, lat, lon, time) values (?, ?, ?, ?, ?, ?, ?, null)'
				)
				.run(randomUUID(), legId, i, p.label, p.area, p.lat, p.lon)
		);
	}
	for (const [label, value] of Object.entries(answers)) {
		const field = db
			.prepare('select id from form_field where event_id = ? and label = ?')
			.get(ev.id, label) as { id: string };
		db.prepare('insert into answer (registration_id, field_id, value) values (?, ?, ?)').run(
			regId,
			field.id,
			JSON.stringify(value)
		);
	}
	if (contact) {
		db.prepare(
			'insert into contact (id, user_id, kind, value, created_at) values (?, ?, ?, ?, ?)'
		).run(randomUUID(), userId, contact.kind, contact.value, now);
	}
	db.close();
	return regId;
}

export function eventIdOf(slug: string): string {
	const db = new Database(DB_PATH);
	const row = db.prepare('select id from event where slug = ?').get(slug) as { id: string };
	db.close();
	return row.id;
}

/** Makes a registration look older (reminders skip fresh registrations). */
export function ageRegistration(registrationId: string, days: number) {
	const db = new Database(DB_PATH);
	const t = Math.floor(Date.now() / 1000) - days * 86400;
	db.prepare('update registration set created_at = ?, updated_at = ? where id = ?').run(
		t,
		t,
		registrationId
	);
	db.close();
}

/** The user row for an e-mail address (guest accounts are created by the app itself). */
export function userByEmail(email: string) {
	const db = new Database(DB_PATH);
	const row = db
		.prepare('select id, name, email_verified_at, password_hash from user where email = ?')
		.get(email) as
		| { id: string; name: string; email_verified_at: number | null; password_hash: string | null }
		| undefined;
	db.close();
	return row;
}

/** Number of active registrations of a user for an event. */
export function activeRegistrations(userId: string, slug: string): number {
	const db = new Database(DB_PATH);
	const row = db
		.prepare(
			`select count(*) as n from registration r join event e on e.id = r.event_id
			 where r.user_id = ? and e.slug = ? and r.status = 'active'`
		)
		.get(userId, slug) as { n: number };
	db.close();
	return row.n;
}

export type SentMail = { to: string; replyTo?: string; subject: string; text: string };

/** All mails the server has "sent" so far (see MAIL_OUTBOX in playwright.config.ts). */
export function outbox(to?: string): SentMail[] {
	let raw: string;
	try {
		raw = readFileSync('e2e/.tmp/outbox.jsonl', 'utf-8');
	} catch {
		return [];
	}
	return raw
		.split('\n')
		.filter(Boolean)
		.map((l) => JSON.parse(l) as SentMail)
		.filter((m) => !to || m.to === to);
}

export type SentPush = { userId: string; title: string; body: string; url: string };

/** Push messages the server has "sent" (see PUSH_OUTBOX in playwright.config.ts). */
export function pushOutbox(userId?: string): SentPush[] {
	let raw: string;
	try {
		raw = readFileSync('e2e/.tmp/push.jsonl', 'utf-8');
	} catch {
		return [];
	}
	return raw
		.split('\n')
		.filter(Boolean)
		.map((l) => JSON.parse(l) as SentPush)
		.filter((p) => !userId || p.userId === userId);
}

/** Gives a user a password (same format as src/lib/server/auth/crypto.ts). */
export function setPassword(userId: string, password: string) {
	const salt = randomBytes(16);
	const key = scryptSync(password.normalize('NFKC'), salt, 64, {
		N: 2 ** 15,
		r: 8,
		p: 1,
		maxmem: 64 * 1024 * 1024
	});
	const hash = [
		'scrypt',
		2 ** 15,
		8,
		1,
		salt.toString('base64url'),
		key.toString('base64url')
	].join('$');
	const db = new Database(DB_PATH);
	db.prepare('update user set password_hash = ? where id = ?').run(hash, userId);
	db.close();
}

export function slugOf(eventId: string): string {
	const db = new Database(DB_PATH);
	const row = db.prepare('select slug from event where id = ?').get(eventId) as { slug: string };
	db.close();
	return row.slug;
}

/**
 * A login mail as if it had been sent: token and code stored like the server does, no mail
 * (keeps the test run under the mail limit per network). Returns the raw link token.
 */
export function createLogin(email: string, code: string): string {
	const db = new Database(DB_PATH);
	const token = randomBytes(32).toString('base64url');
	const hash = (s: string) => createHash('sha256').update(s).digest('hex');
	const now = Math.floor(Date.now() / 1000);
	db.prepare(
		'insert into login_token (id, email, next, expires_at, code_hash, code_attempts, created_at) values (?, ?, null, ?, ?, 0, ?)'
	).run(hash(token), email, now + 900, hash(`${email}:${code}`), now);
	db.close();
	return token;
}

/**
 * Answers in the grid on the event page (one entry per event day: ✓ dabei · ? noch unklar ·
 * ✗ nicht da) and continues to the fitting form.
 */
export async function answerGrid(page: Page, answers: ('dabei' | 'noch unklar' | 'nicht da')[]) {
	for (const [i, a] of answers.entries())
		await page
			.getByRole('radio', { name: new RegExp(`: ${a}$`) })
			.nth(i)
			.check();
	await page.getByRole('button', { name: 'Weiter', exact: true }).click();
	await ready(page);
}

/**
 * „Leider doch nicht“ for a registration: „Ändern“, every day on ✗, save
 * (docs/konzept.md 4.8 – the day rows in the form say it).
 */
export async function declineViaChange(page: Page, comment?: string) {
	await page.getByRole('button', { name: 'Ändern', exact: true }).click();
	const no = page.getByRole('radio', { name: /: nicht da$/ });
	await expect(no.first()).toBeVisible();
	for (let i = 0; i < (await no.count()); i++) await no.nth(i).check();
	if (comment) await page.getByLabel(/Kommentar/).fill(comment);
	await page.getByRole('button', { name: 'Änderungen speichern' }).click();
}
