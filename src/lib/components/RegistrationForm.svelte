<script lang="ts">
	import ContactEntry from './ContactEntry.svelte';
	import AccountFields from './AccountFields.svelte';
	import type { ContactOption } from '#lib/contacts.js';
	import GuestFields from './GuestFields.svelte';
	import { enhance } from '$app/forms';
	import { m } from '#lib/paraglide/messages.js';
	import type { FieldConfig, FieldType, TravelDirection } from '#lib/forms.js';
	import type { AnswerValue, TravelInput } from '#lib/registration.js';
	import type { RideVisibility } from '#lib/ride-visibility.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { formatShortDate } from '#lib/date-range.js';
	import FieldInput from './FieldInput.svelte';
	import LegEditor from './LegEditor.svelte';
	import Icon from './Icon.svelte';
	import DayPicker from './DayPicker.svelte';
	import ListOptIn from './ListOptIn.svelte';
	import type { AttendeeVisibility } from '#lib/attendee-visibility.js';
	import { untrack } from 'svelte';
	import { allDays, attendingSpan, type DayAnswers } from '#lib/attendance.js';

	type Field = {
		id: string;
		type: FieldType;
		label: string;
		help: string;
		required: boolean;
		config: FieldConfig;
	};

	let {
		fields,
		answers,
		comment,
		travelInput,
		savedPlaces,
		near,
		answersLocked,
		isUpdate,
		answerErrors = {},
		travelErrors = {},
		askContact = false,
		contacts = [],
		contactError = false,
		rideVisibility = 'public',
		guest = null,
		waitlist = false,
		days = [],
		dayAnswers = null,
		daysError = false,
		listVisibility = 'off',
		showInList = true,
		oncancel
	}: {
		fields: Field[];
		answers: Record<string, AnswerValue>;
		comment: string;
		travelInput: TravelInput;
		savedPlaces: { id: string; label: string; area: string; lat: number; lon: number }[];
		/** the event's location: biases the search, shown on the map */
		near: { lat: number; lon: number; label?: string } | null;
		answersLocked: boolean;
		isUpdate: boolean;
		answerErrors?: Record<string, string>;
		travelErrors?: Partial<Record<TravelDirection, string>>;
		/** No contact option yet and the event has rides: ask here, where it matters. */
		askContact?: boolean;
		/** the account's contact options – shown read-only with name and e-mail */
		contacts?: ContactOption[];
		contactError?: boolean;
		/** Who will see the trip – said right where people enter it */
		rideVisibility?: RideVisibility;
		/** the event is full: this puts people on the waiting list */
		waitlist?: boolean;
		/** Not logged in: name and e-mail are asked at the very end (docs/konzept.md 5) */
		guest?: { name: string; email: string; errors: { name?: boolean; email?: boolean } } | null;
		/** the event's days when it spans several: ✓ / ? / ✗ per day (docs/konzept.md 4.8) */
		days?: string[];
		dayAnswers?: DayAnswers | null;
		daysError?: boolean;
		/** the event has „Wer kommt?“: ask whether to be in it */
		listVisibility?: AttendeeVisibility;
		showInList?: boolean;
		oncancel?: () => void;
	} = $props();

	// svelte-ignore state_referenced_locally
	let travel = $state(structuredClone(travelInput));

	/**
	 * The return trip follows the arrival – same way of travelling, same place, same pick-up
	 * points (times cleared, the day stays the last day) – until the person changes it. Changed
	 * means: it no longer equals what we filled in last time. Existing registrations keep theirs.
	 */
	// svelte-ignore state_referenced_locally
	let departureTime = $state(travelInput.from?.time ?? '');
	// svelte-ignore state_referenced_locally
	let lastMirrored = isUpdate ? null : JSON.stringify(travel.from ?? null);
	/**
	 * Still following the arrival – then the return trip is just one line ("same way back").
	 * Its errors are then the arrival's, shown there.
	 */
	// svelte-ignore state_referenced_locally
	let mirroring = $state(!isUpdate);
	let returnOpen = $state(false);
	$effect(() => {
		const to = travel.to;
		const from = travel.from;
		if (!to || !from || lastMirrored === null) return;
		const current = JSON.stringify(from);
		if (current !== lastMirrored) {
			lastMirrored = null; // changed by hand – from now on it's independent
			mirroring = false;
			return;
		}
		const snapshot = $state.snapshot(to);
		const next = {
			...snapshot,
			time: departureTime,
			pickups: snapshot.pickups.map((p) => ({ ...p, time: '' }))
		};
		const nextJson = JSON.stringify(next);
		if (nextJson === current) return;
		lastMirrored = nextJson;
		travel.from = next;
	});
	// svelte-ignore state_referenced_locally
	let dayValues = $state<DayAnswers>(dayAnswers ?? allDays(days, 'yes'));
	/**
	 * Arrival on the first day someone is (maybe) there, departure on the last: when the days
	 * change, travel days that still sit on the old first/last day move along (times stay).
	 */
	// svelte-ignore state_referenced_locally
	let span = attendingSpan(dayValues);
	$effect(() => {
		const next = attendingSpan(dayValues);
		untrack(() => {
			const before = span;
			span = next;
			if (!before || !next) return;
			const move = (time: string, from: string, to: string) =>
				from !== to && time.startsWith(from) ? to + time.slice(from.length) : time;
			if (travel.to) {
				travel.to.time = move(travel.to.time, before.first, next.first);
				for (const p of travel.to.pickups) p.time = move(p.time, before.first, next.first);
			}
			departureTime = move(departureTime, before.last, next.last);
			if (travel.from && !mirroring) {
				travel.from.time = move(travel.from.time, before.last, next.last);
				for (const p of travel.from.pickups) p.time = move(p.time, before.last, next.last);
			}
		});
	});
	// svelte-ignore state_referenced_locally
	let commentText = $state(comment);
	let pending = $state(false);
	let contactValue = $state('');

	const travelField = $derived(fields.find((f) => f.type === 'travel'));
	const directions = $derived(travelField?.config.directions ?? []);
	const locale = getLocale();
	const returnFolded = $derived(
		directions.includes('to') && directions.includes('from') && mirroring && !returnOpen
	);
	const serialized = $derived(
		JSON.stringify(Object.fromEntries(directions.map((d) => [d, travel[d]])))
	);
