<script lang="ts">
	import Icon from './Icon.svelte';
	import { m } from '#lib/paraglide/messages.js';

	type Result = { name?: string; address: string; area: string; lat: number; lon: number };

	let {
		value = $bindable<Result | null>(null),
		id = 'address',
		near = null,
		placeholder = m.place_search_placeholder(),
		hiddenInputs = true,
		showArea = true,
		compact = false
	}: {
		value?: Result | null;
		id?: string;
		/** Prefer results close to this point (e.g. stations near the event). */
		near?: { lat: number; lon: number } | null;
		placeholder?: string;
		/** Render address/area/lat/lon as hidden form inputs (plain form posts). */
		hiddenInputs?: boolean;
		showArea?: boolean;
		/** Show only the short name of the chosen place (e.g. "Waldheim Bahnhof"). */
		compact?: boolean;
	} = $props();

	let query = $state('');
	let results = $state<Result[]>([]);
	let status = $state<'idle' | 'loading' | 'empty' | 'error'>('idle');
	let timer: ReturnType<typeof setTimeout> | undefined;
	let controller: AbortController | undefined;

	function search() {
		clearTimeout(timer);
		const q = query.trim();
		if (q.length < 3) {
			results = [];
			status = 'idle';
			return;
		}
		timer = setTimeout(async () => {
			controller?.abort();
			controller = new AbortController();
			status = 'loading';
			try {
				const bias = near ? `&lat=${near.lat}&lon=${near.lon}` : '';
				const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}${bias}`, {
					signal: controller.signal
				});
				if (!res.ok) throw new Error(String(res.status));
				results = await res.json();
				status = results.length ? 'idle' : 'empty';
			} catch (err) {
				if ((err as Error).name !== 'AbortError') status = 'error';
			}
		}, 350);
	}

	/** On phones, move the field up so the results are not hidden behind the keyboard. */
	function revealOnPhones(event: FocusEvent) {
		const input = event.currentTarget as HTMLElement;
		if (!matchMedia('(max-width: 40rem)').matches) return;
		setTimeout(() => input.scrollIntoView({ block: 'start', behavior: 'smooth' }), 300);
	}

	function choose(result: Result) {
		value = result;
		results = [];
		query = '';
	}
</script>

{#if value}
	<div class="chosen">
		<Icon name="pin" size={20} />
		<div class="chosen-text">
			<div>{compact && value.name ? value.name : value.address}</div>
			{#if showArea}<div class="caption">{m.place_area_hint({ area: value.area })}</div>{/if}
		</div>
		<button type="button" class="btn-plain" onclick={() => (value = null)}>{m.change()}</button>
	</div>
	{#if hiddenInputs}
		<input type="hidden" name="address" value={value.address} />
		<input type="hidden" name="area" value={value.area} />
		<input type="hidden" name="lat" value={value.lat} />
		<input type="hidden" name="lon" value={value.lon} />
	{/if}
{:else}
	<input
		{id}
		type="search"
		bind:value={query}
		oninput={search}
		onfocus={revealOnPhones}
		enterkeyhint="search"
		{placeholder}
		autocomplete="off"
	/>
	{#if status === 'loading'}
		<p class="caption">{m.place_search_loading()}</p>
	{:else if status === 'empty'}
		<p class="caption">{m.place_search_empty()}</p>
	{:else if status === 'error'}
		<p class="error small">{m.place_search_error()}</p>
	{/if}
	{#if results.length}
		<ul class="results">
			{#each results as result (result.address)}
				<li>
					<button type="button" onclick={() => choose(result)}>
						<Icon name="pin" size={16} />
						<span>{result.address}</span>
					</button>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<style>
	.chosen {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
	}

	.chosen > :global(svg) {
		color: var(--accent);
	}

	.chosen-text {
		flex: 1;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.results {
		list-style: none;
		margin: var(--space-1) 0 0;
		padding: var(--space-1);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: var(--shadow-3);
	}

	.results button {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		width: 100%;
		min-height: var(--touch);
		text-align: left;
		padding: var(--space-2) var(--space-3);
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		cursor: pointer;
	}

	.results button :global(svg) {
		color: var(--text-muted);
	}

	.results button:hover,
	.results button:focus-visible {
		background: var(--accent-soft);
	}
</style>
