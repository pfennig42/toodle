<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { landing } from '#lib/landing.js';
	import LandingScene from './LandingScene.svelte';
	import SocialMeta from './SocialMeta.svelte';

	/**
	 * The start page when logged out: who made it and why, a picture of the idea, the example,
	 * and plainly what happens to data. No marketing devices; details on /about.
	 */
	const t = $derived(landing(getLocale()).home);
</script>

<SocialMeta title="toodle · {t.intro.title}" description={m.og_description()} />

<div class="landing">
	<section class="intro">
		<h1>{t.intro.title}</h1>
		<p>{t.intro.text}</p>
		<p class="signature">{t.intro.signature}</p>
		<p class="actions">
			<a class="btn btn-primary" href={resolve('/events/new')}>{t.intro.cta}</a>
			<a class="btn" href={resolve('/demo')}>{t.intro.demo}</a>
		</p>
	</section>

	<LandingScene
		label={t.scene.label}
		legend={{ driver: t.scene.driver, seeker: t.scene.seeker, event: t.scene.event }}
	/>

	<section>
		<h2>{t.steps.title}</h2>
		<ol class="steps">
			{#each t.steps.items as step, i (i)}
				<li>{step}</li>
			{/each}
		</ol>
	</section>

	<section>
		<h2>{t.data.title}</h2>
		<ul class="dashes">
			{#each t.data.items as item, i (i)}
				<li>{item}</li>
			{/each}
		</ul>
	</section>

	<section>
		<h2>{t.matching.title}</h2>
		<ul class="dashes">
			{#each t.matching.items as item, i (i)}
				<li>{item}</li>
			{/each}
		</ul>
	</section>

	<p><a href={resolve('/about')}>{t.more}</a></p>
</div>

<style>
	.landing {
		display: flex;
		flex-direction: column;
		gap: var(--space-8);
		max-width: 38rem;
		margin-inline: auto;
		padding-top: var(--space-4);
		line-height: 1.6;
	}

	section > :global(*) {
		margin-block: 0;
	}

	section {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	h1 {
		font-size: var(--fs-title);
		line-height: 1.2;
	}

	h2 {
		font-size: var(--fs-headline);
	}

	.signature {
		color: var(--text-muted);
	}

	.signature::before {
		content: '— ';
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2) var(--space-3);
		margin-top: var(--space-2) !important;
	}

	.steps {
		display: grid;
		gap: var(--space-2);
		padding-left: 1.5rem;
	}

	.steps li::marker {
		font-variant-numeric: tabular-nums;
		color: var(--text-muted);
	}

	.dashes {
		display: grid;
		gap: var(--space-2);
		padding: 0;
		list-style: none;
	}

	.dashes li {
		position: relative;
		padding-left: 1.25rem;
	}

	.dashes li::before {
		content: '–';
		position: absolute;
		left: 0;
		color: var(--text-muted);
	}
</style>
