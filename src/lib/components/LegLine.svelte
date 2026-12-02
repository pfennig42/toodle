<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { TravelDirection } from '#lib/forms.js';
	import type { TravelMode } from '#lib/registration.js';
	import { MODE_ICON, modeLabel, onlyTime, shortTime } from '#lib/travel-summary.js';
	import Icon from './Icon.svelte';

	let {
		leg,
		direction,
		timezone
	}: {
		leg: {
			mode: TravelMode;
			time: Date | null;
			hasClock: boolean;
			placeArea: string | null;
			pickups: { label: string; time: Date | null }[];
			/** the day is only a „?“ */
			unsure?: boolean;
		};
		direction: TravelDirection;
		timezone: string;
	} = $props();

	const locale = getLocale();
</script>

<span class="leg-line">
	<span class="mode mode-{leg.mode}"><Icon name={MODE_ICON[leg.mode]} size={18} /></span>
	{#if leg.pickups.length}
		{direction === 'to' ? m.summary_pickup_to() : m.summary_pickup_from()}
		{#each leg.pickups as p, i (i)}
			{#if i > 0}&nbsp;{m.summary_or()}&nbsp;{/if}<span class="nowrap"
				>{p.label}{p.time ? ` ~${onlyTime(p.time, timezone, locale)}` : ''}</span
			>
		{/each}
	{:else}
		{modeLabel(leg.mode)}{#if leg.placeArea}
			&nbsp;· {direction === 'to' ? m.summary_from() : m.summary_to()}
			{leg.placeArea}{/if}{#if leg.time}
			&nbsp;· {shortTime(leg.time, timezone, locale, leg.hasClock)}{/if}
	{/if}
	{#if leg.unsure}<span class="unsure"
			>&nbsp;· {direction === 'to' ? m.rides_arrival_unsure() : m.rides_return_unsure()}</span
		>{/if}
</span>

<style>
	.mode {
		display: inline-flex;
		margin-right: 0.15em;
		color: var(--accent);
		vertical-align: -0.2em;
	}

	.mode-undecided {
		color: var(--text-muted);
	}

	.unsure {
		color: var(--highlight);
		font-weight: 600;
	}

	.nowrap {
		white-space: nowrap;
	}
</style>
