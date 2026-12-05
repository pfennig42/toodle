import { expect, test } from '@playwright/test';
import { loginAs } from './helpers';

// Typing before the JavaScript has loaded (slow mobile network) must not lose input.
test('input made before hydration survives', async ({ page, context }) => {
	await loginAs(context, 'Slow Sam');
	await page.route('**/_app/immutable/**', async (route) => {
		await new Promise((r) => setTimeout(r, 1500));
		await route.continue();
	});
	await page.goto('/events/new', { waitUntil: 'commit' });
	await page.getByLabel('Titel', { exact: true }).fill('Früh getippt');
	await page.getByLabel('Beginn', { exact: true }).fill('2030-05-01');
	await page.getByLabel('Beginn: Uhrzeit angeben').click();
	await page.getByLabel('Beginn: Uhrzeit (freiwillig)').fill('10:00');
	await page.waitForSelector('html[data-hydrated]');
	await expect(page.getByLabel('Titel', { exact: true })).toHaveValue('Früh getippt');
	// after hydration the plain date input became the range calendar – the date carried over
	await expect(page.getByRole('button', { name: /^Zeitraum/ })).toContainText('1. Mai 2030');
	await expect(page.getByLabel('Beginn: Uhrzeit (freiwillig)')).toHaveValue('10:00');
});
