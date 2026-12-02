<script lang="ts">
	import '#lib/styles/global.css';
	import { asset, resolve } from '$app/paths';
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '#lib/components/Icon.svelte';
	import LocaleSwitch from '#lib/components/LocaleSwitch.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { toast } from '#lib/toast.svelte.js';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	// Marker for end-to-end tests (and CSS, if ever needed): the app is interactive now.
	onMount(() => {
		document.documentElement.dataset.hydrated = '';
		online = navigator.onLine;
		const update = () => (online = navigator.onLine);
		window.addEventListener('online', update);
		window.addEventListener('offline', update);
		return () => {
			window.removeEventListener('online', update);
			window.removeEventListener('offline', update);
		};
	});

	// A soft cross-fade between pages where the browser can do it (View Transitions API).
	onNavigate((navigation) => {
		if (
			!document.startViewTransition ||
			navigation.from?.url.pathname === navigation.to?.url.pathname
		)
			return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		return new Promise((done) => {
			document.startViewTransition(async () => {
				done();
				await navigation.complete;
			});
		});
	});

	let online = $state(true);

	// "You're logged in" – once after the login link
	$effect(() => {
		if (data.flash === 'login' && data.user)
			toast.show(m.login_flash({ name: data.user.name ?? '' }));
	});

	// Logged out (also when a session expired): drop the offline copy of the previous user's pages.
	$effect(() => {
		if (!data.user) navigator.serviceWorker?.controller?.postMessage('clear-pages');
	});

	const isActive = (path: string) =>
		path === '/'
			? page.url.pathname === '/' || page.url.pathname.startsWith('/events')
			: page.url.pathname.startsWith(path);
</script>

<svelte:head>
	<title>{m.app_name()}</title>
</svelte:head>

