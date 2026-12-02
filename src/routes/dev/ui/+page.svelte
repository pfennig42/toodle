<script lang="ts">
	import Avatar from '#lib/components/Avatar.svelte';
	import Icon, { ICONS, type IconName } from '#lib/components/Icon.svelte';
	import { toast } from '#lib/toast.svelte.js';

	/*
	 * Every shared pattern on one page (development only). New UI starts here: if something
	 * isn't in this page, it probably should be built from what is – or added here first.
	 */
	const icons = Object.keys(ICONS) as IconName[];
	let segment = $state('a');
	let on = $state(true);
</script>

<svelte:head><title>UI · toodle</title></svelte:head>

<div class="stack-lg wide">
	<header class="page-head">
		<h1>UI patterns</h1>
		<button class="btn btn-primary" onclick={() => toast.show('Gespeichert')}
			><Icon name="plus" size={18} />Primary</button
		>
	</header>

	<section class="section">
		<h2 class="section-head">Type</h2>
		<div class="card stack-sm">
			<p style="font-size: var(--fs-display); font-weight: 700; margin: 0">Display</p>
			<p style="font-size: var(--fs-title); font-weight: 700; margin: 0">Title</p>
			<p style="font-size: var(--fs-headline); font-weight: 600; margin: 0">Headline</p>
			<p style="font-size: var(--fs-subhead); margin: 0">Subhead</p>
			<p style="margin: 0">Body – the default size for everything you read.</p>
			<p style="font-size: var(--fs-callout); margin: 0">Callout</p>
			<p class="caption">Caption – meta information, hints</p>
		</div>
	</section>

	<section class="section">
		<h2 class="section-head">Buttons</h2>
		<p class="section-desc">At most one primary per screen.</p>
		<div class="card cluster">
			<button class="btn btn-primary">Primary</button>
			<button class="btn">Secondary</button>
			<button class="btn btn-danger">Delete</button>
			<button class="btn-plain"><Icon name="plus" size={16} />Plain</button>
			<button class="btn small"><Icon name="copy" size={16} />Small</button>
			<button class="btn-icon" aria-label="Edit"><Icon name="edit" size={18} /></button>
			<button class="btn" disabled>Disabled</button>
		</div>
	</section>

	<section class="section">
		<h2 class="section-head">Badges & status</h2>
		<div class="card stack-sm">
			<p class="cluster">
				<span class="badge">Neutral</span>
				<span class="badge badge-accent">Open</span>
				<span class="badge badge-highlight">Draft</span>
				<span class="badge badge-danger">Closed</span>
			</p>
			<p class="status"><Icon name="check-circle" size={20} />Du bist dabei!</p>
			<p class="status status-highlight"><Icon name="hourglass" size={20} />Warteliste</p>
			<p class="status status-muted"><Icon name="x-circle" size={20} />Du hast abgesagt</p>
		</div>
	</section>

	<section class="section">
		<h2 class="section-head">Callouts</h2>
		<div class="stack-sm">
			<p class="callout">Accent – good news, next steps</p>
			<p class="callout callout-neutral">Neutral – information</p>
			<p class="callout callout-highlight">Highlight – needs attention</p>
			<p class="callout callout-danger">Danger – something went wrong</p>
		</div>
	</section>

	<section class="section">
		<h2 class="section-head">Controls</h2>
		<div class="card stack">
			<div class="segmented" role="group" aria-label="Segmented">
				{#each ['a', 'b', 'c'] as s (s)}
					<button type="button" aria-pressed={segment === s} onclick={() => (segment = s)}
						>Option {s.toUpperCase()}</button
					>
				{/each}
			</div>
			<label class="field">
				<span>Text field <span class="optional">(optional)</span></span>
				<input placeholder="Placeholder" />
				<span class="hint-text">A hint below the field</span>
			</label>
			<label class="check">
				<input type="checkbox" checked />
				<span>Checkbox</span>
				<small class="hint-text">With a line of explanation</small>
			</label>
			<label class="cluster">
				<input type="checkbox" class="switch" role="switch" bind:checked={on} />
				<span>Switch</span>
			</label>
			<div class="choices">
				<label class="choice">
					<input type="radio" name="c" checked />
					<span><strong>Choice card</strong><small>Explains what happens</small></span>
				</label>
				<label class="choice">
					<input type="radio" name="c" />
					<span><strong>Another choice</strong><small>Only one can be picked</small></span>
				</label>
			</div>
			<details>
				<summary>Disclosure</summary>
				<p>Folded-away content.</p>
			</details>
		</div>
	</section>

	<section class="section">
		<h2 class="section-head">Lists</h2>
		<div class="card">
			<ul class="list">
				{#each ['Anna Berg', 'Jonas Weber', 'Mia Schmitt'] as name (name)}
					<li>
						<Avatar {name} />
						<span class="row-main">{name}</span>
						<Icon name="chevron-right" size={18} />
					</li>
				{/each}
			</ul>
		</div>
		<div class="card">
			<ul class="tally">
				<li><span>Auto</span><span class="n">12</span></li>
				<li><span>Öffentlich</span><span class="n">4</span></li>
			</ul>
		</div>
	</section>

	<section class="section">
		<h2 class="section-head">Empty state</h2>
		<div class="card empty">
			<Icon name="calendar" size={36} />
			<p class="empty-title">Noch nichts hier</p>
			<p>One sentence that says what will show up here.</p>
			<button class="btn">Action</button>
		</div>
	</section>

	<section class="section">
		<h2 class="section-head">Icons</h2>
		<div class="card icons">
			{#each icons as name (name)}
				<span class="icon-cell"><Icon {name} /><span class="caption">{name}</span></span>
			{/each}
		</div>
	</section>

	<section class="section">
		<h2 class="section-head">Danger zone</h2>
		<div class="card danger-zone stack-sm">
			<p>Irreversible things live at the very bottom, in a card like this.</p>
			<button class="btn btn-danger align-start"><Icon name="trash" size={18} />Delete</button>
		</div>
	</section>
</div>

<style>
	.cluster {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2) var(--space-3);
		margin: 0;
	}

	.icons {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
		gap: var(--space-3);
	}

	.icon-cell {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-1);
		text-align: center;
		overflow-wrap: anywhere;
	}
</style>
