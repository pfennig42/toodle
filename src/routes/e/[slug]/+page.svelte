<script lang="ts">
	import SocialMeta from '#lib/components/SocialMeta.svelte';
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { formatDateTime, formatRange, untilText } from '#lib/datetime.js';
	import { addressWithoutName } from '#lib/location.js';
	import Icon from '#lib/components/Icon.svelte';
	import RegistrationForm from '#lib/components/RegistrationForm.svelte';
	import RegistrationSummary from '#lib/components/RegistrationSummary.svelte';
	import ReplyForm from '#lib/components/ReplyForm.svelte';
	import AttendeeList from '#lib/components/AttendeeList.svelte';
	import DayPicker from '#lib/components/DayPicker.svelte';
	import type { DayAnswers } from '#lib/attendance.js';
	import { daysText } from '#lib/attendance-labels.js';
	import { allDays } from '#lib/attendance.js';
	import LegLine from '#lib/components/LegLine.svelte';
	import { carStatusLabel } from '#lib/travel-summary.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let editing = $state(false);
	const ev = $derived(data.event);
	const address = $derived(addressWithoutName(ev.locationName, ev.locationAddress));
	// registered – or waiting for a place (then: no rides yet)
	const reg = $derived(
		data.registration?.status === 'active' || data.registration?.status === 'waitlisted'
			? data.registration
			: null
	);
	const waiting = $derived(reg?.status === 'waitlisted');
	const near = $derived(
		ev.lat !== null && ev.lon !== null
			? { lat: ev.lat, lon: ev.lon, label: ev.locationName || ev.title }
			: null
	);
	// Travel details stay editable after the deadline (plans change); answers don't.
	const canEditTravel = $derived(
		!!reg && (ev.state === 'open' || ev.state === 'deadline' || ev.state === 'closed')
	);
	// full: still open – for the waiting list
	const canRegister = $derived(ev.state === 'open');
	/** The answer picked with the three buttons – or the one a failed post was about. */
	const chosen = $derived(form && 'answer' in form && form.answer ? form.answer : data.answer);
	/** „klär ich noch“ / „leider nicht“ given before – with an account or from this device */
	const myReply = $derived(
		data.registration &&
			(data.registration.status === 'maybe' || data.registration.status === 'declined')
			? {
					status: data.registration.status,
					days: data.registration.days,
					comment: data.registration.comment
				}
			: data.guestReply
	);
	const answering = $derived(
		ev.state === 'open' || ev.state === 'deadline' || ev.state === 'closed'
	);
	// After the deadline only less (docs/konzept.md 4.8): still deciding only for people who were in.
	const canMaybe = $derived(
		ev.state === 'open' || (answering && (!!reg || myReply?.status === 'maybe'))
	);
	const showReply = $derived((chosen === 'maybe' && canMaybe) || (chosen === 'no' && answering));
	// Not logged in, „Ich bin dabei“: straight into the form without an account (docs/konzept.md 5).
	// `chosen` also covers a failed post – that goes to "?/register" and loses "?answer" on the way.
	const guestMode = $derived(!data.loggedIn && (data.guest || chosen === 'yes'));
	const showForm = $derived(
		(data.loggedIn &&
			((reg && editing && canEditTravel) || (!reg && canRegister && chosen === 'yes'))) ||
			(guestMode && canRegister)
	);
	/** the grid on the event page – nothing picked yet */
	let entry = $state<DayAnswers>({});
	/** „Ändern“ on a „klär ich noch“ / „leider nicht“: the grid again, with the answer so far */
	let changing = $state(false);
	// a new answer came back from the server: show it, not the grid
	$effect(() => {
		void data.registration;
		void data.guestReply;
		changing = false;
	});
	function openChange() {
		entry = myReply?.days ?? allDays(data.entryDays, myReply?.status === 'maybe' ? 'maybe' : 'no');
		changing = true;
	}
	/** Answered somehow – then the own answer comes first and the invitation is shortened. */
	const answered = $derived(!!reg || !!myReply);
	const longText = $derived(
		(ev.description?.length ?? 0) > 280 || (ev.description?.split('\n').length ?? 0) > 5
	);
	let showFull = $state(false);
	let whoOpen = $state(false);
	const myLegs = $derived(
		reg
			? (['to', 'from'] as const)
					.map((d) => reg.legs.find((l) => l.direction === d))
					.filter((l) => !!l && l.mode !== 'undecided')
					.map((l) => l!)
			: []
	);
	/** form answers or a comment – folded away under „Deine Angaben“ */
	const hasDetails = $derived(
		!!reg && (Object.keys(reg.answers).length > 0 || !!reg.comment.trim())
	);
	const pageHref = $derived(`${resolve('/e/[slug]', { slug: ev.slug })}#registration`);
	const answerHref = (a: 'yes' | 'maybe' | 'no') =>
		`${resolve('/e/[slug]', { slug: ev.slug })}?answer=${a}#registration`;
	const replyGuest = $derived(
		data.loggedIn
			? null
			: {
					name:
						form && 'guestName' in form && chosen !== 'yes'
							? (form.guestName ?? '')
							: (data.guestReply?.name ?? ''),
					email: form && 'guestEmail' in form && chosen !== 'yes' ? (form.guestEmail ?? '') : '',
					errors: form && 'guestErrors' in form && chosen !== 'yes' ? (form.guestErrors ?? {}) : {}
				}
	);
	/** Guest whose address belongs to an existing account: registered, but not logged in here */
	const guestDone = $derived(form && 'guestSaved' in form ? form.sentTo : null);
	const sentTo = $derived(form && 'sentTo' in form ? form.sentTo : null);
	const guestValues = $derived({
		name: form && 'guestName' in form ? (form.guestName ?? '') : '',
		email: form && 'guestEmail' in form ? (form.guestEmail ?? '') : '',
		errors: form && 'guestErrors' in form ? (form.guestErrors ?? {}) : {}
	});
	const formErrors = $derived(
		form && 'error' in form && form.error === 'invalid' && 'answerErrors' in form
			? {
					answers: form.answerErrors,
					travel: form.travelErrors,
					contact: !!form.contactError,
					days: !!form.daysError
				}
			: { answers: {}, travel: {}, contact: false, days: false }
	);
	const replyDaysError = $derived(
		!!form && 'daysError' in form && !!form.daysError && chosen !== 'yes'
	);
	const loginHref = $derived(`/login?next=${encodeURIComponent(`/e/${ev.slug}`)}`);
	/** „Schon ein Konto?“ above the guest form: back to the open form after logging in */
	const joinLoginHref = $derived(
		`/login?next=${encodeURIComponent(`/e/${ev.slug}?answer=yes#registration`)}`
	);

	$effect(() => {
		// Close the editor after a successful save
		if (form && 'saved' in form) editing = false;
	});
	const mapUrl = $derived(
		ev.lat !== null && ev.lon !== null
			? `https://www.openstreetmap.org/?mlat=${ev.lat}&mlon=${ev.lon}#map=15/${ev.lat}/${ev.lon}`
			: null
	);
	const hosts = $derived(
		new Intl.ListFormat(getLocale(), { type: 'conjunction' }).format(data.hosts)
	);
	// „in 3 Wochen“ – computed per day, so server and browser agree
	const until = $derived(untilText(ev.startsAt, ev.timezone, getLocale()));
	// after signing up: what's next with the rides
	const outlook = $derived.by(() => {
		const o = data.rideOutlook;
		if (!o) return null;
		if (o.kind === 'organizers') return m.rides_next_organizers();
		if (o.kind === 'drivers')
			return o.count === 0
				? m.rides_next_drivers_none()
				: o.count === 1
					? m.rides_next_drivers_one()
					: m.rides_next_drivers({ count: o.count });
		return o.count === 1 ? m.rides_next_seekers_one() : m.rides_next_seekers({ count: o.count });
	});
	// the seats get their own line next to the sign-up while you haven't answered
	const seatsHint = $derived(!myReply && ev.state === 'open' && data.drivers > 0);
	// "12 are coming · 4 have room in their car" – only once somebody is there
	const crowd = $derived.by(() => {
		if (!data.going) return '';
		const going = data.going === 1 ? m.public_going_one() : m.public_going({ count: data.going });
		if (!data.drivers || seatsHint) return going;
		const drivers =
			data.drivers === 1 ? m.public_drivers_one() : m.public_drivers({ count: data.drivers });
		return `${going} · ${drivers}`;
	});
