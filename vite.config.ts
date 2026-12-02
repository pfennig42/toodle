import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			// The origin check for form posts is done in hooks.server.ts (handleCsrf) instead: same
			// rule, but the one-click unsubscribe (RFC 8058) must accept posts from mail providers.
			csrf: { trustedOrigins: ['*'] },
			// Everything comes from this origin: map tiles and the address search are proxied
			// (/api/tiles, /api/geocode), external URLs are plain links. SvelteKit adds nonces for
			// its inline scripts. Inline styles stay allowed (style attributes from Svelte and
			// Leaflet) – they can't run code.
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:', 'blob:'],
					'font-src': ['self'],
					'connect-src': ['self'],
					'worker-src': ['self'],
					'manifest-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'frame-ancestors': ['none']
				}
			}
		}),

		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			emitTsDeclarations: true,
			// No locale in the URL: explicit choice (cookie) → browser language → German
			strategy: ['cookie', 'preferredLanguage', 'baseLocale']
		})
	],
	// shown in the footer: which version an instance runs
	define: { __TOODLE_VERSION__: JSON.stringify(version) },
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
