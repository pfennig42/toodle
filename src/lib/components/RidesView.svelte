<script lang="ts">
	import { deserialize, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { tick, type Snippet } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { carStatusLabel, modeLabel, onlyTime, shortTime } from '#lib/travel-summary.js';
	import ContactButtons from '#lib/components/ContactButtons.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { MARK_ICON, markState, type MarkKind, type MarkState } from '#lib/ride-marks.js';
	import RidesMap from '#lib/components/RidesMap.svelte';
	import MeetPicker from '#lib/components/MeetPicker.svelte';
	import ContactIcons from '#lib/components/ContactIcons.svelte';
	import { toast } from '#lib/toast.svelte.js';
	import type { RidesPage } from '#lib/server/rides-page.js';
	import type { PublicLeg } from '#lib/server/ride-view.js';

	/**
	 * The rides of one event as one participant (or the orga) sees them. From the top: what
	 * you yourself are doing, the map with everyone on it, and below it one table of everybody
	 * who answered. Picking someone (on the map or in the table) shows their way on the map and
	 * a card with the details. Used by /e/[slug]/rides and by the demo; the forms post to the
	 * page they're on.
	 */
	let {
		data,
		editHref = null,
		demo = false,
		persona
	}: {
		data: RidesPage;
		/** where „change my trip“ leads; none in the demo */
		editHref?: string | null;
		/** the example at /demo: nobody gets a mail there */
		demo?: boolean;
		/** the example: who you are in it, and the way to the other side – at the top of „you“ */
		persona?: Snippet;
	} = $props();

	const ev = $derived(data.event);
	const v = $derived(data.view);
	const dir = $derived(data.direction);
	const myId = $derived(data.myRegistrationId);
	const locale = getLocale();

	let selected = $state<string | null>(null);
	let hovered = $state<string | null>(null);
	let stage = $state<HTMLElement>();

	// another direction, another set of people
	$effect(() => {
		void dir;
		selected = null;
	});

	/** Whether this viewer sees other people's rides at all. */
	const ridesShown = $derived(
		!!v && data.visibility !== 'internal' && !(data.visibility === 'matched' && v.role === 'other')
	);

	/** One day for everyone (the usual case): then a line only needs the clock time. */
	const oneDay = $derived.by(() => {
		if (!v) return true;
		const legs = [v.myLeg, ...v.drivers.map((d) => d.leg), ...v.seekers.map((s) => s.leg)];
		const days = new Set(
			legs.flatMap((l) =>
				l?.time ? [new Intl.DateTimeFormat('en-CA', { timeZone: ev.timezone }).format(l.time)] : []
			)
		);
		return days.size <= 1;
	});

	function timeOf(leg: { time: Date | null; hasClock: boolean }) {
		if (!leg.time) return '';
		return oneDay && leg.hasClock
			? onlyTime(leg.time, ev.timezone, locale)
			: shortTime(leg.time, ev.timezone, locale, leg.hasClock);
	}

	/** Where someone starts – or, with several pick-up places, all of them. */
	const placeOf = (leg: { placeArea: string | null; pickups: { label: string }[] }) =>
		leg.pickups.length > 1
			? leg.pickups.map((p) => p.label).join(' / ')
			: (leg.placeArea ?? leg.pickups[0]?.label ?? '');

	function detourText(match: { detourMin: number } | null) {
		if (!match) return null;
		return match.detourMin <= 1 ? m.rides_on_the_way() : m.rides_detour({ min: match.detourMin });
	}

	function timeText(match: { timeGapMin: number | null } | null) {
		if (!match || match.timeGapMin === null) return null;
		const gap = match.timeGapMin;
		if (Math.abs(gap) <= 15) return { text: m.rides_time_fits(), ok: true };
		const h = Math.round(Math.abs(gap) / 60);
		return {
			text:
				Math.abs(gap) < 90
					? gap > 0
						? m.rides_time_later({ min: gap })
						: m.rides_time_earlier({ min: -gap })
					: gap > 0
						? m.rides_time_later_h({ h })
						: m.rides_time_earlier_h({ h }),
			ok: Math.abs(gap) <= 45
		};
	}

	/**
	 * A form action on this page that keeps the page's own query (`?dir=from`, the demo's
	 * `?step=rides`): a bare `?/link` would drop it, and the reload after it with it.
	 */
	const act = (name: string) => {
		const keep = [...page.url.searchParams].filter(([k]) => !k.startsWith('/'));
		return `?${new URLSearchParams(keep)}${keep.length ? '&' : ''}/${name}`;
	};

	/** Takes a link back – from the toast, before the other one has been told. */
	async function undo(link: string) {
		const body = new FormData();
		body.set('link', link);
		const res = await fetch(act('unlink'), {
			method: 'POST',
			body,
			headers: { 'x-sveltekit-action': 'true' }
		});
		const result = deserialize(await res.text());
		await invalidateAll();
		if (result.type === 'success') toast.show(m.rides_undone(), 'info');
	}

	/**
	 * After „Ich fahre bei … mit“ / „Ich nehme … mit“: say that the other one hears about it –
	 * and offer to take it back while that hasn't happened yet.
	 */
	const linked = (name: string, instead?: string) => () => {
		return async ({
			result,
			update
		}: {
			result: { type: string; data?: Record<string, unknown> };
			update: () => Promise<void>;
		}) => {
			await update();
			if (result.type !== 'success') return;
			selected = null;
			const id = result.data?.linked;
			// switched drivers: taking it back would mean asking the old one again – no undo
			if (instead)
				return toast.show(
					demo ? m.demo_switched({ name, instead }) : m.rides_switched({ name, instead }),
					'success',
					8000
				);
			toast.show(
				demo ? m.demo_linked({ name }) : m.rides_linked({ name }),
				'success',
				8000,
				typeof id === 'string' ? { label: m.undo(), run: () => undo(id) } : undefined
			);
		};
	};

	/** Where the ride in the open card would meet you – as chosen there (none: from home). */
	let pickMeet = $state<string | { lat: number; lon: number } | null>(null);

	/** The ride whose meeting point is being changed, by link. */
	let editingMeet = $state<string | null>(null);

	type Kind = 'driver' | 'seeker' | 'flexible';
	type Action = {
		label: string;
		driver: string | null;
		passenger: string | null;
		/** the passenger's own places – where the two could meet */
		places: string[];
	} | null;

	/** A passenger's places in the order the server knows them (its `searchPoints`). */
	const placesOf = (leg: PublicLeg | null | undefined) =>
		!leg
			? []
			: leg.pickups.length
				? leg.pickups.map((p) => p.label)
				: leg.placeArea
					? [leg.placeArea]
					: [];

	/**
	 * Everyone in the ride lists, one row each – someone flexible is in both lists but only
	 * once here: where the viewer would look for them.
	 */
	const people = $derived.by(() => {
		if (!v || !ridesShown) return { drivers: [], seekers: [] };
		const flexAsSeeker = v.role === 'driver';
		const drivers = v.drivers
			.filter((d) => !(flexAsSeeker && d.leg.mode === 'flexible'))
			.map((d) => {
				const offering = (d.leg.carStatus ?? 'offering') === 'offering';
				return {
					id: d.registrationId,
					name: d.name,
					kind: (d.leg.mode === 'flexible' ? 'flexible' : 'driver') as Kind,
					place: placeOf(d.leg),
					time: timeOf(d.leg),
					leg: d.leg,
					contacts: d.contacts,
					settled: !offering,
					takes: d.passengers.length > 0,
					status: d.passengers.length
						? m.rides_takes({ names: d.passengers.map((p) => p.name).join(', ') })
						: d.leg.mode === 'flexible' && offering
							? modeLabel('flexible')
							: carStatusLabel(d.leg.carStatus ?? 'offering'),
					badge: detourText(d.match),
					good: !!d.match && d.match.detourMin <= 20,
					fit: timeText(d.match),
					via: d.match?.via ?? null,
					detour: d.match?.detourMin ?? null,
					// already riding with someone: anyone else is still an option – instead of them
					action: (v.role !== 'driver' &&
					data.registered &&
					offering &&
					d.registrationId !== v.myDriver?.registrationId
						? {
								label: v.myDriver
									? m.rides_switch_to({ name: d.name })
									: m.rides_i_ride_with({ name: d.name }),
								driver: d.registrationId,
								passenger: myId,
								places: placesOf(v.myLeg)
							}
						: null) as Action,
					stops: d.stops
				};
			});
		const seekers = v.seekers
			.filter((s) => flexAsSeeker || s.leg.mode !== 'flexible')
			.map((s) => ({
				id: s.registrationId,
				name: s.name,
				kind: (s.leg.mode === 'flexible' ? 'flexible' : 'seeker') as Kind,
				place: placeOf(s.leg),
				time: timeOf(s.leg),
				leg: s.leg,
				contacts: s.contacts,
				settled: !!s.driver,
				takes: false,
				status: s.driver
					? m.rides_rides_with({ name: s.driver.name })
					: s.leg.mode === 'flexible'
						? modeLabel('flexible')
						: m.rides_still_looking(),
				badge:
					detourText(s.match) ??
					(s.distanceKm !== null ? m.rides_km_away({ km: s.distanceKm }) : null),
				good: !!s.match && s.match.detourMin <= 20,
				fit: timeText(s.match),
				via: s.match?.via ?? null,
				detour: s.match?.detourMin ?? null,
				action: ((v.role === 'driver' || v.role === 'flexible') && !s.driver
					? {
							label: m.rides_i_take({ name: s.name }),
							driver: myId,
							passenger: s.registrationId,
							places: placesOf(s.leg)
						}
					: null) as Action,
				stops: [] as string[]
			}));
		return { drivers, seekers };
	});

	type Row = (typeof people.drivers)[number];

	const picked = $derived<Row | null>(
		(selected && [...people.drivers, ...people.seekers].find((p) => p.id === selected)) || null
	);

	/** The open card's person, if you already ride together (either way round). */
	const pickedRide = $derived(
		picked &&
			data.links.find(
				(l) =>
					(l.driverRegistrationId === picked.id && l.passengerRegistrationId === myId) ||
					(l.driverRegistrationId === myId && l.passengerRegistrationId === picked.id)
			)
	);

	/**
	 * The small line under a name on the map: what's settled („Kein Platz frei“, „Fährt bei
	 * Jonas mit“, „Nimmt mit: Mia“) – and the detour, only where it's small: those stand out.
	 */
	const notes = $derived(
		Object.fromEntries(
			[...people.drivers, ...people.seekers].map((p) => [
				p.id,
				p.settled || p.takes
					? p.status
					: v && p.good && markState(v.role, p.kind, false) === 'open'
						? (p.badge ?? '')
						: ''
			])
		)
	);

	/** You, as one line of the table – in the group of what you're doing. */
	const meRow = $derived.by(() => {
		if (!v?.myLeg || !data.registered) return null;
		return {
			place: placeOf(v.myLeg),
			time: timeOf(v.myLeg),
			status: v.myDriver
				? m.rides_rides_with({ name: v.myDriver.name })
				: v.myPassengers.length
					? m.rides_takes({ names: v.myPassengers.map((p) => p.name).join(', ') })
					: v.role === 'driver' || v.role === 'flexible'
						? carStatusLabel(v.myLeg.carStatus ?? 'offering')
						: v.role === 'seeker'
							? m.rides_still_looking()
							: modeLabel(v.myLeg.mode),
			group: (v.role === 'seeker' || (v.myDriver && v.myLeg.mode !== 'car')
				? 'seekers'
				: v.role === 'other'
					? 'others'
					: 'drivers') as 'drivers' | 'seekers' | 'others',
			kind: (v.role === 'seeker' || v.myDriver
				? 'seeker'
				: v.role === 'other'
					? 'other'
					: 'driver') as Kind | 'other'
		};
	});

	/** The table's groups, what you're looking for first. */
	const groups = $derived.by(() => {
		const rides = [
			{ key: 'drivers' as const, title: m.rides_drivers(), dot: 'driver', rows: people.drivers },
			{ key: 'seekers' as const, title: m.rides_seekers_all(), dot: 'seeker', rows: people.seekers }
		];
		if (v?.role === 'driver') rides.reverse();
		const others = data.others;
		return [
			...(ridesShown ? rides : []),
			{
				key: 'others' as const,
				title: m.rides_others(),
				dot: 'other',
				rows: others.filter((p) => p.status === 'coming')
			},
			{
				key: 'maybe' as const,
				title: m.attendees_maybe(),
				dot: 'maybe',
				rows: others.filter((p) => p.status === 'maybe')
			},
			{
				key: 'declined' as const,
				title: m.attendees_declined(),
				dot: 'declined',
				rows: others.filter((p) => p.status === 'declined')
			}
		];
	});

	/** Picked in the table: show it on the map – and the map, if it's scrolled away. */
	async function pick(id: string) {
		selected = selected === id ? null : id;
		await tick();
		const card = stage?.querySelector<HTMLElement>('.pick');
		if (!stage || !card) return;
		const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
		// wide: the card lies on the map – the map into view; narrow: the card is below the
		// map – the card fully in view, as much map above it as fits
		const onMap = getComputedStyle(card).position === 'absolute';
		const box = (onMap ? stage : card).getBoundingClientRect();
		if (box.top < 0 || box.bottom > innerHeight)
			(onMap ? stage : card).scrollIntoView({ behavior, block: onMap ? 'nearest' : 'end' });
	}

	const showMap = $derived(
		!!data.map && ridesShown && data.map.people.length + (data.map.me ? 1 : 0) > 0
	);

	/** What you're doing in this direction, in one sentence. */
	const myTitle = $derived.by(() => {
		if (!v) return '';
		if (v.myDriver) return m.rides_you_ride_with({ name: v.myDriver.name });
		if (!v.myLeg) return m.rides_no_leg();
		return v.role === 'seeker'
			? m.rides_me_seeking()
			: v.role === 'driver'
				? m.rides_me_driving()
				: v.role === 'flexible'
					? m.rides_me_flexible()
					: m.rides_me_other();
	});
	const myTone = $derived(
		!v || !v.myLeg
			? 'none'
			: v.role === 'seeker' || v.myDriver
				? 'seeker'
				: v.role === 'other'
					? 'other'
					: 'driver'
	);
	/** The two kinds of people in the legend – your options first, as they look on the map. */
	const legendKinds = $derived.by(() => {
		const role = v?.role ?? 'other';
		const kinds = [
			{ kind: 'driver' as const, label: m.rides_map_driver() },
			{ kind: 'seeker' as const, label: m.rides_map_seeker() }
		].map((k) => ({ ...k, state: markState(role, k.kind, false) }));
		return kinds.sort((a, b) => Number(b.state === 'open') - Number(a.state === 'open'));
	});
	const fromTo = $derived(dir === 'to' ? m.rides_col_from() : m.rides_col_to());
</script>

{#snippet meetLine(
	link: string,
	place: string | null,
	places: string[],
	suggest: string | null = null
)}
	<!-- where the two of you meet: optional, and either of you can change it -->
	{#if editingMeet === link}
		<form
			method="post"
			action={act('meet')}
			class="meet-edit"
			use:enhance={() =>
				async ({ update }) => {
					await update();
					editingMeet = null;
				}}
		>
			<input type="hidden" name="link" value={link} />
			<MeetPicker
				id="meet-{link}"
				open
				{places}
				initial={place && places.includes(place) ? `pickup:${places.indexOf(place)}` : ''}
				{suggest}
				near={data.map?.event ?? null}
			/>
			<div class="meet-actions">
				<button class="btn small">{m.save()}</button>
				<button type="button" class="btn-plain" onclick={() => (editingMeet = null)}
					>{m.cancel()}</button
				>
			</div>
		</form>
	{:else}
		<form method="post" action={act('meet')} use:enhance class="meet-line small">
			<Icon name="pin" size={14} />
			{#if place}<span>{m.rides_meet_at({ place })}</span>{/if}
			<button type="button" class="btn-plain" onclick={() => (editingMeet = link)}
				>{place ? m.change() : m.meet_set()}</button
			>
			{#if place}
				<!-- taking it back is always one tap -->
				<input type="hidden" name="link" value={link} />
				<input type="hidden" name="meet" value="" />
				<span class="muted">·</span>
				<button class="btn-plain quiet">{m.meet_remove()}</button>
			{/if}
		</form>
	{/if}
{/snippet}

{#snippet mark(kind: MarkKind | 'event', state: MarkState | 'me' = 'open')}
	<span class="mark {kind} {state}" aria-hidden="true"
		>{#if state === 'open' || state === 'me'}<Icon name={MARK_ICON[kind]} size={12} />{/if}</span
	>
{/snippet}

{#snippet dot(kind: string, settled = false)}
	<i class="dot {kind}" class:settled aria-hidden="true"></i>
{/snippet}

{#if !v}
	<p class="card empty">{m.rides_no_location()}</p>
{:else}
	<div class="rides">
		{#if data.isOrganizer && data.eventVisibility !== 'public'}
			<p class="notice callout-neutral">
				{data.eventVisibility === 'matched'
					? m.rides_orga_note_matched()
					: m.rides_orga_note_internal()}
			</p>
		{:else if data.visibility === 'matched'}
			<p class="notice callout-neutral">{m.rides_matched_note()}</p>
		{/if}

		{#if data.directions.length > 1}
			<nav class="segmented dir-switch" aria-label={m.rides_direction()}>
				{#each data.directions as d (d)}
					<!-- eslint-disable svelte/no-navigation-without-resolve -- same page, query only -->
					<a
						href="?dir={d}"
						aria-current={d === dir ? 'page' : undefined}
						data-sveltekit-noscroll
						data-sveltekit-replacestate>{d === 'to' ? m.travel_to() : m.travel_from()}</a
					>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{/each}
			</nav>
		{/if}

		<!-- You: the first thing to read – in the colour you have on the map -->
		{#if data.registered}
			<section class="you tone-{myTone}" aria-label={m.rides_you()}>
				{#if persona}<div class="persona">{@render persona()}</div>{/if}
				<div class="me-head">
					{#if myTone === 'seeker' || myTone === 'driver'}{@render mark(
							myTone,
							'me'
						)}{:else}{@render dot(`self ${myTone}`)}{/if}
					<div class="me-text">
						<h2>{myTitle}</h2>
						{#if v.myLeg}
							<p class="me-leg">
								{fromTo}
								{placeOf(v.myLeg)}{#if v.myLeg.time}&nbsp;· <span class="mono"
										>{timeOf(v.myLeg)}</span
									>{/if}
							</p>
						{/if}
					</div>
					{#if editHref}
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved by the caller -->
						<a class="btn-plain small change" href={editHref}>{m.rides_change_my_trip()}</a>
					{/if}
				</div>

				{#if ridesShown && !v.myDriver && !v.myPassengers.length && v.myLeg}
					{#if v.role === 'seeker' || v.role === 'flexible'}
						<p class="me-hint">{m.rides_me_hint_seek()}</p>
					{:else if v.role === 'driver' && v.myLeg.carStatus === 'offering'}
						<p class="me-hint">{m.rides_me_hint_drive()}</p>
					{/if}
				{/if}

				{#if v.role === 'driver' && v.myLeg}
					<form method="post" action={act('carStatus')} use:enhance class="segmented status-switch">
						<input type="hidden" name="direction" value={dir} />
						{#each ['offering', 'full'] as const as s (s)}
							<button
								name="status"
								value={s}
								aria-pressed={(v.myLeg.carStatus === 'offering') === (s === 'offering')}
								>{carStatusLabel(s)}</button
							>
						{/each}
					</form>
				{/if}

				{#if v.myDriver}
					{@const link = data.links.find(
						(l) =>
							l.driverRegistrationId === v.myDriver?.registrationId &&
							l.passengerRegistrationId === myId
					)}
					{#if link}{@render meetLine(link.id, v.myMeet, placesOf(v.myLeg))}{/if}
					{#if v.myDriver.contacts.length}<p class="small">{m.rides_contact_hint()}</p>{/if}
					<ContactButtons contacts={v.myDriver.contacts} />
					{#if link}
						<!-- quiet: undoing the ride must not look like the contact buttons -->
						<form method="post" action={act('unlink')} use:enhance>
							<input type="hidden" name="link" value={link.id} />
							<button class="btn-plain unlink">{m.rides_unlink_passenger()}</button>
						</form>
						<p class="small muted">{m.rides_switch_hint()}</p>
					{/if}
				{/if}

				{#if v.myPassengers.length}
					<div class="passengers">
						<p class="passengers-title">{m.rides_your_passengers()}</p>
						<ul class="plain">
							{#each v.myPassengers as p (p.registrationId)}
								{@const link = data.links.find(
									(l) =>
										l.passengerRegistrationId === p.registrationId &&
										l.driverRegistrationId === myId
								)}
								<li>
									<span class="person"
										><Avatar name={p.name} size={28} /><strong>{p.name}</strong></span
									>
									{#if link}{@render meetLine(
											link.id,
											v.passengerMeets[p.registrationId] ?? null,
											placesOf(v.seekers.find((s) => s.registrationId === p.registrationId)?.leg)
										)}{/if}
									<ContactButtons contacts={p.contacts} />
									{#if link}
										<form method="post" action={act('unlink')} use:enhance>
											<input type="hidden" name="link" value={link.id} />
											<button class="btn-plain unlink">{m.rides_unlink_driver()}</button>
										</form>
									{/if}
								</li>
							{/each}
						</ul>
					</div>
				{/if}
			</section>
		{/if}

		{#if data.visibility === 'internal'}
			<p class="notice callout-neutral">{m.rides_internal_note()}</p>
		{:else if data.visibility === 'matched' && v.role === 'other'}
			<p class="notice callout-neutral">{m.rides_matched_no_leg()}</p>
		{/if}

		{#if showMap && data.map}
			<figure class="map-pane">
				<div class="stage" bind:this={stage}>
					<div class="map-box">
						{#key dir}
							<RidesMap
								data={data.map}
								role={v.role}
								{notes}
								pickVia={picked?.action
									? pickMeet
									: picked && picked.id === v.myDriver?.registrationId
										? (data.map.myMeet ?? null)
										: (picked?.via ?? null)}
								{selected}
								{hovered}
								onselect={(id) => (selected = id)}
							/>
						{/key}
					</div>

					<!-- the picked person: everything about them, once -->
					{#if picked}
						<!-- one card per person: the form's callback names whoever it is for -->
						{#key picked.id}
							<aside class="pick appear" aria-label={picked.name}>
								<div class="pick-head">
									{@render mark(picked.kind, markState(v.role, picked.kind, picked.settled))}
									<strong class="pick-name">{picked.name}</strong>
									<ContactIcons contacts={picked.contacts} />
									<button
										type="button"
										class="btn-plain close"
										aria-label={m.close()}
										onclick={() => (selected = null)}>×</button
									>
								</div>
								<p class="pick-line">
									{fromTo}
									{picked.place}{#if picked.time}&nbsp;· <span class="mono">{picked.time}</span
										>{/if}
								</p>
								<p class="pick-status">{picked.status}</p>
								{#if picked.badge || picked.via || picked.fit}
									<p class="facts">
										{#if picked.badge}<span class="badge" class:badge-accent={picked.good}
												>{picked.badge}</span
											>{/if}
										<!-- „via“ only while that's still the plan – another meeting point changes the way -->
										{#if picked.via && (picked.action ? pickMeet === picked.via : picked.id === v.myDriver?.registrationId ? v.myMeet === picked.via : true)}<span
												>{m.rides_via({ place: picked.via })}</span
											>{/if}
										{#if picked.fit}<span class:warn={!picked.fit.ok}>{picked.fit.text}</span>{/if}
									</p>
								{/if}
								{#if picked.stops.length}
									<p class="small stops">
										<Icon name="pin" size={14} />{m.rides_stops_at({
											places: picked.stops.join(', ')
										})}
									</p>
								{/if}
								{#if picked.leg.unsure}
									<p class="warn small">
										{dir === 'to' ? m.rides_arrival_unsure() : m.rides_return_unsure()}
									</p>
								{/if}
								{#if picked.leg.carNote}<p class="note-text">„{picked.leg.carNote}“</p>{/if}
								<!-- someone you already ride with: where you meet, right here -->
								{#if pickedRide}
									{@const mine = pickedRide.passengerRegistrationId === myId}
									{@render meetLine(
										pickedRide.id,
										mine ? v.myMeet : (v.passengerMeets[picked.id] ?? null),
										mine ? placesOf(v.myLeg) : placesOf(picked.leg),
										picked.via
									)}
								{/if}
								{#if picked.action}
									<form
										method="post"
										action={act('link')}
										use:enhance={linked(picked.name, v.myDriver?.name)}
									>
										<input type="hidden" name="direction" value={dir} />
										<input type="hidden" name="driver" value={picked.action.driver} />
										<input type="hidden" name="passenger" value={picked.action.passenger} />
										<MeetPicker
											id="meet-new"
											bind:chosen={pickMeet}
											suggest={picked.via}
											places={picked.action.places}
											near={data.map?.event ?? null}
										/>
										<button class="btn btn-primary small take">{picked.action.label}</button>
									</form>
								{/if}
							</aside>
						{/key}
					{/if}
				</div>
				<!-- folded: the map should explain itself; this is for whoever wonders -->
				<figcaption>
					<details class="legend">
						<summary class="caption">{m.rides_map_legend()}</summary>
						<ul class="plain legend-items caption">
							{#each legendKinds as k (k.kind)}
								<li>{@render mark(k.kind, k.state)}{k.label}</li>
							{/each}
							<li>{@render mark('driver', 'done')}{m.rides_map_done()}</li>
							{#if data.map.me}
								<li>
									{@render mark(myTone === 'seeker' ? 'seeker' : 'driver', 'me')}{data.map.spots
										.length
										? m.rides_map_you_places()
										: m.rides_you_row()}
								</li>
							{/if}
							<li>{@render mark('event')}{data.map.event.label ?? m.rides_map_event()}</li>
						</ul>
						<p class="caption">{m.rides_map_note()}</p>
					</details>
				</figcaption>
			</figure>
		{/if}

		<!-- Everybody, one line each: who drives, who looks, who comes otherwise or not at all -->
		<section class="everyone" aria-labelledby="everyone-title">
			<h2 id="everyone-title">{m.rides_everyone()}</h2>
			<table class="roster">
				<thead>
					<tr>
						<th scope="col">{m.rides_col_name()}</th>
						<th scope="col">{fromTo}</th>
						<th scope="col">{m.rides_col_time()}</th>
						<th scope="col">{m.rides_col_status()}</th>
						<th scope="col" class="fit-col">{m.rides_col_fit()}</th>
					</tr>
				</thead>
				{#each groups as g (g.key)}
					{@const mine = meRow?.group === g.key}
					{#if g.rows.length || mine}
						<tbody class="group-{g.key}">
							<tr class="group">
								<th scope="colgroup" colspan="5">
									{#if g.dot === 'driver' || g.dot === 'seeker'}{@render mark(
											g.dot,
											markState(v.role, g.dot, false)
										)}{:else}{@render dot(g.dot)}{/if}{g.title}
									<span class="count">{g.rows.length + (mine ? 1 : 0)}</span>
								</th>
							</tr>
							{#if mine && meRow}
								<tr class="entry me-row">
									<td class="name"
										>{#if meRow.kind === 'other'}{@render dot('self other')}{:else}{@render mark(
												meRow.kind,
												'me'
											)}{/if}<strong>{m.rides_you_row()}</strong></td
									>
									<td class="place">{meRow.place}</td>
									<td class="time mono">{meRow.time}</td>
									<td class="state">{meRow.status}</td>
									<td class="fit"></td>
								</tr>
							{/if}
							{#if g.key === 'drivers' || g.key === 'seekers'}
								{#each g.rows as Row[] as p (p.id)}
									<tr
										class="entry ride"
										class:settled={p.settled}
										class:picked={selected === p.id}
										class:hot={hovered === p.id}
										onmouseenter={() => (hovered = p.id)}
										onmouseleave={() => (hovered = null)}
									>
										<td class="name">
											{@render mark(p.kind, markState(v.role, p.kind, p.settled))}
											<button
												type="button"
												aria-pressed={selected === p.id}
												onclick={() => pick(p.id)}>{p.name}</button
											>
										</td>
										<td class="place">{p.place}</td>
										<td class="time mono" class:warn={p.fit && !p.fit.ok}>{p.time}</td>
										<td class="state">{p.status}</td>
										<td class="fit"
											>{#if p.badge}<span class="badge" class:badge-accent={p.good}>{p.badge}</span
												>{/if}</td
										>
									</tr>
								{/each}
							{:else}
								{#each g.rows as { id: string; name: string; mode: Parameters<typeof modeLabel>[0] | null }[] as p (p.id)}
									<tr class="entry quiet">
										<td class="name">{@render dot(g.dot)}{p.name}</td>
										<td class="place"></td>
										<td class="time"></td>
										<td class="state">{p.mode ? modeLabel(p.mode) : ''}</td>
										<td class="fit"></td>
									</tr>
								{/each}
							{/if}
						</tbody>
					{/if}
				{/each}
			</table>
			{#if ridesShown && !people.drivers.length && !people.seekers.length}
				<p class="caption">
					{data.visibility === 'matched'
						? v.role === 'driver'
							? m.rides_no_matching_seekers()
							: m.rides_no_matching_drivers()
						: v.role === 'driver'
							? m.rides_no_seekers()
							: m.rides_no_drivers()}
				</p>
			{/if}
			{#if data.visibility === 'matched' && v.role !== 'other' && v.hidden.drivers + v.hidden.seekers > 0}
				<p class="caption">{m.rides_hidden({ count: v.hidden.drivers + v.hidden.seekers })}</p>
			{/if}
			{#if !showMap}
				<p class="caption">{m.rides_privacy()}</p>
			{/if}
		</section>
	</div>
{/if}

<style>
	.rides {
		display: flex;
		flex-direction: column;
		gap: var(--space-6);
	}

	.rides > p {
		margin: 0;
	}

	.dir-switch {
		max-width: 24rem;
	}

	.mono {
		font-family: var(--font-mono);
	}

	/* ---- the marks, the same as on the map ---- */
	.mark {
		--tint: var(--ride-driver);
		flex-shrink: 0;
		display: inline-grid;
		place-items: center;
		width: 1.25rem;
		height: 1.25rem;
		margin-right: var(--space-2);
		border-radius: 50%;
		box-sizing: border-box;
		vertical-align: -0.3em;
		background: var(--tint);
		color: var(--bg);
	}

	.mark.seeker {
		--tint: var(--ride-seeker);
	}

	.mark.event {
		--tint: var(--text);
	}

	/* not for you, or sorted out already: only a small dot – in the same space as the others */
	.mark.other,
	.mark.done {
		width: 0.625rem;
		height: 0.625rem;
		margin-left: 0.3125rem;
		margin-right: calc(0.3125rem + var(--space-2));
		vertical-align: 0;
	}

	.mark.other {
		background: var(--bg);
		border: 2px solid var(--tint);
	}

	.mark.done {
		--tint: var(--text-muted);
		opacity: 0.55;
	}

	.mark.me {
		width: 1.5rem;
		height: 1.5rem;
		border: 2.5px solid var(--text);
	}

	.me-head .mark {
		margin: 0.2rem 0 0;
	}

	/* ---- the dots of who is not in the rides ---- */
	.dot {
		flex-shrink: 0;
		display: inline-block;
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
		box-sizing: border-box;
		vertical-align: -0.05em;
		margin-right: var(--space-2);
	}

	.dot.driver {
		background: var(--ride-driver);
	}

	.dot.seeker {
		background: var(--ride-seeker);
	}

	.dot.flexible {
		background: var(--ride-driver);
		border: 2px solid var(--ride-seeker);
	}

	.dot.settled {
		opacity: 0.4;
	}

	.dot.event {
		background: var(--text);
	}

	.dot.other {
		background: var(--text-muted);
		opacity: 0.6;
	}

	.dot.maybe {
		border: 2px dashed var(--text-muted);
	}

	.dot.declined {
		border: 2px solid var(--border);
	}

	/* you: bigger, ringed in the text colour – as on the map */
	.dot.self {
		width: 1rem;
		height: 1rem;
		border: 3px solid var(--text);
	}

	.dot.self.none,
	.dot.self.other {
		background: var(--text-muted);
	}

	/* ---- you ---- */
	.you {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-3);
		padding: var(--space-4);
		border-radius: var(--radius-lg);
		background: var(--surface-2);
	}

	.you.tone-seeker {
		background: var(--highlight-soft);
	}

	.you.tone-driver {
		background: var(--accent-soft);
	}

	.you p {
		margin: 0;
	}

	.persona {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--space-1) var(--space-4);
		width: 100%;
		padding-bottom: var(--space-3);
		border-bottom: 1px solid color-mix(in srgb, var(--text) 12%, transparent);
		font-size: var(--fs-callout);
	}

	.me-head {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		width: 100%;
	}

	.me-head .dot {
		margin: 0.35rem 0 0;
	}

	.me-text {
		flex: 1;
		min-width: 0;
	}

	.you h2 {
		margin: 0;
		font-size: var(--fs-title);
		line-height: 1.2;
		letter-spacing: -0.01em;
	}

	.me-leg {
		color: var(--text-muted);
	}

	.me-hint {
		padding-left: calc(1.5rem + var(--space-3));
	}

	.change {
		min-height: 2rem;
		font-size: var(--fs-callout);
		white-space: nowrap;
	}

	.status-switch {
		flex-wrap: wrap;
		width: min(100%, 22rem);
		background: color-mix(in srgb, var(--surface) 60%, transparent);
	}

	.status-switch button {
		flex: 1 1 8.5rem;
	}

	.passengers {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.meet-line,
	.stops {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-1) var(--space-2);
		margin: 0;
	}

	.meet-line :global(svg),
	.stops :global(svg) {
		color: var(--text-muted);
	}

	.quiet {
		color: var(--text-muted);
	}

	.meet-edit {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		max-width: 24rem;
	}

	.meet-actions {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}

	.passengers-title {
		font-weight: 700;
	}

	.passengers ul {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.passengers li {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.person {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}

	.unlink {
		min-height: 2rem;
		color: var(--text-muted);
		font-size: var(--fs-callout);
	}

	.unlink:hover {
		color: var(--danger);
	}

	/* ---- the map, and the picked person on it ---- */
	.map-pane {
		margin: 0;
	}

	.stage {
		position: relative;
		scroll-margin: var(--space-4);
	}

	.map-box {
		height: clamp(20rem, 62vh, 34rem);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		overflow: hidden;
		/* above nothing, below the sticky top bar and the toast */
		position: relative;
		z-index: 0;
	}

	.pick {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-2);
		margin-top: var(--space-3);
		padding: var(--space-4);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}

	@media (min-width: 40rem) {
		.pick {
			position: absolute;
			z-index: 1;
			left: var(--space-3);
			top: var(--space-3);
			width: min(21rem, calc(100% - 5rem));
			max-height: calc(100% - 2 * var(--space-3));
			overflow: auto;
			margin: 0;
			box-shadow: var(--shadow-3);
		}
	}

	.pick p {
		margin: 0;
	}

	.pick-head {
		display: flex;
		align-items: center;
		width: 100%;
	}

	.pick-name {
		min-width: 0;
		margin-right: var(--space-2);
		font-size: var(--fs-headline);
	}

	.close {
		margin-left: auto;
		min-height: 2rem;
		min-width: 2rem;
		padding: 0;
		font-size: 1.4rem;
		line-height: 1;
		color: var(--text-muted);
	}

	.pick-line {
		color: var(--text-muted);
		font-size: var(--fs-callout);
	}

	.pick-status {
		font-weight: 600;
		font-size: var(--fs-callout);
	}

	.take {
		margin-top: var(--space-1);
	}

	.facts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-1) var(--space-3);
		font-size: var(--fs-callout);
		color: var(--text-muted);
	}

	.note-text {
		color: var(--text-muted);
		font-size: var(--fs-callout);
		font-style: italic;
	}

	.warn {
		color: var(--highlight);
	}

	.legend {
		margin-top: var(--space-2);
	}

	.legend > summary {
		display: inline-flex;
		min-height: 2rem;
		cursor: pointer;
	}

	.legend-items {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2) var(--space-4);
		margin: var(--space-2) 0;
	}

	.legend-items li {
		display: inline-flex;
		align-items: center;
	}

	.legend p {
		margin: 0;
	}

	/* ---- everybody ---- */
	.everyone h2 {
		margin: 0 0 var(--space-2);
		font-size: var(--fs-headline);
	}

	.everyone > p {
		margin: var(--space-2) 0 0;
	}

	.roster {
		width: 100%;
		border-collapse: collapse;
		font-size: var(--fs-callout);
	}

	.roster th,
	.roster td {
		padding: var(--space-2) var(--space-3);
		text-align: left;
		vertical-align: middle;
	}

	.roster thead th {
		color: var(--text-muted);
		font-size: var(--fs-caption);
		font-weight: 500;
		border-bottom: 1px solid var(--border);
	}

	.roster .group th {
		padding-top: var(--space-6);
		font-size: var(--fs-body);
		font-weight: 700;
		border-bottom: 1px solid var(--border);
	}

	.count {
		margin-left: var(--space-1);
		color: var(--text-muted);
		font-family: var(--font-mono);
		font-weight: 400;
	}

	.roster .entry td {
		border-bottom: 1px solid var(--separator);
	}

	.roster .name {
		font-weight: 600;
		white-space: nowrap;
	}

	.roster .name button {
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	/* the whole row picks the person */
	.ride {
		position: relative;
		cursor: pointer;
	}

	.ride .name button::after {
		content: '';
		position: absolute;
		inset: 0;
	}

	.ride:hover td,
	.ride.hot td {
		background: var(--surface-2);
	}

	.ride.picked td {
		background: var(--surface-2);
		box-shadow: inset 0 -2px 0 var(--text);
	}

	.place,
	.state {
		color: var(--text-muted);
	}

	.time {
		white-space: nowrap;
	}

	.fit,
	.fit-col {
		text-align: right !important;
	}

	.settled .name,
	.settled .time {
		color: var(--text-muted);
	}

	.quiet .name {
		font-weight: 400;
	}

	.me-row td {
		background: color-mix(in srgb, var(--surface-2) 70%, transparent);
	}

	/* narrow: each person two lines instead of five columns */
	@media (max-width: 40rem) {
		.roster thead {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}

		.roster tbody {
			display: block;
		}

		.roster .group,
		.roster .group th {
			display: block;
		}

		.roster .entry {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			grid-template-areas: 'name time' 'where fit';
			column-gap: var(--space-3);
			padding: var(--space-2) var(--space-1);
			border-bottom: 1px solid var(--separator);
		}

		.roster .entry td {
			padding: 0;
			border: 0;
			background: none;
		}

		.roster .ride.picked,
		.roster .ride:hover {
			background: var(--surface-2);
		}

		.roster .ride.picked {
			box-shadow: inset 0 -2px 0 var(--text);
		}

		.roster .ride.picked td {
			box-shadow: none;
		}

		.roster .name {
			grid-area: name;
			white-space: normal;
		}

		.roster .time {
			grid-area: time;
			text-align: right;
		}

		.roster .place {
			grid-area: where;
			display: inline;
		}

		/* place and status share the second line */
		.roster .entry {
			grid-template-areas: 'name time' 'where fit' 'status fit';
		}

		.roster .state {
			grid-area: status;
		}

		.roster .place:empty,
		.roster .time:empty,
		.roster .fit:empty {
			display: none;
		}

		.roster .fit {
			grid-area: fit;
			align-self: center;
		}

		.roster .place,
		.roster .state {
			padding-left: calc(0.75rem + var(--space-2));
			font-size: var(--fs-caption);
		}
	}
</style>
