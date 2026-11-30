import Database from 'better-sqlite3';
import { expect, test } from '@playwright/test';
import { createEvent, eventIdOf, loginAs, ready, registerDirect } from './helpers';

/** Hide somebody from „Wer kommt?“ directly in the database */
function hideFromList(userId: string) {
	const db = new Database('e2e/.tmp/test.db');
	db.prepare('update registration set show_in_list = 0 where user_id = ?').run(userId);
	db.close();
}

test('„Wer kommt?“: names and days for those who answered – public only when the organizers say so', async ({
	browser,
	page,
	context
}) => {
	const olgaCtx = await browser.newContext({ locale: 'de-DE' });
	const olga = await loginAs(olgaCtx, 'Olga Orga');
	const slug = createEvent(olga.userId, {
		title: 'Weihnachtsbauhütte',
		fields: [{ type: 'short_text', label: 'Was bringst du mit?' }],
		attendeeVisibility: 'participants'
	});
	const anna = await loginAs(await browser.newContext(), 'Anna');
	const ben = await loginAs(await browser.newContext(), 'Ben');
	registerDirect(slug, anna.userId, {});
	registerDirect(slug, ben.userId, {});
	hideFromList(ben.userId);

	// not answered yet: only the number
	const anon = await (await browser.newContext({ locale: 'de-DE' })).newPage();
	await anon.goto(`/e/${slug}`);
	await expect(anon.getByText('2 sind schon dabei')).toBeVisible();
	await expect(anon.locator('details.attendees')).toHaveCount(0);

	// Mia answers – sure on two days, not yet on the last one
	await loginAs(context, 'Mia');
	await page.goto(`/e/${slug}?answer=yes`);
	await ready(page);
	await expect(
		page.getByRole('checkbox', { name: /Mich in der Liste „Wer kommt\?“ zeigen/ })
	).toBeChecked();
	await page
		.getByRole('radio', { name: /: noch unklar$/ })
		.nth(2)
		.check();
	await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
	await expect(page.getByText('✓ Du bist dabei!')).toBeVisible();

	// now the list is there: Anna and Mia by name, Ben only counted
	await page.getByText('3 sind schon dabei').click();
	const list = page.locator('details.attendees');
	await expect(list.getByRole('rowheader', { name: 'Anna' })).toBeVisible();
	const mia = list.getByRole('row', { name: /Mia/ });
	await expect(mia.getByRole('cell')).toHaveText([/●\s*dabei/, /●\s*dabei/, /\?\s*noch unklar/]);
	await expect(list.getByRole('rowheader', { name: 'Ben' })).toHaveCount(0);
	await expect(list.getByText('Dazu 1 ohne Namen in der Liste.')).toBeVisible();

	// the organizers open it for everybody with the link – after a confirmation
	const settings = await olgaCtx.newPage();
	await settings.goto(`/events/${eventIdOf(slug)}/details`);
	await ready(settings);
	const group = settings.getByRole('group', { name: 'Wer kommt?' });
	await expect(group.getByRole('radio', { name: /Für Teilnehmende/ })).toBeChecked();
	await group.getByRole('radio', { name: /Für alle mit Link/ }).check();
	await group.getByRole('checkbox', { name: /mehr Leute sichtbar/ }).check();
	await settings.getByRole('button', { name: 'Speichern' }).click();
	await expect(settings.getByText('Gespeichert')).toBeVisible();

	await anon.reload();
	await anon.getByText('3 sind schon dabei').click();
	await expect(
		anon.locator('details.attendees').getByRole('rowheader', { name: 'Mia' })
	).toBeVisible();
	// names and days only – nothing from the form
	await expect(anon.locator('details.attendees')).not.toContainText('Was bringst du mit');
	await olgaCtx.close();
});
