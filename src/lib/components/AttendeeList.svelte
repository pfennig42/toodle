<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { allYes, daysText } from '#lib/attendance-labels.js';
	import type { DayAnswers } from '#lib/attendance.js';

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

<details class="attendees" id="who" bind:open>
	<summary>
		<h2>{m.attendees_title()}</h2>
		<span class="muted">({count})</span>
	</summary>
	<div class="body">
		{#if !count && !list.maybe.length && !list.declined.length}
			<p class="muted">{m.attendees_empty()}</p>
		{/if}
		{#if always.length}
			<p>
				{always.map((p) => p.name).join(', ')}
				{#if multi}<span class="muted">– {m.attendees_all_days()}</span>{/if}
			</p>
		{/if}
		{#if partly.length}
			<ul class="plain">
				{#each partly as p, i (i)}
					<li>{p.name} <span class="muted">– {daysText(p.days!, list.days)}</span></li>
				{/each}
			</ul>
		{/if}
		{#if list.hidden}
			<p class="small muted">{m.attendees_hidden({ count: list.hidden })}</p>
		{/if}
		{#if list.maybe.length}
			<p>
				<span class="muted">{m.attendees_maybe()}:</span>
				{list.maybe.map(maybeText).join(', ')}
			</p>
		{/if}
		{#if list.declined.length}
			<p><span class="muted">{m.attendees_declined()}:</span> {list.declined.join(', ')}</p>
		{/if}
	</div>
</details>

<style>
	summary {
		display: flex;
		align-items: baseline;
		gap: var(--space-2);
		cursor: pointer;
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	/* the fold arrow (a flex summary loses the browser's own marker) */
	summary::before {
		content: '▸';
		color: var(--text-muted);
		transition: transform 0.15s;
	}

	details[open] > summary::before {
		transform: rotate(90deg);
	}

	h2 {
		display: inline;
		margin: 0;
		font-size: 1.2rem;
	}

	.body {
		display: grid;
		gap: var(--space-2);
		margin-top: var(--space-3);
		line-height: 1.5;
	}

	p,
	ul {
		margin: 0;
	}
</style>
