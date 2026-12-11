import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { ready } from '../helpers';

/**
 * The demo video of the start page: the venue out in the green, and the question how everyone
 * gets there. Anne's festival, shown rather than typed: her own question, and the rides that
 * come with it. Lena's sign-up as a sketch over the map, which shrinks into her dot; everyone
 * else's flies in after it, and she finds a ride. Then the end card. Scenes fade into each
 * other; within a scene nothing jumps. Same people as /demo (src/lib/server/demo.ts).
 *
 * Not a test: it plays the app while Playwright records the page, and
 * marks how fast each part should run. `npm run video` records and cuts it (render.mjs), once
 * per language, light/dark and shape (VIDEO_LANG, VIDEO_THEME, VIDEO_SHAPE – see
 * playwright.video.config.ts). Light/dark comes from the browser; the overlays use the app's colours.
 */

const DB_PATH = 'e2e/.tmp/test.db';
const TZ = 'Europe/Berlin';
const BASE = 'http://localhost:4317';

// ---------------------------------------------------------------- language and shape

const LANG: 'en' | 'de' = process.env.VIDEO_LANG === 'de' ? 'de' : 'en';
const LANDSCAPE = process.env.VIDEO_SHAPE === 'landscape';

/** The app's own texts, so the film finds its buttons in either language. */
const MESSAGES = JSON.parse(readFileSync(`messages/${LANG}.json`, 'utf-8')) as Record<
	string,
	string
