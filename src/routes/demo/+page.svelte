<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { formatRange } from '#lib/datetime.js';
	import Avatar from '#lib/components/Avatar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import RidesView from '#lib/components/RidesView.svelte';
	import SocialMeta from '#lib/components/SocialMeta.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const ev = $derived(data.rides.event);
	const personas = $derived([
		{ id: 'lena', name: 'Lena', label: m.demo_as_lena() },
		{ id: 'jonas', name: 'Jonas', label: m.demo_as_jonas() }
	]);
</script>

<svelte:head>
	<title>{m.demo_title()}: {ev.title} · {m.app_name()}</title>
</svelte:head>
<SocialMeta title="{m.demo_title()}: {ev.title}" description={m.og_description()} />

<div class="demo">
	<p class="callout callout-highlight banner">
		<span>{m.demo_banner()}</span>
	</p>

	<header class="event">
		<span class="badge badge-highlight">{m.demo_title()}</span>
		<h1>{ev.title}</h1>
		<ul class="facts">
			<li>
				<Icon name="calendar" size={18} />{formatRange(
					data.when.startsAt,
					data.when.endsAt,
					ev.timezone,
					getLocale(),
					{ startHasTime: true, endHasTime: true }
				)}
			</li>
			<li><Icon name="pin" size={18} />{data.place.name}, {data.place.area}</li>
			<li><Icon name="users" size={18} />{m.demo_people({ count: data.people })}</li>
		</ul>
	</header>

	<nav class="personas" aria-label={m.demo_as()}>
		<!-- eslint-disable svelte/no-navigation-without-resolve -- same page, query only -->
		{#each personas as p (p.id)}
			<a
				href="?as={p.id}"
				aria-current={data.persona === p.id ? 'page' : undefined}
				data-sveltekit-noscroll
				data-sveltekit-replacestate
			>
				<Avatar name={p.name} size={32} />
				<span>{p.label}</span>
			</a>
		{/each}
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</nav>

	<h2 class="rides-title">{m.rides_title()}</h2>
	{#key data.persona}
		<div class="appear">
			<RidesView data={data.rides} demo />
		</div>
	{/key}

	<section class="card end">
		<h2>{m.demo_end_title()}</h2>
		<p>{m.demo_end_text()}</p>
		<a class="btn btn-primary" href={resolve('/events/new')}>{m.demo_create()}</a>
		{#if data.changed}
			<form method="post" action="?/reset" use:enhance>
				<button class="btn-plain">{m.demo_reset()}</button>
			</form>
		{/if}
	</section>
</div>

<style>
	.demo {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.banner {
		display: flex;
		gap: var(--space-3);
		align-items: flex-start;
	}

	.banner > :global(svg) {
		margin-top: 0.1rem;
		color: var(--highlight);
	}

	.event {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-2);
		margin-top: var(--space-2);
	}

	.event h1 {
		margin: 0;
		font-size: var(--fs-display);
		line-height: 1.15;
		letter-spacing: -0.02em;
	}

	.facts {
		display: grid;
		gap: var(--space-1);
		margin: 0;
		padding: 0;
		list-style: none;
		color: var(--text-muted);
	}

	.facts li {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	/* the two perspectives: big enough to see there are two sides to it */
	.personas {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--space-2);
		margin-top: var(--space-2);
	}

	.personas a {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		background: var(--surface);
		color: var(--text-muted);
		font-size: var(--fs-callout);
		font-weight: 500;
		line-height: 1.3;
		text-decoration: none;
		transition:
			border-color var(--dur) var(--ease),
			background-color var(--dur) var(--ease);
	}

	.personas a:hover {
		border-color: color-mix(in srgb, var(--accent) 40%, var(--border));
	}

	.personas a[aria-current='page'] {
		border-color: var(--accent);
		background: var(--accent-soft);
		color: var(--text);
		font-weight: 600;
	}

	.rides-title {
		margin: var(--space-4) 0 0;
		font-size: var(--fs-title);
	}

	.end {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-3);
		margin-top: var(--space-8);
	}

	.end h2,
	.end p {
		margin: 0;
	}

	@media (max-width: 30rem) {
		.personas a {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-2);
		}
	}
</style>