</script>

<form
	method="post"
	action="?/register"
	class="stack-lg"
	novalidate
	use:enhance={() => {
		pending = true;
		return async ({ update }) => {
			await update({ reset: false });
			pending = false;
		};
	}}
>
	<input type="hidden" name="travel" value={serialized} />
	{#if !guest}<AccountFields {contacts} />{/if}
	{#if days.length}<DayPicker {days} bind:value={dayValues} error={daysError} />{/if}

	{#each fields as field (field.id)}
		{#if field.type === 'travel'}
			<section class="travel stack">
				<div>
					<h3>{field.label}{field.required ? ' *' : ''}</h3>
					{#if field.help}<p class="muted small">{field.help}</p>{/if}
					<p class="caption">
						{m.travel_intro()}
						{rideVisibility === 'internal'
							? m.travel_visibility_internal()
							: rideVisibility === 'matched'
								? m.travel_visibility_matched()
								: m.travel_visibility_public()}
					</p>
				</div>
				{#each directions as direction (direction)}
					{#if direction === 'from' && returnFolded}
						<!-- the way back usually is the way there: one line until someone wants it different -->
						{#if travel.to?.mode}
							<p class="return-line">
								<span class="return-text"
									><Icon name="swap" size={18} />{m.travel_return_same()}{travel.from?.time
										? ` · ${formatShortDate(travel.from.time, locale)}`
										: ''}</span
								>
								<button type="button" class="btn-plain" onclick={() => (returnOpen = true)}
									>{m.travel_return_change()}</button
								>
							</p>
						{/if}
					{:else}
						<LegEditor
							bind:leg={travel[direction]!}
							{direction}
							{savedPlaces}
							{near}
							error={travelErrors[direction] ?? null}
						/>
					{/if}
				{/each}
			</section>
		{:else}
			<FieldInput
				{field}
				initial={answers[field.id]}
				error={answerErrors[field.id] ?? null}
				disabled={answersLocked}
			/>
		{/if}
	{/each}

	{#if askContact && travelField}
		<fieldset class="contact">
			<legend
				>{m.registration_contact_title()} <span class="optional">({m.optional()})</span></legend
			>
			<div class="row">
				<ContactEntry bind:value={contactValue} />
			</div>
			{#if contactError}<p class="error small">{m.error_contact()}</p>{/if}
		</fieldset>
	{/if}
	{#if answersLocked}
		<p class="muted small">{m.registration_answers_locked()}</p>
	{/if}

	<label class="field">
		<span>{m.registration_comment()} <span class="optional">({m.optional()})</span></span>
		<textarea name="comment" rows="3" maxlength="2000" bind:value={commentText}></textarea>
	</label>

	<ListOptIn visibility={listVisibility} checked={showInList} />

	{#if guest}
		<GuestFields name={guest.name} email={guest.email} errors={guest.errors} />
	{/if}

	{#if daysError || Object.keys(answerErrors).length || Object.keys(travelErrors).length || (guest && Object.keys(guest.errors).length)}
		<p class="error" role="alert">{m.registration_error_summary()}</p>
	{/if}

	<div class="actions">
		<button class="btn btn-primary" disabled={pending}>
			{isUpdate
				? m.registration_update()
				: waitlist
					? m.waitlist_submit()
					: m.registration_submit()}
		</button>
		{#if oncancel}
			<button type="button" class="btn-plain" onclick={oncancel}>{m.cancel()}</button>
		{/if}
	</div>
</form>

<style>
	h3 {
		margin: 0 0 var(--space-1);
	}

	/* the journey: the heart of the form, a soft block of its own */
	.travel {
		padding: var(--space-4);
		border-radius: var(--radius);
		background: var(--bg);
	}

	.return-line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 var(--space-3);
		margin: 0;
		font-weight: 500;
	}

	.return-text {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}

	.return-text :global(svg) {
		color: var(--accent);
	}

	.travel p {
		margin: 0;
	}
</style>
