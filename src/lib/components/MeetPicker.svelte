<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import AddressSearch from './AddressSearch.svelte';
	import Icon from './Icon.svelte';

	type Place = {
		name?: string;
		address: string;
		area: string;
		lat: number;
		lon: number;
		shareName?: boolean;
	};

	/**
	 * Where the two of a ride meet – optional, so folded into one line until wanted. Open, it
	 * offers the passenger's own places and „somewhere else“ as tap targets. Posts `meet` as
	 * the server reads it (`pickup:<n>` / `point:<json>` / empty).
	 */
	let {
		id,
		places,
		initial = '',
		near = null,
		open: startOpen = false,
		suggest = null,
		chosen = $bindable(null)
	}: {
		id: string;
		/** the passenger's pick-up places, in the order the server knows them */
		places: string[];
		/** preselected: `pickup:<n>` or empty */
		initial?: string;
		near?: { lat: number; lon: number } | null;
		/** already asked for (e.g. behind „change“): no folded line */
		open?: boolean;
		/** one of `places` that suits this ride – offered first, never preset */
		suggest?: string | null;
		/** out: where the ride would go – a place by name, a searched point, or none */
		chosen?: string | { lat: number; lon: number } | null;
	} = $props();

	// svelte-ignore state_referenced_locally
	let choice = $state(initial);
	// svelte-ignore state_referenced_locally
	let open = $state(startOpen);
	let point = $state<Place | null>(null);

	const value = $derived(
		choice === 'other' ? (point ? `point:${JSON.stringify(point)}` : '') : choice
	);
	$effect(() => {
		chosen =
			choice === 'other'
				? point && { lat: point.lat, lon: point.lon }
				: choice
					? places[Number(choice.slice(7))]
					: null;
	});

	const chosenName = $derived(
		choice.startsWith('pickup:') ? places[Number(choice.slice(7))] : null
	);
	// a place found in the search is the choice – tapping one of the places drops it again
	$effect(() => {
		if (point) choice = 'other';
	});

	/** The places as one-tap choices – the one that suits this ride first. */
	const ordered = $derived(
		places
			.map((place, i) => ({ place, i }))
			.sort((a, b) => Number(b.place === suggest) - Number(a.place === suggest))
	);

	/** Back to no meeting point, folded. */
	function clear() {
		choice = '';
		point = null;
		open = startOpen;
	}
</script>

<div class="meet">
	{#if !open}
		<p class="folded">
			<Icon name="pin" size={14} />
			{#if chosenName}
				<span>{m.rides_meet_at({ place: chosenName })}</span>
				<button
					type="button"
					class="btn-plain remove"
					aria-label={m.meet_remove()}
					title={m.meet_remove()}
					onclick={clear}><Icon name="x" size={14} /></button
				>
				<button type="button" class="btn-plain" onclick={() => (open = true)}>{m.change()}</button>
			{:else}
				<button type="button" class="btn-plain" onclick={() => (open = true)}>{m.meet_set()}</button
				>
			{/if}
		</p>
	{:else}
		<fieldset>
			<legend>{m.meet_question()}</legend>
			<div class="chips">
				{#each ordered as { place, i } (i)}
					<label class="chip">
						<input
							type="radio"
							name="{id}-choice"
							value="pickup:{i}"
							bind:group={choice}
							onchange={() => (point = null)}
						/>
						{place}
					</label>
				{/each}
			</div>
		</fieldset>
		<!-- or anywhere else: straight to the search -->
		<AddressSearch
			id="{id}-place"
			bind:value={point}
			{near}
			hiddenInputs={false}
			showArea={false}
			compact
			placeholder={m.meet_search_placeholder()}
		/>
		{#if !startOpen}
			<button type="button" class="btn-plain quiet clear" onclick={clear}>{m.cancel()}</button>
		{/if}
	{/if}
	<input type="hidden" name="meet" {value} />
</div>

<style>
	.meet {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.folded {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-1) var(--space-2);
		margin: 0;
		font-size: var(--fs-callout);
	}

	.folded :global(svg) {
		color: var(--text-muted);
	}

	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		margin-bottom: var(--space-2);
		padding: 0;
		font-size: var(--fs-callout);
		font-weight: 600;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
	}

	/* a place to tap: the radio itself stays out of sight, the pill shows the choice */
	.chip {
		display: inline-flex;
		align-items: center;
		min-height: 2.25rem;
		padding: 0 var(--space-3);
		border: 1px solid var(--border);
		border-radius: var(--radius-full);
		background: var(--surface);
		font-size: var(--fs-callout);
		cursor: pointer;
	}

	.chip input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}

	.chip:has(input:checked) {
		border-color: var(--accent);
		background: var(--accent-soft);
		font-weight: 600;
	}

	.chip:has(input:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.remove {
		display: inline-grid;
		place-items: center;
		min-width: 1.5rem;
		min-height: 1.5rem;
		padding: 0;
		color: var(--text-muted);
	}

	.quiet {
		color: var(--text-muted);
	}

	.clear {
		align-self: flex-start;
		font-size: var(--fs-callout);
	}
</style>
