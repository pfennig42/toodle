<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages.js';
	import type { ContactOption } from '#lib/contacts.js';
	import { contactName } from '#lib/labels.js';
	import Avatar from './Avatar.svelte';

	/**
	 * Name and email at the top of the registration form: prefilled from the account and not
	 * editable here (they are not form answers). `example` fills them for the builder preview.
	 */
	let { example = false, contacts = [] }: { example?: boolean; contacts?: ContactOption[] } =
		$props();
	const user = $derived(page.data.user as { name: string | null; email: string } | null);
	const name = $derived(user?.name ?? (example ? 'Anna M.' : ''));
	const email = $derived(user?.email ?? (example ? 'anna@example.org' : ''));
	const shownContacts = $derived(
		example && !contacts.length
			? [{ kind: 'signal' as const, value: 'anna.42', label: null }]
			: contacts
	);
	// back to the open form (?answer=yes) after the detour
	const profileHref = $derived(
		resolve('/profile') + `?next=${encodeURIComponent(`${page.url.pathname}?answer=yes`)}`
	);
</script>

<!--
	Shown as text, not as (read-only) inputs: they can't be changed here anyway, and password
	managers like Bitwarden attach themselves to name/email inputs – which broke hydration.
-->
<div class="account">
	<div class="who">
		<Avatar {name} size={40} />
		<dl>
			<dt class="visually-hidden">{m.field_name()}</dt>
			<dd class="name">{name}</dd>
			<dt class="visually-hidden">{m.field_email()}</dt>
			<dd class="email">{email}</dd>
		</dl>
	</div>
	{#if shownContacts.length}
		<!-- just a line of text: how others reach you, from the profile like name and e-mail -->
		<p class="contacts small">
			<span class="muted">{m.account_fields_contacts()}</span>
			{#each shownContacts as c (c.kind + c.value)}
				<span class="contact">{contactName(c)}&nbsp;<span class="muted">{c.value}</span></span>
			{/each}
		</p>
	{/if}
	<p class="caption">
		{m.account_fields_hint()}
		{#if !example}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus query -->
			<a href={profileHref}>{m.account_fields_change()}</a>
		{/if}
	</p>
</div>

<style>
	.account {
		display: grid;
		gap: var(--space-2);
	}

	.who {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}

	dl {
		display: grid;
		margin: 0;
		min-width: 0;
	}

	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}

	.name {
		font-weight: 600;
	}

	.email {
		color: var(--text-muted);
		font-size: var(--fs-callout);
	}

	p {
		margin: 0;
	}

	.contacts {
		overflow-wrap: anywhere;
	}

	.contact {
		white-space: nowrap;
	}

	/* "Signal +49… · Threema ECHO…" – the dot as decoration, not read out */
	.contact + .contact::before {
		content: '·';
		margin: 0 0.4em;
		color: var(--text-muted);
	}
</style>
