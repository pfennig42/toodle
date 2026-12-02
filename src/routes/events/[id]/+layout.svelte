<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '#lib/components/Icon.svelte';
	import StateBadge from '#lib/components/StateBadge.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const id = $derived(data.event.id);

	/** Everything that sets the event up – one tab, its parts in a segmented control. */
	const settingsPages = $derived([
		{ href: resolve('/events/[id]/details', { id }), label: m.event_tab_details() },
		{ href: resolve('/events/[id]/form', { id }), label: m.event_tab_form() },
		{ href: resolve('/events/[id]/team', { id }), label: m.event_tab_team() },
		{ href: resolve('/events/[id]/settings', { id }), label: m.settings_general() }
	]);
	const inSettings = $derived(settingsPages.some((p) => p.href === page.url.pathname));

	/** One row of tabs: what happens around the guests, and setting the event up. */
	const tabs = $derived([
		{ href: resolve('/events/[id]', { id }), label: m.event_tab_overview(), active: false },
		{
			href: resolve('/events/[id]/participants', { id }),
			label: m.event_tab_participants(),
			active: false
		},
		{
			href: resolve('/events/[id]/planning', { id }),
			label: m.event_tab_planning(),
			active: false
		},
		{ href: resolve('/events/[id]/rides', { id }), label: m.event_tab_rides(), active: false },
		{ href: settingsPages[0].href, label: m.event_tab_settings(), active: true }
	]);
	const current = (tab: { href: string; active: boolean }) =>
		tab.active ? inSettings : page.url.pathname === tab.href;

	/* On phones the tab row scrolls sideways: keep the current tab in sight. */
	let tabsEl = $state<HTMLElement>();
	$effect(() => {
		void page.url.pathname;
		tabsEl
			?.querySelector('[aria-current="page"]')
			?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	});
</script>

<svelte:head><title>{data.event.title} · {m.app_name()}</title></svelte:head>

<div class="event-head">
	<div class="title">
		<h1>{data.event.title}</h1>
		<StateBadge state={data.event.state} />
	</div>
	<a
		class="btn small"
		href={resolve('/e/[slug]', { slug: data.event.slug })}
		title={m.event_view_public()}
		><Icon name="eye" size={18} /><span>{m.event_view_short()}</span></a
	>
</div>

<nav class="tabs" aria-label={m.event_tabs()} bind:this={tabsEl}>
	{#each tabs as tab (tab.label)}
		<a href={tab.href} aria-current={current(tab) ? 'page' : undefined}>
			{#if tab.active}<Icon name="sliders" size={16} />{/if}{tab.label}</a
		>
	{/each}
</nav>

{#if inSettings}
	<nav class="segmented subnav" aria-label={m.event_tab_settings()}>
		{#each settingsPages as p (p.href)}
			<a href={p.href} aria-current={page.url.pathname === p.href ? 'page' : undefined}>{p.label}</a
			>
		{/each}
	</nav>
{/if}

<div class="body">
	{@render children()}
</div>

<style>
	.event-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-3);
		margin-bottom: var(--space-3);
	}

	.title {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2) var(--space-3);
		min-width: 0;
	}

	.title h1 {
		margin: 0;
		overflow-wrap: anywhere;
		hyphens: auto;
	}

	.event-head .btn {
		flex-shrink: 0;
		margin-top: 0.2rem;
	}

	.tabs {
		margin: 0 calc(-1 * var(--space-4)) var(--space-6);
		padding: 0 var(--space-4);
	}

	@media (max-width: 40rem) {
		.tabs a {
			padding: 0 var(--space-2);
			font-size: var(--fs-callout);
		}

		.tabs a[aria-current='page']::after {
			inset-inline: var(--space-2);
		}
	}

	.subnav {
		margin: calc(-1 * var(--space-2)) 0 var(--space-6);
	}

	.subnav a {
		min-height: 2.25rem;
	}

	@media (max-width: 30rem) {
		.subnav a {
			padding-inline: var(--space-1);
			font-size: var(--fs-caption);
		}
	}
</style>
