<script lang="ts">
	import { beforeNavigate } from '$app/navigation';
	import { m } from '#lib/paraglide/messages.js';
	import {
		FIELD_TYPES,
		hasOptions,
		normalizeLinkUrl,
		MAX_FIELDS,
		MAX_LINKS,
		type FieldDef,
		type FieldLink,
		type FieldType,
		type TravelDirection
	} from '#lib/forms.js';
	import Icon from './Icon.svelte';
	import { fieldTypeIcon, fieldTypeLabel } from '#lib/field-labels.js';
	import FormPreview from './FormPreview.svelte';

	type Draft = FieldDef & {
		key: string;
		optionsText: string;
		links: LinkDraft[];
		/** extras are tucked away until asked for (or already filled) */
		showHelp: boolean;
	};
	type LinkDraft = { key: string; url: string; text: string };

	let {
		initial,
		saving = false,
		finishLabel
	}: {
		initial: FieldDef[];
		saving?: boolean;
		/** Setup mode: the button finishes the wizard (always enabled) instead of "Save". */
		finishLabel?: string;
	} = $props();

	let counter = 0;
	const toDraft = (f: FieldDef): Draft => ({
		...f,
		config: { ...f.config },
		key: f.id ?? `new-${++counter}`,
		optionsText: (f.config.options ?? []).join('\n'),
		links: (f.config.links ?? []).map((l) => ({ ...l, key: `link-${++counter}` })),
		showHelp: !!f.help
	});
	/** The links as guests will see them – empty and not (yet) valid addresses left out */
	function linksOf(d: Draft): FieldLink[] {
		return d.links.flatMap((l) => {
			const url = normalizeLinkUrl(l.url);
			return url && url !== 'invalid' ? [{ url, text: l.text.trim() }] : [];
		});
	}
	const badLink = (l: LinkDraft) => normalizeLinkUrl(l.url) === 'invalid';
	const optionsOf = (d: Draft) =>
		d.optionsText
			.split('\n')
			.map((o) => o.trim())
			.filter(Boolean);

	// svelte-ignore state_referenced_locally
	const initialTravel = initial.find((f) => f.type === 'travel');
	// Travel is a switch, not a removable question. Its settings are kept while switched off.
	let travelOn = $state(!!initialTravel);
	let travel = $state<Draft>(
		toDraft(
			initialTravel ?? {
				type: 'travel',
				label: m.field_travel_default_label(),
				help: '',
				required: true,
				config: { directions: ['to', 'from'] }
			}
		)
	);
	// svelte-ignore state_referenced_locally
	let questions = $state<Draft[]>(initial.filter((f) => f.type !== 'travel').map(toDraft));

	/** Only one thing is open for editing at a time – everything else stays a calm list. */
	let open = $state<string | null>(null);
	let view = $state<'edit' | 'preview'>('edit');
	let adding = $state(false);
	let problems = $state<Record<string, string>>({});

	const QUESTION_TYPES = FIELD_TYPES.filter((t) => t !== 'travel');
	const EXAMPLES: Record<Exclude<FieldType, 'travel'>, () => string> = {
		short_text: m.builder_example_short_text,
		long_text: m.builder_example_long_text,
		number: m.builder_example_number,
		date: m.builder_example_date,
		single_choice: m.builder_example_single_choice,
		multi_choice: m.builder_example_multi_choice,
		checkbox: m.builder_example_checkbox
	};

	const serialized = $derived(
		JSON.stringify(
			// travel always comes first in the registration form
			[...(travelOn ? [travel] : []), ...questions].map((d) => ({
				id: d.id,
				type: d.type,
				label: d.label,
				help: d.help,
				required: d.required,
				config:
					d.type === 'travel'
						? { directions: d.config.directions }
						: {
								...(hasOptions(d.type) ? { options: optionsOf(d) } : {}),
								// sent as typed – the server normalizes and rejects bad addresses
								...(d.links.some((l) => l.url.trim())
									? {
											links: d.links
												.filter((l) => l.url.trim())
												.map(({ url, text }) => ({ url, text }))
										}
									: {})
							}
			}))
		)
	);
	// Snapshot of the loaded state – the component is re-created after each save.
	// svelte-ignore state_referenced_locally
	const savedSnapshot = serialized;
	const dirty = $derived(serialized !== savedSnapshot);

	const preview = $derived({
		travel: travelOn
			? {
					label: travel.label,
					help: travel.help,
					required: travel.required,
					directions: travel.config.directions ?? []
				}
			: null,
		questions: questions.map((q) => ({
			...q,
			config: {
				...(hasOptions(q.type) ? { options: optionsOf(q) } : {}),
				links: linksOf(q)
			}
		}))
	});

	/**
	 * Set while our own form is being sent: the redirect that follows (e.g. "Fertig" → overview)
	 * is not "leaving with unsaved changes". Cleared again when the save comes back without
	 * leaving the page (an error, or a plain save in the form tab).
	 */
	let submitting = false;
	$effect(() => {
		if (!saving) submitting = false;
	});

	beforeNavigate((nav) => {
		if (submitting || !dirty || nav.type === 'form') return;
		if (!confirm(m.builder_unsaved_confirm())) nav.cancel();
	});

	function focusLabel(key: string) {
		requestAnimationFrame(() => document.getElementById(`label-${key}`)?.focus());
	}

	function add(type: FieldType) {
		const draft = toDraft({ type, label: '', help: '', required: false, config: {} });
		questions.push(draft);
		adding = false;
		open = draft.key;
		focusLabel(draft.key);
	}

	const focusLater = (id: string) =>
		requestAnimationFrame(() => document.getElementById(id)?.focus());

	/** Extras of a question: an explanation and links – shown when asked for, removable again. */
	function addHelp(q: Draft) {
		q.showHelp = true;
		focusLater(`help-${q.key}`);
	}

	function removeHelp(q: Draft) {
		q.help = '';
		q.showHelp = false;
		focusLater(`add-help-${q.key}`);
	}

	function addLink(q: Draft) {
		const link = { key: `link-${++counter}`, url: '', text: '' };
		q.links.push(link);
		focusLater(`url-${link.key}`);
	}

	function removeLink(q: Draft, index: number) {
		q.links.splice(index, 1);
		focusLater(`add-link-${q.key}`);
	}

	function move(index: number, delta: number) {
		const target = index + delta;
		if (target < 0 || target >= questions.length) return;
		const [f] = questions.splice(index, 1);
		questions.splice(target, 0, f);
	}

	function toggleDirection(dir: TravelDirection, on: boolean) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local temporary, not state
		const current = new Set(travel.config.directions ?? []);
		if (on) current.add(dir);
		else current.delete(dir);
		if (current.size === 0) return; // at least one direction
		travel.config.directions = (['to', 'from'] as const).filter((d) => current.has(d));
	}

	/** Catch the obvious before sending: an empty question or a choice without choices. */
	function check(event: MouseEvent) {
		const found: Record<string, string> = {};
		for (const q of questions) {
			if (!q.label.trim()) found[q.key] = m.builder_error_need_label();
			else if (hasOptions(q.type) && optionsOf(q).length < 2)
				found[q.key] = m.builder_error_need_options();
			else if (q.links.some(badLink)) found[q.key] = m.builder_error_need_link();
		}
		problems = found;
		const first = questions.find((q) => found[q.key]);
		if (first) {
			event.preventDefault();
			view = 'edit';
			open = first.key;
			focusLabel(first.key);
			return;
		}
		submitting = true;
	}