<div class="shell" class:has-bottom-nav={!!data.user}>
	<header class="topbar">
		<a class="brand" href={resolve('/')}>
			<img src={asset('icons/favicon.svg')} alt="" width="30" height="30" />
			<span class="wordmark">toodle<span class="dot">.</span><span class="tld">lu</span></span>
		</a>

		{#if data.user}
			<nav class="top-nav" aria-label={m.nav_main()}>
				<a href={resolve('/')} aria-current={isActive('/') ? 'page' : undefined}>{m.nav_home()}</a>
				<a href={resolve('/profile')} aria-current={isActive('/profile') ? 'page' : undefined}
					>{m.nav_profile()}</a
				>
			</nav>
		{:else if !isActive('/login')}
			<a class="btn small" href={resolve('/login')}>{m.login_title()}</a>
		{/if}
	</header>

	{#if !online}
		<p class="notice callout-neutral offline" role="status">{m.offline_banner()}</p>
	{/if}

	<main>
		{@render children()}
	</main>

	<footer>
		{#if !data.user}
			<!-- logged in, these live in the profile -->
			<div class="prefs">
				<LocaleSwitch />
				<ThemeToggle initial={data.theme} />
			</div>
		{/if}
		<p class="tagline">{m.tagline()}</p>
		<p class="links">
			<a href={resolve('/about')}>{m.footer_about()}</a>
			<a href={resolve('/privacy')}>{m.footer_privacy()}</a>
			<a href={resolve('/imprint')}>{m.footer_imprint()}</a>
			<a href="https://pfennig.tech" rel="noopener">{m.footer_by()}</a>
		</p>
		<p class="version">toodle {__TOODLE_VERSION__}</p>
	</footer>
</div>

{#if data.user}
	<nav class="bottom-nav" aria-label={m.nav_main()}>
		<a href={resolve('/')} aria-current={isActive('/') ? 'page' : undefined}>
			<Icon name="calendar" />
			<span>{m.nav_home()}</span>
		</a>
		<a href={resolve('/profile')} aria-current={isActive('/profile') ? 'page' : undefined}>
			<Icon name="user" />
			<span>{m.nav_profile()}</span>
		</a>
	</nav>
{/if}

<Toast />

<style>
	.shell {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		max-width: var(--content-width);
		margin: 0 auto;
		padding: env(safe-area-inset-top, 0) var(--space-4) env(safe-area-inset-bottom, 0);
	}

	/* Pages that need room (the organizers' tables) widen the whole column. */
	.shell:has(:global(.wide)) {
		max-width: var(--wide-width);
	}

	.topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		padding-block: var(--space-3);
	}

	.brand {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		min-height: var(--touch);
		font-weight: 700;
		font-size: var(--fs-headline);
		letter-spacing: -0.01em;
		color: var(--text);
		text-decoration: none;
	}

	.wordmark .dot {
		color: var(--highlight);
	}

	.wordmark .tld {
		font-weight: 400;
	}

	.top-nav {
		display: flex;
		gap: 2px;
		padding: 2px;
		border-radius: calc(var(--radius) + 2px);
		background: var(--surface-2);
	}

	.top-nav a {
		display: inline-flex;
		align-items: center;
		min-height: 2.25rem;
		padding-inline: var(--space-3);
		border-radius: var(--radius);
		color: var(--text-muted);
		font-size: var(--fs-callout);
		font-weight: 500;
		text-decoration: none;
	}

	.top-nav a:hover {
		color: var(--text);
	}

	.top-nav a[aria-current='page'] {
		background: var(--surface);
		box-shadow: var(--shadow-1);
		color: var(--text);
		font-weight: 600;
	}

	.offline {
		margin-bottom: var(--space-3);
	}

	main {
		flex: 1;
		padding-block: var(--space-4) var(--space-8);
	}

	footer {
		display: grid;
		justify-items: center;
		gap: var(--space-2);
		padding-block: var(--space-6);
		border-top: 1px solid var(--separator);
		font-size: var(--fs-caption);
		text-align: center;
	}

	footer p {
		margin: 0;
	}

	.prefs {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--space-2);
		margin-bottom: var(--space-2);
	}

	.prefs :global(select) {
		width: auto;
		min-height: 2.25rem;
		font-size: var(--fs-caption);
	}

	.prefs :global(.segmented > button) {
		min-height: 2rem;
		font-size: var(--fs-caption);
	}

	.tagline {
		color: var(--accent);
		font-weight: 600;
		font-size: var(--fs-callout);
	}

	.links {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--space-1) var(--space-3);
	}

	.links a {
		color: var(--text-muted);
		text-decoration: none;
	}

	.links a:hover {
		color: var(--text);
		text-decoration: underline;
	}

	.version {
		color: var(--text-muted);
		font-family: var(--font-mono);
		font-size: 0.75rem;
	}

	.bottom-nav {
		display: none;
	}

	@media (max-width: 40rem) {
		.top-nav {
			display: none;
		}

		.has-bottom-nav footer {
			padding-bottom: calc(var(--bottom-nav-height) + var(--space-6));
		}

		.bottom-nav {
			position: fixed;
			inset: auto 0 0 0;
			z-index: 10;
			display: flex;
			justify-content: space-around;
			padding-bottom: env(safe-area-inset-bottom, 0);
			background: color-mix(in srgb, var(--surface) 88%, transparent);
			backdrop-filter: blur(14px) saturate(1.4);
			border-top: 1px solid var(--separator);
			/* comes back a moment after typing ends – see below */
			transition: visibility 0s linear 0.4s;
		}

		.bottom-nav a {
			flex: 1;
			display: flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			gap: 2px;
			height: var(--bottom-nav-height);
			color: var(--text-muted);
			text-decoration: none;
			font-size: var(--fs-caption);
		}

		.bottom-nav a[aria-current='page'] {
			color: var(--accent);
			font-weight: 600;
		}

		/*
		 * While typing, the on-screen keyboard needs the space: hide at once. Show again only
		 * after a short delay – otherwise the nav pops up under the finger when a tap on a
		 * button near the bottom moves the focus away, and the tap hits the nav instead.
		 * Checkboxes and switches don't open a keyboard, so they don't count.
		 */
		:global(
				:root:has(
					input:not([type='checkbox'], [type='radio'], [type='button'], [type='submit']):focus,
					select:focus,
					textarea:focus
				)
			)
			.bottom-nav {
			visibility: hidden;
			transition-delay: 0s;
		}
	}

	/* page transition: a quick fade, the header stays put */
	:global(::view-transition-old(root)),
	:global(::view-transition-new(root)) {
		animation-duration: 0.16s;
	}
</style>
