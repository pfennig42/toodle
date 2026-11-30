<script lang="ts">
	import { enhance } from '$app/forms';
	import { m } from '#lib/paraglide/messages.js';
	import { allDays, replyOf, type DayAnswers } from '#lib/attendance.js';
	import DayPicker from './DayPicker.svelte';
	import ListOptIn from './ListOptIn.svelte';
	import type { AttendeeVisibility } from '#lib/attendee-visibility.js';

	/**
	 * „Muss ich noch klären“ / „leider nicht“ (docs/konzept.md 4.8): no form, no travel – the days
	 * (still deciding, over several days), a comment and, without an account, a name.
	 */
	let {
		answer,
		days,
		initialDays = null,
		comment = '',
		guest = null,
		daysError = false,
		listVisibility = 'off',
		showInList = true,
		cancelHref
	}: {
		answer: 'maybe' | 'no';
		days: string[];
		initialDays?: DayAnswers | null;
		comment?: string;
		/** not logged in: name (and for „klär ich noch“ an optional e-mail for the reminder) */
		guest?: { name: string; email: string; errors: { name?: boolean; email?: boolean } } | null;
		daysError?: boolean;
		/** the event has „Wer kommt?“: ask whether to be in it */
		listVisibility?: AttendeeVisibility;
		showInList?: boolean;
		cancelHref: string;
	} = $props();

	// ✓ isn't offered here – who is sure goes to the full form („Ich bin dabei“). Coming from
	// „leider nicht“ (all ✗): start with ? everywhere.
	// svelte-ignore state_referenced_locally
	let dayValues = $state<DayAnswers>(
		initialDays && replyOf(initialDays) !== 'no'
			? Object.fromEntries(
					Object.entries(initialDays).map(([d, a]) => [d, a === 'yes' ? 'maybe' : a])
				)
			: allDays(days, 'maybe')
	);
	// svelte-ignore state_referenced_locally
	let commentText = $state(comment);
	// svelte-ignore state_referenced_locally
	let nameValue = $state(guest?.name ?? '');
	// svelte-ignore state_referenced_locally
	let emailValue = $state(guest?.email ?? '');
	let pending = $state(false);
</script>

<form
	method="post"
	action="?/reply"
	class="stack"
	novalidate
	use:enhance={() => {
		pending = true;
		return async ({ update }) => {
			await update({ reset: false });
			pending = false;
		};
	}}
>
	<input type="hidden" name="answer" value={answer} />
	<h2>{answer === 'maybe' ? m.reply_maybe_title() : m.reply_no_title()}</h2>
	<p class="muted">{answer === 'maybe' ? m.reply_maybe_text() : m.reply_no_text()}</p>

	{#if answer === 'maybe' && days.length}
		<DayPicker
			{days}
			bind:value={dayValues}
			options={['maybe', 'no']}
			error={daysError}
			errorText={m.days_error_maybe()}
		/>
	{/if}

	{#if guest}
		<div class="field">
			<label for="reply-name">{m.field_name()}</label>
			<input
				id="reply-name"
				name="guestName"
				autocomplete="name"
				maxlength="80"
				required
				bind:value={nameValue}
				aria-invalid={guest.errors.name ? 'true' : undefined}
				aria-describedby={guest.errors.name ? 'reply-name-error' : undefined}
			/>
			{#if guest.errors.name}
				<span id="reply-name-error" class="error small">{m.guest_error_name()}</span>
			{/if}
		</div>
		{#if answer === 'maybe'}
			<div class="field">
				<label for="reply-email"
					>{m.field_email()} <span class="muted">({m.optional()})</span></label
				>
				<input
					id="reply-email"
					type="email"
					name="guestEmail"
					autocomplete="email"
					inputmode="email"
					bind:value={emailValue}
					aria-invalid={guest.errors.email ? 'true' : undefined}
					aria-describedby="reply-email-hint"
				/>
				<span id="reply-email-hint" class="small muted">{m.reply_email_hint()}</span>
				{#if guest.errors.email}
					<span class="error small">{m.guest_error_email()}</span>
				{/if}
			</div>
		{/if}
	{/if}

	<label class="field">
		<span
			>{answer === 'no' ? m.reply_no_comment() : m.registration_comment()}
			<span class="muted">({m.optional()})</span></span
		>
		<textarea name="comment" rows="2" maxlength="2000" bind:value={commentText}></textarea>
	</label>

	<ListOptIn visibility={listVisibility} checked={showInList} {answer} />

	<div class="actions">
		<button class="btn btn-primary" disabled={pending}>
			{answer === 'maybe' ? m.reply_maybe_submit() : m.reply_no_submit()}
		</button>
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- same page, without the choice -->
		<a class="btn" href={cancelHref}>{m.cancel()}</a>
	</div>
</form>

<style>
	h2 {
		margin: 0;
		font-size: 1.4rem;
	}

	p {
		margin: 0;
	}
</style>
