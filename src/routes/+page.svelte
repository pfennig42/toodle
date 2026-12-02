<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import EventCard from '#lib/components/EventCard.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Landing from '#lib/components/Landing.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const firstName = $derived(data.user?.name?.split(' ')[0] ?? '');
</script>

{#if page.url.searchParams.has('deleted')}
	<p class="notice deleted" role="status">{m.home_deleted()}</p>
{/if}

{#if data.events}
	<div class="page-head">
		<h1>{m.dashboard_hello({ name: firstName })}</h1>
		{#if data.events.current.length}
			<a class="btn btn-primary" href={resolve('/events/new')}
				><Icon name="plus" size={18} stroke={2.2} />{m.event_new()}</a
			>
		{/if}
	</div>

	{#if data.unfinished.length}
		<!-- begun, not finished: first, because there's something left to do -->
		<section class="section">
			<h2>{m.dashboard_unfinished()}</h2>
			<p class="section-desc">{m.dashboard_unfinished_hint()}</p>
			<ul class="cards">
				{#each data.unfinished as event (event.id)}
					<li class="unfinished">
						<EventCard
							{event}
							href={resolve('/e/[slug]', { slug: event.slug }) + '?answer=yes#registration'}
						/>
						<form method="post" action="?/dismiss" use:enhance>
							<input type="hidden" name="eventId" value={event.id} />
							<button
								class="btn-icon"
								aria-label={m.dashboard_unfinished_dismiss({ title: event.title })}
								title={m.dashboard_unfinished_dismiss({ title: event.title })}
								><Icon name="close" size={18} /></button
							>
						</form>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if data.registered.length}
		<section class="section">
			<h2>{m.dashboard_registered()}</h2>
			<ul class="cards">
				{#each data.registered as event (event.id)}
					<li><EventCard {event} href={resolve('/e/[slug]', { slug: event.slug })} /></li>
				{/each}
			</ul>
		</section>
	{/if}

	<section class="section">
		<h2>{m.dashboard_title()}</h2>

		{#if data.events.current.length}
			<ul class="cards">
				{#each data.events.current as event (event.id)}
					<li><EventCard {event} joined={data.events.joined.includes(event.id)} /></li>
				{/each}
			</ul>
		{:else}
			<!-- nothing organized yet: one quiet invitation -->
			<div class="card empty">
				<Icon name="calendar" size={36} stroke={1.5} />
				<p class="empty-title">{m.dashboard_empty_title()}</p>
				<p>{m.dashboard_empty()}</p>
				<a class={data.registered.length ? 'btn' : 'btn btn-primary'} href={resolve('/events/new')}
					><Icon name="plus" size={18} stroke={2.2} />{m.event_new()}</a
				>
			</div>
		{/if}

		{#if data.events.past.length}
			<details class="group">
				<summary>{m.dashboard_past()} <span class="count">{data.events.past.length}</span></summary>
				<ul class="cards">
					{#each data.events.past as event (event.id)}
						<li><EventCard {event} /></li>
					{/each}
				</ul>
			</details>
		{/if}

		{#if data.events.archived.length}
			<details class="group">
				<summary
					>{m.dashboard_archived()}
					<span class="count">{data.events.archived.length}</span></summary
				>
				<ul class="cards">
					{#each data.events.archived as event (event.id)}
						<li><EventCard {event} /></li>
					{/each}
				</ul>
			</details>
		{/if}
	</section>
{:else}
	<Landing />
{/if}

<style>
	.deleted {
		margin-bottom: var(--space-4);
	}

	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	/* the card, and a quiet "hide" next to it */
	.unfinished {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: var(--space-1);
	}

	.group {
		margin-top: var(--space-4);
	}

	.group .cards {
		margin-top: var(--space-2);
	}

	.count {
		color: var(--text-muted);
		font-weight: 500;
	}
</style>
