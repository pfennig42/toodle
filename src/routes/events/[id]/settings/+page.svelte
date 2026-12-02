<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import { enhance } from '$app/forms';
	import { m } from '#lib/paraglide/messages.js';
	import PublishBlockers from '#lib/components/PublishBlockers.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const ev = $derived(data.event);
	const s = $derived(data.settings);
</script>

<div class="sections">
	<section class="section">
		<h2>{m.settings_registration()}</h2>
		<div class="card row-card">
			{#if ev.status === 'published'}
				<p class="small">
					{s.registrationClosed ? m.settings_registration_closed() : m.settings_registration_open()}
				</p>
				<form method="post" action="?/{s.registrationClosed ? 'reopen' : 'close'}" use:enhance>
					<button class="btn">{s.registrationClosed ? m.event_reopen() : m.event_close()}</button>
				</form>
			{:else}
				<p class="small muted">{m.settings_registration_not_published()}</p>
			{/if}
		</div>
	</section>

	<section class="section">
		<h2>{m.settings_visibility()}</h2>
		<div class="card stack">
			{#if ev.status === 'published'}
				<div class="row-card">
					<p class="small">{m.event_status_published_hint()}</p>
					<form method="post" action="?/unpublish" use:enhance>
						<button class="btn">{m.event_unpublish()}</button>
					</form>
				</div>
			{:else if ev.status === 'draft'}
				<p class="small muted">{m.event_status_draft_hint()}</p>
				<PublishBlockers blockers={s.blockers} email={data.email} />
				<form method="post" action="?/publish" use:enhance>
					<button class="btn btn-primary" disabled={s.blockers.length > 0}
						>{m.event_publish()}</button
					>
				</form>
			{:else}
				<p class="small muted">{m.event_status_archived_hint()}</p>
			{/if}
			{#if form?.error === 'blocked'}<p class="error small">{m.event_blocker_generic()}</p>{/if}
		</div>
	</section>

	<section class="section">
		<h2>{m.settings_reuse()}</h2>
		<p class="section-desc">{m.event_duplicate_hint()}</p>
		<div class="card">
			<div class="actions">
				<form method="post" action="?/duplicate">
					<button class="btn"><Icon name="copy" size={18} />{m.event_duplicate()}</button>
				</form>
				{#if ev.status === 'archived'}
					<form method="post" action="?/unarchive" use:enhance>
						<button class="btn">{m.event_unarchive()}</button>
					</form>
				{:else}
					<form method="post" action="?/archive" use:enhance>
						<button class="btn">{m.event_archive()}</button>
					</form>
				{/if}
			</div>
		</div>
	</section>

	<section class="section">
		<h2>{m.event_delete_title()}</h2>
		<div class="card danger-zone">
			<form method="post" action="?/delete" class="stack">
				<p class="small muted">{m.event_delete_hint()}</p>
				<label class="field">
					<span>{m.event_delete_confirm({ title: ev.title })}</span>
					<input name="confirm" autocomplete="off" required />
				</label>
				{#if form?.error === 'confirm'}<p class="error small">{m.event_delete_mismatch()}</p>{/if}
				<div class="actions">
					<button class="btn btn-danger"
						><Icon name="trash" size={18} />{m.event_delete_submit()}</button
					>
				</div>
			</form>
		</div>
	</section>
</div>

<style>
	p {
		margin: 0;
	}

	/* a sentence about the state, and the button that changes it */
	.row-card {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}

	.row-card p {
		flex: 1 1 16rem;
	}
</style>
