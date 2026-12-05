<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { formatRange } from '#lib/datetime.js';
	import Icon from '#lib/components/Icon.svelte';
	import RidesView from '#lib/components/RidesView.svelte';
	import SocialMeta from '#lib/components/SocialMeta.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const ev = $derived(data.rides.event);
	/** Who you are in the example – and the other side, one tap away. */
	const me = $derived(data.persona === 'jonas' ? 'Jonas' : 'Lena');
	const other = $derived(
		data.persona === 'jonas'
			? { id: 'lena', label: m.demo_as_lena() }
			: { id: 'jonas', label: m.demo_as_jonas() }
	);
	const people = $derived([
		{ id: 'lena', title: m.demo_as_lena(), text: m.demo_lena_text() },
		{ id: 'jonas', title: m.demo_as_jonas(), text: m.demo_jonas_text() }
	]);
	const steps = $derived([
		{ id: 'start' as const, label: m.demo_step_start() },
		{ id: 'rides' as const, label: m.demo_step_rides() }
	]);
</script>

<svelte:head>
	<title>{m.demo_title()}: {ev.title} · {m.app_name()}</title>
</svelte:head>
<SocialMeta title="{m.demo_title()}: {ev.title}" description={m.og_description()} />

<div class="demo wide">
	<header class="event">
		<div class="title">
			<span class="badge badge-highlight">{m.demo_title()}</span>
			<h1>{ev.title}</h1>
			<p class="facts">
				<span class="when"
					><Icon name="calendar" size={16} />{formatRange(
						data.when.startsAt,
						data.when.endsAt,
						ev.timezone,
						getLocale(),
						{ startHasTime: true, endHasTime: true }
					)}</span
				>
				<span><Icon name="pin" size={16} />{data.place.name}, {data.place.area}</span>
			</p>
		</div>
	</header>

	<!-- two steps: the scene and who you are in it, then what the ride page makes of it -->
	<nav class="steps" aria-label={m.demo_steps()}>
		<ol class="plain">
			{#each steps as st, i (st.id)}
				<li>
					<!-- eslint-disable svelte/no-navigation-without-resolve -- same page, query only -->
					<a
						href="?step={st.id}"
						aria-current={data.step === st.id ? 'step' : undefined}
						data-sveltekit-noscroll><span class="num">{i + 1}</span>{st.label}</a
					>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</li>
			{/each}
		</ol>
	</nav>

	{#snippet persona()}
		<span>{m.demo_you_are({ name: me })}</span>
		{@render switchLink()}
	{/snippet}

	{#snippet switchLink()}
		<!-- loading it switches the example (a cookie): only when tapped, not on hover -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -- same page, query only -->
		<a
			class="switch"
			href="?as={other.id}&step={data.step}"
			data-sveltekit-noscroll
			data-sveltekit-replacestate
			data-sveltekit-preload-data="tap"
			>{m.demo_other_side({ who: other.label })}<Icon name="chevron-right" size={16} /></a
		>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/snippet}

	{#key `${data.persona}-${data.step}`}
		<div class="appear step">
			{#if data.step === 'start'}
				<section class="scene">
					<h2>{m.demo_scene_title()}</h2>
					<p>{m.demo_scene_text()}</p>
					<!-- a plain GET form: picks the person (a cookie, set on load) and goes on -->
					<form method="get" class="pick-who">
						<fieldset>
							<legend>{m.demo_pick_who()}</legend>
							<div class="choices">
								{#each people as who (who.id)}
									<label class="choice">
										<input
											type="radio"
											name="as"
											value={who.id}
											checked={data.persona === who.id}
										/>
										<span><strong>{who.title}</strong><small>{who.text}</small></span>
									</label>
								{/each}
							</div>
						</fieldset>
						<input type="hidden" name="step" value="rides" />
						<button class="btn btn-primary"
							>{m.demo_start()}<Icon name="chevron-right" size={18} /></button
						>
					</form>
				</section>
			{:else}
				<RidesView data={data.rides} demo {persona} />
			{/if}
		</div>
	{/key}

	<section class="end">
		<div>
			<h2>{m.demo_end_title()}</h2>
			<p>{m.demo_end_text()}</p>
		</div>
		<div class="end-actions">
			<a class="btn btn-primary" href={resolve('/events/new')}>{m.demo_create()}</a>
			{#if data.changed}
				<form method="post" action="?step={data.step}&/reset" use:enhance>
					<button class="btn-plain">{m.demo_reset()}</button>
				</form>
			{/if}
		</div>
	</section>
</div>

<style>
	.demo {
		display: flex;
		flex-direction: column;
		gap: var(--space-6);
	}

	.event {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--space-4) var(--space-6);
	}

	.title {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-2);
	}

	.event h1 {
		margin: 0;
		font-size: var(--fs-display);
		line-height: 1.15;
		letter-spacing: -0.02em;
	}

	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-4);
		margin: 0;
		color: var(--text-muted);
	}

	.facts span {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}

	.steps ol {
		margin: 0;
		padding: 0;
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2) var(--space-6);
	}

	.steps a {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		min-height: var(--touch);
		color: var(--text-muted);
		text-decoration: none;
	}

	.steps a[aria-current='step'] {
		color: var(--text);
		font-weight: 600;
	}

	.num {
		display: inline-grid;
		place-items: center;
		width: 1.6rem;
		height: 1.6rem;
		border: 1.5px solid currentColor;
		border-radius: 50%;
		font-family: var(--font-mono);
		font-size: var(--fs-caption);
	}

	[aria-current='step'] .num {
		border-color: var(--text);
		background: var(--text);
		color: var(--bg);
	}

	.step {
		display: flex;
		flex-direction: column;
		gap: var(--space-6);
	}

	.scene {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		max-width: 40rem;
	}

	.scene h2 {
		margin: 0;
		font-size: 1.4rem;
		line-height: 1.3;
		letter-spacing: -0.01em;
	}

	.scene p {
		margin: 0;
		color: var(--text-muted);
	}

	.pick-who {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-4);
		margin-top: var(--space-3);
	}

	.pick-who fieldset {
		align-self: stretch;
		margin: 0;
		padding: 0;
		border: 0;
	}

	.pick-who legend {
		margin-bottom: var(--space-2);
		padding: 0;
		font-weight: 600;
	}

	.pick-who .btn {
		gap: var(--space-1);
	}

	.end {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4) var(--space-6);
		margin-top: var(--space-8);
		padding-top: var(--space-6);
		border-top: 1px solid var(--separator);
	}

	.end h2,
	.end p {
		margin: 0;
	}

	.end p {
		color: var(--text-muted);
	}

	.end-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}

	.switch,
	.demo :global(.switch) {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		font-weight: 600;
	}
</style>
