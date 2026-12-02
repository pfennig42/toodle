<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { carStatusLabel } from '#lib/travel-summary.js';
	import ContactButtons from '#lib/components/ContactButtons.svelte';
	import LegLine from '#lib/components/LegLine.svelte';
	import Avatar from '#lib/components/Avatar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { toast } from '#lib/toast.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const ev = $derived(data.event);
	const v = $derived(data.allowed ? data.view : null);
	const dir = $derived(data.allowed ? data.direction : 'to');
	const myId = $derived(data.allowed ? data.myRegistrationId : null);

	function detourText(match: { detourMin: number; via: string | null } | null) {
		if (!match) return null;
		const base =
			match.detourMin <= 1 ? m.rides_on_the_way() : m.rides_detour({ min: match.detourMin });
		return match.via ? `${base} · ${m.rides_via({ place: match.via })}` : base;
	}

	/** After „Ich fahre bei … mit“ / „Ich nehme … mit“: say that the other one hears about it. */
	const linked = (name: string) => () => {
		return async ({
			result,
			update
		}: {
			result: { type: string };
			update: () => Promise<void>;
		}) => {
			await update();
			if (result.type === 'success') toast.show(m.rides_linked({ name }));
		};
	};

	function timeText(match: { timeGapMin: number | null } | null) {
		if (!match || match.timeGapMin === null) return null;
		const gap = match.timeGapMin;
		if (Math.abs(gap) <= 15) return { text: m.rides_time_fits(), ok: true };
		if (Math.abs(gap) <= 45)
			return {
				text: gap > 0 ? m.rides_time_later({ min: gap }) : m.rides_time_earlier({ min: -gap }),
				ok: true
			};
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
			ok: false
		};
	}
</script>

<svelte:head>
	<title>{m.rides_title()} · {ev.title} · {m.app_name()}</title>
</svelte:head>

<a class="back btn-plain" href={resolve('/e/[slug]', { slug: ev.slug })}
	><Icon name="chevron-left" size={18} />{ev.title}</a
>
<h1>{m.rides_title()}</h1>