</script>

<svelte:head>
	<title>{ev.title} · {m.app_name()}</title>
	<meta name="robots" content="noindex" />
</svelte:head>
<SocialMeta
	title={ev.title}
	description="{[formatRange(ev.startsAt, ev.endsAt, ev.timezone, getLocale(), ev), ev.locationName]
		.filter(Boolean)
		.join(' · ')}. {m.og_event_more()}"
/>

{#if data.isOrganizer}
	<!-- your own event: straight to editing, without the detour over the start page -->
	<div class="banner" role="status">
		<span>{ev.state === 'draft' ? m.public_preview_banner() : m.public_organizer_banner()}</span>
		<span class="banner-links">
			<a class="btn small" href={resolve('/events/[id]/details', { id: ev.id })}
				>{m.public_edit_event()}</a
			>
			<a class="btn small" href={resolve('/events/[id]', { id: ev.id })}
				>{m.public_back_to_manage()}</a
			>
		</span>
	</div>
{/if}

{#snippet join()}
	<section class="join" id="registration">
		{#if sentTo && !guestDone}
			<p class="notice" role="status">{m.guest_sent_notice({ email: sentTo })}</p>
		{/if}
		{#if form && 'error' in form && form.error === 'guest_taken'}
			<p class="notice" role="alert">
				{m.guest_taken()}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- login with return path -->
				<a href={loginHref}>{m.guest_taken_login()}</a>
			</p>
		{:else if form && 'error' in form && form.error === 'rate'}
			<p class="notice callout-danger" role="alert">{m.login_error_rate()}</p>
		{:else if form && 'error' in form && form.error === 'closed'}
			<p class="notice callout-danger" role="alert">{m.reply_error_closed()}</p>
		{/if}
		{#if form && 'saved' in form && form.wasRegistered}
			<p class="notice" role="status">{m.registration_updated_notice()}</p>
		{/if}

		{#if guestDone}
			<div role="status" class="stack-sm">
				{#if form && 'waitlisted' in form && form.waitlisted}
					<p class="status status-highlight">
						<Icon name="hourglass" size={26} stroke={2} />{m.waitlist_on()}
					</p>
				{:else}
					<p class="status appear">
						<Icon name="check-circle" size={28} stroke={2} />{m.registration_you_are_registered()}
					</p>
				{/if}
				<p>{m.guest_sent_notice({ email: guestDone })}</p>
				<p class="muted">{m.guest_known_hint()}</p>
			</div>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- login with return path -->
			<a class="btn align-start" href={loginHref}>{m.guest_known_login()}</a>
		{:else if form && 'knownAccount' in form}
			<div role="status" class="stack-sm">
				{#if form.replied === 'maybe'}
					<p class="status status-highlight">
						<Icon name="help-circle" size={28} stroke={2} />{m.reply_you_maybe()}
					</p>
				{:else}
					<p class="status status-muted">
						<Icon name="x-circle" size={28} stroke={2} />{m.reply_you_declined()}
					</p>
				{/if}
				<p class="muted">{m.reply_known_hint()}</p>
			</div>
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- login with return path -->
			<a class="btn align-start" href={loginHref}>{m.guest_known_login()}</a>
		{:else if showReply && (chosen === 'maybe' || chosen === 'no')}
			<ReplyForm
				answer={chosen}
				days={data.days}
				initialDays={data.presetDays ?? myReply?.days ?? data.registration?.days ?? null}
				comment={myReply?.comment ?? ''}
				guest={replyGuest}
				daysError={replyDaysError}
				listVisibility={data.attendeeVisibility}
				showInList={data.showInList}
				cancelHref={pageHref}
			/>
		{:else if reg && !editing}
			<div role="status" class="stack-sm">
				{#if waiting}
					<p class="status status-highlight">
						<Icon name="hourglass" size={26} stroke={2} />{m.waitlist_you_are_waiting({
							position: data.waitlistPosition ?? 1
						})}
					</p>
					<p class="muted">{m.waitlist_how()}</p>
				{:else}
					<p class="status appear">
						<Icon name="check-circle" size={28} stroke={2} />{m.registration_you_are_registered()}
					</p>
				{/if}
				{#if reg.days}<p class="days-line">{daysText(reg.days, data.days)}</p>{/if}
			</div>
			<!-- one line per direction – the details are in „Ändern“ -->
			{#if myLegs.length}
				<ul class="plain legs">
					{#each myLegs as l (l.direction)}
						<li>
							<span class="dir">{l.direction === 'to' ? m.travel_to() : m.travel_from()}</span>
							<span>
								<LegLine
									leg={l}
									direction={l.direction}
									timezone={ev.timezone}
								/>{#if (l.mode === 'car' || l.mode === 'flexible') && l.carStatus}<span
										class="muted"
									>
										· {carStatusLabel(l.carStatus)}</span
									>{/if}
							</span>
						</li>
					{/each}
				</ul>
			{/if}
			{#if hasDetails}
				<details class="quiet">
					<summary>{m.registration_your_details()}</summary>
					<RegistrationSummary
						fields={data.fields}
						answers={reg.answers}
						legs={[]}
						comment={reg.comment}
						timezone={ev.timezone}
					/>
				</details>
			{/if}
			{#if !data.hasContact}
				<p class="notice callout-highlight">
					{m.registration_no_contact_hint()}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus query -->
					<a href={resolve('/profile') + `?next=${encodeURIComponent(`/e/${ev.slug}`)}`}
						>{m.registration_add_contact()}</a
					>
				</p>
			{/if}
			{#if outlook && !waiting}
				<p class="outlook">{outlook}</p>
			{/if}
			<div class="actions-row">
				{#if !waiting}
					<a class="btn btn-primary" href={resolve('/e/[slug]/rides', { slug: ev.slug })}
						>{m.rides_open()}</a
					>
				{/if}
				{#if canEditTravel}
					<button type="button" class="btn" onclick={() => (editing = true)}>
						{ev.state === 'open' ? m.reply_change() : m.registration_edit_travel()}
					</button>
				{/if}
			</div>
		{:else if showForm}
			<h2>
				{reg ? m.registration_edit() : data.full ? m.waitlist_title() : m.public_join_title()}
			</h2>
			{#if reg}<p class="muted small">{m.registration_edit_days_hint()}</p>{/if}
			{#if !reg && data.full}<p class="notice callout-highlight">{m.waitlist_full_hint()}</p>{/if}
			{#if guestMode}
				<p class="notice callout-neutral have-account">
					{m.guest_have_account()}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- login with return path -->
					<a href={joinLoginHref}>{m.guest_have_account_login()}</a>
				</p>
			{/if}
			<RegistrationForm
				fields={data.fields}
				answers={reg?.answers ?? data.registration?.answers ?? {}}
				comment={reg?.comment ?? data.registration?.comment ?? ''}
				travelInput={data.travelInput}
				savedPlaces={data.savedPlaces}
				{near}
				answersLocked={!!reg && ev.state !== 'open'}
				isUpdate={!!reg}
				answerErrors={formErrors.answers}
				travelErrors={formErrors.travel}
				askContact={!data.hasContact}
				contacts={data.contacts}
				contactError={formErrors.contact}
				rideVisibility={ev.rideVisibility}
				guest={guestMode ? guestValues : null}
				waitlist={!reg && data.full}
				days={reg ? data.entryDays : data.days}
				dayAnswers={data.presetDays ?? reg?.days ?? data.registration?.days ?? null}
				daysError={formErrors.days}
				listVisibility={data.attendeeVisibility}
				showInList={data.showInList}
				oncancel={reg ? () => (editing = false) : undefined}
			/>
		{:else if myReply && !changing}
			<div role="status" class="stack-sm">
				{#if myReply.status === 'maybe'}
					<p class="status status-highlight">
						<Icon name="help-circle" size={28} stroke={2} />{m.reply_you_maybe()}
					</p>
					{#if myReply.days}<p class="days-line">{daysText(myReply.days, data.days)}</p>{/if}
					<p class="muted">{m.reply_maybe_status_hint()}</p>
				{:else}
					<p class="status status-muted">
						<Icon name="x-circle" size={28} stroke={2} />{m.reply_you_declined()}
					</p>
				{/if}
				{#if myReply.comment}<p class="small muted">„{myReply.comment}“</p>{/if}
			</div>
			{#if answering}
				<div class="actions-row">
					<button type="button" class="btn" onclick={openChange}>{m.reply_change()}</button>
				</div>
			{/if}
		{:else if (myReply && changing) || ev.state === 'open'}
			{#if !myReply}
				<h2>{data.full ? m.waitlist_title() : m.public_join_title()}</h2>
				<p class="muted">{data.full ? m.waitlist_full_hint() : m.public_join_text()}</p>
				{#if seatsHint}
					<!-- the reason to register here and not in a group chat: rides are already waiting -->
					<p class="seats">
						<Icon name="car" size={20} />
						<span>
							<strong
								>{data.drivers === 1
									? m.public_seats_one()
									: m.public_seats({ count: data.drivers })}</strong
							>
							{m.public_seats_hint()}
						</span>
					</p>
				{/if}
			{/if}
			<!-- Answer per day right here, like in a date poll; the fitting form follows. A plain GET
			     form: works without JavaScript too. -->
			<form method="get" action={pageHref} class="stack entry">
				<DayPicker
					days={data.entryDays}
					bind:value={entry}
					legend={data.entryDays.length > 1 ? m.days_title() : m.day_single_title()}
				/>
				<div class="actions-row">
					<button class="btn btn-primary">{m.entry_continue()}</button>
					{#if changing}
						<button type="button" class="btn-plain" onclick={() => (changing = false)}
							>{m.cancel()}</button
						>
					{/if}
				</div>
			</form>
		{:else if ev.state === 'draft'}
			<p class="muted">{m.registration_draft_hint()}</p>
		{:else if ev.state === 'past'}
			<p class="muted">{m.public_state_past()}</p>
		{:else}
			<p class="muted">{m.public_state_closed()}</p>
			{#if answering}
				<p class="small">
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved path plus query -->
					<a href={answerHref('no')}>{m.reply_decline_late()}</a>
				</p>
			{/if}
		{/if}
	</section>
{/snippet}

<article class="page">
	<header>
		{#if hosts}<p class="hosts">{m.public_hosted_by({ names: hosts })}</p>{/if}
		<h1>{ev.title}</h1>

		<ul class="facts">
			<li>
				<Icon name="calendar" size={20} />
				<span>
					{formatRange(ev.startsAt, ev.endsAt, ev.timezone, getLocale(), ev)}
					{#if until}<span class="until">{`· ${until}`}</span>{/if}
				</span>
			</li>
			{#if ev.locationName || ev.locationAddress}
				<li>
					<Icon name="pin" size={20} />
					<span>
						{#if ev.locationName}<strong>{ev.locationName}</strong><br />{/if}
						{#if address}<span class="muted">{address}</span><br />{/if}
						{#if mapUrl}
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
							<a href={mapUrl} target="_blank" rel="noopener noreferrer">{m.public_map()}</a>
						{/if}
					</span>
				</li>
			{/if}
			{#if ev.registrationDeadline}
				<li>
					<Icon name="clock" size={20} />
					<span>
						{m.public_deadline({
							date: formatDateTime(
								ev.registrationDeadline,
								ev.timezone,
								getLocale(),
								ev.deadlineHasTime
							)
						})}
					</span>
				</li>
			{/if}
			{#if crowd}
				<li>
					<Icon name="users" size={20} />
					{#if data.attendees}
						<!-- the list itself is further down, in its own section -->
						<a href="#who" onclick={() => (whoOpen = true)}>{crowd}</a>
					{:else}
						<span>{crowd}</span>
					{/if}
				</li>
			{/if}
		</ul>
	</header>

	<!-- answered already: what matters now is your own answer – the invitation moves below -->
	{#if answered}{@render join()}{/if}

	{#if ev.description}
		<div class="stack-sm">
			<p class="description" class:clamped={answered && longText && !showFull}>
				{ev.description}
			</p>
			{#if answered && longText}
				<button type="button" class="btn-plain align-start" onclick={() => (showFull = !showFull)}
					>{showFull ? m.show_less() : m.show_more()}</button
				>
			{/if}
		</div>
	{/if}

	{#if !answered}{@render join()}{/if}

	{#if data.attendees}
		<section class="who">
			<AttendeeList list={data.attendees} bind:open={whoOpen} />
		</section>
	{/if}
</article>

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: var(--space-6);
		padding-top: var(--space-2);
	}

	.banner {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2) var(--space-3);
		margin: 0 0 var(--space-4);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius);
		background: var(--highlight-soft);
		font-size: var(--fs-callout);
		font-weight: 500;
	}

	.banner-links {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.hosts {
		margin: 0 0 var(--space-1);
		color: var(--text-muted);
	}

	h1 {
		margin: 0 0 var(--space-4);
		font-size: var(--fs-display);
		line-height: 1.1;
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
	}

	.facts {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--space-3);
	}

	.facts li {
		display: grid;
		grid-template-columns: 1.5rem 1fr;
		gap: var(--space-2);
		align-items: start;
		line-height: 1.45;
	}

	.facts li > :global(svg) {
		margin-top: 0.05rem;
		color: var(--accent);
	}

	.description {
		margin: 0;
		white-space: pre-line;
		overflow-wrap: anywhere;
		line-height: 1.6;
		font-size: var(--fs-subhead);
	}

	/* The one place to act: a soft, raised block instead of a form-like frame. */
	.join {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		padding: var(--space-6) var(--space-4);
		border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
		border-radius: var(--radius-lg);
		background: var(--surface);
		box-shadow: var(--shadow-2);
	}

	@media (min-width: 40rem) {
		.join {
			padding: var(--space-6);
		}
	}

	.join h2 {
		margin: 0;
	}

	.join p {
		margin: 0;
	}

	.have-account a {
		font-weight: 600;
	}

	.legs {
		display: grid;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius);
		background: var(--bg);
	}

	.legs li {
		display: grid;
		grid-template-columns: 5.5rem 1fr;
		gap: var(--space-2);
		align-items: baseline;
	}

	.dir {
		color: var(--text-muted);
		font-size: var(--fs-caption);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	@media (max-width: 30rem) {
		.legs li {
			grid-template-columns: 1fr;
			gap: 0;
		}
	}

	.actions-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2) var(--space-3);
	}

	.clamped {
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.days-line {
		font-weight: 600;
	}
	.outlook {
		margin: 0;
		font-weight: 500;
	}

	.until {
		color: var(--text-muted);
		white-space: nowrap;
	}

	.seats {
		display: flex;
		align-items: flex-start;
		gap: var(--space-2);
		margin: 0;
		font-size: var(--fs-callout);
		line-height: 1.45;
	}

	.seats > :global(svg) {
		flex-shrink: 0;
		color: var(--accent);
	}
</style>
