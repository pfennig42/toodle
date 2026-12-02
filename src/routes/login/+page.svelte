<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '#lib/components/Icon.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	/** Where to go after login. Action results carry it too: after an enhanced action the
	 * URL can lose its `?next=` – and with it `data.next`. */
	const next = $derived((form && 'next' in form ? form.next : null) ?? data.next);
	let pending = $state(false);
	// bind:value keeps input typed before hydration (slow networks)
	// svelte-ignore state_referenced_locally
	let email = $state(form && 'email' in form ? (form.email ?? '') : '');
	let passwordInput = $state<HTMLInputElement | null>(null);
	let codeInput = $state<HTMLInputElement | null>(null);

	const errors = {
		email: m.login_error_email,
		credentials: m.login_error_credentials,
		rate: m.login_error_rate,
		mail: m.login_error_mail,
		code: m.login_error_code
	};

	const step = $derived(form && 'step' in form && form.step === 'password' ? 'password' : 'email');
	const accountEmail = $derived(form && 'email' in form ? (form.email ?? '') : '');
	const error = $derived(form && 'error' in form && form.error ? errors[form.error]() : null);

	// Jump straight into the password field once we know the account has one.
	$effect(() => {
		if (step === 'password') passwordInput?.focus();
	});
	// … and into the code field once the mail is on its way
	$effect(() => {
		codeInput?.focus();
	});

	/** Back to the event's form, without an account */
	const guestHref = $derived(
		data.event ? resolve('/e/[slug]', { slug: data.event.slug }) + '?answer=yes#registration' : null
	);

	const submit = () => {
		pending = true;
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
			pending = false;
		};
	};
</script>

<svelte:head><title>{m.login_title()} · {m.app_name()}</title></svelte:head>

<section class="sheet">
	{#if form && 'sent' in form && form.sent}
		<span class="sheet-icon"><Icon name="mail" size={26} /></span>
		<h1>{m.login_sent_title()}</h1>
		<p>{m.login_sent_text({ email: form.sent })}</p>
		<form method="post" action="?/code" class="stack" use:enhance={submit}>
			<input type="hidden" name="email" value={form.sent} />
			<input type="hidden" name="next" value={next ?? ''} />
			<label class="field">
				<span>{m.login_code_label()}</span>
				<input
					bind:this={codeInput}
					class="code"
					name="code"
					inputmode="numeric"
					autocomplete="one-time-code"
					maxlength="7"
					required
				/>
			</label>
			{#if error}<p class="error" role="alert">{error}</p>{/if}
			<button class="btn btn-primary" disabled={pending}>{m.login_submit()}</button>
		</form>
		<div class="sheet-foot stack-sm">
			<p>{m.login_sent_hint()}</p>
			<p class="caption">{m.login_sent_password_tip()}</p>
			<form method="get">
				{#if next}<input type="hidden" name="next" value={next} />{/if}
				<button class="btn-plain">{m.login_other_email()}</button>
			</form>
		</div>
	{:else if step === 'password'}
		<span class="sheet-icon"><Icon name="user" size={26} /></span>
		<h1>{m.login_title()}</h1>
		<form method="get" class="who">
			{#if next}<input type="hidden" name="next" value={next} />{/if}
			<span class="address">{accountEmail}</span>
			<button class="btn-plain">{m.login_change_email()}</button>
		</form>

		<form method="post" action="?/password" class="stack" use:enhance={submit}>
			<input type="hidden" name="next" value={next ?? ''} />
			<!-- for password managers: they pair the password with this username -->
			<input
				class="visually-hidden"
				type="email"
				name="email"
				autocomplete="username"
				value={accountEmail}
				readonly
				tabindex="-1"
				aria-hidden="true"
			/>
			<label class="field">
				<span>{m.field_password()}</span>
				<input
					bind:this={passwordInput}
					type="password"
					name="password"
					autocomplete="current-password"
					required
				/>
			</label>
			{#if error}<p class="error" role="alert">{error}</p>{/if}
			<button class="btn btn-primary" disabled={pending}>{m.login_submit()}</button>
		</form>

		<form method="post" action="?/link" class="sheet-foot alt" use:enhance={submit}>
			<input type="hidden" name="next" value={next ?? ''} />
			<input type="hidden" name="email" value={accountEmail} />
			<button class="btn-plain" disabled={pending}>{m.login_use_link()}</button>
			<span class="caption">{m.login_forgot_hint()}</span>
		</form>
	{:else}
		<span class="sheet-icon"><Icon name="mail" size={26} /></span>
		{#if data.event}
			<h1>{m.login_welcome_title({ title: data.event.title })}</h1>
			<p class="muted">{m.login_welcome_intro()}</p>
		{:else}
			<h1>{m.login_title()}</h1>
			<p class="muted">{m.login_intro()}</p>
		{/if}

		<form method="post" action="?/email" class="stack" use:enhance={submit}>
			<input type="hidden" name="next" value={next ?? ''} />
			<label class="field">
				<span>{m.field_email()}</span>
				<input
					type="email"
					name="email"
					autocomplete="username"
					inputmode="email"
					required
					bind:value={email}
				/>
			</label>
			{#if error}<p class="error" role="alert">{error}</p>{/if}
			<button class="btn btn-primary" disabled={pending}>{m.login_continue()}</button>
		</form>
		{#if data.event}
			<!-- as prominent as logging in: most people only want to register (docs/konzept.md 5) -->
			<div class="sheet-foot alt">
				<span>{m.login_guest_question()}</span>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus query -->
				<a class="btn" href={guestHref}>{m.login_guest_link()}</a>
			</div>
		{/if}
	{/if}
</section>

<style>
	.who {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
		border-radius: var(--radius);
		background: var(--surface-2);
	}

	.address {
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.alt {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-2);
	}

	.code {
		max-width: 11rem;
		font-size: var(--fs-headline);
		letter-spacing: 0.3em;
		font-variant-numeric: tabular-nums;
	}
</style>