{#if !data.allowed}
	<section class="card empty">
		<Icon name="car" size={36} stroke={1.5} />
		<p>{m.rides_not_registered()}</p>
		<a class="btn btn-primary" href={resolve('/e/[slug]', { slug: ev.slug })}
			>{m.rides_go_register()}</a
		>
	</section>
{:else if !v}
	<p class="card empty">{m.rides_no_location()}</p>
{:else}
	{#if data.directions.length > 1}
		<nav class="segmented dir-switch" aria-label={m.rides_direction()}>
			{#each data.directions as d (d)}
				<!-- eslint-disable svelte/no-navigation-without-resolve -- same page, query only -->
				<a
					href="?dir={d}"
					aria-current={d === dir ? 'page' : undefined}
					data-sveltekit-noscroll
					data-sveltekit-replacestate
				>
					{d === 'to' ? m.travel_to() : m.travel_from()}
					<span class="count"
						>{m.rides_counts({
							drivers: data.counts[d].drivers,
							seekers: data.counts[d].seekers
						})}</span
					>
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{/each}
		</nav>
	{/if}

	{#if data.isOrganizer && data.eventVisibility !== 'public'}
		<p class="notice callout-neutral note">
			{data.eventVisibility === 'matched'
				? m.rides_orga_note_matched()
				: m.rides_orga_note_internal()}
		</p>
	{:else if data.visibility === 'matched'}
		<p class="notice callout-neutral note">{m.rides_matched_note()}</p>
	{/if}

	<!-- My own trip -->
	{#if data.registered}
		<section class="card mine">
			<div class="mine-head">
				<h2>{m.rides_you()}</h2>
				<a class="btn-plain small" href="{resolve('/e/[slug]', { slug: ev.slug })}#registration"
					><Icon name="edit" size={16} />{m.rides_change_my_trip()}</a
				>
			</div>
			{#if v.myLeg}
				<p><LegLine leg={v.myLeg} direction={dir} timezone={ev.timezone} /></p>
			{:else}
				<p class="muted">{m.rides_no_leg()}</p>
			{/if}

			{#if v.role === 'driver' && v.myLeg}
				<form method="post" action="?/carStatus" use:enhance class="segmented status-switch">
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
				<div class="together appear">
					<div class="together-head">
						<Avatar name={v.myDriver.name} size={40} />
						<p class="together-title">{m.rides_you_ride_with({ name: v.myDriver.name })}</p>
					</div>
					{#if v.myDriver.contacts.length}<p class="small">{m.rides_contact_hint()}</p>{/if}
					<ContactButtons contacts={v.myDriver.contacts} />
					{#if link}
						<!-- quiet: undoing the ride must not look like the contact buttons -->
						<form method="post" action="?/unlink" use:enhance>
							<input type="hidden" name="link" value={link.id} />
							<button class="btn-plain unlink">{m.rides_unlink_passenger()}</button>
						</form>
					{/if}
				</div>
			{/if}

			{#if v.myPassengers.length}
				<div class="together appear">
					<p class="together-title">{m.rides_your_passengers()}</p>
					<ul class="plain passengers">
						{#each v.myPassengers as p (p.registrationId)}
							{@const link = data.links.find(
								(l) =>
									l.passengerRegistrationId === p.registrationId && l.driverRegistrationId === myId
							)}
							<li>
								<span class="person"
									><Avatar name={p.name} size={32} /><strong>{p.name}</strong></span
								>
								<ContactButtons contacts={p.contacts} />
								{#if link}
									<form method="post" action="?/unlink" use:enhance>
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

	{#snippet matchBadge(
		match: { detourMin: number; via: string | null } | null,
		km: number | null = null
	)}
		{#if match}<span class="badge" class:badge-accent={match.detourMin <= 20}
				>{detourText(match)}</span
			>{:else if km !== null}<span class="badge">{m.rides_km_away({ km })}</span>{/if}
	{/snippet}

	{#snippet timeLine(time: { text: string; ok: boolean } | null)}
		{#if time}<span class="fact" class:warn={!time.ok}
				><Icon name="clock" size={15} />{time.text}</span
			>{/if}
	{/snippet}

	<!-- Seekers on my route (drivers) -->
	{#snippet seekerList(title: string, hint: string | null)}
		<section class="list-section">
			<h2>{title}</h2>
			{#if hint}<p class="section-desc">{hint}</p>{/if}
			{#if v && v.seekers.length}
				<ul class="cards">
					{#each v.seekers as s (s.registrationId)}
						{@const time = timeText(s.match)}
						<li class="card ride" class:taken={!!s.driver}>
							<div class="head">
								<Avatar name={s.name} />
								<span class="who">
									<strong>{s.name}</strong>
									<span class="small"
										><LegLine leg={s.leg} direction={dir} timezone={ev.timezone} /></span
									>
								</span>
								{@render matchBadge(s.match, s.distanceKm)}
							</div>
							<div class="facts">
								{@render timeLine(time)}
								{#if s.driver}
									<span class="fact"
										><Icon name="check" size={15} />{m.rides_rides_with({
											name: s.driver.name
										})}</span
									>
								{/if}
							</div>
							<div class="foot">
								<ContactButtons contacts={s.contacts} />
								{#if (v.role === 'driver' || v.role === 'flexible') && !s.driver}
									<form method="post" action="?/link" use:enhance={linked(s.name)}>
										<input type="hidden" name="direction" value={dir} />
										<input type="hidden" name="driver" value={myId} />
										<input type="hidden" name="passenger" value={s.registrationId} />
										<button class="btn small take"
											><Icon name="plus" size={16} stroke={2.2} />{m.rides_i_take({
												name: s.name
											})}</button
										>
									</form>
								{/if}
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="card empty small">
					{data.visibility === 'matched' ? m.rides_no_matching_seekers() : m.rides_no_seekers()}
				</p>
			{/if}
		</section>
	{/snippet}

	{#snippet driverList()}
		<section class="list-section">
			<h2>{m.rides_drivers()}</h2>
			{#if v && v.drivers.length}
				<ul class="cards">
					{#each v.drivers as d (d.registrationId)}
						{@const time = timeText(d.match)}
						{@const offering = d.leg.carStatus === 'offering'}
						<li class="card ride" class:inactive={!offering}>
							<div class="head">
								<Avatar name={d.name} />
								<span class="who">
									<strong>{d.name}</strong>
									<span class="small"
										><LegLine leg={d.leg} direction={dir} timezone={ev.timezone} /></span
									>
								</span>
								{@render matchBadge(d.match)}
							</div>
							<div class="facts">
								<span class="fact seat" class:free={offering}
									><Icon name="car" size={15} />{carStatusLabel(
										d.leg.carStatus ?? 'offering'
									)}</span
								>
								{@render timeLine(time)}
								{#if d.passengers.length}
									<span class="fact"
										><Icon name="users" size={15} />{m.rides_takes({
											names: d.passengers.map((p) => p.name).join(', ')
										})}</span
									>
								{/if}
							</div>
							{#if d.leg.carNote}<p class="note-text">„{d.leg.carNote}“</p>{/if}
							<div class="foot">
								<ContactButtons contacts={d.contacts} />
								{#if v.role !== 'driver' && data.registered && offering && !v.myDriver}
									<form method="post" action="?/link" use:enhance={linked(d.name)}>
										<input type="hidden" name="direction" value={dir} />
										<input type="hidden" name="driver" value={d.registrationId} />
										<input type="hidden" name="passenger" value={myId} />
										<button class="btn small take"
											><Icon name="check" size={16} stroke={2.2} />{m.rides_i_ride_with({
												name: d.name
											})}</button
										>
									</form>
								{/if}
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="card empty small">
					{data.visibility === 'matched' ? m.rides_no_matching_drivers() : m.rides_no_drivers()}
				</p>
			{/if}
		</section>
	{/snippet}

	{#if data.visibility === 'internal'}
		<p class="notice callout-neutral">{m.rides_internal_note()}</p>
	{:else if data.visibility === 'matched' && v.role === 'other'}
		<p class="notice callout-neutral">{m.rides_matched_no_leg()}</p>
	{:else if v.role === 'flexible'}
		<!-- drives or rides along: both lists, whatever fits better -->
		<p class="muted small flex-hint">{m.rides_flexible_hint()}</p>
		{@render driverList()}
		{@render seekerList(m.rides_seekers_on_route(), m.rides_seekers_hint())}
	{:else if v.role === 'driver'}
		{@render seekerList(m.rides_seekers_on_route(), m.rides_seekers_hint())}
		{#if v.drivers.length}
			<details class="more">
				<summary>{m.rides_other_drivers({ count: v.drivers.length })}</summary>
				{@render driverList()}
			</details>
		{/if}
	{:else}
		{@render driverList()}
		{#if v.seekers.length}
			<details class="more">
				<summary>{m.rides_other_seekers({ count: v.seekers.length })}</summary>
				{@render seekerList(
					m.rides_seekers_all(),
					v.role === 'seeker' ? m.rides_seekers_together() : null
				)}
			</details>
		{/if}
	{/if}

	{#if data.visibility === 'matched' && v.role !== 'other' && v.hidden.drivers + v.hidden.seekers > 0}
		<p class="caption hidden-count">
			{m.rides_hidden({ count: v.hidden.drivers + v.hidden.seekers })}
		</p>
	{/if}

	<p class="caption privacy">{m.rides_privacy()}</p>
{/if}

<style>
	.back {
		margin-bottom: var(--space-1);
		color: var(--text-muted);
	}

	.dir-switch {
		margin-bottom: var(--space-4);
	}

	.dir-switch a {
		min-height: 3.25rem;
	}

	.count {
		font-size: var(--fs-caption);
		font-weight: 400;
		color: var(--text-muted);
	}

	.note {
		margin-bottom: var(--space-4);
	}

	.privacy {
		margin-top: var(--space-8);
		text-align: center;
	}

	.hidden-count {
		margin-top: var(--space-4);
	}

	h2 {
		margin: 0;
	}

	/* ---- your own trip ---- */
	.mine {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		margin-bottom: var(--space-8);
	}

	.mine p {
		margin: 0;
	}

	.mine-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
	}

	.mine-head .btn-plain {
		min-height: 2rem;
		font-size: var(--fs-callout);
	}

	/* riding together: the good news, warm and clear */
	.together {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-4);
		border-radius: var(--radius);
		background: var(--accent-soft);
	}

	.together-head {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}

	.together-title {
		font-size: var(--fs-subhead);
		font-weight: 700;
	}

	.passengers {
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
		align-self: flex-start;
		min-height: 2rem;
		color: var(--text-muted);
		font-size: var(--fs-callout);
	}

	.unlink:hover {
		color: var(--danger);
	}

	/* ---- the lists ---- */
	.list-section {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.list-section + .list-section,
	.more {
		margin-top: var(--space-8);
	}

	.more .list-section {
		margin-top: var(--space-3);
	}

	.section-desc {
		margin-top: calc(-1 * var(--space-2));
	}

	.flex-hint {
		margin: 0 0 var(--space-4);
	}

	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.ride {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-4);
		transition: opacity var(--dur) var(--ease);
	}

	.ride.inactive,
	.ride.taken {
		opacity: 0.6;
	}

	.head {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: start;
		gap: var(--space-3);
	}

	.who {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.who strong {
		font-size: var(--fs-subhead);
	}

	.head .badge {
		margin-top: 0.15rem;
	}

	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-4);
		padding-left: calc(2.25rem + var(--space-3));
		font-size: var(--fs-callout);
		color: var(--text-muted);
	}

	.fact {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
	}

	.seat.free {
		color: var(--accent);
		font-weight: 600;
	}

	.warn {
		color: var(--highlight);
	}

	.note-text {
		margin: 0;
		padding-left: calc(2.25rem + var(--space-3));
		color: var(--text-muted);
		font-size: var(--fs-callout);
		font-style: italic;
	}

	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		padding-top: var(--space-3);
		border-top: 1px solid var(--separator);
	}

	.take {
		color: var(--accent);
		border-color: color-mix(in srgb, var(--accent) 40%, var(--border));
	}

	.take:hover {
		background: var(--accent-soft);
	}

	@media (max-width: 30rem) {
		.facts,
		.note-text {
			padding-left: 0;
		}

		.head {
			grid-template-columns: auto minmax(0, 1fr);
		}

		.head .badge {
			grid-column: 2;
			justify-self: start;
		}
	}

	.status-switch {
		flex-wrap: wrap;
	}

	.status-switch button {
		flex: 1 1 8.5rem;
	}
</style>
