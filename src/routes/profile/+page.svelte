<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { onMount, tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { contactName } from '#lib/labels.js';
	import { CONTACT_KINDS } from '#lib/contacts.js';
	import { toast } from '#lib/toast.svelte.js';
	import AddressSearch from '#lib/components/AddressSearch.svelte';
	import ContactEntry from '#lib/components/ContactEntry.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import InstallApp from '#lib/components/InstallApp.svelte';
	import LocaleSwitch from '#lib/components/LocaleSwitch.svelte';
	import PushSettings from '#lib/components/PushSettings.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** With JavaScript, switches save themselves – the button is only for the plain form. */
	let live = $state(false);
	onMount(() => (live = true));

	type PlaceDraft = {
		id?: string;
		label: string;
		value: { address: string; area: string; lat: number; lon: number } | null;
	};
	let editing = $state<PlaceDraft | null>(null);
	let contactValue = $state('');
	let contactKind = $state('phone');
	let contactLabel = $state('');
	let addingContact = $state(false);
	let contactInput: HTMLInputElement | undefined = $state();
	// No contact yet: the form is open right away. Otherwise behind "add another".
	const showContactForm = $derived(data.contacts.length === 0 || addingContact);

	function openContactForm() {
		// suggest a kind that isn't there yet ("other" can be there several times)
		contactKind =
			CONTACT_KINDS.find((k) => k !== 'other' && !data.contacts.some((c) => c.kind === k)) ??
			'other';
		addingContact = true;
		tick().then(() => contactInput?.focus());
	}
	// svelte-ignore state_referenced_locally
	let name = $state(data.profile.name);
	const nameChanged = $derived(name.trim() !== (data.profile.name ?? '').trim());
	// svelte-ignore state_referenced_locally
	let prefs = $state({ ...data.prefs });
	let notifyForm: HTMLFormElement | undefined = $state();

	const errorText = {
		name: m.error_name,
		contact: m.error_contact,
		place: m.error_place,
		password: m.error_password,
		confirm: m.error_confirm_email,
		limit: m.error_limit
	};
	const error = (section: string) =>
		form && 'error' in form && form.section === section
			? errorText[form.error as keyof typeof errorText]()
			: null;

	/** Keep the typed values, and say „Gespeichert“ down at the bottom. */
	const keep = () => {
		return async ({
			result,
			update
		}: {
			result: { type: string };
			update: (o?: { reset?: boolean }) => Promise<void>;
		}) => {
			await update({ reset: false });
			if (result.type === 'success') toast.show(m.saved());
		};
	};
</script>

<svelte:head><title>{m.profile_title()} · {m.app_name()}</title></svelte:head>

{#if data.back}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- checked same-site path -->
	<a class="back btn-plain" href={data.back.href}
		><Icon name="chevron-left" size={18} />{m.profile_back_to({ title: data.back.title })}</a
	>
{/if}
<h1>{m.profile_title()}</h1>

<!-- confirmation link requested from an event page without JavaScript -->
{#if form && form.section === 'verify'}
	{#if 'sent' in form}
		<p class="notice" role="status">{m.event_verify_sent({ email: data.profile.email })}</p>
	{:else if 'error' in form}
		<p class="notice callout-danger" role="alert">
			{form.error === 'rate' ? m.event_verify_rate() : m.event_verify_error()}
		</p>
	{/if}
{/if}

<div class="sections">
	<section class="section">
		<h2>{m.profile_name_title()}</h2>
		<div class="card">
			<form method="post" action="?/name" class="stack" use:enhance={keep}>
				<label class="field">
					<span>{m.field_name()}</span>
					<input name="name" required maxlength="80" autocomplete="name" bind:value={name} />
					<span class="hint-text">{m.field_name_hint()}</span>
				</label>
				{#if error('name')}<p class="error">{error('name')}</p>{/if}
				{#if !live || nameChanged}
					<div class="actions"><button class="btn btn-primary">{m.save()}</button></div>
				{/if}
			</form>
			<div class="email-row">
				<span class="row-main">
					<span class="caption">{m.field_email()}</span>
					<span>{data.profile.email}</span>
				</span>
			</div>
			<details class="quiet" open={form?.section === 'email'}>
				<summary>{m.profile_email_change()}</summary>
				<form method="post" action="?/changeEmail" class="stack" use:enhance={keep}>
					<label class="field">
						<span>{m.profile_email_new()}</span>
						<input
							name="email"
							type="email"
							required
							autocomplete="email"
							value={form?.section === 'email' && 'newEmail' in form ? form.newEmail : ''}
						/>
						<span class="hint-text">{m.profile_email_change_hint()}</span>
					</label>
					{#if form?.section === 'email' && 'sentTo' in form}
						<p class="notice" role="status">
							{m.profile_email_change_sent({ email: form.sentTo ?? '' })}
						</p>
					{:else if form?.section === 'email' && 'error' in form}
						<p class="error" role="alert">
							{form.error === 'rate'
								? m.event_verify_rate()
								: form.error === 'mail'
									? m.event_verify_error()
									: m.profile_email_change_invalid()}
						</p>
					{/if}
					<div class="actions">
						<button class="btn">{m.profile_email_change_submit()}</button>
					</div>
				</form>
			</details>
		</div>
	</section>

	<section class="section">
		<h2>{m.profile_contacts_title()}</h2>
		<p class="section-desc">{m.profile_contacts_hint()}</p>
		<div class="card">
			{#if data.contacts.length}
				<ul class="list">
					{#each data.contacts as c (c.id)}
						<li>
							<span>
								<span class="caption">{contactName(c)}</span>
								<span>{c.value}</span>
							</span>
							<form method="post" action="?/deleteContact" use:enhance>
								<input type="hidden" name="id" value={c.id} />
								<button
									class="btn-icon"
									aria-label={`${m.remove()}: ${contactName(c)}`}
									title={m.remove()}><Icon name="trash" size={18} /></button
								>
							</form>
						</li>
					{/each}
				</ul>
			{/if}
			{#if showContactForm}
				<form
					method="post"
					action="?/addContact"
					class="row add-form"
					use:enhance={() =>
						async ({ result, update }) => {
							await update({ reset: false });
							if (result.type === 'success') {
								contactValue = '';
								contactLabel = '';
								addingContact = false;
							}
						}}
				>
					<ContactEntry
						bind:kind={contactKind}
						bind:value={contactValue}
						bind:label={contactLabel}
						bind:input={contactInput}
						required
					/>
					<button class="btn">{m.add()}</button>
					{#if addingContact}
						<button type="button" class="btn-plain" onclick={() => (addingContact = false)}
							>{m.cancel()}</button
						>
					{/if}
				</form>
			{:else if data.contacts.length < data.maxContacts}
				<button type="button" class="btn-plain add" onclick={openContactForm}
					><Icon name="plus" size={18} stroke={2.2} />{m.profile_contacts_add()}</button
				>
			{/if}
			{#if error('contact')}<p class="error">{error('contact')}</p>{/if}
		</div>
	</section>

	<section class="section">
		<h2>{m.profile_places_title()}</h2>
		<p class="section-desc">{m.profile_places_hint()}</p>
		<div class="card">
			{#if data.places.length}
				<ul class="list">
					{#each data.places as p (p.id)}
						<li>
							<span>
								<strong>{p.label}</strong>
								<span class="caption">{p.address}</span>
							</span>
							<span class="row">
								<button
									type="button"
									class="btn-icon"
									aria-label={`${m.edit()}: ${p.label}`}
									title={m.edit()}
									onclick={() =>
										(editing = {
											id: p.id,
											label: p.label,
											value: { address: p.address, area: p.area, lat: p.lat, lon: p.lon }
										})}><Icon name="edit" size={18} /></button
								>
								<form method="post" action="?/deletePlace" use:enhance>
									<input type="hidden" name="id" value={p.id} />
									<button
										class="btn-icon"
										aria-label={`${m.remove()}: ${p.label}`}
										title={m.remove()}><Icon name="trash" size={18} /></button
									>
								</form>
							</span>
						</li>
					{/each}
				</ul>
			{/if}

			{#if editing}
				<form
					method="post"
					action="?/savePlace"
					class="stack subcard"
					use:enhance={() =>
						async ({ result, update }) => {
							await update({ reset: false });
							if (result.type === 'success') editing = null;
						}}
				>
					{#if editing.id}<input type="hidden" name="id" value={editing.id} />{/if}
					<label class="field">
						<span>{m.place_label()}</span>
						<input name="label" required maxlength="40" bind:value={editing.label} />
					</label>
					<div class="field">
						<label for="place-address">{m.place_address()}</label>
						<AddressSearch id="place-address" bind:value={editing.value} />
					</div>
					{#if error('place')}<p class="error">{error('place')}</p>{/if}
					<div class="actions">
						<button class="btn btn-primary" disabled={!editing.value}>{m.save()}</button>
						<button type="button" class="btn-plain" onclick={() => (editing = null)}
							>{m.cancel()}</button
						>
					</div>
				</form>
			{:else}
				<button
					type="button"
					class="btn-plain add"
					onclick={() =>
						(editing = {
							label: data.places.length ? '' : m.place_default_home(),
							value: null
						})}><Icon name="plus" size={18} stroke={2.2} />{m.place_add()}</button
				>
			{/if}
		</div>
	</section>

	<section class="section">
		<h2>{m.profile_notify_title()}</h2>
		<p class="section-desc">{m.profile_notify_hint()}</p>
		<div class="card">
			<form
				method="post"
				action="?/notifications"
				use:enhance={keep}
				bind:this={notifyForm}
				onchange={() => live && notifyForm?.requestSubmit()}
			>
				<ul class="list">
					<li>
						<label class="toggle">
							<span class="row-main">{m.profile_notify_confirmation()}</span>
							<input
								type="checkbox"
								class="switch"
								name="confirmation"
								bind:checked={prefs.confirmation}
							/>
						</label>
					</li>
					<li>
						<label class="toggle">
							<span class="row-main"
								>{m.profile_notify_rides()}<span class="caption"
									>{m.profile_notify_rides_hint()}</span
								></span
							>
							<input type="checkbox" class="switch" name="rides" bind:checked={prefs.rides} />
						</label>
					</li>
					<li>
						<label class="toggle">
							<span class="row-main"
								>{m.profile_notify_reminders()}<span class="caption"
									>{m.profile_notify_reminders_hint()}</span
								></span
							>
							<input
								type="checkbox"
								class="switch"
								name="reminders"
								bind:checked={prefs.reminders}
							/>
						</label>
					</li>
					{#if data.devices.length}
						<li>
							<label class="toggle">
								<span class="row-main"
									>{m.profile_mail_with_push()}<span class="caption"
										>{m.profile_mail_with_push_hint()}</span
									></span
								>
								<input
									type="checkbox"
									class="switch"
									name="mailWithPush"
									bind:checked={prefs.mailWithPush}
								/>
							</label>
						</li>
					{/if}
				</ul>
				{#if !live}
					<div class="actions spaced"><button class="btn">{m.save()}</button></div>
				{/if}
			</form>
		</div>
	</section>

	<section class="section">
		<h2>{m.push_title()}</h2>
		<p class="section-desc">{m.push_hint()}</p>
		<div class="card stack">
			<PushSettings />
			{#if data.devices.length}
				<div>
					<p class="caption">{m.push_devices()}</p>
					<ul class="list">
						{#each data.devices as d (d.id)}
							<li>
								<span>{d.label || m.push_device_unknown()}</span>
								<form method="post" action="?/removeDevice" use:enhance>
									<input type="hidden" name="id" value={d.id} />
									<button class="btn small">{m.remove()}</button>
								</form>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</div>
	</section>

	<section class="section">
		<h2>{m.profile_appearance_title()}</h2>
		<div class="card">
			<ul class="list">
				<li>
					<span>{m.nav_language()}</span>
					<span class="pref"><LocaleSwitch /></span>
				</li>
				<li>
					<span>{m.theme_label()}</span>
					<span class="pref"><ThemeToggle initial={data.theme} /></span>
				</li>
			</ul>
			<InstallApp />
		</div>
	</section>

	<section class="section">
		<h2>{m.profile_password_title()}</h2>
		<p class="section-desc">
			{data.profile.hasPassword ? m.profile_password_set() : m.profile_password_none()}
		</p>
		<div class="card">
			<form method="post" action="?/setPassword" class="stack" use:enhance={keep}>
				<input type="hidden" name="username" autocomplete="username" value={data.profile.email} />
				<label class="field">
					<span>{m.field_new_password()}</span>
					<input
						type="password"
						name="password"
						autocomplete="new-password"
						minlength="10"
						required
					/>
				</label>
				{#if error('password')}<p class="error">{error('password')}</p>{/if}
				<div class="actions">
					<button class="btn">{m.profile_password_save()}</button>
					{#if data.profile.hasPassword}
						<button class="btn-plain danger" formaction="?/removePassword" formnovalidate
							>{m.profile_password_remove()}</button
						>
					{/if}
				</div>
			</form>
		</div>
	</section>

	<section class="section">
		<h2>{m.profile_session_title()}</h2>
		<div class="card session">
			<p class="small muted">{m.profile_session_hint({ email: data.profile.email })}</p>
			<form method="post" action="/logout">
				<button class="btn"><Icon name="logout" size={18} />{m.logout()}</button>
			</form>
		</div>
	</section>

	<section class="section">
		<h2>{m.profile_delete_title()}</h2>
		<div class="card danger-zone">
			<p class="small muted">{m.profile_delete_hint()}</p>
			{#if data.soleEvents.length}
				<div class="small sole">
					<p class="error">{m.profile_delete_events()}</p>
					<ul>
						{#each data.soleEvents as e (e.id)}
							<li>
								<a href={resolve('/events/[id]', { id: e.id })}>{e.title}</a>{#if e.upcoming}
									<span class="muted"> · {m.profile_delete_event_notified()}</span>{/if}
							</li>
						{/each}
					</ul>
					<p class="muted">{m.profile_delete_events_hint()}</p>
				</div>
			{/if}
			<form method="post" action="?/deleteAccount" class="stack spaced">
				<label class="field">
					<span>{m.profile_delete_confirm({ email: data.profile.email })}</span>
					<input name="confirm" type="email" autocomplete="off" required />
				</label>
				{#if error('delete')}<p class="error">{error('delete')}</p>{/if}
				<div class="actions">
					<button class="btn btn-danger">{m.profile_delete_submit()}</button>
				</div>
			</form>
		</div>
	</section>
</div>

<style>
	.back {
		margin-bottom: var(--space-2);
	}

	.sections {
		display: flex;
		flex-direction: column;
	}

	.email-row {
		margin-top: var(--space-4);
		padding-top: var(--space-3);
		border-top: 1px solid var(--separator);
	}

	.add {
		margin-top: var(--space-1);
	}

	.add-form {
		margin-top: var(--space-2);
	}

	.list + .subcard {
		margin-top: var(--space-2);
	}

	/* a row in a list that is one big switch */
	.toggle {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		width: 100%;
		cursor: pointer;
	}

	.toggle .caption {
		display: block;
	}

	.pref {
		display: flex;
		justify-content: flex-end;
	}

	.pref :global(select) {
		width: auto;
	}

	.session {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}

	.sole ul {
		margin: var(--space-2) 0;
		padding-left: 1.2rem;
	}
</style>
