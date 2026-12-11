import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/**
 * Records the demo video of the start page (e2e/video/, not part of the normal test run):
 * `npm run video` – see e2e/video/render.mjs, which records every variant one after the other.
 * Which one this run records comes from VIDEO_LANG (en, de), VIDEO_THEME (light, dark) and
 * VIDEO_SHAPE (portrait for phones, landscape for wider screens). Drawn bigger than the page so
 * text stays sharp: 720×1280 and 1920×1080.
 */
const lang = process.env.VIDEO_LANG === 'de' ? 'de' : 'en';
const theme = process.env.VIDEO_THEME === 'dark' ? 'dark' : 'light';
const shape = process.env.VIDEO_SHAPE === 'landscape' ? 'landscape' : 'portrait';
// wide: still the desktop layout (from 40rem), but not so wide that the app looks tiny
const VIEW = shape === 'portrait' ? { width: 360, height: 640 } : { width: 800, height: 450 };
const SCALE = shape === 'portrait' ? 2 : 2.4;

export default defineConfig({
	...base,
	testDir: 'e2e/video',
	testMatch: '*.video.ts',
	outputDir: 'e2e/.tmp-video',
	timeout: 360_000,
	projects: [
		{
			name: `${lang}-${theme}-${shape}`,
			use: {
				...base.use,
				locale: lang === 'de' ? 'de-DE' : 'en-US',
				actionTimeout: 10_000,
				// a fresh address per take, so the sign-up limit of the test server never kicks in
				extraHTTPHeaders: {
					'X-Forwarded-For': `198.51.100.${Math.floor(Math.random() * 250) + 1}`
				},
				viewport: VIEW,
				deviceScaleFactor: SCALE,
				colorScheme: theme,
				// the map on the graphics card, not in software (SwiftShader): otherwise every frame
				// of a zoom takes 100–200 ms to draw and the film stutters there. Without a GPU
				// Chrome falls back to software by itself.
				launchOptions: { args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] },
				// recorded by the film itself, at full resolution (demo.video.ts)
				video: 'off'
			}
		}
	],
	// a running test server is fine while working on the video
	webServer: { ...base.webServer!, reuseExistingServer: true } as typeof base.webServer
});
