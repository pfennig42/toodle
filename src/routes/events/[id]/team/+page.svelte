<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { enhance } from '$app/forms';
	import { m } from '#lib/paraglide/messages.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let copied = $state(false);

	async function copy(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			/* ignore */
		}
	}
</script>

<div class="sections">
	<section class="section">
		<h2>{m.team_title()}</h2>
		<p class="section-desc">{m.team_hint()}</p>
		<div class="card">
			<ul class="list">
				{#each data.team as member (member.id)}
					<li>
						<span class="member">
							<Avatar name={member.name ?? member.email} />
							<span class="row-main">
								<strong>{member.name ?? member.email}</strong>
								<span class="caption">{member.email}</span>
							</span>
						</span>
						{#if data.team.length > 1}
							<form method="post" action="?/remove" use:enhance>
								<input type="hidden" name="userId" value={member.id} />
								<button class="btn small">{m.remove()}</button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
			{#if form?.error === 'last'}<p class="error small">{m.team_error_last()}</p>{/if}
		</div>
	</section>

	<section class="section">
		<h2>{m.team_invite_title()}</h2>
		<p class="section-desc">{m.team_invite_hint()}</p>
		<div class="card stack">
			{#if form?.inviteUrl}
				<div class="link-row">
					<Icon name="link" size={18} />
					<input
						readonly
						value={form.inviteUrl}
						aria-label={m.team_invite_title()}
						onfocus={(e) => e.currentTarget.select()}
					/>
					<button type="button" class="btn small" onclick={() => copy(form.inviteUrl)}
						><Icon name={copied ? 'check' : 'copy'} size={16} />{copied
							? m.copied()
							: m.copy()}</button
					>
				</div>
				<p class="caption">{m.team_invite_once()}</p>
			{:else}
				<form method="post" action="?/invite" use:enhance>
					<button class="btn btn-primary"
						><Icon name="link" size={18} />{m.team_invite_create()}</button
					>
				</form>
			{/if}
			{#if data.pendingInvites}
				<p class="caption">{m.team_invite_pending({ count: data.pendingInvites })}</p>
			{/if}
		</div>
	</section>
</div>

<style>
	.member {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-width: 0;
	}

	.link-row {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
		border: 1px solid var(--border);
		border-radius: var(--radius);
	}

	.link-row > :global(svg) {
		color: var(--text-muted);
	}

	.link-row input {
		flex: 1;
		min-width: 0;
		min-height: 2.25rem;
		padding: 0;
		border: 0;
		background: none;
		font-family: ui-monospace, monospace;
		font-size: var(--fs-caption);
		box-shadow: none;
	}
</style>
