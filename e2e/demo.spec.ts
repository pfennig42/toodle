import { expect, test } from '@playwright/test';
import { ready } from './helpers';

test('the start page shows the idea and leads to a working example – nothing is saved', async ({
	page
}) => {
	await page.goto('/');
	await ready(page);
	await expect(
		page.getByRole('heading', { name: 'Event sign-up with carpooling built in.' })
	).toBeVisible();
	await expect(page.getByRole('img', { name: /two cars drive to the event/ })).toBeVisible();
	// shared links get a title and the picture
	await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/og\.png$/);
	expect((await page.request.get('/og.png')).ok()).toBe(true);

	await page.getByRole('link', { name: 'Try the example' }).click();
	await expect(page.getByRole('heading', { name: 'Open day at Hof Linde' })).toBeVisible();

	// Lena looks for a ride: drivers first, the one on her way on top
	const drivers = page.locator('.ride');
	await expect(drivers.first()).toContainText('Kemal');
	await drivers.first().getByRole('button', { name: 'Ich fahre bei Kemal mit' }).click();
	await expect(page.getByText('In echt bekäme Kemal jetzt eine Mail.')).toBeVisible();
	await expect(page.getByText('Du fährst bei Kemal mit')).toBeVisible();

	// the other side: Jonas drives and already takes Mia
	await page.getByRole('link', { name: 'Jonas fährt mit dem Auto' }).click();
	await expect(page.getByText('Fahren bei dir mit')).toBeVisible();
	await expect(page.locator('.together').getByText('Mia', { exact: true })).toBeVisible();

	// start over: Lena rides with nobody again
	await page.getByRole('button', { name: 'Beispiel zurücksetzen' }).click();
	await page.getByRole('link', { name: 'Lena sucht eine Mitfahrt' }).click();
	await expect(page.getByRole('button', { name: 'Ich fahre bei Kemal mit' })).toBeVisible();
});

test('event pages carry their own title for link previews', async ({ page }) => {
	await page.goto('/demo');
	await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
		'content',
		'Beispiel: Open day at Hof Linde'
	);
});
