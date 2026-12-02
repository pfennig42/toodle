<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from './Icon.svelte';

	/**
	 * What still keeps a draft from going public. For an unconfirmed e-mail address it offers the
	 * confirmation link right here (a magic link that leads back to this page).
	 */
	let { blockers, email }: { blockers: string[]; email: string } = $props();

	let verify = $state<'idle' | 'sending' | 'sent' | 'rate' | 'error'>('idle');
</script>

{#if blockers.length}
	<ul class="blockers callout callout-highlight">
		{#if blockers.includes('unverified')}
			<li>
				<Icon name="mail" size={18} />
				<div class="stack-sm">
					<p>{m.event_blocker_unverified({ email })}</p>
					{#if verify === 'sent'}
						<p role="status">{m.event_verify_sent({ email })}</p>
					{:else}
						<form
							method="post"
							action="/profile?/verifyEmail"
							use:enhance={() => {
								verify = 'sending';
								return ({ result }) => {
									verify =
										result.type === 'success'
											? 'sent'
											: result.type === 'failure' && result.status === 429
												? 'rate'
												: 'error';
								};
							}}
						>
							<input type="hidden" name="next" value={page.url.pathname} />
							<button class="btn small" disabled={verify === 'sending'}
								>{m.event_verify_send()}</button
							>
						</form>
						{#if verify === 'rate'}<p class="error" role="alert">{m.event_verify_rate()}</p>{/if}
						{#if verify === 'error'}<p class="error" role="alert">{m.event_verify_error()}</p>{/if}
					{/if}
				</div>
			</li>
		{/if}
		{#if blockers.includes('location')}
			<li>
				<Icon name="pin" size={18} />
				<p>{m.event_blocker_location()}</p>
			</li>
		{/if}
		{#if blockers.includes('contact')}
			<li>
				<Icon name="mail" size={18} />
				<p>{m.event_blocker_contact()}</p>
			</li>
		{/if}
		{#if blockers.includes('past')}
			<li>
				<Icon name="calendar" size={18} />
				<p>{m.event_blocker_past()}</p>
			</li>
		{/if}
	</ul>
{/if}

<style>
	.blockers {
		display: grid;
		gap: var(--space-3);
		list-style: none;
	}

	.blockers li {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
	}

	.blockers li > :global(svg) {
		margin-top: 0.1rem;
		color: var(--highlight);
	}

	.blockers p {
		margin: 0;
	}
</style>
