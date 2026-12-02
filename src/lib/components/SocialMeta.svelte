<script lang="ts">
	import { asset } from '$app/paths';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	/**
	 * What a shared link shows in messengers and social apps (Open Graph). One picture for all:
	 * the map with cars picking people up – so every invitation explains toodle on the side.
	 * Only pages that are meant to be shared use this (start page, event page, demo).
	 */
	let { title, description }: { title: string; description: string } = $props();

	const image = $derived(new URL(asset('og.png'), page.url.origin).href);
</script>

<svelte:head>
	<meta name="description" content={description} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="toodle" />
	<meta property="og:locale" content={getLocale()} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={page.url.origin + page.url.pathname} />
	<meta property="og:image" content={image} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={m.og_image_alt()} />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>
