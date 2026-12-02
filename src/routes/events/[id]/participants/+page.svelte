<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { MODE_ICON, modeLabel } from '#lib/travel-summary.js';
	import Avatar from '#lib/components/Avatar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import ContactButtons from '#lib/components/ContactButtons.svelte';
	import RegistrationSummary from '#lib/components/RegistrationSummary.svelte';
	import { daysLine } from '#lib/attendance-labels.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	type Filter = 'active' | 'waitlisted' | 'maybe' | 'declined' | 'withdrawn' | 'all';
	let query = $state('');
	let filter = $state<Filter>('active');
	let sort = $state<'name' | 'newest' | 'oldest'>('name');
	let confirming = $state<string | null>(null);
	/** the two tools above the list: add somebody, write to everybody – one open at a time */
	// svelte-ignore state_referenced_locally
	let panel = $state<'add' | 'message' | null>(
		form && 'addError' in form ? 'add' : form?.messageError ? 'message' : null
	);
	const toggle = (p: 'add' | 'message') => (panel = panel === p ? null : p);

	const locale = getLocale();
	const active = $derived(data.participants.filter((p) => p.status === 'active'));
	const withdrawnCount = $derived(data.participants.filter((p) => p.status === 'withdrawn').length);
	const waitingCount = $derived(data.participants.filter((p) => p.status === 'waitlisted').length);
	const maybeCount = $derived(data.participants.filter((p) => p.status === 'maybe').length);
	const declinedCount = $derived(data.participants.filter((p) => p.status === 'declined').length);

	const shown = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const list = data.participants.filter(
			(p) =>
				(filter === 'all' || p.status === filter) &&
				(!q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q))
		);
		return list.sort((a, b) =>
			sort === 'name'
				? a.name.localeCompare(b.name, locale)
				: sort === 'newest'
					? b.createdAt.getTime() - a.createdAt.getTime()
					: a.createdAt.getTime() - b.createdAt.getTime()
		);
	});

	const date = (d: Date) =>
		new Intl.DateTimeFormat(locale, {
			timeZone: data.timezone,
			day: 'numeric',
			month: 'short'
		}).format(d);

	const filters = $derived(
		[
			{ value: 'active', label: m.participants_filter_active, show: true },
			{ value: 'waitlisted', label: m.participants_filter_waitlisted, show: waitingCount > 0 },
			{ value: 'maybe', label: m.participants_filter_maybe, show: maybeCount > 0 },
			{ value: 'declined', label: m.participants_filter_declined, show: declinedCount > 0 },
			{ value: 'withdrawn', label: m.participants_filter_withdrawn, show: withdrawnCount > 0 },
			{ value: 'all', label: m.participants_filter_all, show: true }
		].filter((f) => f.show) as { value: Filter; label: () => string }[]
	);
</script>

