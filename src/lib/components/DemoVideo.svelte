<script lang="ts">
	import { asset } from '$app/paths';
	import { onThemeChange, prefersDark } from '#lib/map-style.js';

	/**
	 * The start page's demo film (recorded by e2e/video, `npm run video`): in German or English,
	 * light or dark like the page, upright on phones and wide from 40rem on. Which one only the
	 * browser knows, so the film comes in after the page has loaded; until then the box already
	 * has its size. It plays muted in a loop while it's on screen; with reduced motion it waits
	 * for a tap on play. It always shows controls, so it can be started by hand where the
	 * browser won't autoplay (e.g. power saving).
	 */
	let { lang, label }: { lang: string; label: string } = $props();

	let dark = $state(false);
	let wide = $state(false);
	let still = $state(false);
	let mounted = $state(false);
	let video = $state<HTMLVideoElement>();

	type Film = `video/demo-${'de' | 'en'}-${'light' | 'dark'}-${'portrait' | 'landscape'}`;
	const name = $derived<Film>(
		`video/demo-${lang === 'de' ? 'de' : 'en'}-${dark ? 'dark' : 'light'}-${wide ? 'landscape' : 'portrait'}`
	);

	$effect(() => {
		const width = matchMedia('(min-width: 40rem)');
		const motion = matchMedia('(prefers-reduced-motion: reduce)');
		const read = () => {
			dark = prefersDark();
			wide = width.matches;
			still = motion.matches;
		};
		read();
		mounted = true;
		const offTheme = onThemeChange(read);
		width.addEventListener('change', read);
		motion.addEventListener('change', read);
		return () => {
			offTheme();
			width.removeEventListener('change', read);
			motion.removeEventListener('change', read);
		};
	});

	// only plays while it's on screen
	$effect(() => {
		const el = video;
		if (!el || still) return;
		const seen = new IntersectionObserver(([entry]) => {
			if (entry.isIntersecting) el.play().catch(() => {});
			else el.pause();
		});
		seen.observe(el);
		return () => seen.disconnect();
	});
</script>

<figure class="demo-video">
	{#if mounted}
		{#key name}
			<video
				bind:this={video}
				aria-label={label}
				poster={asset(`${name}.jpg`)}
				muted
				loop
				playsinline
				preload={still ? 'none' : 'auto'}
				controls
			>
				<!-- MP4 first: Vivaldi on Linux picks the VP9 WebM and then stalls -->
				<source src={asset(`${name}.mp4`)} type="video/mp4" />
				<source src={asset(`${name}.webm`)} type="video/webm" />
			</video>
		{/key}
	{/if}
</figure>

<style>
	.demo-video {
		margin: 0;
		align-self: center;
		width: min(100%, 22rem, calc(80svh * 9 / 16));
		aspect-ratio: 9 / 16;
		overflow: hidden;
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		background: var(--surface-2);
	}

	/* wide: a little wider than the text column, so the app in it stays readable */
	@media (min-width: 40rem) {
		.demo-video {
			width: min(52rem, 100vw - 2 * var(--space-4));
			aspect-ratio: 16 / 9;
		}
	}

	video {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
</style>
