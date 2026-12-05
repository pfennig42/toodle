import { expect, test } from '@playwright/test';
import { ready } from './helpers';

// picking someone in the table scrolls to the map – at once, so clicks land where they aim
test.use({ contextOptions: { reducedMotion: 'reduce' } });

test('the start page shows the idea and leads to a working example – nothing is saved', async ({
	page
}) => {
	// a still picture, so the people in it stay where they are
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	await ready(page);
	await expect(
		page.getByRole('heading', {
			name: 'Anmeldung für Veranstaltungen, mit Fahrgemeinschaften gleich dabei.'
		})
	).toBeVisible();
	await expect(page.getByRole('group', { name: /Zwei Autos fahren los/ })).toBeVisible();
	// the people in the picture can be tapped – and lead into the example as themselves
	await page.getByRole('button', { name: 'Jonas', exact: true }).click();
	await expect(page.getByText('fährt, drei Plätze frei. Nimmt Lena und Mia mit.')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Im Beispiel ansehen' })).toHaveAttribute(
		'href',
		'/demo?as=jonas'
	);
	// shared links get a title and the picture
	await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/og\.png$/);
	expect((await page.request.get('/og.png')).ok()).toBe(true);

	await page.getByRole('link', { name: 'Beispiel ausprobieren' }).click();
	await expect(
		page.getByRole('heading', { name: 'Weinfest in Hambach', exact: true })
	).toBeVisible();

	// first: the scene, and who you want to be – Lena is picked already
	await expect(page.getByText('Am Samstag ist Weinfest in Hambach.')).toBeVisible();
	await expect(page.getByRole('radio', { name: /Lena sucht eine Mitfahrt/ })).toBeChecked();
	await page.getByRole('button', { name: 'Loslegen' }).click();

	// Lena looks for a ride: everyone on one map, below it a table of everybody – drivers
	// first, the one on her way on top; also who comes otherwise, isn't sure or can't come
	await expect(page.locator('.rides-map canvas')).toBeVisible();
	const drivers = page.locator('tr.ride');
	await expect(drivers.first()).toContainText('Kemal');
	await expect(drivers.first()).toContainText('liegt auf dem Weg');
	await expect(page.locator('.roster')).toContainText('Ben');
	await expect(page.locator('.roster')).toContainText('Lea');
	// a name shows the details on the map: how to reach them, and the button
	const pick = page.locator('aside.pick');
	// Lena can also be picked up in Eppelheim: Sara from the south-west meets her there
	await drivers.filter({ hasText: 'Sara' }).getByRole('button').click();
	await expect(pick).toBeInViewport({ ratio: 0.99 });
	// where to meet: up to her – the place on Sara's way comes first
	await pick.getByRole('button', { name: 'Treffpunkt festlegen' }).click();
	await expect(pick.getByRole('radio').first()).toHaveAccessibleName('Eppelheim');
	await drivers.first().getByRole('button').click();
	await expect(page.locator('aside.pick')).toBeInViewport({ ratio: 0.99 });
	await expect(pick.getByRole('link', { name: /kemal@example\.org/ })).toBeVisible();
	await pick.getByRole('button', { name: 'Ich fahre bei Kemal mit' }).click();
	await expect(page.getByText('In echt bekäme Kemal jetzt eine Mail.')).toBeVisible();
	await expect(page.getByText('Du fährst bei Kemal mit')).toBeVisible();

	// changed her mind right away: the toast takes it back
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.getByText('Zurückgenommen. Niemand hat etwas davon erfahren.')).toBeVisible();
	await drivers.first().getByRole('button').click();
	await expect(page.locator('aside.pick')).toBeInViewport({ ratio: 0.99 });
	await pick.getByRole('button', { name: 'Ich fahre bei Kemal mit' }).click();
	await expect(page.getByText('Du fährst bei Kemal mit')).toBeVisible();

	// riding with Kemal, she can still go with someone else instead
	await drivers.filter({ hasText: 'Sara' }).getByRole('button').click();
	await expect(pick).toBeInViewport({ ratio: 0.99 });
	// no meeting point unless chosen – Sara comes via Eppelheim, so Lena picks it
	await pick.getByRole('button', { name: 'Treffpunkt festlegen' }).click();
	await pick.getByRole('radio', { name: 'Eppelheim' }).check({ force: true });
	await pick.getByRole('button', { name: 'Stattdessen bei Sara mitfahren' }).click();
	await expect(page.getByText('Du fährst jetzt bei Sara statt bei Kemal mit.')).toBeVisible();
	await expect(page.getByText('Du fährst bei Sara mit')).toBeVisible();
	// it can be changed or left open later
	const you = page.locator('.you');
	await expect(you.getByText('Treffpunkt: Eppelheim')).toBeVisible();
	await you.getByRole('button', { name: 'Entfernen' }).click();
	await expect(you.getByRole('button', { name: 'Treffpunkt festlegen' })).toBeVisible();
	// later, from Sara's card: where to meet is one tap away
	await drivers.filter({ hasText: 'Sara' }).getByRole('button').click();
	await expect(pick).toBeInViewport({ ratio: 0.99 });
	await pick.getByRole('button', { name: 'Treffpunkt festlegen' }).click();
	await pick.getByRole('radio', { name: 'Eppelheim' }).check({ force: true });
	await pick.getByRole('button', { name: 'Speichern' }).click();
	await expect(you.getByText('Treffpunkt: Eppelheim')).toBeVisible();
	await expect(pick.getByText('Treffpunkt: Eppelheim')).toBeVisible();

	// the other side: Jonas drives and already takes Mia
	await page.getByRole('link', { name: 'Jonas fährt mit dem Auto' }).click();
	await expect(page.getByText('Fahren bei dir mit')).toBeVisible();
	await expect(page.locator('.you').getByText('Mia', { exact: true })).toBeVisible();

	// start over: Lena rides with nobody again
	await page.getByRole('button', { name: 'Beispiel zurücksetzen' }).click();
	await page.getByRole('link', { name: 'Lena sucht eine Mitfahrt' }).click();
	await page.locator('tr.ride').first().getByRole('button').click();
	await expect(page.locator('aside.pick')).toBeInViewport({ ratio: 0.99 });
	await expect(page.getByRole('button', { name: 'Ich fahre bei Kemal mit' })).toBeVisible();
});

test('the way back stays the way back after riding along', async ({ page }) => {
	// the form posts to the page with its query: `?dir=from` must survive the reload
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/demo?step=rides&dir=from');
	await ready(page);
	await page.locator('tr.ride').first().getByRole('button').click();
	await page
		.locator('aside.pick')
		.getByRole('button', { name: /^Ich fahre bei/ })
		.click();
	await expect(page.getByText(/^Du fährst bei/)).toBeVisible();
	await expect(page).toHaveURL(/dir=from/);
	await expect(page.getByRole('link', { name: 'Abreise' })).toHaveAttribute('aria-current', 'page');
});

test('event pages carry their own title for link previews', async ({ page }) => {
	await page.goto('/demo');
	await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
		'content',
		'Beispiel: Weinfest in Hambach'
	);
});
