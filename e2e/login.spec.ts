import { expect, test } from '@playwright/test';
import {
	answerGrid,
	createEvent,
	createLogin,
	loginAs,
	outbox,
	ready,
	setPassword
} from './helpers';

// Login mails are limited per network: each test comes from its own address, so the
// limit is what a test checks, not what the earlier tests used up.
let nextAddress = 0;
test.use({
	// eslint-disable-next-line no-empty-pattern -- Playwright wants the fixtures argument destructured
	extraHTTPHeaders: async ({}, use) =>
		use({ 'X-Forwarded-For': `198.51.100.${(process.pid + nextAddress++) % 250}` })
});

test('email first: new people get a link, accounts with a password are asked for it', async ({
	browser,
	page
}) => {
	// --- new address → link right away, no password question
	const fresh = `neu.${Date.now()}.${test.info().project.name}@example.org`;
	await page.goto('/login');
	await ready(page);
	await expect(page.getByLabel('Passwort')).toHaveCount(0);
	await page.getByLabel('E-Mail', { exact: true }).fill(fresh);
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByRole('heading', { name: 'Schau in dein Postfach' })).toBeVisible();
	await expect(page.getByText(fresh)).toBeVisible();
	expect(outbox(fresh).map((m) => m.subject)).toEqual([
		expect.stringMatching(/^\d{6} ist dein Code für toodle$/)
	]);

	// --- existing account with password
	const ctx = await browser.newContext();
	const anna = await loginAs(ctx, 'Anna Passwort');
	setPassword(anna.userId, 'geheim-und-lang');

	await page.getByRole('button', { name: 'Andere E-Mail-Adresse' }).click();
	await page.getByLabel('E-Mail', { exact: true }).fill(anna.email.toUpperCase());
	await page.getByRole('button', { name: 'Weiter' }).click();
	const password = page.getByLabel('Passwort');
	await expect(password).toBeFocused();
	await expect(page.getByText(anna.email)).toBeVisible();

	await password.fill('falsch-falsch');
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	await expect(page.getByRole('alert')).toHaveText(/Das Passwort ist leider falsch/);
	await expect(page.getByText(anna.email)).toBeVisible();

	// "change" goes back to step one
	await page.getByRole('button', { name: 'Ändern' }).click();
	await expect(page.getByLabel('Passwort')).toHaveCount(0);
	await page.getByLabel('E-Mail', { exact: true }).fill(anna.email);
	await page.getByRole('button', { name: 'Weiter' }).click();

	// link instead of password
	await page.getByRole('button', { name: 'Stattdessen Code per E-Mail' }).click();
	await expect(page.getByRole('heading', { name: 'Schau in dein Postfach' })).toBeVisible();
	expect(outbox(anna.email).at(-1)!.subject).toMatch(/ist dein Code für toodle$/);

	// and with the right password
	await page.getByRole('button', { name: 'Andere E-Mail-Adresse' }).click();
	await page.getByLabel('E-Mail', { exact: true }).fill(anna.email);
	await page.getByRole('button', { name: 'Weiter' }).click();
	await page.getByLabel('Passwort').fill('geheim-und-lang');
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	await expect(page).toHaveURL('/');
	await expect(page.getByRole('heading', { name: 'Meine Veranstaltungen' })).toBeVisible();
});

