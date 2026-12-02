<script lang="ts">
	import { resolve } from '$app/paths';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { formatRange } from '#lib/datetime.js';
	import type { RegistrationState } from '#lib/event-status.js';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from './Icon.svelte';
	import StateBadge from './StateBadge.svelte';

	let {
		event,
		href,
		joined = false
	}: {
		/** Defaults to the management page */
		href?: string;
		/** your own event, and you're coming too */
		joined?: boolean;
		event: {
			id: string;
			title: string;
			locationName: string;
			locationArea: string | null;
			startsAt: Date;
			endsAt: Date;
			timezone: string;
			startHasTime: boolean;
			endHasTime: boolean;
			state: RegistrationState;
			/** on the waiting list (participant's view) */
			waiting?: boolean;
			/** answered „muss ich noch klären“ */
			maybe?: boolean;
		};
	} = $props();

	const where = $derived([event.locationName, event.locationArea].filter(Boolean).join(', '));
	// little calendar sheet: day and month of the start, in the event's time zone
	const day = $derived(
		new Intl.DateTimeFormat(getLocale(), { day: 'numeric', timeZone: event.timezone }).format(
			event.startsAt
		)
	);
	const month = $derived(
		new Intl.DateTimeFormat(getLocale(), { month: 'short', timeZone: event.timezone })
			.format(event.startsAt)
			.replace('.', '')
	);
</script>

<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href is resolved by the caller -->
<a class="event-card" href={href ?? resolve('/events/[id]', { id: event.id })}>
	<span class="date-sheet" aria-hidden="true">
		<span class="month">{month}</span>
		<span class="day">{day}</span>
	</span>
	<span class="text">
		<strong class="title">{event.title}</strong>
		<span class="meta"
			>{formatRange(event.startsAt, event.endsAt, event.timezone, getLocale(), event)}</span
		>
		{#if where}<span class="meta">{where}</span>{/if}
		{#if !href || joined || event.waiting || event.maybe}
			<span class="badges">
				{#if !href}<StateBadge state={event.state} />{/if}
				{#if joined}<span class="badge"
						><Icon name="check" size={13} stroke={2.6} />{m.dashboard_joined()}</span
					>{/if}
				{#if event.waiting}<span class="badge badge-highlight"
						><Icon name="hourglass" size={13} stroke={2.2} />{m.waitlist_title()}</span
					>{/if}
				{#if event.maybe}<span class="badge badge-highlight"
						><Icon name="question" size={13} stroke={2.6} />{m.reply_you_maybe()}</span
					>{/if}
			</span>
		{/if}
	</span>
	<span class="chevron"><Icon name="chevron-right" size={18} /></span>
</a>

<style>
	.event-card {
		display: grid;
		grid-template-columns: 3.25rem minmax(0, 1fr) auto;
		gap: var(--space-4);
		align-items: center;
		padding: var(--space-4);
		border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
		border-radius: var(--radius-lg);
		background: var(--surface);
		box-shadow: var(--shadow-1);
		color: var(--text);
		text-decoration: none;
		transition:
			box-shadow var(--dur) var(--ease),
			transform var(--dur) var(--ease);
	}

	.event-card:hover {
		box-shadow: var(--shadow-2);
		transform: translateY(-1px);
	}

	.date-sheet {
		align-self: start;
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow: hidden;
		border-radius: var(--radius-sm);
		background: var(--surface-2);
		line-height: 1.1;
	}

	.month {
		width: 100%;
		padding: 0.15rem 0;
		background: var(--accent);
		color: var(--accent-text);
		font-size: var(--fs-caption);
		font-weight: 700;
		text-align: center;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.day {
		padding: 0.3rem 0 0.35rem;
		font-size: var(--fs-headline);
		font-weight: 700;
	}

	.text {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		min-width: 0;
	}

	.title {
		font-size: var(--fs-subhead);
		overflow-wrap: anywhere;
	}

	.meta {
		color: var(--text-muted);
		font-size: var(--fs-callout);
	}

	.badges {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
		margin-top: var(--space-1);
	}

	.chevron {
		color: var(--text-muted);
		opacity: 0.6;
	}
</style>
