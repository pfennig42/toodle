import { expect, test, type Page } from '@playwright/test';
import { createEvent, loginAs } from './helpers';

/**
 * Screenshots of the main pages, light and dark, on both screen sizes – so a change to the
 * shared styles shows up as a picture before it shows up in production. Anything that depends
 * on today's date (the demo's Saturday, „in 3 Wochen“, the day grid) or on the release is masked.
 *
 * After an intended change: `npx playwright test e2e/screens.spec.ts --update-snapshots`
 * and look at the new pictures before committing them.
 */

const schemes = ['light', 'dark'] as const;

async function snap(page: Page, name: string, masks: string[] = [], fullPage = true) {
	await page.evaluate(() => document.fonts.ready);
	await expect(page).toHaveScreenshot(`${name}.png`, {
		fullPage,
		animations: 'disabled',
		caret: 'hide',
		mask: ['.version', ...masks].map((s) => page.locator(s)),
		maxDiffPixelRatio: 0.01
	});
}

for (const scheme of schemes) {
	test.describe(`${scheme}`, () => {
		test.use({ colorScheme: scheme, reducedMotion: 'reduce' });

		test(`start page, about and login (${scheme})`, async ({ page }) => {
			await page.goto('/');
			// the demo film comes in after load and plays – only its frame counts
			await snap(page, `start-${scheme}`, ['.demo-video video']);
			await page.goto('/about');
			await snap(page, `about-${scheme}`);
			await page.goto('/login');
			await snap(page, `login-${scheme}`);
		});

		test(`the example (${scheme})`, async ({ page }) => {
			await page.goto('/demo?step=rides');
			// only the first screen: further down, dates of varying length wrap differently;
			// the map's tiles come from the network – only its frame counts
			await snap(page, `demo-${scheme}`, ['.facts .when', '.leg-line', '.map-box'], false);
		});

		test(`the example, first step (${scheme})`, async ({ page }) => {
			await page.goto('/demo');
			await snap(page, `demo-start-${scheme}`, ['.facts .when'], false);
		});

		test(`an event page for visitors (${scheme})`, async ({ browser, page }) => {
			const owner = await loginAs(await browser.newContext(), 'Olga');
			const slug = createEvent(owner.userId, {
				title: 'Sommerfest',
				fields: [{ type: 'travel', label: 'Anreise', config: { directions: ['to', 'from'] } }]
			});
			await page.goto(`/e/${slug}`);
			// the dates (relative to today) wrap onto one or two lines – the same height every day
			await page
				.locator('.facts li:first-child')
				.evaluate((el: HTMLElement) =>
					Object.assign(el.style, { height: '4.5rem', overflow: 'hidden' })
				);
			await snap(page, `event-${scheme}`, ['.facts li:first-child', '.days']);
		});
	});
}