<div class="stack-lg wide">
	<section class="stack">
		<div class="head">
			<p class="count">
				<strong
					>{m.participants_count({ count: active.length })}{data.capacity
						? ` / ${data.capacity}`
						: ''}</strong
				>
				{#if waitingCount}<span>· {m.participants_waiting_count({ count: waitingCount })}</span
					>{/if}
				{#if maybeCount}<span>· {m.participants_maybe_count({ count: maybeCount })}</span>{/if}
				{#if declinedCount}<span>· {m.participants_declined_count({ count: declinedCount })}</span
					>{/if}
				{#if withdrawnCount}<span
						>· {m.participants_withdrawn_count({ count: withdrawnCount })}</span
					>{/if}
			</p>
			<div class="tools">
				<button
					type="button"
					class="btn small"
					aria-expanded={panel === 'add'}
					onclick={() => toggle('add')}
					><Icon name="plus" size={16} stroke={2.2} />{m.participants_add()}</button
				>
				{#if active.length}
					<button
						type="button"
						class="btn small"
						aria-expanded={panel === 'message'}
						onclick={() => toggle('message')}
						><Icon name="mail" size={16} />{m.participants_message()}</button
					>
				{/if}
			</div>
		</div>

		{#if panel === 'add'}
			<div class="card panel appear">
				<form
					method="post"
					action="?/add"
					class="stack"
					use:enhance={() =>
						async ({ result, update }) => {
							await update({ reset: true });
							// done: fold the tool away again, the confirmation shows above the list
							if (result.type === 'success') panel = null;
						}}
				>
					<h2>{m.participants_add()}</h2>
					<p class="small muted">{m.participants_add_hint()}</p>
					<div class="grid-2">
						<label class="field">
							<span>{m.field_name()}</span>
							<input
								name="name"
								required
								maxlength="80"
								autocomplete="off"
								value={form && 'addError' in form ? form.name : ''}
							/>
						</label>
						<label class="field">
							<span>{m.field_email()}</span>
							<input
								name="email"
								type="email"
								required
								autocomplete="off"
								value={form && 'addError' in form ? form.email : ''}
							/>
						</label>
					</div>
					{#if form?.addError}
						<p class="error small" role="alert">
							{{
								unpublished: m.participants_add_error_unpublished,
								unverified: m.participants_add_error_unverified,
								invalid: m.participants_add_error_invalid,
								rate: m.participants_add_error_rate,
								exists: m.participants_add_error_exists
							}[form.addError]()}
						</p>
					{/if}
					<div class="actions">
						<button class="btn btn-primary">{m.participants_add_submit()}</button>
						<button type="button" class="btn-plain" onclick={() => (panel = null)}
							>{m.cancel()}</button
						>
					</div>
				</form>
			</div>
		{:else if panel === 'message' && active.length}
			<div class="card panel appear">
				<form
					method="post"
					action="?/message"
					class="stack"
					use:enhance={() =>
						async ({ result, update }) => {
							await update({ reset: true });
							// done: fold the tool away again, the confirmation shows above the list
							if (result.type === 'success') panel = null;
						}}
				>
					<h2>{m.participants_message()}</h2>
					<p class="small muted">
						{m.participants_message_hint({ count: active.length })}
					</p>
					<label class="field">
						<span>{m.participants_message_subject()}</span>
						<input
							name="subject"
							required
							maxlength="120"
							value={form?.messageError ? form.subject : ''}
						/>
					</label>
					<label class="field">
						<span>{m.participants_message_text()}</span>
						<textarea name="text" rows="6" required maxlength="5000"
							>{form?.messageError ? form.text : ''}</textarea
						>
					</label>
					{#if waitingCount}
						<label class="check small">
							<input
								type="checkbox"
								name="waitlist"
								checked={!!form?.messageError && form.waitlist}
							/>
							<span>{m.participants_message_waitlist({ count: waitingCount })}</span>
						</label>
					{/if}
					{#if form?.messageError}
						<p class="error small" role="alert">
							{{
								unpublished: m.participants_add_error_unpublished,
								unverified: m.participants_add_error_unverified,
								invalid: m.participants_message_error_invalid,
								rate: m.participants_message_error_rate
							}[form.messageError]()}
						</p>
					{/if}
					<div class="actions">
						<button class="btn btn-primary"
							><Icon name="mail" size={18} />{m.participants_message_send()}</button
						>
						<button type="button" class="btn-plain" onclick={() => (panel = null)}
							>{m.cancel()}</button
						>
					</div>
				</form>
			</div>
		{/if}
		{#if form?.done === 'message'}
			<p class="notice" role="status">
				{m.participants_message_sent({ count: form.messageCount ?? 0 })}
			</p>
		{/if}
		{#if form?.done === 'added'}
			<p class="notice" role="status">{m.participants_done_added({ name: form.addedName })}</p>
		{/if}
	</section>

	{#if data.participants.length}
		<section class="stack">
			<div class="toolbar">
				<input
					type="search"
					bind:value={query}
					placeholder={m.participants_search()}
					aria-label={m.participants_search()}
				/>
				<select bind:value={sort} aria-label={m.participants_sort()}>
					<option value="name">{m.participants_sort_name()}</option>
					<option value="newest">{m.participants_sort_newest()}</option>
					<option value="oldest">{m.participants_sort_oldest()}</option>
				</select>
			</div>
			{#if withdrawnCount || waitingCount || maybeCount || declinedCount}
				<div class="segmented filter" role="group" aria-label={m.participants_filter()}>
					{#each filters as f (f.value)}
						<button
							type="button"
							aria-pressed={filter === f.value}
							onclick={() => (filter = f.value)}>{f.label()}</button
						>
					{/each}
				</div>
			{/if}

			{#if form?.done && form.done !== 'added' && form.done !== 'message'}
				<p class="notice" role="status">
					{form.done === 'withdrawn'
						? m.participants_done_withdrawn()
						: form.done === 'reactivated'
							? m.participants_done_reactivated()
							: m.participants_done_deleted()}
				</p>
			{/if}

			{#if shown.length}
				<ul class="plain people">
					{#each shown as p (p.registrationId)}
						<li
							class="person"
							class:withdrawn={p.status === 'withdrawn' || p.status === 'declined'}
						>
							<details>
								<summary>
									<Avatar name={p.name} />
									<span class="who">
										<strong>{p.name}</strong>
										<span class="caption email">{p.email}</span>
									</span>
									<span class="meta small">
										{#each p.legs as l (l.direction)}
											<span
												class="leg-icon mode-{l.mode}"
												title={`${l.direction === 'to' ? m.travel_to() : m.travel_from()}: ${modeLabel(l.mode)}`}
												><Icon
													name={l.direction === 'to' ? 'arrow-right' : 'arrow-left'}
													size={12}
													stroke={2.4}
												/><Icon name={MODE_ICON[l.mode]} size={18} /><span class="visually-hidden"
													>{l.direction === 'to' ? m.travel_to() : m.travel_from()}: {modeLabel(
														l.mode
													)}</span
												></span
											>
										{/each}
										{#if p.status === 'withdrawn'}
											<span class="badge">{m.participants_status_withdrawn()}</span>
										{:else if p.status === 'maybe'}
											<span class="badge badge-highlight">{m.participants_status_maybe()}</span>
										{:else if p.status === 'declined'}
											<span class="badge">{m.participants_status_declined()}</span>
										{:else if p.status === 'waitlisted'}
											<span class="badge badge-highlight"
												>{m.participants_status_waiting({
													position: p.waitlistPosition ?? 0
												})}</span
											>
										{:else}
											<span class="muted">{date(p.createdAt)}</span>
										{/if}
									</span>
								</summary>
								<div class="body stack">
									{#if p.days}<p class="small">{daysLine(p.days)}</p>{/if}
									{#if p.nameOnly}<p class="small muted">{m.participants_name_only()}</p>{/if}
									<RegistrationSummary
										fields={data.fields}
										answers={p.answers}
										legs={p.legs}
										comment={p.comment}
										timezone={data.timezone}
									/>
									{#each p.legs as l (l.direction)}
										{#if l.ridesWith}
											<p class="small">
												{l.direction === 'to' ? m.travel_to() : m.travel_from()}: {m.participants_rides_with(
													{ name: l.ridesWith }
												)}
											</p>
										{:else if l.passengers.length}
											<p class="small">
												{l.direction === 'to' ? m.travel_to() : m.travel_from()}: {m.participants_takes(
													{ names: l.passengers.join(', ') }
												)}
											</p>
										{/if}
									{/each}
									{#if !p.nameOnly}
										<ContactButtons contacts={[...p.contacts, { kind: 'email', value: p.email }]} />
									{/if}
									<p class="small muted">
										{m.participants_registered_at({
											date: date(p.createdAt)
										})}{p.updatedAt.getTime() - p.createdAt.getTime() > 60000
											? ` · ${m.participants_updated_at({ date: date(p.updatedAt) })}`
											: ''}
									</p>
									<div class="actions">
										{#if p.status === 'waitlisted'}
											<form method="post" action="?/reactivate" use:enhance>
												<input type="hidden" name="registration" value={p.registrationId} />
												<button class="btn btn-primary small">{m.participants_promote()}</button>
											</form>
										{/if}
										{#if p.status === 'active' || p.status === 'waitlisted'}
											{#if confirming === p.registrationId}
												<form
													method="post"
													action="?/withdraw"
													use:enhance={() =>
														async ({ update }) => {
															confirming = null;
															await update();
														}}
												>
													<input type="hidden" name="registration" value={p.registrationId} />
													<button class="btn btn-danger small"
														>{m.participants_withdraw_confirm({ name: p.name })}</button
													>
												</form>
												<button type="button" class="btn-plain" onclick={() => (confirming = null)}
													>{m.cancel()}</button
												>
											{:else}
												<button
													type="button"
													class="btn small"
													onclick={() => (confirming = p.registrationId)}
													>{m.participants_withdraw()}</button
												>
											{/if}
										{:else}
											{#if !p.nameOnly}
												<form method="post" action="?/reactivate" use:enhance>
													<input type="hidden" name="registration" value={p.registrationId} />
													<button class="btn small">{m.participants_reactivate()}</button>
												</form>
											{/if}
											{#if p.status === 'maybe' && !p.nameOnly}
												<!-- still deciding: nothing to delete yet -->
											{:else if confirming === p.registrationId}
												<form
													method="post"
													action="?/delete"
													use:enhance={() =>
														async ({ update }) => {
															confirming = null;
															await update();
														}}
												>
													<input type="hidden" name="registration" value={p.registrationId} />
													<button class="btn btn-danger small"
														>{m.participants_delete_confirm()}</button
													>
												</form>
												<button type="button" class="btn-plain" onclick={() => (confirming = null)}
													>{m.cancel()}</button
												>
											{:else}
												<button
													type="button"
													class="btn-plain danger"
													onclick={() => (confirming = p.registrationId)}
													>{m.participants_delete()}</button
												>
											{/if}
										{/if}
									</div>
									{#if p.status === 'active' && confirming === p.registrationId}
										<p class="small muted">{m.participants_withdraw_hint()}</p>
									{/if}
								</div>
							</details>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="card empty small">{m.participants_none_found()}</p>
			{/if}
		</section>

		<!-- export: needed now and then, so quiet and at the end -->
		<section class="export stack-sm">
			<h2>{m.participants_export_title()}</h2>
			<div class="actions">
				<!-- eslint-disable svelte/no-navigation-without-resolve -- file download, not a page -->
				<a
					class="btn small"
					href={`${resolve('/events/[id]/participants.csv', { id: data.event.id })}`}
					download><Icon name="download" size={16} />{m.participants_export()}</a
				>
				{#if withdrawnCount || waitingCount || maybeCount || declinedCount}
					<a
						class="btn small"
						href={`${resolve('/events/[id]/participants.csv', { id: data.event.id })}?all=1`}
						download>{m.participants_export_all()}</a
					>
				{/if}
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
			<p class="caption">{m.participants_export_hint()}</p>
		</section>
	{:else}
		<div class="card empty">
			<Icon name="users" size={36} stroke={1.5} />
			<p>{m.participants_empty()}</p>
		</div>
	{/if}
</div>

<style>
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}

	.count {
		margin: 0;
		color: var(--text-muted);
		font-size: var(--fs-callout);
	}

	.count strong {
		color: var(--text);
		font-size: var(--fs-headline);
		margin-right: var(--space-1);
	}

	.tools {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	/* phones: the count on its own line, the two tools side by side below it */
	@media (max-width: 30rem) {
		.tools {
			width: 100%;
			flex-wrap: nowrap;
		}

		.tools .btn {
			flex: 1;
			padding-inline: var(--space-2);
		}

		.filter > button {
			padding-inline: var(--space-1);
			font-size: var(--fs-caption);
			white-space: nowrap;
		}
	}

	.tools [aria-expanded='true'] {
		background: var(--surface-2);
		border-color: var(--text-muted);
	}

	.panel h2 {
		margin: 0;
	}

	.export {
		padding-top: var(--space-4);
		border-top: 1px solid var(--separator);
	}

	.export h2 {
		margin: 0;
		font-size: var(--fs-subhead);
	}

	.toolbar {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: var(--space-2);
	}

	.toolbar input {
		min-width: 0;
	}

	/* one card, people as rows – like a contact list */
	.people {
		display: grid;
		border: 1px solid color-mix(in srgb, var(--border) 55%, transparent);
		border-radius: var(--radius-lg);
		background: var(--surface);
		box-shadow: var(--shadow-1);
		overflow: hidden;
	}

	.person {
		padding: 0;
		border: 0;
		border-radius: 0;
		box-shadow: none;
	}

	.person + .person {
		border-top: 1px solid var(--separator);
	}

	.person.withdrawn {
		opacity: 0.65;
	}

	summary {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		gap: var(--space-3);
		padding: var(--space-2) var(--space-4);
		font-weight: 400;
	}

	summary::before {
		display: none;
	}

	summary:hover {
		background: var(--bg);
	}

	details[open] summary {
		background: var(--bg);
	}

	.who {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.email {
		overflow-wrap: anywhere;
	}

	.meta {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		white-space: nowrap;
		color: var(--text-muted);
	}

	.leg-icon {
		display: inline-flex;
		align-items: center;
		gap: 1px;
		color: var(--text-muted);
	}

	.leg-icon.mode-car,
	.leg-icon.mode-flexible {
		color: var(--accent);
	}

	.leg-icon.mode-seeking {
		color: var(--highlight);
	}

	@media (max-width: 30rem) {
		summary {
			grid-template-columns: auto minmax(0, 1fr);
		}

		.meta {
			grid-column: 2;
			flex-wrap: wrap;
		}
	}

	.body {
		padding: var(--space-4);
		border-top: 1px solid var(--separator);
	}

	.body p {
		margin: 0;
	}
</style>
