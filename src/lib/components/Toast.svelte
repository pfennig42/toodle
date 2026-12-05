<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { toast } from '#lib/toast.svelte.js';
	import Icon from './Icon.svelte';
</script>

<div class="toast-region" role="status" aria-live="polite">
	{#if toast.current}
		{#key toast.current.id}
			<p class="toast">
				<Icon name={toast.current.tone === 'success' ? 'check-circle' : 'info'} size={20} />
				<span>{toast.current.text}</span>
				{#if toast.current.action}
					<button type="button" class="action" onclick={() => toast.act()}
						>{toast.current.action.label}</button
					>
				{/if}
				<button type="button" class="close" aria-label={m.close()} onclick={() => toast.dismiss()}
					><Icon name="close" size={16} /></button
				>
			</p>
		{/key}
	{/if}
</div>

<style>
	.toast-region {
		position: fixed;
		inset: auto 0 calc(env(safe-area-inset-bottom, 0px) + var(--space-4));
		z-index: 50;
		display: flex;
		justify-content: center;
		padding-inline: var(--space-4);
		pointer-events: none;
	}

	/* above the bottom navigation on small screens */
	@media (max-width: 40rem) {
		:global(.has-bottom-nav) ~ .toast-region {
			bottom: calc(env(safe-area-inset-bottom, 0px) + var(--bottom-nav-height) + var(--space-3));
		}
	}

	.toast {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		max-width: 30rem;
		margin: 0;
		padding: var(--space-1) var(--space-1) var(--space-1) var(--space-4);
		border-radius: var(--radius-full);
		background: var(--text);
		color: var(--bg);
		box-shadow: var(--shadow-3);
		font-size: var(--fs-callout);
		font-weight: 500;
		pointer-events: auto;
		animation: toast-in 0.3s var(--ease);
	}

	.toast > :global(svg) {
		color: color-mix(in srgb, var(--accent) 55%, var(--bg));
	}

	.action {
		margin-left: var(--space-2);
		padding: var(--space-1) var(--space-2);
		border: 0;
		border-radius: var(--radius);
		background: none;
		color: color-mix(in srgb, var(--accent) 55%, var(--bg));
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	.action:hover {
		text-decoration: underline;
	}

	.close {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border: 0;
		border-radius: 50%;
		background: none;
		color: inherit;
		opacity: 0.7;
		cursor: pointer;
	}

	.close:hover {
		opacity: 1;
	}

	@keyframes toast-in {
		from {
			opacity: 0;
			transform: translateY(12px) scale(0.97);
		}
	}
</style>