</script>

<input type="hidden" name="fields" value={serialized} />

<div class="head">
	<!-- one button that switches: see it like a guest, then back to editing -->
	<button
		type="button"
		class="btn small"
		onclick={() => (view = view === 'edit' ? 'preview' : 'edit')}
		><Icon name={view === 'edit' ? 'eye' : 'edit'} size={16} />{view === 'edit'
			? m.builder_view_preview()
			: m.builder_view_edit()}</button
	>
</div>

{#if view === 'preview'}
	<p class="caption preview-title">{m.builder_preview_title()}</p>
	<FormPreview travel={preview.travel} questions={preview.questions} />
{:else}
	{#snippet given(title: string, type: FieldType)}
		<!-- always part of the form (prefilled / optional), nothing to set up -->
		<li class="item given">
			<span class="given-icon"><Icon name="lock" size={16} /></span>
			<span>
				<span class="item-title">{title}</span>
				<span class="caption">{fieldTypeLabel(type)} · {m.builder_given()}</span>
			</span>
		</li>
	{/snippet}

	<ul class="items">
		{@render given(m.field_name(), 'short_text')}
		{@render given(m.field_email(), 'short_text')}

		<!-- travel: one switch; the details only when asked for -->
		<li class="item travel" class:open={open === 'travel'} class:off={!travelOn}>
			<div class="travel-head">
				<div>
					<p class="item-title">{m.builder_travel_title()}</p>
					<p class="muted small">
						{travelOn ? m.builder_travel_benefit() : m.builder_travel_off_hint()}
					</p>
				</div>
				<label class="switch-label">
					<input type="checkbox" class="switch" role="switch" bind:checked={travelOn} />
					<span class="visually-hidden">{m.builder_travel_toggle()}</span>
				</label>
			</div>
			{#if travelOn}
				<button
					type="button"
					class="btn-plain"
					aria-expanded={open === 'travel'}
					onclick={() => (open = open === 'travel' ? null : 'travel')}
					>{m.builder_customize()}</button
				>
				{#if open === 'travel'}
					<div class="editor">
						<label class="field">
							<span>{m.builder_travel_heading()}</span>
							<input id="label-{travel.key}" bind:value={travel.label} maxlength="200" />
						</label>
						<fieldset class="plain-set">
							<legend>{m.builder_travel_directions()}</legend>
							<div class="checks">
								<label class="check">
									<input
										type="checkbox"
										checked={travel.config.directions?.includes('to')}
										onchange={(e) => toggleDirection('to', e.currentTarget.checked)}
									/>
									{m.travel_to()}
								</label>
								<label class="check">
									<input
										type="checkbox"
										checked={travel.config.directions?.includes('from')}
										onchange={(e) => toggleDirection('from', e.currentTarget.checked)}
									/>
									{m.travel_from()}
								</label>
							</div>
						</fieldset>
						<label class="field">
							<span>{m.builder_guest_help()} <span class="optional">({m.optional()})</span></span>
							<input bind:value={travel.help} maxlength="500" />
						</label>
						<label class="check">
							<input type="checkbox" bind:checked={travel.required} />
							{m.builder_must_answer()}
						</label>
						<div class="editor-foot">
							<span></span>
							<button type="button" class="btn small" onclick={() => (open = null)}
								>{m.builder_done()}</button
							>
						</div>
					</div>
				{/if}
			{/if}
		</li>

		{#each questions as q, i (q.key)}
			<li class="item" class:open={open === q.key} class:problem={problems[q.key]}>
				<!-- the header toggles: click to open, click again to close -->
				<button
					type="button"
					class="q-row"
					aria-expanded={open === q.key}
					onclick={() => {
						if (open === q.key) {
							open = null;
						} else {
							open = q.key;
							focusLabel(q.key);
						}
					}}
				>
					<span class="row-text">
						<span class="item-title">{q.label || m.builder_new_question()}</span>
						<span class="muted small"
							>{fieldTypeLabel(q.type)}{q.required ? ` · ${m.builder_must_answer()}` : ''}</span
						>
						{#if problems[q.key] && open !== q.key}<span class="error small">{problems[q.key]}</span
							>{/if}
					</span>
					<span class="chevron"><Icon name="chevron-right" size={18} /></span>
				</button>
				{#if open === q.key}
					<div class="editor">
						<label class="field">
							<span>{m.builder_your_question()}</span>
							<input
								id="label-{q.key}"
								bind:value={q.label}
								maxlength="200"
								placeholder={m.builder_question_placeholder()}
								aria-invalid={problems[q.key] && !q.label.trim() ? 'true' : undefined}
							/>
						</label>
						{#if hasOptions(q.type)}
							<label class="field">
								<span>{m.builder_choices()}</span>
								<textarea
									bind:value={q.optionsText}
									rows="4"
									placeholder={m.builder_options_placeholder()}></textarea>
								<span class="hint-text">{m.builder_choices_hint()}</span>
							</label>
						{/if}
						{#if problems[q.key]}<p class="error small" role="alert">{problems[q.key]}</p>{/if}
						<label class="check">
							<input type="checkbox" bind:checked={q.required} />
							{m.builder_must_answer()}
						</label>
						{#if q.showHelp}
							<div class="removable">
								<label class="field">
									<span
										>{m.builder_guest_help()} <span class="optional">({m.optional()})</span></span
									>
									<input
										id="help-{q.key}"
										bind:value={q.help}
										maxlength="500"
										placeholder={m.builder_help_placeholder()}
									/>
								</label>
								<button
									type="button"
									class="btn-icon remove"
									onclick={() => removeHelp(q)}
									aria-label={m.builder_remove_help()}
									title={m.builder_remove_help()}><Icon name="close" size={18} /></button
								>
							</div>
						{/if}
						{#each q.links as link, li (link.key)}
							<div class="removable link-row">
								<div class="link-fields">
									<label class="field">
										<span>{m.builder_link_url()}</span>
										<!-- not type="url": that would refuse "example.org" (we add https:// ourselves) -->
										<input
											id="url-{link.key}"
											bind:value={link.url}
											inputmode="url"
											autocomplete="url"
											maxlength="500"
											placeholder="https://…"
											aria-invalid={problems[q.key] && badLink(link) ? 'true' : undefined}
										/>
									</label>
									<label class="field">
										<span
											>{m.builder_link_text()} <span class="optional">({m.optional()})</span></span
										>
										<input
											bind:value={link.text}
											maxlength="120"
											placeholder={m.builder_link_text_placeholder()}
										/>
									</label>
								</div>
								<button
									type="button"
									class="btn-icon remove"
									onclick={() => removeLink(q, li)}
									aria-label={m.builder_remove_link()}
									title={m.builder_remove_link()}><Icon name="close" size={18} /></button
								>
							</div>
						{/each}
						{#if !q.showHelp || q.links.length < MAX_LINKS}
							<div class="extras">
								{#if !q.showHelp}
									<button
										type="button"
										class="btn-plain"
										id="add-help-{q.key}"
										onclick={() => addHelp(q)}
										><Icon name="plus" size={16} stroke={2.2} />{m.builder_add_help()}</button
									>
								{/if}
								{#if q.links.length < MAX_LINKS}
									<button
										type="button"
										class="btn-plain"
										id="add-link-{q.key}"
										onclick={() => addLink(q)}
										><Icon name="plus" size={16} stroke={2.2} />{m.builder_add_link()}</button
									>
								{/if}
							</div>
						{/if}
						<div class="editor-foot">
							<span class="tools">
								<button
									type="button"
									class="btn-icon"
									onclick={() => move(i, -1)}
									disabled={i === 0}
									aria-label={m.builder_move_up()}
									title={m.builder_move_up()}><Icon name="arrow-up" size={18} /></button
								>
								<button
									type="button"
									class="btn-icon"
									onclick={() => move(i, 1)}
									disabled={i === questions.length - 1}
									aria-label={m.builder_move_down()}
									title={m.builder_move_down()}><Icon name="arrow-down" size={18} /></button
								>
								<button
									type="button"
									class="btn-plain danger"
									onclick={() => {
										questions.splice(i, 1);
										open = null;
									}}>{m.builder_delete_question()}</button
								>
							</span>
							<button type="button" class="btn small" onclick={() => (open = null)}
								>{m.builder_done()}</button
							>
						</div>
					</div>
				{/if}
			</li>
		{/each}

		{@render given(m.registration_comment(), 'long_text')}
	</ul>

	{#if questions.length + 1 < MAX_FIELDS}
		<details class="add plain" bind:open={adding}>
			<summary><Icon name="plus" size={18} stroke={2.2} />{m.builder_add()}</summary>
			<p class="add-title">{m.builder_add_title()}</p>
			<ul class="types">
				{#each QUESTION_TYPES as type (type)}
					<li>
						<button type="button" class="type" onclick={() => add(type)}>
							<span class="type-icon"><Icon name={fieldTypeIcon(type)} size={20} /></span>
							<span class="type-text">
								<span class="type-name">{fieldTypeLabel(type)}</span>
								<span class="caption">{EXAMPLES[type as Exclude<FieldType, 'travel'>]()}</span>
							</span>
						</button>
					</li>
				{/each}
			</ul>
		</details>
	{/if}
{/if}

{#if finishLabel}
	<!-- creating an event: just one clear way forward -->
	<div class="finish">
		<button class="btn btn-primary btn-go" disabled={saving} onclick={check}
			>{finishLabel}<Icon name="arrow-right" size={18} /></button
		>
	</div>
{:else}
	<div class="save-bar" class:dirty>
		<span class="small" role="status"
			>{#if dirty}<span class="dot" aria-hidden="true"></span>{m.builder_unsaved()}{:else}<Icon
					name="check"
					size={16}
				/>{m.builder_all_saved()}{/if}</span
		>
		<button class="btn btn-primary" disabled={!dirty || saving} onclick={check}>{m.save()}</button>
	</div>
{/if}

<style>
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: var(--space-3);
		margin-bottom: var(--space-4);
	}

	/* name and e-mail: always there, nothing to set up – quiet, with a lock */
	.given {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding-block: var(--space-3);
	}

	.given > span:last-child {
		display: flex;
		flex-direction: column;
	}

	.given .item-title {
		font-weight: 500;
		color: var(--text-muted);
	}

	.given-icon {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: var(--radius-sm);
		background: var(--surface-2);
		color: var(--text-muted);
	}

	.preview-title {
		margin: 0 0 var(--space-2);
	}

	/* a calm list: rows separated by a hairline, no boxes */
	.items {
		list-style: none;
		margin: 0;
		padding: 0;
		border-top: 1px solid var(--separator);
	}

	.item {
		border-bottom: 1px solid var(--separator);
	}

	/* only what is being edited gets weight */
	.item.open {
		margin: var(--space-2) calc(-1 * var(--space-3));
		padding: var(--space-1) var(--space-3);
		border: 0;
		border-radius: var(--radius);
		background: var(--surface);
		box-shadow: var(--shadow-2);
	}

	.item-title {
		margin: 0;
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.travel {
		padding-block: var(--space-3);
	}

	.travel-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-4);
	}

	.travel-head p {
		margin: 0;
	}

	.travel-head .muted {
		margin-top: var(--space-1);
		max-width: 34rem;
	}

	.travel.off .item-title {
		color: var(--text-muted);
	}

	.q-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		width: 100%;
		min-height: var(--touch);
		padding: var(--space-3) 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.row-text {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		min-width: 0;
	}

	.q-row[aria-expanded='true'] .chevron {
		transform: rotate(90deg);
	}

	.q-row:hover .chevron {
		color: var(--text);
	}

	.item.problem:not(.open) .item-title {
		color: var(--danger);
	}

	.editor {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding-block: var(--space-3);
	}

	.editor > p {
		margin: 0;
	}

	.editor-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		flex-wrap: wrap;
	}

	.tools {
		display: flex;
		align-items: center;
		gap: var(--space-1);
	}

	.plain-set {
		margin: 0;
		padding: 0;
		border: 0;
	}

	.plain-set legend {
		padding: 0;
		margin-bottom: var(--space-1);
		font-weight: 500;
	}

	.checks {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-4);
	}

	/* optional extras of a question: clearly buttons, but quieter than the main actions */
	.extras {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	/* a field (or pair of fields) with its remove button at the end */
	.removable {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: var(--space-2);
		align-items: end;
	}

	/* address and text of one link belong together – visible also when stacked on phones */
	.link-row {
		padding: var(--space-3);
		border: 1px solid var(--border);
		border-radius: var(--radius);
	}

	.link-fields {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
		gap: var(--space-3);
	}

	/* adding a question: a gentle menu, no toolbox */
	.add {
		margin-top: var(--space-3);
	}

	.add[open] summary {
		color: var(--text-muted);
	}

	.add-title {
		margin: var(--space-2) 0;
		font-weight: 600;
	}

	/* one tile per question type: icon, name and an example – clearly something to tap */
	.types {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: var(--space-2);
	}

	.types li {
		display: flex;
	}

	.type {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		width: 100%;
		min-height: var(--touch);
		padding: var(--space-3);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.type:hover,
	.type:focus-visible {
		border-color: var(--accent);
		background: var(--accent-soft);
	}

	.type:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 0;
	}

	.type-icon {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: var(--radius-sm);
		background: var(--accent-soft);
		color: var(--accent);
	}

	.type-text {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
	}

	.type-name {
		font-weight: 600;
	}

	.finish {
		margin-top: var(--space-6);
	}

	.chevron {
		display: inline-flex;
		color: var(--text-muted);
		transition: transform var(--dur) var(--ease);
	}

	.btn-icon:disabled {
		opacity: 0.35;
		cursor: default;
	}

	.btn-plain.danger {
		margin-left: var(--space-2);
	}

	.switch-label {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		cursor: pointer;
	}

	.add summary {
		display: inline-flex;
		color: var(--accent);
		font-weight: 600;
	}

	.btn-go {
		min-width: 9rem;
	}

	/* quiet while everything is saved; raised and sticky as soon as something changed */
	.save-bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--space-3);
		margin-top: var(--space-6);
		padding: var(--space-2) 0;
		color: var(--text-muted);
	}

	.save-bar > span {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}

	.save-bar.dirty {
		position: sticky;
		bottom: var(--space-3);
		z-index: 5;
		padding: var(--space-3) var(--space-4);
		border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--border));
		border-radius: var(--radius-lg);
		background: var(--surface);
		box-shadow: var(--shadow-3);
		color: var(--text);
		animation: fade-up 0.25s var(--ease);
	}

	.dot {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: var(--highlight);
	}

	/* Always the same position: if the bar moved when a field loses focus,
	   a tap on "Save" could land next to the button. */
	@media (max-width: 40rem) {
		.save-bar.dirty {
			bottom: calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px) + var(--space-2));
		}
	}
</style>
