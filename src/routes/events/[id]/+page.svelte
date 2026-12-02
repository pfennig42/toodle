<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { formatDateTime, formatRange } from '#lib/datetime.js';
	import { LARGE_EVENT } from '#lib/ride-visibility.js';
	import PublishBlockers from '#lib/components/PublishBlockers.svelte';
	import ShareBox from '#lib/components/ShareBox.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const ev = $derived(data.event);
	const o = $derived(data.overview);
	const locale = getLocale();
	const where = $derived([o.locationName, o.locationArea].filter(Boolean).join(', '));
</script>

{#snippet share()}
	<ShareBox url={ev.publicUrl} slug={ev.slug} title={ev.title} qr={data.qr} />
{/snippet}

<div class="stack-lg">
	{#if data.published}
		<!-- just published: celebrate, then the one thing to do next -->
		<section class="hero stack" aria-labelledby="hero-title">
			<span class="hero-mark" aria-hidden="true"><Icon name="check" size={34} stroke={2.6} /></span>
			<h2 id="hero-title">{m.overview_published_title()}</h2>
			<p>{m.overview_published_text()}</p>
			{@render share()}
		</section>
	{:else if ev.status === 'draft'}
		<section class="card draft stack" aria-labelledby="draft-title">
			<h2 id="draft-title">{m.overview_draft_title()}</h2>
			<p class="muted">{m.event_status_draft_hint()}</p>
			<PublishBlockers blockers={o.blockers} email={data.email} />
			{#if form?.error === 'blocked'}<p class="error small">{m.event_blocker_generic()}</p>{/if}
			<div class="actions">
				<form method="post" action="?/publish" use:enhance>
					<button class="btn btn-primary" disabled={o.blockers.length > 0}
						>{m.event_publish()}</button
					>
				</form>
				<a class="btn" href={resolve('/events/new/[id]', { id: ev.id })}
					>{m.event_setup_continue()}</a
				>
			</div>
		</section>
	{/if}

	<ul class="facts">
		<li>
			<Icon name="calendar" size={18} />{formatRange(o.startsAt, o.endsAt, o.timezone, locale, o)}
		</li>
		{#if where}<li><Icon name="pin" size={18} />{where}</li>{/if}
		<li>
			<Icon name="clock" size={18} />
			<a href={resolve('/events/[id]/details', { id: ev.id })}
				>{m.overview_deadline()}: {o.registrationDeadline
					? formatDateTime(o.registrationDeadline, o.timezone, locale, o.deadlineHasTime)
					: '–'}</a
			>
		</li>
	</ul>

	<ul class="numbers">
		<li>
			<a href={resolve('/events/[id]/participants', { id: ev.id })}>
				<span class="n"
					>{o.registrations}{#if o.capacity}<span class="of"> / {o.capacity}</span>{/if}</span
				>
				<span class="label">{m.overview_registrations()}</span>
				{#if o.capacity}
					<span class="meter" aria-hidden="true"
						><span style:width="{Math.min(100, (o.registrations / o.capacity) * 100)}%"
						></span></span
					>
				{/if}
			</a>
		</li>
		{#if o.hasTravel}
			<li>
				<a href={resolve('/events/[id]/rides', { id: ev.id })}>
					<span class="n" class:todo={o.seekingOpen > 0}>{o.seekingOpen}</span>
					<span class="label">{m.overview_seeking_open()}</span>
				</a>
			</li>
		{/if}
	</ul>

	{#if o.purgeAt}
		<p class="caption" role="note">
			{m.overview_purge_notice({ date: formatDateTime(o.purgeAt, o.timezone, locale, false) })}
		</p>
	{/if}

	{#if o.hasTravel && o.rideVisibility === 'public' && o.registrations > LARGE_EVENT}
		<section class="notice callout-neutral stack-sm" aria-label={m.event_rides_visibility()}>
			<p>{m.overview_visibility_hint({ count: o.registrations })}</p>
			<a class="btn small align-start" href={resolve('/events/[id]/details', { id: ev.id })}
				>{m.overview_visibility_action()}</a
			>
		</section>
	{/if}

	{#if !data.published && ev.status !== 'draft'}
		<section class="section" aria-labelledby="share-title">
			<h2 id="share-title">{m.overview_share_title()}</h2>
			{#if ev.status === 'archived'}
				<p class="muted small">{m.event_status_archived_hint()}</p>
			{:else}
				<div class="card">{@render share()}</div>
			{/if}
		</section>
	{/if}
</div>

<style>
	h2 {
		margin: 0;
	}

	p {
		margin: 0;
	}

	.hero {
		align-items: flex-start;
		padding: var(--space-6);
		border-radius: var(--radius-lg);
		background: var(--accent-soft);
	}

	.hero h2 {
		font-size: var(--fs-title);
	}

	.hero-mark {
		display: grid;
		place-items: center;
		width: 3.5rem;
		height: 3.5rem;
		border-radius: 50%;
		background: var(--accent);
		color: var(--accent-text);
		animation: celebrate 0.6s var(--ease) both;
	}

	@keyframes celebrate {
		0% {
			transform: scale(0.3) rotate(-30deg);
			opacity: 0;
		}
		60% {
			transform: scale(1.12) rotate(6deg);
			opacity: 1;
		}
	}

	.facts {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--space-2);
	}

	.facts li {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.facts li > :global(svg) {
		color: var(--accent);
	}

	/* a few numbers, each leading to where the details are */
	.numbers {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		gap: var(--space-3);
	}

	.numbers a {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		height: 100%;
		padding: var(--space-4);
		border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
		border-radius: var(--radius-lg);
		background: var(--surface);
		box-shadow: var(--shadow-1);
		color: var(--text);
		text-decoration: none;
		transition: box-shadow var(--dur) var(--ease);
	}

	.numbers a:hover {
		box-shadow: var(--shadow-2);
	}

	.n {
		font-size: var(--fs-title);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		line-height: 1.1;
	}

	.n.todo {
		color: var(--highlight);
	}

	.of {
		color: var(--text-muted);
		font-weight: 500;
		font-size: var(--fs-headline);
	}

	.label {
		color: var(--text-muted);
		font-size: var(--fs-callout);
	}

	.meter {
		height: 0.35rem;
		margin-top: var(--space-1);
		border-radius: var(--radius-full);
		background: var(--surface-2);
		overflow: hidden;
	}

	.meter span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: var(--accent);
	}
</style>