>;
function msg(key: string, vars: Record<string, string> = {}) {
	if (!(key in MESSAGES)) throw new Error(`no message ${key}`);
	return MESSAGES[key].replace(/\{(\w+)\}/g, (_, k: string) => vars[k]);
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A message as a pattern: `starts` – at the start, `ends` – at the end, `{x}` – any number. */
function pattern(key: string, at: 'starts' | 'ends' | 'within' = 'within') {
	const body = esc(MESSAGES[key]).replace(/\\\{\w+\\\}/g, '\\d+');
	return new RegExp(at === 'starts' ? `^${body}` : at === 'ends' ? `${body}$` : body);
}

/** What's written in the film – not part of the app. */
const COPY = {
	en: {
		hooks: ['Wedding in the countryside?', 'Summer camp?', 'Festival in a field?'],
		problem: 'How does everyone get there?',
		create: 'Create the event …',
		ask: 'Ask your own questions …',
		ask2: '… exactly the way you need them.',
		rides: 'Travel & rides come built in.',
		guests: 'Your guests sign up …',
		need: '… and say if they need a ride.',
		everyone: 'The ride map fills up.',
		legend: { car: 'Has seats', seeking: 'Needs a ride' },
		found: 'Ride found.',
		tagline: 'Event sign-up that gets everyone there.',
		also: 'For events in the middle of nowhere.',
		from: 'From',
		same: 'Same way back',
		card: 'Sign-up · Wine festival',
		title: 'Wine festival in Hambach',
		question: 'What do you eat?',
		meals: ['Vegetarian', 'Vegan', 'Anything'],
		modes: {
			car: 'Driving',
			seeking: 'Looking for a ride',
			flexible: 'Flexible',
			transit: 'Train or bus'
		}
	},
	de: {
		hooks: ['Hochzeit auf dem Land?', 'Zeltlager?', 'Festival auf der Wiese?'],
		problem: 'Wie kommen alle hin?',
		create: 'Veranstaltung anlegen …',
		ask: 'Stell deine eigenen Fragen …',
		ask2: '… genau so, wie du sie brauchst.',
		rides: 'Reise & Mitfahrten sind schon dabei.',
		guests: 'Deine Gäste melden sich an …',
		need: '… und sagen, ob sie mitfahren wollen.',
		everyone: 'Die Mitfahrkarte füllt sich.',
		legend: { car: 'Hat Plätze frei', seeking: 'Sucht Mitfahrt' },
		found: 'Mitfahrt gefunden.',
		tagline: 'Veranstaltungsanmeldung. Aber mit Ziel.',
		also: 'Falls das Event irgendwo im Nirgendwo ist.',
		from: 'Ab',
		same: 'Genauso zurück',
		card: 'Anmeldung · Weinfest',
		title: 'Weinfest in Hambach',
		question: 'Was isst du?',
		meals: ['Vegetarisch', 'Vegan', 'Alles'],
		modes: {
			car: 'Fährt',
			seeking: 'Sucht Mitfahrt',
			flexible: 'Flexibel',
			transit: 'Bahn oder Bus'
		}
	}
}[LANG];

// ---------------------------------------------------------------- the date: a Saturday ahead

/** UTC seconds of a local clock time in Berlin. */
function berlin(date: string, hhmm: string): number {
	const guess = Date.parse(`${date}T${hhmm}:00Z`);
	const shown = new Date(guess).toLocaleString('sv-SE', { timeZone: TZ }).replace(' ', 'T');
	const offset = Date.parse(`${shown}Z`) - guess;
	return Math.floor((guess - offset) / 1000);
}

/** Like the example: a Saturday about five weeks ahead. */
function saturday(): string {
	const d = new Date();
	d.setUTCDate(d.getUTCDate() + 35 + ((6 - d.getUTCDay() + 7) % 7));
	return d.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------- the people (as in /demo)

type Mode = 'car' | 'seeking' | 'flexible' | 'transit';
type Seed = {
	id: string;
	name: string;
	area: string;
	lat: number;
	lon: number;
	mode: Mode;
	to: string;
	from: string;
	note?: string;
};

const LENA = { name: 'Lena', area: 'Heidelberg-Weststadt', lat: 49.402, lon: 8.687 };

const PEOPLE: Seed[] = [
	{
		id: 'jonas',
		name: 'Jonas',
		area: 'Mannheim-Neckarstadt',
		lat: 49.497,
		lon: 8.474,
		mode: 'car',
		to: '14:00',
		from: '23:30',
		note: 'Three seats free. They say the alcohol-free Schorle is great this year!'
	},
	{
		id: 'kemal',
		name: 'Kemal',
		area: 'Heidelberg-Handschuhsheim',
		lat: 49.425,
		lon: 8.684,
		mode: 'car',
		to: '13:45',
		from: '22:30'
	},
	{
		id: 'sara',
		name: 'Sara',
		area: 'Schwetzingen',
		lat: 49.383,
		lon: 8.572,
		mode: 'car',
		to: '14:15',
		from: '23:00',
		note: 'Child seat is in, so more like two seats. I’m on grape juice anyway.'
	},
	{
		id: 'paul',
		name: 'Paul',
		area: 'Karlsruhe',
		lat: 49.009,
		lon: 8.404,
		mode: 'car',
		to: '13:30',
		from: '21:00'
	},
	{
		id: 'mia',
		name: 'Mia',
		area: 'Mannheim-Lindenhof',
		lat: 49.478,
		lon: 8.457,
		mode: 'seeking',
		to: '14:00',
		from: '23:00'
	},
	{
		id: 'greta',
		name: 'Greta',
		area: 'Bruchsal',
		lat: 49.124,
		lon: 8.598,
		mode: 'seeking',
		to: '14:30',
		from: '23:30'
	},
	{
		id: 'ida',
		name: 'Ida',
		area: 'Karlsruhe-Durlach',
		lat: 48.999,
		lon: 8.473,
		mode: 'seeking',
		to: '14:00',
		from: '22:00'
	},
	{
		id: 'lukas',
		name: 'Lukas',
		area: 'Mannheim-Käfertal',
		lat: 49.51,
		lon: 8.517,
		mode: 'seeking',
		to: '13:30',
		from: '23:00'
	},
	{
		id: 'noah',
		name: 'Noah',
		area: 'Mainz',
		lat: 49.993,
		lon: 8.247,
		mode: 'flexible',
		to: '14:00',
		from: '23:00',
		note: 'I could drive, but I’d rather have a Schorle. If you’re driving anyway, take me along.'
	},
	{
		id: 'ben',
		name: 'Ben',
		area: 'Ludwigshafen',
		lat: 49.481,
		lon: 8.435,
		mode: 'transit',
		to: '14:30',
		from: '22:00'
	}
];

const MEALS = COPY.meals;

/** Anne, who plans the festival – logged in from the first picture. Returns her session and the opening shot's event. */
function seedOrga() {
	const db = new Database(DB_PATH);
	db.pragma('foreign_keys = ON');
	// Lena signs up in the film – again on every take
	db.prepare('delete from user where email in (?, ?)').run('lena@example.org', 'anne@example.org');
	const now = Math.floor(Date.now() / 1000);
	const id = randomUUID();
	db.prepare(
		'insert into user (id, email, name, locale, onboarded_at, email_verified_at, created_at) values (?, ?, ?, ?, ?, ?, ?)'
	).run(id, 'anne@example.org', 'Anne', LANG, now, now, now);
	const token = randomBytes(32).toString('base64url');
	db.prepare('insert into session (id, user_id, expires_at) values (?, ?, ?)').run(
		createHash('sha256').update(token).digest('hex'),
		id,
		now + 86400
	);
	// the opening shot: just the venue on the map, out in the country (a draft only Anne sees)
	const teaser = randomUUID();
	const slug = randomBytes(5).toString('hex');
	db.prepare(
		`insert into event (id, slug, title, description, location_name, location_address, location_area, lat, lon,
		 starts_at, ends_at, timezone, registration_closed, contact_email, ride_visibility, attendee_visibility,
		 status, created_by, created_at, updated_at)
		 values (?, ?, 'Festival', '', 'Festplatz', 'Festplatz, 67434 Neustadt-Hambach', 'Neustadt-Hambach', 49.33, 8.134,
		 ?, ?, ?, 0, 'anne@example.org', 'public', 'participants', 'draft', ?, ?, ?)`
	).run(teaser, slug, now + 86400 * 30, now + 86400 * 30 + 3600, TZ, id, now, now);
	db.prepare('insert into event_organizer (event_id, user_id, created_at) values (?, ?, ?)').run(
		teaser,
		id,
		now
	);
	db.prepare(
		'insert into form_field (id, event_id, position, type, label, help, required, config) values (?, ?, 0, ?, ?, ?, 1, ?)'
	).run(
		randomUUID(),
		teaser,
		'travel',
		'Getting there',
		'',
		JSON.stringify({ directions: ['to'] })
	);
	// the map only shows with someone on it – hidden in the film (countryside())
	const reg = randomUUID();
	db.prepare(
		"insert into registration (id, event_id, user_id, status, comment, created_at, updated_at) values (?, ?, ?, 'active', '', ?, ?)"
	).run(reg, teaser, id, now, now);
	db.prepare(
		`insert into travel_leg (id, registration_id, direction, time, has_clock, mode, place_label, place_address, place_area, lat, lon, car_status, car_note)
		 values (?, ?, 'to', ?, 0, 'transit', 'Home', 'Mannheim', 'Mannheim', 49.49, 8.47, null, '')`
	).run(randomUUID(), reg, now + 86400 * 30);
	db.close();
	return { token, teaser: slug };
}

/** The public address of an event, by its id. */
function slugOf(id: string) {
	const db = new Database(DB_PATH, { readonly: true });
	const row = db.prepare('select slug from event where id = ?').get(id) as
		{ slug: string } | undefined;
	db.close();
	if (!row) throw new Error(`no event ${id}`);
	return row.slug;
}

/** Everyone signs up for the festival Anne just made – Lena last. Returns Lena's session. */
function seedGuests(slug: string) {
	const db = new Database(DB_PATH);
	db.pragma('foreign_keys = ON');
	const now = Math.floor(Date.now() / 1000);
	const day = saturday();
	const uid = () => randomUUID();
	const { id: eventId } = db.prepare('select id from event where slug = ?').get(slug) as {
		id: string;
	};
	const meal = (
		db
			.prepare("select id from form_field where event_id = ? and type = 'single_choice'")
			.get(eventId) as { id: string }
	).id;
	const addUser = (name: string, email: string) => {
		const id = uid();
		db.prepare(
			'insert into user (id, email, name, locale, onboarded_at, email_verified_at, created_at) values (?, ?, ?, ?, ?, ?, ?)'
		).run(id, email, name, LANG, now, now, now);
		return id;
	};

	const reg: Record<string, string> = {};
	const lena: Seed = { id: 'lena', ...LENA, mode: 'seeking', to: '14:00', from: '23:00' };
	const everyone = [...PEOPLE, lena];
	let lenaUser = '';
	everyone.forEach((p, i) => {
		const userId = addUser(
			p.name,
			p === lena ? 'lena@example.org' : `${p.id}.${randomBytes(3).toString('hex')}@example.org`
		);
		if (p === lena) lenaUser = userId;
		db.prepare(
			'insert into contact (id, user_id, kind, value, created_at) values (?, ?, ?, ?, ?)'
		).run(uid(), userId, 'email', `${p.id}@example.org`, now);
		const regId = uid();
		reg[p.id] = regId;
		db.prepare(
			"insert into registration (id, event_id, user_id, status, comment, created_at, updated_at) values (?, ?, ?, 'active', '', ?, ?)"
		).run(regId, eventId, userId, now - (everyone.length - 1 - i) * 3600, now);
		for (const direction of ['to', 'from'] as const) {
			const drives = p.mode === 'car' || p.mode === 'flexible';
			db.prepare(
				`insert into travel_leg (id, registration_id, direction, time, has_clock, mode, place_label, place_address, place_area, lat, lon, car_status, car_note)
				 values (?, ?, ?, ?, 1, ?, 'Home', ?, ?, ?, ?, ?, ?)`
			).run(
				uid(),
				regId,
				direction,
				berlin(day, direction === 'to' ? p.to : p.from),
				p.mode,
				`Example Street 1, ${p.area}`,
				p.area,
				p.lat,
				p.lon,
				drives ? 'offering' : null,
				p.note ?? ''
			);
		}
		db.prepare('insert into answer (registration_id, field_id, value) values (?, ?, ?)').run(
			regId,
			meal,
			JSON.stringify(MEALS[i % 3])
		);
	});

	// already settled: Jonas takes Mia, both ways
	for (const direction of ['to', 'from'])
		db.prepare(
			`insert into ride_link (id, event_id, direction, driver_registration_id, passenger_registration_id, created_by, created_at)
			 values (?, ?, ?, ?, ?, null, ?)`
		).run(uid(), eventId, direction, reg.jonas, reg.mia, now);

	const token = randomBytes(32).toString('base64url');
	db.prepare('insert into session (id, user_id, expires_at) values (?, ?, ?)').run(
		createHash('sha256').update(token).digest('hex'),
		lenaUser,
		now + 86400
	);
	db.close();
	return token;
}

// ---------------------------------------------------------------- what's drawn over the app

/**
 * Pointer, captions, the flying forms and the end card – put into every page. All of it hangs
 * off <html>, not <body>, so zooming the body leaves it alone.
 */
const STAGE = () => {
	const css = `
		#vp { position: fixed; z-index: 2147483647; width: 30px; height: 30px; margin: -15px 0 0 -15px;
			border-radius: 50%; background: rgb(20 24 22 / 0.25); border: 2.5px solid #fff;
			box-shadow: 0 1px 6px rgb(0 0 0 / 0.35); pointer-events: none; transition: transform 0.12s;
			left: -60px; top: -60px; }
		#vp.down { transform: scale(0.7); }
		#vp.hide { opacity: 0; }
		/* between two scenes: the page fades out and the next one in */
		#vcurtain { position: fixed; inset: 0; z-index: 2147483643; background: var(--bg);
			pointer-events: none; opacity: 0; transition: opacity 0.35s ease; }
		#vcurtain.on { opacity: 1; }
		#vcurtain.now { transition: none; }
		/* the sign-up, as a sketch */
		#vveil { position: fixed; inset: 0; z-index: 2147483641; background: rgb(0 0 0 / 0.4);
			pointer-events: none; transition: opacity 0.6s; }
		#vveil.off { opacity: 0; }
		#vform { position: fixed; z-index: 2147483642; left: 50%; top: 50%; width: 300px;
			padding: 18px 20px 20px; border-radius: 18px; background: var(--surface-2);
			border: 1px solid var(--border); box-shadow: 0 18px 50px rgb(0 0 0 / 0.28);
			font: 16px/1.35 'IBM Plex Sans', sans-serif; color: var(--text); pointer-events: none;
			display: grid; gap: 14px; }
		#vform small { color: var(--text-muted); font-size: 13px; }
		#vform .row { display: grid; gap: 6px; transition: opacity 0.4s, transform 0.4s; }
		#vform .row.later { opacity: 0; transform: translateY(8px); }
		#vform label { font-size: 13px; font-weight: 600; color: var(--text-muted); }
		#vform .field { min-height: 22px; padding: 8px 12px; border: 1px solid var(--border);
			border-radius: 10px; font-weight: 600; }
		#vform .chips { display: flex; gap: 6px; }
		#vform .chips i { flex: 1; padding: 8px 4px; border: 1px solid var(--border); border-radius: 10px;
			font-style: normal; font-size: 13px; font-weight: 600; text-align: center;
			transition: background-color 0.3s, border-color 0.3s, box-shadow 0.3s; }
		#vform .chips i.on { background: var(--accent-soft); border-color: var(--accent);
			box-shadow: inset 0 0 0 1px var(--accent); color: var(--accent); }
		#vform button { margin-top: 4px; padding: 11px; border: 0; border-radius: 10px;
			background: var(--accent); color: var(--accent-text); font: 600 16px 'IBM Plex Sans', sans-serif;
			transition: transform 0.12s, filter 0.12s; }
		#vform button.down { transform: scale(0.96); filter: brightness(0.9); }
		#vform .done { color: var(--accent); font-weight: 700; text-align: center; }
		.vp-ring { position: fixed; z-index: 2147483646; width: 30px; height: 30px; margin: -15px 0 0 -15px;
			border-radius: 50%; border: 3px solid var(--accent); pointer-events: none;
			animation: vp-ring 0.45s ease-out forwards; }
		@keyframes vp-ring { to { transform: scale(2.4); opacity: 0; } }
		#vcap { position: fixed; z-index: 2147483645; left: 20px; right: 20px; top: 92px;
			display: flex; justify-content: center; pointer-events: none; }
		#vcap span { padding: 10px 18px 12px; border-radius: 14px; background: var(--text); color: var(--bg);
			font: 700 27px/1.15 'IBM Plex Sans', sans-serif; letter-spacing: -0.01em; text-align: center;
			box-shadow: 0 8px 30px rgb(0 0 0 / 0.25); }
		#vcap span.in { animation: vcap-in 0.32s cubic-bezier(0.2, 1.4, 0.4, 1) both; }
		#vcap span.out { animation: vcap-out 0.18s ease-in both; }
		@keyframes vcap-in { from { transform: translateY(14px) scale(0.85); opacity: 0; } }
		#vcap.low { top: auto; bottom: 96px; }
		@keyframes vcap-out { to { transform: scale(0.9); opacity: 0; } }
		.vcard { position: fixed; z-index: 2147483640; width: 250px; margin-left: -125px; margin-top: -60px;
			padding: 14px 16px; border-radius: 14px; background: var(--surface); border: 1px solid var(--border);
			box-shadow: 0 14px 40px rgb(0 0 0 / 0.22); font: 15px/1.35 'IBM Plex Sans', sans-serif;
			color: var(--text); pointer-events: none; }
		.vcard small { display: block; color: var(--text-muted); font-size: 12px; margin-bottom: 6px; }
		.vcard b { display: block; font-size: 20px; }
		.vcard i { display: inline-block; margin: 6px 0 2px; padding: 3px 10px; border-radius: 999px;
			font-style: normal; font-weight: 600; font-size: 13px; }
		.vcard .car, .vcard .flexible { background: var(--accent-soft); color: var(--accent); }
		.vcard .seeking { background: var(--highlight-soft); color: var(--highlight); }
		.vcard .transit { background: var(--surface-2); color: var(--text-muted); }
		.vdot { position: fixed; z-index: 2147483639; width: 18px; height: 18px; margin: -9px 0 0 -9px;
			border-radius: 50%; pointer-events: none; box-shadow: 0 0 0 2px var(--surface); }
		.vdot.car, .vdot.flexible { background: var(--ride-driver); }
		.vdot.seeking { background: var(--surface); border: 4px solid var(--ride-seeker); box-sizing: border-box; }
		.vdot.transit { background: var(--text-muted); border-radius: 4px; }
		#vend { position: fixed; inset: 0; z-index: 2147483644; display: grid; place-content: center;
			justify-items: center; gap: 18px; background: var(--bg); font-family: 'IBM Plex Sans', sans-serif;
			color: var(--text); text-align: center; padding: 30px; }
		#vend img { width: 92px; height: 92px; }
		#vend .name { font-size: 46px; font-weight: 700; letter-spacing: -0.02em; }
		#vend p { margin: 0; font-size: 22px; line-height: 1.3; max-width: 290px; color: var(--text); }
		#vend > * { animation: vcap-in 0.4s cubic-bezier(0.2, 1.4, 0.4, 1) both; }
		#vend > :nth-child(2) { animation-delay: 0.12s; }
		#vend > :nth-child(3) { animation-delay: 0.3s; }
		#vend p.also { font-size: 17px; color: var(--text-muted); margin-top: -8px; }
		#vend > :nth-child(4) { animation-delay: 0.5s; }
		#vend .url { font-size: 19px; font-weight: 600; color: var(--accent); margin-top: 6px; }
		#vend > :nth-child(5) { animation-delay: 0.8s; }
		/* the opening picture is also the poster: standing still from the first frame */
		#vend.open > * { animation: none; }
		/* what the caption talks about */
		.vhl { box-shadow: inset 0 0 0 3px var(--accent) !important;
			background-color: color-mix(in srgb, var(--accent) 9%, transparent) !important;
			border-radius: 12px; transition: box-shadow 0.3s, background-color 0.3s;
			animation: vhl 0.9s ease-in-out infinite alternate; }
		@keyframes vhl { from { box-shadow: inset 0 0 0 3px color-mix(in srgb, var(--accent) 40%, transparent); } }
		/* what the dots mean, while the map fills up */
		#vlegend { position: fixed; z-index: 2147483641; left: 50%; bottom: 28px; transform: translateX(-50%);
			display: flex; gap: 16px; padding: 9px 16px; border-radius: 999px; background: var(--surface);
			box-shadow: 0 6px 24px rgb(0 0 0 / 0.18); font: 600 14px 'IBM Plex Sans', sans-serif;
			color: var(--text); white-space: nowrap; pointer-events: none; }
		#vlegend span { display: flex; align-items: center; gap: 7px; }
		#vlegend .vdot { position: static; margin: 0; width: 14px; height: 14px; }
		#vlegend .vdot.seeking { border-width: 3px; }
		/* the opening shot: only the map */
		html.vfull .rides-map { position: fixed !important; inset: 0 !important; z-index: 2147483600;
			height: 100% !important; width: 100% !important; margin: 0 !important; border-radius: 0 !important; }
		html.vfull .maplibregl-ctrl, html.vfull .maplibregl-control-container { display: none !important; }
		html.vfull nav, html.vfull header { display: none !important; }
		/* on a phone the ride map is small – in the film it fills the screen */
		.rides-map { height: 440px !important; }
		@media (min-width: 40rem) { .rides-map { height: 360px !important; } }
		/* wide: the same, a little bigger */
		@media (min-width: 40rem) {
			#vform { width: 340px; }
			#vcap { top: 70px; } #vcap.low { bottom: 30px; }
			#vend img { width: 110px; height: 110px; }
			#vend .name { font-size: 58px; }
			#vend p { font-size: 28px; max-width: 560px; }
			#vend p.also { font-size: 20px; max-width: 560px; }
			#vend .url { font-size: 22px; }
		}`;
	const add = () => {
		const root = document.documentElement;
		const style = document.createElement('style');
		style.textContent = css;
		root.append(style);
		const dot = document.createElement('div');
		dot.id = 'vp';
		root.append(dot);
		const cap = document.createElement('div');
		cap.id = 'vcap';
		root.append(cap);
		addEventListener('mousemove', (e) => {
			dot.style.left = `${e.clientX}px`;
			dot.style.top = `${e.clientY}px`;
		});
		addEventListener('mousedown', (e) => {
			dot.classList.add('down');
			const ring = document.createElement('div');
			ring.className = 'vp-ring';
			ring.style.left = `${e.clientX}px`;
			ring.style.top = `${e.clientY}px`;
			root.append(ring);
			setTimeout(() => ring.remove(), 500);
		});
		addEventListener('mouseup', () => dot.classList.remove('down'));
	};
	if (document.body) add();
	else addEventListener('DOMContentLoaded', add);
};

// ---------------------------------------------------------------- the pace of the film

/** From here on the film runs `speed` times as fast; 0 cuts the part out (render.mjs). */
type Mark = { at: number; speed: number };
const marks: Mark[] = [];
const pace = (speed: number) => marks.push({ at: Date.now() / 1000, speed });

/**
 * Records what the browser draws, at full resolution: screenshots one after the other (about 20
 * a second), each with its time – Playwright's video and Chrome's screencast are only as big as
 * the viewport in CSS pixels, half of what a phone screen shows. render.mjs makes a film of them.
 */
async function record(page: Page, dir: string) {
	mkdirSync(dir, { recursive: true });
	let cdp = await page.context().newCDPSession(page);
	const scale = await page.evaluate(() => devicePixelRatio);
	const frames: { file: string; at: number }[] = [];
	let on = true;
	/** Chrome now and then never answers while a page changes – then ask again, on a new line. */
	const ask = <T>(call: Promise<T>) =>
		Promise.race([
			call,
			new Promise<never>((_, fail) => setTimeout(() => fail(new Error('no answer')), 1500))
		]);
	const loop = (async () => {
		while (on) {
			const at = Date.now() / 1000;
			try {
				// what's on screen, at the page's pixel ratio (a clip with scale – without it, Chrome
				// hands back the picture in CSS pixels)
				const { cssVisualViewport: v } = await ask(cdp.send('Page.getLayoutMetrics'));
				const { data } = await ask(
					cdp.send('Page.captureScreenshot', {
						format: 'jpeg',
						quality: 90,
						optimizeForSpeed: true,
						clip: { x: v.pageX, y: v.pageY, width: v.clientWidth, height: v.clientHeight, scale }
					})
				);
				const file = `${String(frames.length).padStart(5, '0')}.jpg`;
				writeFileSync(`${dir}/${file}`, Buffer.from(data, 'base64'));
				frames.push({ file, at });
			} catch (e) {
				if ((e as Error).message === 'no answer' && on) {
					await cdp.detach().catch(() => {});
					cdp = await page.context().newCDPSession(page);
				}
				// between two pages there is nothing to take
				else await new Promise((r) => setTimeout(r, 20));
			}
		}
	})();
	return async () => {
		on = false;
		await loop;
		writeFileSync(`${dir}/frames.json`, JSON.stringify(frames));
	};
}

// ---------------------------------------------------------------- moving like a person

let mouse = { x: 180, y: 420 };
const pause = (page: Page, ms: number) => page.waitForTimeout(ms);

/** Scrolls gently until the element sits at `at` of the screen height (not with the wheel: over the map, that zooms). */
async function show(page: Page, target: Locator, at = 0.5) {
	await target.waitFor();
	const box = (await target.boundingBox())!;
	const delta = box.y + box.height / 2 - page.viewportSize()!.height * at;
	if (Math.abs(delta) < 12) return;
	await page.evaluate((top) => scrollBy({ top, behavior: 'smooth' }), delta);
	await pause(page, Math.min(900, 300 + Math.abs(delta) / 2));
}

async function glide(page: Page, x: number, y: number) {
	const steps = Math.max(6, Math.round(Math.hypot(x - mouse.x, y - mouse.y) / 14));
	await page.mouse.move(x, y, { steps });
	mouse = { x, y };
}

async function press(page: Page, after: number) {
	await pause(page, 120);
	await page.mouse.down();
	await pause(page, 80);
	await page.mouse.up();
	await pause(page, after);
}

/** Glides to the element and clicks it. */
async function tap(page: Page, target: Locator, after = 400) {
	await target.waitFor();
	let box = (await target.boundingBox())!;
	const h = page.viewportSize()!.height;
	if (box.y < 60 || box.y + box.height > h - 70) {
		await show(page, target, 0.55);
		box = (await target.boundingBox())!;
	}
	await glide(page, box.x + box.width / 2, box.y + box.height / 2);
	await press(page, after);
}

/** Taps into the field and types, calmly. */
async function type(page: Page, target: Locator, text: string) {
	await tap(page, target, 200);
	await target.pressSequentially(text, { delay: 85 });
	await pause(page, 300);
}

/** A big line on top – or further down (`low`), where it covers nothing important. */
async function caption(page: Page, text: string | null, low = false) {
	await page.evaluate(
		({ text, low }) => {
			const cap = document.getElementById('vcap')!;
			// the old line leaves where it is; only then the new one comes, where it belongs
			const old = cap.firstElementChild;
			if (old) old.className = 'out';
			setTimeout(
				() => {
					old?.remove();
					cap.classList.toggle('low', low);
					if (!text) return;
					const span = document.createElement('span');
					// the dots stay with their word
					span.textContent = text.replace(/ …/g, '\u00a0…').replace(/… /g, '…\u00a0');
					span.className = 'in';
					cap.append(span);
				},
				old ? 180 : 0
			);
		},
		{ text, low }
	);
}

/** The address search answers like Photon would – stable, and no street address on screen. */
async function geocoder(page: Page) {
	await page.route('**/api/geocode?**', (route) => {
		const q = new URL(route.request().url()).searchParams.get('q') ?? '';
		return route.fulfill({
			json: /hambach/i.test(q)
				? [
						{
							name: 'Festplatz',
							address: 'Festplatz, 67434 Neustadt-Hambach',
							area: 'Neustadt-Hambach',
							lat: 49.33,
							lon: 8.134,
							shareName: true
						}
					]
				: [
						{
							name: 'Heidelberg-Weststadt',
							address: 'Weststadt, 69115 Heidelberg',
							area: 'Heidelberg-Weststadt',
							lat: LENA.lat,
							lon: LENA.lon,
							shareName: false
						}
					]
		});
	});
}

// ---------------------------------------------------------------- the map fills up

type Flyer = { name: string; area: string; mode: Mode; lat: number; lon: number };
type MapLike = {
	loaded(): boolean;
	getLayer(id: string): unknown;
	setLayoutProperty(id: string, k: string, v: string): void;
	project(p: [number, number]): { x: number; y: number };
	easeTo(o: {
		center: [number, number];
		zoom: number;
		duration: number;
		easing?: (t: number) => number;
	}): void;
	jumpTo(o: { center: [number, number]; zoom: number }): void;
	fitBounds(
		b: [[number, number], [number, number]],
		o: { padding: { top: number; bottom: number; left: number; right: number }; duration: number }
	): void;
	resize(): void;
	once(type: string, fn: () => void): void;
};
type MapBox = HTMLElement & { map?: MapLike };

const MODE_LABEL: Record<Mode, string> = COPY.modes;
const MAP_LAYERS = ['r-mark', 'r-name', 'r-me', 'r-me-name', 'r-mine', 'r-ride', 'r-pick'];

/** Hides the people on the map, so they can arrive one by one. */
async function emptyMap(page: Page) {
	await page.waitForFunction(
		() => !!(document.querySelector('.rides-map') as MapBox | null)?.map?.loaded()
	);
	await page.evaluate((layers) => {
		const map = (document.querySelector('.rides-map') as MapBox).map!;
		for (const id of layers) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
	}, MAP_LAYERS);
}

/**
 * Each sign-up as a little form card that shrinks into its dot on the map – the first one
 * slowly, then faster and faster. At the end the real marks come back.
 */
async function flyIn(page: Page, flyers: Flyer[], header: string, firstHold: number) {
	await page.evaluate(
		async ({ flyers, labels, header, firstHold, layers }) => {
			// the sign-up form on screen (signUp()) becomes the first one's dot
			const form = document.getElementById('vform');
			const box = document.querySelector('.rides-map') as MapBox;
			const map = box.map!;
			const rect = box.getBoundingClientRect();
			const root = document.documentElement;
			const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
			const dots: HTMLElement[] = [];
			// each one starts a bit sooner after the one before
			let start = 0;
			const starts = flyers.map((_, i) => {
				if (i === 1) start = form ? 1000 : firstHold + 700;
				else if (i > 1) start += Math.max(200, 520 - i * 45);
				return start;
			});
			const flights = flyers.map(async (f, i) => {
				await wait(starts[i]);
				const p = map.project([f.lon, f.lat]);
				const tx = rect.left + p.x;
				const ty = rect.top + p.y;
				const dotAt = () => {
					const dot = document.createElement('div');
					dot.className = `vdot ${f.mode}`;
					dot.style.left = `${tx}px`;
					dot.style.top = `${ty}px`;
					root.append(dot);
					dots.push(dot);
					dot.animate([{ transform: 'scale(2.2)' }, { transform: 'scale(1)' }], {
						duration: 280,
						easing: 'cubic-bezier(0.2, 1.4, 0.4, 1)'
					});
				};
				if (i === 0 && form) {
					const veil = document.getElementById('vveil');
					veil?.classList.add('off');
					setTimeout(() => veil?.remove(), 700);
					const r = form.getBoundingClientRect();
					const fx = r.left + r.width / 2;
					const fy = r.top + r.height / 2;
					await form.animate(
						[
							{ transform: 'translate(0, 0) scale(1)', opacity: 1, borderRadius: '18px' },
							{
								transform: `translate(${tx - fx}px, ${ty - fy}px) scale(0.05)`,
								opacity: 0.9,
								borderRadius: '50%'
							}
						],
						{ duration: 900, easing: 'cubic-bezier(0.5, 0, 0.75, 0)', fill: 'forwards' }
					).finished;
					form.remove();
					dotAt();
					return;
				}
				const card = document.createElement('div');
				card.className = 'vcard';
				card.innerHTML = `<small></small><b></b><i></i><div></div>`;
				card.querySelector('small')!.textContent = header;
				card.querySelector('b')!.textContent = f.name;
				card.querySelector('i')!.textContent = labels[f.mode];
				card.querySelector('i')!.className = f.mode;
				card.querySelector('div')!.textContent = f.area;
				const sx = innerWidth / 2 + (i === 0 ? 0 : ((i * 37) % 60) - 30);
				const sy = rect.top + 250 + (i === 0 ? 0 : ((i * 23) % 40) - 20);
				card.style.left = `${sx}px`;
				card.style.top = `${sy}px`;
				root.append(card);
				await card.animate(
					[
						{ transform: 'scale(0.6)', opacity: 0 },
						{ transform: 'scale(1)', opacity: 1 }
					],
					{ duration: i === 0 ? 280 : 160, easing: 'cubic-bezier(0.2, 1.3, 0.4, 1)' }
				).finished;
				await wait(i === 0 ? firstHold : 180);
				await card.animate(
					[
						{ transform: 'translate(0, 0) scale(1)', opacity: 1, borderRadius: '14px' },
						{
							transform: `translate(${tx - sx}px, ${ty - sy + 60}px) scale(0.07)`,
							opacity: 0.9,
							borderRadius: '50%'
						}
					],
					{
						duration: i === 0 ? 700 : 460,
						easing: 'cubic-bezier(0.5, 0, 0.75, 0)',
						fill: 'forwards'
					}
				).finished;
				card.remove();
				dotAt();
			});
			await Promise.all(flights);
			await wait(450);
			for (const id of layers)
				if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'visible');
			await wait(150);
			for (const d of dots)
				d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' });
			await wait(300);
			dots.forEach((d) => d.remove());
		},
		{ flyers, labels: MODE_LABEL, header, firstHold, layers: MAP_LAYERS }
	);
}

/** Glides the map onto a place and waits until it is there. */
async function mapTo(page: Page, at: { lat: number; lon: number }, zoom: number) {
	await page.evaluate(
		({ lat, lon, zoom }) =>
			new Promise<void>((done) => {
				const map = (document.querySelector('.rides-map') as MapBox).map!;
				map.once('moveend', () => done());
				map.easeTo({ center: [lon, lat], zoom, duration: 1600 });
			}),
		{ ...at, zoom }
	);
	await pause(page, 700);
}

/** Where a place is on the screen right now. */
async function onMap(page: Page, at: { lat: number; lon: number }) {
	return page.evaluate(({ lat, lon }) => {
		const box = document.querySelector('.rides-map') as MapBox;
		const rect = box.getBoundingClientRect();
		const p = box.map!.project([lon, lat]);
		return { x: rect.left + p.x, y: rect.top + p.y };
	}, at);
}

async function endCard(page: Page, tagline: string, also: string) {
	await page.evaluate(
		([tagline, also]) => {
			const end = document.createElement('div');
			end.id = 'vend';
			end.innerHTML = `<img src="/icons/favicon.svg" alt=""><div class="name">toodle</div><p></p><p class="also"></p><div class="url">toodle.lu</div>`;
			end.querySelector('p')!.textContent = tagline;
			end.querySelector('.also')!.textContent = also;
			document.documentElement.append(end);
			document.getElementById('vp')?.remove();
			end.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
		},
		[tagline, also]
	);
}

/** The opening picture (also the poster on the start page): name and tagline, then the map. */
async function opener(page: Page, tagline: string) {
	await page.evaluate((tagline) => {
		const open = document.createElement('div');
		open.id = 'vend';
		open.className = 'open';
		open.innerHTML = `<img src="/icons/favicon.svg" alt=""><div class="name">toodle</div><p></p>`;
		open.querySelector('p')!.textContent = tagline;
		document.documentElement.append(open);
	}, tagline);
}

async function openerOut(page: Page) {
	await page.evaluate(() => {
		const open = document.querySelector('#vend.open');
		open
			?.animate([{ opacity: 1 }, { opacity: 0 }], {
				duration: 700,
				easing: 'ease-in',
				fill: 'forwards'
			})
			.finished.then(() => open.remove());
	});
}

/** The opening shot: the venue's map over the whole screen, far out, gliding in slowly. */
async function countryside(page: Page) {
	await page.waitForFunction(
		() => !!(document.querySelector('.rides-map') as MapBox | null)?.map?.loaded()
	);
	await page.evaluate(
		({ lat, lon, layers }) =>
			new Promise<void>((done) => {
				document.documentElement.classList.add('vfull');
				const map = (document.querySelector('.rides-map') as MapBox).map!;
				map.resize();
				for (const id of layers)
					if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
				map.jumpTo({ center: [lon, lat], zoom: 7.4 });
				map.once('idle', () => done());
			}),
		{ ...VENUE, layers: MAP_LAYERS }
	);
}

/** Rings what the caption is about – or takes the ring away again with null. */
async function highlight(page: Page, target: Locator | null) {
	// a radio or switch: ring its whole label
	if (target)
		await target.evaluate((el) =>
			(el.matches('input') ? (el.closest('label') ?? el) : el).classList.add('vhl')
		);
	else
		await page.evaluate(() =>
			document.querySelectorAll('.vhl').forEach((el) => el.classList.remove('vhl'))
		);
}

/** The ride map over the whole screen, everyone in view (true) – or back in its page. */
async function bigMap(page: Page, on: boolean) {
	await page.evaluate(
		({ on, people, pad }) =>
			new Promise<void>((done) => {
				const root = document.documentElement;
				root.classList.toggle('vfull', on);
				document.getElementById('vlegend')?.remove();
				const map = (document.querySelector('.rides-map') as MapBox).map!;
				map.resize();
				if (!on) return done();
				const lats = people.map((p) => p.lat);
				const lons = people.map((p) => p.lon);
				map.fitBounds(
					[
						[Math.min(...lons), Math.min(...lats)],
						[Math.max(...lons), Math.max(...lats)]
					],
					{ padding: pad, duration: 0 }
				);
				map.once('idle', () => done());
			}),
		{
			on,
			people: [LENA, VENUE, ...PEOPLE],
			// room for the caption above and the legend below
			pad: LANDSCAPE
				? { top: 150, bottom: 80, left: 160, right: 160 }
				: { top: 190, bottom: 90, left: 40, right: 40 }
		}
	);
}

/** Fades the page out (true) or in (false) – between two scenes. `now`: without the fade. */
async function curtain(page: Page, on: boolean, now = false) {
	await page.evaluate(
		({ on, now }) => {
			let el = document.getElementById('vcurtain');
			if (!el) {
				el = document.createElement('div');
				el.id = 'vcurtain';
				document.documentElement.append(el);
			}
			el.classList.toggle('now', now);
			void el.offsetWidth;
			el.classList.toggle('on', on);
		},
		{ on, now }
	);
	if (!now) await pause(page, 400);
}

/** Scrolls slowly and evenly until the element sits at `at` of the screen height. */
async function glideTo(page: Page, target: Locator, at: number, ms: number) {
	const box = (await target.boundingBox())!;
	const delta = box.y + box.height / 2 - page.viewportSize()!.height * at;
	await page.evaluate(
		({ delta, ms }) =>
			new Promise<void>((done) => {
				const from = scrollY;
				const t0 = performance.now();
				const step = (now: number) => {
					const t = Math.min(1, (now - t0) / ms);
					const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
					scrollTo({ top: from + delta * ease, behavior: 'instant' });
					if (t < 1) requestAnimationFrame(step);
					else done();
				};
				requestAnimationFrame(step);
			}),
		{ delta, ms }
	);
}

/** Hides the pointer (true) or shows it again. */
const pointerHidden = (page: Page, hidden: boolean) =>
	page.evaluate(
		(hidden) => document.getElementById('vp')?.classList.toggle('hide', hidden),
		hidden
	);

/** The sign-up as a sketch, over the map: one step after the other (see the film). */
async function signUp(page: Page, step: 'show' | 'name' | 'mode' | 'from' | 'back' | 'send') {
	await page.evaluate(
		async ({ step, t }) => {
			const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
			let form = document.getElementById('vform');
			if (step === 'show') {
				form = document.createElement('div');
				form.id = 'vform';
				form.innerHTML = `<small></small>
					<div class="row"><label></label><div class="field name"></div></div>
					<div class="row later mode"><label></label><div class="chips"><i></i><i></i><i></i></div></div>
					<div class="row later from"><label></label><div class="field"></div></div>
					<div class="row later back"><label></label><div class="field"></div></div>
					<button></button>`;
				const labels = form.querySelectorAll('label');
				form.querySelector('small')!.textContent = t.header;
				labels[0].textContent = t.name;
				labels[1].textContent = t.to;
				form.querySelectorAll('.chips i').forEach((c, i) => (c.textContent = t.modes[i]));
				labels[2].textContent = t.fromLabel;
				form.querySelector('.from .field')!.textContent = t.from;
				labels[3].textContent = t.back;
				form.querySelector('.back .field')!.textContent = t.same;
				form.querySelector('button')!.textContent = t.submit;
				const veil = document.createElement('div');
				veil.id = 'vveil';
				veil.className = 'off';
				document.documentElement.append(veil, form);
				void veil.offsetWidth;
				veil.className = '';
				form.style.margin = `${-form.offsetHeight / 2}px 0 0 ${-form.offsetWidth / 2}px`;
				await form.animate(
					[
						{ transform: 'translateY(16px) scale(0.92)', opacity: 0 },
						{ transform: 'none', opacity: 1 }
					],
					{ duration: 380, easing: 'cubic-bezier(0.2, 1.2, 0.4, 1)' }
				).finished;
				return;
			}
			if (!form) return;
			if (step === 'name') {
				const field = form.querySelector('.name')!;
				for (const ch of t.who) {
					field.textContent += ch;
					await wait(110);
				}
			} else if (step === 'mode') {
				form.querySelector('.mode')!.classList.remove('later');
				await wait(700);
				form.querySelector('.chips i')!.classList.add('on');
			} else if (step === 'from') form.querySelector('.from')!.classList.remove('later');
			else if (step === 'back') form.querySelector('.back')!.classList.remove('later');
			else {
				const button = form.querySelector('button')!;
				button.classList.add('down');
				await wait(160);
				button.classList.remove('down');
				await wait(250);
				const done = document.createElement('div');
				done.className = 'done';
				done.textContent = t.done;
				button.replaceWith(done);
			}
		},
		{
			step,
			t: {
				header: TEXT.card,
				name: msg('field_name'),
				who: LENA.name,
				to: msg('travel_to'),
				modes: [msg('mode_seeking'), msg('mode_car'), msg('mode_flexible')],
				fromLabel: TEXT.from,
				from: LENA.area,
				back: msg('travel_from'),
				same: TEXT.same,
				submit: msg('registration_submit'),
				done: msg('registration_you_are_registered')
			}
		}
	);
}

/** The test server's address in the share box reads like the real one. */
async function realOrigin(page: Page) {
	await page.route(/\/events\/[^/?]+(\/__data\.json)?(\?.*)?$/, async (route) => {
		if (route.request().method() !== 'GET') return route.continue();
		const res = await route.fetch({ maxRedirects: 0 });
		const body = (await res.text()).replaceAll(BASE, 'https://toodle.lu');
		await route.fulfill({ response: res, body });
	});
}

// ---------------------------------------------------------------- the film

const VENUE = { lat: 49.33, lon: 8.134 };

const TEXT = COPY;

/** What the dots mean – while the map fills up. */
async function showLegend(page: Page) {
	await page.evaluate((legend) => {
		const el = document.createElement('div');
		el.id = 'vlegend';
		el.innerHTML = `<span><i class="vdot car"></i></span><span><i class="vdot seeking"></i></span>`;
		el.children[0].append(legend.car);
		el.children[1].append(legend.seeking);
		document.documentElement.append(el);
		el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
	}, TEXT.legend);
}

test('demo video', async ({ page, context }, testInfo) => {
	const stop = await record(page, testInfo.outputPath('frames'));
	const { token: orga, teaser } = seedOrga();
	await context.addCookies([
		{ name: 'toodle-session', value: orga, url: BASE, httpOnly: true, sameSite: 'Lax' },
		{ name: 'PARAGLIDE_LOCALE', value: LANG, url: BASE, sameSite: 'Lax' }
	]);
	await page.addInitScript(STAGE);
	await geocoder(page);
	await realOrigin(page);
	page.on('dialog', (d) => d.dismiss());

	// the blank page before the first picture is cut out
	pace(0);
	await page.goto(`/e/${teaser}/rides`);
	await ready(page);
	await page.evaluate(() => document.fonts.ready);
	await opener(page, TEXT.tagline);
	await countryside(page);
	await pointerHidden(page, true);
	await pause(page, 300);

	// 0 · the opening picture, which the start page also shows before the film plays
	pace(1);
	// The glide of scene 1 starts already now, behind the picture: while recording, the first
	// frame of a map move stalls for ~0.3 s, and here that's under a still picture. Until the
	// picture is gone the map only creeps; then it glides in like maplibre's own easeTo.
	await page.evaluate(
		({ lat, lon, hold, glide }) => {
			// CSS `ease`, maplibre's default: cubic-bezier(0.25, 0.1, 0.25, 1)
			const bezier = (x: number) => {
				let t = x; // Newton: find t with bx(t) = x
				for (let i = 0; i < 8; i++) {
					const bx = 0.75 * t * (1 - t) ** 2 + 0.75 * t ** 2 * (1 - t) + t ** 3;
					if (Math.abs(bx - x) < 1e-5) break;
					t -= (bx - x) / Math.max(0.75 * (1 - t) ** 2 + 2.25 * t ** 2, 1e-6);
				}
				return 0.3 * t * (1 - t) ** 2 + 3 * t ** 2 * (1 - t) + t ** 3;
			};
			const split = hold / (hold + glide);
			const creep = 0.06; // of the way, while the picture is on
			(document.querySelector('.rides-map') as MapBox).map!.easeTo({
				center: [lon, lat],
				zoom: 9.6,
				duration: hold + glide,
				easing: (t) =>
					t < split ? (creep * t) / split : creep + (1 - creep) * bezier((t - split) / (1 - split))
			});
		},
		{ ...VENUE, hold: 2700, glide: 3800 }
	);
	await pause(page, 2200);
	await openerOut(page);
	await pause(page, 500);

	// 1 · the hook: the venue somewhere in the green (gliding in since the opening picture), a
	// few quick questions – then, below, the problem
	await pause(page, 500);
	for (const hook of TEXT.hooks) {
		await caption(page, hook);
		await pause(page, 900);
	}
	await caption(page, TEXT.problem, true);
	await pause(page, 2000);
	await caption(page, null);
	await curtain(page, true);

	// 2 · Anne's event, told rather than typed: filled in off screen, then shown calmly
	pace(0);
	await page.goto('/events/new');
	await ready(page);
	await curtain(page, true, true);
	await pointerHidden(page, true);
	await page.getByLabel(msg('event_title'), { exact: true }).fill(TEXT.title);
	await tap(page, page.getByRole('button', { name: pattern('event_dates', 'starts') }), 300);
	const calendar = page.getByRole('dialog', { name: msg('event_dates') });
	const day = saturday();
	while (!(await calendar.locator(`[data-date="${day}"]`).count()))
		await tap(page, calendar.getByRole('button', { name: msg('range_next_month') }), 100);
	const cell = calendar.locator(`[data-date="${day}"]`);
	await tap(page, cell, 150);
	await tap(page, cell, 300);
	await tap(page, page.getByLabel(msg('event_add_time_of', { what: msg('event_starts') })), 200);
	await page
		.getByLabel(msg('event_time_of', { what: msg('event_starts') }))
		.pressSequentially('1500');
	await page.getByLabel(pattern('event_location_name', 'starts')).fill('Festplatz');
	await page.locator('#event-address').pressSequentially('Hambach');
	await page
		.getByRole('button', { name: /Neustadt-Hambach/ })
		.first()
		.click();
	await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
	await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
	await pause(page, 500);
	pace(1);
	await curtain(page, false);
	await caption(page, TEXT.create);
	await pause(page, 1200);
	await glideTo(page, page.getByLabel(pattern('event_location_name', 'starts')), 0.45, 2600);
	await pause(page, 1400);
	await caption(page, null);
	await curtain(page, true);

	// her own question – how freely the form can be built – and the rides that come with it
	pace(0);
	await page.getByRole('button', { name: msg('setup_next') }).click();
	await page.waitForURL(/\/events\/new\/[^/?]+$/);
	await ready(page);
	await curtain(page, true, true);
	const add = page.locator('summary', { hasText: msg('builder_add') });
	await add.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
	await page.evaluate(() => scrollBy({ top: 120, behavior: 'instant' }));
	mouse = { x: 250, y: 520 };
	await page.mouse.move(mouse.x, mouse.y);
	await pointerHidden(page, false);
	await pause(page, 500);
	pace(1);
	await curtain(page, false);
	await caption(page, TEXT.ask);
	await pause(page, 600);
	await tap(page, add, 500);
	const kinds = [
		'field_type_short_text',
		'field_type_long_text',
		'field_type_number',
		'field_type_date',
		'field_type_multi_choice',
		'field_type_checkbox',
		'field_type_single_choice'
	].map((key) => page.getByRole('button', { name: pattern(key, 'starts') }));
	await glideTo(page, kinds[0], 0.3, 900);
	await pause(page, 300);
	// every kind of question, one after the other – the last one is hers
	for (const kind of kinds) {
		await highlight(page, kind);
		await pause(page, 420);
		await highlight(page, null);
	}
	await highlight(page, kinds.at(-1)!);
	await pause(page, 300);
	await tap(page, kinds.at(-1)!, 600);
	await highlight(page, null);
	await caption(page, TEXT.ask2);
	const ask = page.getByLabel(msg('builder_your_question'));
	await glideTo(page, ask, 0.32, 900);
	await pause(page, 300);
	await type(page, ask, TEXT.question);
	const choices = page.getByLabel(msg('builder_choices'));
	await tap(page, choices, 200);
	for (const [i, meal] of MEALS.entries()) {
		await choices.pressSequentially(meal, { delay: 85 });
		if (i < MEALS.length - 1) await choices.press('Enter');
		await pause(page, 150);
	}
	await pause(page, 400);
	await tap(page, page.getByLabel(msg('builder_must_answer')), 900);
	await tap(page, page.getByRole('button', { name: msg('builder_done'), exact: true }), 700);
	await caption(page, null);

	// the rides: already part of every form
	const travel = page.getByRole('switch', { name: msg('builder_travel_toggle') });
	const travelBox = travel.locator('xpath=ancestor::*[self::section or self::li or self::div][2]');
	await glideTo(page, travelBox, 0.42, 1200);
	await pause(page, 200);
	await caption(page, TEXT.rides, true);
	await highlight(page, travelBox);
	await pause(page, 3000);
	await caption(page, null);
	await curtain(page, true);

	// published, and everyone else signs up behind the scenes
	pace(0);
	await highlight(page, null);
	await page.getByRole('button', { name: msg('setup_finish'), exact: true }).click();
	await page.waitForURL(/\/events\/[^/]+\?published/);
	await ready(page);
	const slug = slugOf(new URL(page.url()).pathname.split('/')[2]);
	const lena = seedGuests(slug);

	// 3 · Lena signs up – as a sketch over the map, and her form becomes her dot
	await context.clearCookies({ name: 'toodle-session' });
	await context.addCookies([
		{ name: 'toodle-session', value: lena, url: BASE, httpOnly: true, sameSite: 'Lax' }
	]);
	await page.goto(`/e/${slug}/rides`);
	await ready(page);
	await page.waitForFunction(
		() => !!(document.querySelector('.rides-map') as MapBox | null)?.map?.loaded()
	);
	await curtain(page, true, true);
	await pointerHidden(page, true);
	await bigMap(page, true);
	await emptyMap(page);
	await pause(page, 600);
	pace(1);
	await curtain(page, false);
	await caption(page, TEXT.guests);
	await signUp(page, 'show');
	await pause(page, 700);
	await signUp(page, 'name');
	await pause(page, 500);
	await caption(page, TEXT.need, true);
	await signUp(page, 'mode');
	await pause(page, 900);
	await signUp(page, 'from');
	await pause(page, 900);
	await signUp(page, 'back');
	await pause(page, 900);
	await signUp(page, 'send');
	await pause(page, 900);
	await caption(page, null);

	// 4 · everyone else's after it
	const others: Flyer[] = PEOPLE.map(({ name, area, mode, lat, lon }) => ({
		name,
		area,
		mode,
		lat,
		lon
	}));
	await showLegend(page);
	const everyone = flyIn(page, [{ ...LENA, mode: 'seeking' }, ...others], TEXT.card, 700);
	await pause(page, 1500);
	await caption(page, TEXT.everyone);
	await everyone;
	await pause(page, 1400);
	await caption(page, null);
	await curtain(page, true);

	// 5 · closer to where she starts – Kemal is on her way
	pace(0);
	await bigMap(page, false);
	await page
		.locator('.rides-map')
		.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
	await pointerHidden(page, false);
	await pause(page, 1500);
	pace(1);
	await curtain(page, false);
	await mapTo(page, LENA, 11.6);
	const kemal = await onMap(
		page,
		PEOPLE.find((p) => p.id === 'kemal')!
	);
	await glide(page, kemal.x, kemal.y);
	await press(page, 900);
	const ride = page.getByRole('button', { name: msg('rides_i_ride_with', { name: 'Kemal' }) });
	await show(page, ride, 0.6);
	await pause(page, 400);
	await tap(page, ride, 0);
	await expect(page.getByText(msg('rides_linked', { name: 'Kemal' }))).toBeVisible();
	await pause(page, 300);
	await caption(page, TEXT.found);
	await pause(page, 1800);

	// 6 · the end card
	await caption(page, null);
	await endCard(page, TEXT.tagline, TEXT.also);
	await pause(page, 3600);
	pace(0);

	await stop();
	writeFileSync(testInfo.outputPath('marks.json'), JSON.stringify(marks));
});
