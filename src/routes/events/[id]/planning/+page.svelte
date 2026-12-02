<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { MODE_ICON, modeLabel, onlyTime } from '#lib/travel-summary.js';
	import type { TravelMode } from '#lib/registration.js';
	import Icon from '#lib/components/Icon.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const locale = getLocale();

	const dayLabel = (day: string) =>
		new Intl.DateTimeFormat(locale, {
			timeZone: 'UTC',
			weekday: 'long',
			day: 'numeric',
			month: 'long'
		}).format(new Date(`${day}T12:00:00Z`));

	const MODES: (TravelMode | 'none')[] = [
		'car',
		'flexible',
		'transit',
		'seeking',
		'undecided',
		'none'
	];
	const modeText = (mode: TravelMode | 'none') =>
		mode === 'none' ? m.planning_mode_none() : modeLabel(mode);
	const timeText = (t: Date | null) => (t ? onlyTime(t, data.timezone, locale) : '–');
	const hasCounts = (f: (typeof data.summary)[number]) =>
		f.kind === 'number' ? f.answered > 0 : f.counts.some((c) => c.n > 0);
</script>

{#if data.total === 0 && data.undecided === 0}
	<div class="card empty">
		<Icon name="calendar" size={36} stroke={1.5} />
		<p>{m.participants_empty()}</p>
	</div>
{:else}
	<div class="stack-lg wide">
		<section class="section">
			<h2>{m.planning_days()}</h2>
			<p class="section-desc">{m.planning_days_hint()} {m.planning_no_time_hint()}</p>
			{#each data.days as d (d.day)}
				<article class="card stack day" aria-label={dayLabel(d.day)}>
					<h3>{dayLabel(d.day)}</h3>
					<dl class="numbers">
						<div>
							<dt>{m.planning_present()}</dt>
							<dd>{d.present}</dd>
						</div>
						{#if d.maybe}
							<div>
								<dt>{m.planning_maybe()}</dt>
								<dd>{d.maybe}</dd>
							</div>
						{/if}
						<div>
							<dt>{m.planning_overnight()}</dt>
							<dd>{d.overnight}</dd>
						</div>
						<div>
							<dt>{m.planning_arriving()}</dt>
							<dd>{d.arriving.length}</dd>
						</div>
						<div>
							<dt>{m.planning_leaving()}</dt>
							<dd>{d.leaving.length}</dd>
						</div>
					</dl>
					{#if d.arriving.length || d.leaving.length}
						<details>
							<summary>{m.planning_who()}</summary>
							<div class="who grid-2">
								{#if d.arriving.length}
									<div>
										<p class="small muted">{m.planning_arriving()}</p>
										<ul class="plain small">
											{#each d.arriving as a, i (i)}
												<li><span class="time">{timeText(a.time)}</span> {a.name}</li>
											{/each}
										</ul>
									</div>
								{/if}
								{#if d.leaving.length}
									<div>
										<p class="small muted">{m.planning_leaving()}</p>
										<ul class="plain small">
											{#each d.leaving as a, i (i)}
												<li><span class="time">{timeText(a.time)}</span> {a.name}</li>
											{/each}
										</ul>
									</div>
								{/if}
							</div>
						</details>
					{/if}
					{#if d.fields.some(hasCounts)}
						<details>
							<summary>{m.planning_day_answers()}</summary>
							<ul class="plain small facts">
								{#each d.fields.filter(hasCounts) as f (f.fieldId)}
									<li>
										<span class="muted">{f.label}:</span>
										{#if f.kind === 'number'}
											{m.planning_sum({ sum: f.sum })}
										{:else}
											{f.counts
												.filter((c) => c.n > 0)
												.map((c) => `${c.n} × ${c.option}`)
												.join(' · ')}
										{/if}
									</li>
								{/each}
							</ul>
						</details>
					{/if}
				</article>
			{/each}
		</section>

		<div class="totals">
			{#if data.summary.length}
				<section class="card stack" aria-labelledby="planning-answers">
					<h2 id="planning-answers">{m.planning_answers()}</h2>
					{#each data.summary as f (f.fieldId)}
						<div>
							<h3>{f.label}</h3>
							{#if f.kind === 'number'}
								<p>
									{m.planning_sum({ sum: f.sum })}
									<span class="small muted">· {m.planning_answered({ count: f.answered })}</span>
								</p>
							{:else}
								<ul class="tally">
									{#each f.counts as c (c.option)}
										<li><span>{c.option}</span><span class="n">{c.n}</span></li>
									{/each}
								</ul>
							{/if}
						</div>
					{/each}
				</section>
			{/if}

			{#if data.mobility.length}
				<section class="card stack" aria-labelledby="planning-mobility">
					<h2 id="planning-mobility">{m.planning_mobility()}</h2>
					{#each data.mobility as mob (mob.direction)}
						<div>
							<h3>{mob.direction === 'to' ? m.travel_to() : m.travel_from()}</h3>
							<ul class="tally">
								{#each MODES.filter((x) => mob.counts[x] > 0) as mode (mode)}
									<li>
										<span class="mode"
											>{#if mode !== 'none'}<Icon name={MODE_ICON[mode]} size={18} />{/if}{modeText(
												mode
											)}</span
										><span class="n">{mob.counts[mode]}</span>
									</li>
								{/each}
							</ul>
						</div>
					{/each}
					<a
						class="btn small align-start"
						href={resolve('/events/[id]/rides', { id: data.event.id })}
						><Icon name="car" size={16} />{m.planning_to_rides()}</a
					>
				</section>
			{/if}
		</div>
	</div>
{/if}

<style>
	h2,
	h3 {
		margin: 0;
	}

	.card h2 {
		font-size: var(--fs-headline);
	}

	h3 {
		font-size: var(--fs-body);
	}

	.day {
		gap: var(--space-3);
	}

	.day p {
		margin: 0;
	}

	.day + .day {
		margin-top: var(--space-1);
	}

	/* the day's numbers in one row: big figure, small word */
	.numbers {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr));
		gap: var(--space-2);
		margin: 0;
	}

	.numbers div {
		display: flex;
		flex-direction: column-reverse;
		justify-content: flex-end;
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius);
		background: var(--bg);
	}

	.numbers dt {
		font-size: var(--fs-caption);
		color: var(--text-muted);
		line-height: 1.2;
	}

	.numbers dd {
		margin: 0;
		font-size: var(--fs-headline);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.day details > summary {
		font-size: var(--fs-callout);
		min-height: 2.25rem;
	}

	.who {
		margin-top: var(--space-1);
	}

	.time {
		display: inline-block;
		min-width: 3.2em;
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
	}

	.facts {
		display: grid;
		gap: var(--space-1);
		margin-top: var(--space-1);
	}

	.totals {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
		gap: var(--space-4);
		align-items: start;
	}

	.tally {
		margin-top: var(--space-1);
	}

	.mode {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}

	.mode :global(svg) {
		color: var(--text-muted);
	}

	.align-start {
		align-self: flex-start;
	}
</style>