test('after logging in from an event page you are back at the event, form open', async ({
	browser,
	page
}) => {
	const owner = await loginAs(await browser.newContext(), 'Olga');
	const slug = createEvent(owner.userId, {
		title: 'Herbstfest',
		fields: [{ type: 'long_text', label: 'Essenswunsch' }]
	});
	const paula = await loginAs(await browser.newContext(), 'Paula');
	setPassword(paula.userId, 'geheim-und-lang');

	await page.goto(`/e/${slug}`);
	await ready(page);
	// „Ich bin dabei“ opens the form without an account – logging in is the line above it
	await answerGrid(page, ['dabei', 'dabei', 'dabei']);
	await page
		.locator('p', { hasText: 'Schon ein Konto?' })
		.getByRole('link', { name: 'Anmelden' })
		.click();
	await ready(page);
	await expect(page.getByRole('heading', { name: 'Willkommen zu Herbstfest!' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Ohne Konto anmelden' })).toHaveAttribute(
		'href',
		`/e/${slug}?answer=yes#registration`
	);
	await page.getByLabel('E-Mail', { exact: true }).fill(paula.email);
	await page.getByRole('button', { name: 'Weiter' }).click();
	await page.getByLabel('Passwort').fill('geheim-und-lang');
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();

	// the way back survives the two login steps
	await page.waitForURL(new RegExp(`/e/${slug}\\?answer=yes`));
	await ready(page);
	await expect(page.getByLabel('Essenswunsch')).toBeVisible();
	await page.waitForTimeout(500);
	await expect(page.getByLabel('Essenswunsch')).toBeVisible();
});

test('the login link logs you in straight away – a plain fetch (mail scanner) does not use it up', async ({
	browser,
	page,
	request
}) => {
	const ctx = await browser.newContext();
	const rita = await loginAs(ctx, 'Rita');
	await ctx.close();

	await page.goto('/login');
	await ready(page);
	await page.getByLabel('E-Mail', { exact: true }).fill(rita.email);
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByRole('heading', { name: 'Schau in dein Postfach' })).toBeVisible();
	const mail = outbox(rita.email).at(-1)!;
	const link = new URL(mail.text.match(/https?:\/\/\S+\/auth\/link\?token=\S+/)![0]);

	// a scanner fetching the page …
	expect((await request.get(link.pathname + link.search)).ok()).toBe(true);

	// … leaves the link usable: opening it logs in without another click
	const fresh = await browser.newPage();
	await fresh.goto(link.pathname + link.search);
	await expect(fresh).toHaveURL('/');
	await expect(
		fresh.getByRole('status').filter({ hasText: 'Hallo Rita, du bist angemeldet.' })
	).toBeVisible();
	await expect(fresh.getByRole('heading', { name: 'Meine Veranstaltungen' })).toBeVisible();

	// the banner shows only once
	await fresh.reload();
	await expect(fresh.getByRole('heading', { name: 'Meine Veranstaltungen' })).toBeVisible();
	await expect(fresh.getByText('du bist angemeldet')).toHaveCount(0);

	// used up now – the owner, already logged in, simply goes on; anybody else is turned away
	await fresh.goto(link.pathname + link.search);
	await expect(fresh).toHaveURL('/');
	const other = await browser.newPage();
	await other.goto(link.pathname + link.search);
	await expect(
		other.getByRole('heading', { name: 'Der Link ist nicht mehr gültig' })
	).toBeVisible();
});

test('the code from the mail logs you in right here – after a few wrong tries only the link works', async ({
	browser,
	page
}) => {
	const owner = await loginAs(await browser.newContext(), 'Olga');
	const slug = createEvent(owner.userId, {
		title: 'Herbstfest',
		fields: [{ type: 'long_text', label: 'Essenswunsch' }]
	});
	// an account without password: the mail goes out right away
	const paula = await loginAs(await browser.newContext(), 'Paula Code');
	const codeOf = (email: string) =>
		outbox(email)
			.at(-1)!
			.subject.match(/^(\d{6}) /)![1];
	const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

	await page.goto(`/e/${slug}?answer=yes`);
	await ready(page);
	await page
		.locator('p', { hasText: 'Schon ein Konto?' })
		.getByRole('link', { name: 'Anmelden' })
		.click();
	// the login view is a client-side navigation: wait for it, not just for hydration
	await expect(page.getByRole('heading', { name: 'Willkommen zu Herbstfest!' })).toBeVisible();
	await page.getByLabel('E-Mail', { exact: true }).fill(paula.email);
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByRole('heading', { name: 'Schau in dein Postfach' })).toBeVisible();
	const field = page.getByLabel('Code aus der E-Mail');
	await expect(field).toBeFocused();
	const code = codeOf(paula.email);
	expect(outbox(paula.email).at(-1)!.text).toContain(code);

	await field.fill(wrong(code));
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	await expect(page.getByRole('alert')).toHaveText(/Der Code stimmt nicht/);
	// spaces are fine („123 456“)
	await field.fill(`${code.slice(0, 3)} ${code.slice(3)}`);
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	// logged in, in this tab, back at the event's form
	await page.waitForURL(new RegExp(`/e/${slug}\\?answer=yes`));
	await expect(page.getByLabel('Essenswunsch')).toBeVisible();
});

test('after five wrong codes the code is dead – the link from the same mail still works', async ({
	browser
}, testInfo) => {
	test.skip(testInfo.project.name !== 'desktop', 'server-side behaviour – once is enough');
	const lea = await loginAs(await browser.newContext(), 'Lea Code');
	const token = createLogin(lea.email, '424242');
	const ctx = await browser.newContext({ locale: 'de-DE' });
	const tryCode = (code: string) =>
		ctx.request.post('/login?/code', {
			form: { email: lea.email, code, next: '' },
			headers: { origin: 'http://localhost:4317', 'x-sveltekit-action': 'true' },
			maxRedirects: 0
		});

	// control: the same post with the right code logs in
	const tim = await loginAs(await browser.newContext(), 'Tim Code');
	createLogin(tim.email, '135790');
	const ok = await (
		await browser.newContext()
	).request.post('/login?/code', {
		form: { email: tim.email, code: '135790', next: '' },
		headers: { origin: 'http://localhost:4317', 'x-sveltekit-action': 'true' }
	});
	expect((await ok.json()).type).toBe('redirect');

	for (let i = 0; i < 5; i++) {
		const res = await tryCode('000000');
		expect((await res.json()).type).toBe('failure');
	}
	// the right code – too late
	expect((await (await tryCode('424242')).json()).type).toBe('failure');

	// the link from the same mail still works
	const other = await ctx.newPage();
	await other.goto(`/auth/link?token=${encodeURIComponent(token)}`);
	await expect(other.getByRole('heading', { name: 'Meine Veranstaltungen' })).toBeVisible();
	await ctx.close();
});
