<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import Icon, { type IconName } from './Icon.svelte';
	import { dayLabel } from '#lib/attendance-labels.js';
	import type { DayAnswer, DayAnswers } from '#lib/attendance.js';

	/**
	 * One row per event day: ✓ / ? / ✗ (docs/konzept.md 4.8). Plain radio buttons – they work
	 * without JavaScript and post `day_<date>`.
	 */
	let {
		days,
		value = $bindable(),
		options = ['yes', 'maybe', 'no'],
		error = false,
		errorText = m.days_error(),
		legend = m.days_title()
	}: {
		days: string[];
		value: DayAnswers;
		options?: DayAnswer[];
		error?: boolean;
		errorText?: string;
		legend?: string;
	} = $props();

	const label: Record<DayAnswer, () => string> = {
		yes: m.day_yes,
		maybe: m.day_maybe,
		no: m.day_no
	};
	const symbol: Record<DayAnswer, IconName> = { yes: 'check', maybe: 'question', no: 'x' };
</script>

<fieldset class="days" aria-describedby={error ? 'days-error' : undefined}>
	<legend>{legend}</legend>
	<div class="grid" style:--cols={options.length}>
		<span></span>
		{#each options as o (o)}
			<span class="head" aria-hidden="true">{label[o]()}</span>
		{/each}
		{#each days as day (day)}
			<span class="day">{dayLabel(day)}</span>
			{#each options as o (o)}
				<label class="cell {o}">
					<input type="radio" name={`day_${day}`} value={o} bind:group={value[day]} />
					<span class="visually-hidden">{dayLabel(day)}: {label[o]()}</span>
					<Icon name={symbol[o]} size={20} stroke={2.4} />
				</label>
			{/each}
		{/each}
	</div>
	{#if error}<p id="days-error" class="error small">{errorText}</p>{/if}
</fieldset>

<style>
	.days {
		display: grid;
		gap: var(--space-2);
	}

	legend {
		margin-bottom: var(--space-1);
	}

	.grid {
		display: grid;
		grid-template-columns: minmax(5.5rem, max-content) repeat(
				var(--cols),
				minmax(var(--touch), 4.5rem)
			);
		gap: var(--space-2);
		align-items: center;
	}

	/* column heads: „dabei · unklar · nicht da“ – the words, not a legend to decode */
	.head {
		font-size: var(--fs-caption);
		color: var(--text-muted);
		text-align: center;
		line-height: 1.2;
	}

	.day {
		font-weight: 500;
	}

	.cell {
		position: relative;
		display: grid;
		place-items: center;
		height: var(--touch);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--text-muted);
		cursor: pointer;
		transition:
			background-color var(--dur) var(--ease),
			border-color var(--dur) var(--ease),
			color var(--dur) var(--ease),
			transform var(--dur) var(--ease);
	}

	.cell:hover {
		border-color: color-mix(in srgb, var(--accent) 45%, var(--border));
	}

	.cell:active {
		transform: scale(0.94);
	}

	.cell input {
		position: absolute;
		opacity: 0;
		inset: 0;
		margin: 0;
		cursor: pointer;
	}

	.cell:has(input:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.cell:has(input:checked) :global(svg) {
		animation: pop 0.22s var(--ease);
	}

	.cell.yes:has(input:checked) {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--accent-text);
	}

	.cell.maybe:has(input:checked) {
		background: var(--highlight-soft);
		border-color: var(--highlight);
		color: var(--highlight);
	}

	.cell.no:has(input:checked) {
		background: var(--surface-2);
		border-color: var(--text-muted);
		color: var(--text);
	}

	@keyframes pop {
		from {
			transform: scale(0.6);
		}
	}
</style>
