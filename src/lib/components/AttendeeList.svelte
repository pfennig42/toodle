<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { allYes, daysText } from '#lib/attendance-labels.js';
	import type { DayAnswers } from '#lib/attendance.js';
	import Avatar from './Avatar.svelte';

	/**
	 * „Wer kommt?“ (docs/konzept.md 4.9): its own folded section below the answer. Calm by
	 * default – everybody there all days is one line of names; only who differs gets a line.
	 */
	let {
		list,
		open = $bindable(false)
	}: {
		list: {
			coming: { name: string; days: DayAnswers | null }[];
			maybe: { name: string; days: DayAnswers | null }[];
			declined: string[];
			hidden: number;
			days: string[];
		};
		open?: boolean;
	} = $props();

	const multi = $derived(list.days.length > 1);
	const always = $derived(
		list.coming.filter((p) => !multi || !p.days || allYes(p.days, list.days))
	);
	const partly = $derived(list.coming.filter((p) => multi && p.days && !allYes(p.days, list.days)));
	const count = $derived(list.coming.length + list.hidden);
	const maybeText = (p: { name: string; days: DayAnswers | null }) =>
		multi && p.days ? `${p.name} (${daysText(p.days, list.days).replace(/ \?$/, '')})` : p.name;
</script>

{#snippet person(name: string, days: string | null = null)}
	<li class="person">
		<Avatar {name} size={28} />
		<span class="name">{name}</span>
		{#if days}<span class="days">{days}</span>{/if}
	</li>
{/snippet}

<details class="attendees" id="who" bind:open>
	<summary>
		<h2>{m.attendees_title()}</h2>
		<span class="count">{count}</span>
	</summary>
	<div class="body">
		{#if !count && !list.maybe.length && !list.declined.length}
			<p class="muted">{m.attendees_empty()}</p>
		{/if}
		{#if always.length}
			<div class="group">
				{#if multi}<p class="caption">{m.attendees_all_days()}</p>{/if}
				<ul class="people">
					{#each always as p, i (i)}{@render person(p.name)}{/each}
				</ul>
			</div>
		{/if}
		{#if partly.length}
			<div class="group">
				<p class="caption">{m.attendees_some_days()}</p>
				<ul class="people">
					{#each partly as p, i (i)}{@render person(p.name, daysText(p.days!, list.days))}{/each}
				</ul>
			</div>
		{/if}
		{#if list.hidden}
			<p class="caption">{m.attendees_hidden({ count: list.hidden })}</p>
		{/if}
		{#if list.maybe.length}
			<p class="small">
				<span class="muted">{m.attendees_maybe()}:</span>
				{list.maybe.map(maybeText).join(', ')}
			</p>
		{/if}
		{#if list.declined.length}
			<p class="small">
				<span class="muted">{m.attendees_declined()}:</span>
				{list.declined.join(', ')}
			</p>
		{/if}
	</div>
</details>

<style>
	summary {
		align-items: center;
	}

	h2 {
		display: inline;
		margin: 0;
	}

	.count {
		min-width: 1.6rem;
		padding: 0 0.45rem;
		border-radius: var(--radius-full);
		background: var(--surface-2);
		color: var(--text-muted);
		font-size: var(--fs-caption);
		text-align: center;
	}

	.body {
		display: grid;
		gap: var(--space-4);
		margin-top: var(--space-3);
		animation: fade-up 0.22s var(--ease);
	}

	.group {
		display: grid;
		gap: var(--space-2);
	}

	p {
		margin: 0;
	}

	.people {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* a name tag: face, name, and the days if not all */
	.person {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		padding: 0.2rem var(--space-3) 0.2rem 0.2rem;
		border-radius: var(--radius-full);
		background: var(--surface);
		border: 1px solid var(--separator);
		font-size: var(--fs-callout);
	}

	.name {
		font-weight: 500;
	}

	.days {
		color: var(--text-muted);
		font-size: var(--fs-caption);
	}
</style>
