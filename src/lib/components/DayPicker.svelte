<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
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
	const symbol: Record<DayAnswer, string> = { yes: '✓', maybe: '?', no: '✗' };
</script>

<fieldset class="days" aria-describedby={error ? 'days-error' : undefined}>
	<legend>{legend}</legend>
	<p class="small muted">{m.days_hint()}</p>
	<div class="grid" style:--cols={options.length}>
		<span></span>
		{#each options as o (o)}
			<span class="head small muted" aria-hidden="true">{symbol[o]}</span>
		{/each}
		{#each days as day (day)}
			<span class="day">{dayLabel(day)}</span>
			{#each options as o (o)}
				<label class="choice {o}">
					<input type="radio" name={`day_${day}`} value={o} bind:group={value[day]} />
					<span class="visually-hidden">{dayLabel(day)}: {label[o]()}</span>
					<span class="mark" aria-hidden="true">{symbol[o]}</span>
				</label>
			{/each}
		{/each}
	</div>
	{#if error}<p id="days-error" class="error small">{errorText}</p>{/if}
</fieldset>

<style>
	.days {
		margin: 0;
		padding: 0;
		border: 0;
		display: grid;
		gap: var(--space-2);
	}

	legend {
		padding: 0;
		margin-bottom: var(--space-1);
		font-weight: 600;
	}

	p {
		margin: 0;
	}

	.grid {
		display: grid;
		grid-template-columns: minmax(6rem, max-content) repeat(var(--cols), var(--touch));
		gap: var(--space-1) var(--space-2);
		align-items: center;
	}

	.head {
		text-align: center;
	}

	.choice {
		position: relative;
		display: grid;
		place-items: center;
		width: var(--touch);
		height: var(--touch);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		cursor: pointer;
		font-weight: 700;
		color: var(--text-muted);
	}

	.choice input {
		position: absolute;
		opacity: 0;
		inset: 0;
		margin: 0;
		cursor: pointer;
	}

	.choice:has(input:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.choice.yes:has(input:checked) {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--accent-text);
	}

	.choice.maybe:has(input:checked) {
		background: color-mix(in srgb, var(--coral) 25%, var(--surface));
		border-color: var(--coral);
		color: var(--text);
	}

	.choice.no:has(input:checked) {
		background: var(--surface-2);
		border-color: var(--text-muted);
		color: var(--text);
	}
</style>
