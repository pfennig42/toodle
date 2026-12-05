import Database from 'better-sqlite3';
import { expect, test, type Page } from '@playwright/test';
import {
	answerGrid,
	createEvent,
	declineViaChange,
	eventIdOf,
	loginAs,
	passDeadline,
	ready
} from './helpers';

/** Status of the account's registration for the event (null: none) */
function statusOf(userId: string, slug: string): string | null {
	const db = new Database('e2e/.tmp/test.db', { readonly: true });
	const row = db
		.prepare(
			`select r.status from registration r join event e on e.id = r.event_id
			 where r.user_id = ? and e.slug = ?`
		)
		.get(userId, slug) as { status: string } | undefined;
	db.close();
	return row?.status ?? null;
}

/** The three days of the test events (20–22 days from now) */
const dayRow = (page: Page, i: number, answer: 'dabei' | 'noch unklar' | 'nicht da') =>
	page.getByRole('radio', { name: new RegExp(`: ${answer}$`) }).nth(i);

test('dabei · klär ich noch · leider nicht – per day, also without an account', async ({
	browser,
	page,
	context
}) => {
	const olga = await loginAs(await browser.newContext(), 'Olga Orga');
	const slug = createEvent(olga.userId, {
		title: 'Weihnachtsbauhütte',
		fields: [{ type: 'short_text', label: 'Was bringst du mit?' }],
		attendeeVisibility: 'participants'
	});

	// --- with an account: still deciding about the last day
	const mia = await loginAs(context, 'Mia');
	await page.goto(`/e/${slug}`);
	await ready(page);
	// the grid right on the event page, like a date poll
	await answerGrid(page, ['noch unklar', 'noch unklar', 'nicht da']);
	await expect(page.getByRole('heading', { name: 'Muss ich noch klären' })).toBeVisible();
	await expect(dayRow(page, 0, 'dabei')).toHaveCount(0); // ✓ only in the full form
	await expect(dayRow(page, 2, 'nicht da')).toBeChecked();
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Du klärst noch')).toBeVisible();
	await expect(page.locator('.days-line')).toContainText('?');
	expect(statusOf(mia.userId, slug)).toBe('maybe');

	// … then sure after all: „Ändern“ shows the grid with the answer so far
	await page.getByRole('button', { name: 'Ändern', exact: true }).click();
	await expect(dayRow(page, 0, 'noch unklar')).toBeChecked();
	await expect(dayRow(page, 2, 'nicht da')).toBeChecked();
	await answerGrid(page, ['dabei', 'dabei']);
	// the full form, days filled in – without any ✓ it can't be sent
	await expect(dayRow(page, 0, 'dabei')).toBeChecked();
	await dayRow(page, 0, 'noch unklar').check();
	await dayRow(page, 1, 'noch unklar').check();
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	await expect(page.getByText(/Für mindestens einen Tag musst du „dabei“ auswählen/)).toBeVisible();
	await dayRow(page, 0, 'dabei').check();
	await dayRow(page, 1, 'dabei').check();
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	await expect(page.getByText('Du bist dabei!')).toBeVisible();
	expect(statusOf(mia.userId, slug)).toBe('active');

	// … and can't come after all
	await declineViaChange(page, 'Bin krank, sorry!');
	await expect(page.getByText('Du hast abgesagt')).toBeVisible();
	expect(statusOf(mia.userId, slug)).toBe('declined');

	// --- without an account: only a name; this device can change it later
	const anon = await browser.newContext({ locale: 'de-DE' });
	const guest = await anon.newPage();
	await guest.goto(`/e/${slug}`);
	await ready(guest);
	await answerGrid(guest, ['nicht da', 'nicht da', 'nicht da']);
	await expect(
		guest.getByText('Allen in der Liste „Wer kommt?“ zeigen, dass ich nicht komme')
	).toBeVisible();
	await guest.getByRole('button', { name: 'Absagen' }).click();
	await expect(guest.getByText('Gib bitte deinen Namen an.')).toBeVisible();
	await guest.getByLabel('Name', { exact: true }).fill('Tante Erna');
	await guest.getByRole('button', { name: 'Absagen' }).click();
	await expect(guest.getByText('Du hast abgesagt')).toBeVisible();
	await guest.reload();
	await expect(guest.getByText('Du hast abgesagt')).toBeVisible();
	await guest.getByRole('button', { name: 'Ändern', exact: true }).click();
	await answerGrid(guest, ['noch unklar', 'noch unklar', 'noch unklar']);
	await expect(guest.getByLabel('Name', { exact: true })).toHaveValue('Tante Erna');
	await guest.getByRole('button', { name: 'Speichern' }).click();
	await expect(guest.getByText('Du klärst noch')).toBeVisible();

	// --- the organizers see both
	const orga = await (await browser.newContext({ locale: 'de-DE' })).newPage();
	const olgaZwei = await loginAs(orga.context(), 'Olga Zwei');
	const db = new Database('e2e/.tmp/test.db');
	db.prepare('insert into event_organizer (event_id, user_id, created_at) values (?, ?, ?)').run(
		eventIdOf(slug),
		olgaZwei.userId,
		Math.floor(Date.now() / 1000)
	);
	db.close();
	await orga.goto(`/events/${eventIdOf(slug)}/participants`);
	await ready(orga);
	await expect(orga.getByText('1 klären noch')).toBeVisible();
	await expect(orga.getByText('1 abgesagt')).toBeVisible();
	await orga.getByRole('button', { name: 'Klärt noch', exact: true }).click();
	const persons = orga.locator('.person');
	await expect(persons).toHaveCount(1);
	await persons.first().locator('summary').click();
	await expect(persons.first().getByText('Tante Erna')).toBeVisible();
	await expect(persons.first().getByText(/Nur mit Namen geantwortet/)).toBeVisible();
	await orga.getByRole('button', { name: 'Abgesagt', exact: true }).click();
	await expect(persons.first().locator('strong', { hasText: 'Mia' })).toBeVisible();
	await persons.first().locator('summary').click();
	await expect(persons.first().getByText('Bin krank, sorry!')).toBeVisible();

	// --- after the deadline: no new answers, but saying no still works
	passDeadline(slug);
	const late = await (await browser.newContext({ locale: 'de-DE' })).newPage();
	await late.goto(`/e/${slug}`);
	await expect(late.getByRole('link', { name: 'Muss ich noch klären' })).toHaveCount(0);
	await late.getByRole('link', { name: 'Kannst du nicht? Sag kurz ab.' }).click();
	await ready(late);
	await late.getByLabel('Name', { exact: true }).fill('Spät Dran');
	await late.getByRole('button', { name: 'Absagen' }).click();
	await expect(late.getByText('Du hast abgesagt')).toBeVisible();
	await anon.close();
});
