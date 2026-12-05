<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '#lib/components/Icon.svelte';
	import RidesView from '#lib/components/RidesView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const ev = $derived(data.event);
</script>

<svelte:head>
	<title>{m.rides_title()} · {ev.title} · {m.app_name()}</title>
</svelte:head>

<div class="wide">
	<a class="back btn-plain" href={resolve('/e/[slug]', { slug: ev.slug })}
		><Icon name="chevron-left" size={18} />{ev.title}</a
	>
	<h1>{m.rides_title()}</h1>

	{#if !data.allowed}
		<section class="card empty">
			<p>{m.rides_not_registered()}</p>
			<a class="btn btn-primary" href={resolve('/e/[slug]', { slug: ev.slug })}
				>{m.rides_go_register()}</a
			>
		</section>
	{:else}
		<RidesView {data} editHref="{resolve('/e/[slug]', { slug: ev.slug })}#registration" />
	{/if}
</div>

<style>
	.back {
		margin-bottom: var(--space-1);
		color: var(--text-muted);
	}
</style>
