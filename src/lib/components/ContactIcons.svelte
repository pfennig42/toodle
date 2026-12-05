<script lang="ts">
	import type { ContactKind, ContactOption } from '#lib/contacts.js';
	import { contactHref } from '#lib/contact-links.js';
	import { contactName } from '#lib/labels.js';
	import { m } from '#lib/paraglide/messages.js';
	import { toast } from '#lib/toast.svelte.js';
	import Icon, { type IconName } from './Icon.svelte';

	/**
	 * How to reach someone, as small icons – one per way (phone, WhatsApp, …). The name and
	 * the number are in the tooltip; whatever has no link is copied on a tap.
	 */
	let { contacts }: { contacts: ContactOption[] } = $props();

	const ICON: Record<ContactKind, IconName> = {
		phone: 'phone',
		whatsapp: 'chat',
		signal: 'chat-square',
		telegram: 'send',
		email: 'mail',
		other: 'link'
	};

	async function copy(value: string) {
		await navigator.clipboard?.writeText(value);
		toast.show(m.copied(), 'info');
	}
</script>

{#if contacts.length}
	<span class="contact-icons">
		{#each contacts as c (c.kind + c.value)}
			{@const href = contactHref(c.kind, c.value)}
			{@const label = `${contactName(c)}: ${c.value}`}
			{#if href}
				<!-- eslint-disable svelte/no-navigation-without-resolve -- external app link -->
				<a
					class="ci"
					{href}
					target="_blank"
					rel="noopener noreferrer"
					title={label}
					aria-label={label}><Icon name={ICON[c.kind]} size={18} /></a
				>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{:else}
				<button
					type="button"
					class="ci"
					title={label}
					aria-label={label}
					onclick={() => copy(c.value)}><Icon name={ICON[c.kind]} size={18} /></button
				>
			{/if}
		{/each}
	</span>
{/if}

<style>
	.contact-icons {
		display: inline-flex;
		gap: var(--space-1);
	}

	.ci {
		display: inline-grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		min-height: 0;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: 50%;
		background: var(--surface);
		color: var(--text);
		transition: border-color var(--dur) var(--ease);
	}

	.ci:hover {
		border-color: var(--accent);
		color: var(--accent);
	}
</style>
