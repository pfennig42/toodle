<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { dayLabel, shortDay } from '#lib/attendance-labels.js';
	import type { DayAnswer, DayAnswers } from '#lib/attendance.js';

	/**
	 * „Wer kommt?“ (docs/konzept.md 4.9): folded behind the „3 sind schon dabei“ line. Several
	 * days: a small grid (● there · ? not sure); one day: just the names.
	 */
	let {
		list,
		summary
	}: {
		list: {
			coming: { name: string; days: DayAnswers | null }[];
			maybe: { name: string; days: DayAnswers | null }[];
			declined: string[];
			hidden: number;
			days: string[];
		};
		/** the line it unfolds from */
		summary: string;
	} = $props();

	const label: Record<DayAnswer, () => string> = {
		yes: m.day_yes,
		maybe: m.day_maybe,
		no: m.day_no
	};
	const mark: Record<DayAnswer, string> = { yes: '●', maybe: '?', no: '' };
	const empty = $derived(
		!list.coming.length && !list.maybe.length && !list.declined.length && !list.hidden
	);
</script>

{#snippet row(name: string, days: DayAnswers | null, fallback: DayAnswer)}
	<tr>
		<th scope="row">{name}</th>
		{#each list.days as d (d)}
			{@const a = days?.[d] ?? fallback}
			<td class={a}>
				<span aria-hidden="true">{mark[a]}</span>
				<span class="visually-hidden">{label[a]()}</span>
			</td>
		{/each}
	</tr>
{/snippet}

<details class="attendees">
	<summary>{summary}</summary>
	<div class="body">
		{#if empty}
			<p class="muted">{m.attendees_empty()}</p>
		{:else if list.days.length}
			<div class="scroll">
				<table>
					<thead>
						<tr>
							<th scope="col"><span class="visually-hidden">{m.field_name()}</span></th>
							{#each list.days as d (d)}
								<th scope="col" abbr={dayLabel(d)}>{shortDay(d, list.days)}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each list.coming as p, i (i)}
							{@render row(p.name, p.days, 'yes')}
						{/each}
					</tbody>
					{#if list.maybe.length}
						<tbody class="maybe">
							<tr>
								<th scope="rowgroup" colspan={list.days.length + 1} class="group"
									>{m.attendees_maybe()}</th
								>
							</tr>
							{#each list.maybe as p, i (i)}
								{@render row(p.name, p.days, 'maybe')}
							{/each}
						</tbody>
					{/if}
				</table>
			</div>
		{:else}
			{#if list.coming.length}<p>{list.coming.map((p) => p.name).join(', ')}</p>{/if}
			{#if list.maybe.length}
				<p>
					<span class="muted">{m.attendees_maybe()}:</span>
					{list.maybe.map((p) => p.name).join(', ')}
				</p>
			{/if}
		{/if}
		{#if list.declined.length}
			<p><span class="muted">{m.attendees_declined()}:</span> {list.declined.join(', ')}</p>
		{/if}
		{#if list.hidden}
			<p class="small muted">{m.attendees_hidden({ count: list.hidden })}</p>
		{/if}
	</div>
</details>

<style>
	summary {
		cursor: pointer;
		color: var(--accent);
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	.body {
		display: grid;
		gap: var(--space-2);
		margin-top: var(--space-3);
	}

	p {
		margin: 0;
	}

	.scroll {
		overflow-x: auto;
	}

	table {
		border-collapse: collapse;
	}

	th,
	td {
		padding: 0.3rem 0.6rem;
		text-align: center;
		border-bottom: 1px solid var(--border);
	}

	th[scope='row'] {
		text-align: left;
		font-weight: 500;
		padding-left: 0;
		overflow-wrap: anywhere;
	}

	thead th {
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text-muted);
	}

	td.yes {
		color: var(--accent);
	}

	td.maybe {
		color: var(--coral);
		font-weight: 700;
	}

	.group {
		text-align: left;
		padding: var(--space-3) 0 0.3rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--text-muted);
	}

	tbody.maybe th[scope='row'] {
		color: var(--text-muted);
	}
</style>
