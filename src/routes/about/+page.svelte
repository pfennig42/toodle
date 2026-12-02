<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { landing } from '#lib/landing.js';
	import Icon from '#lib/components/Icon.svelte';

	/** Who builds toodle and why – the start page only describes what it does. */
	const t = $derived(landing(getLocale()).about);
</script>

<svelte:head><title>{m.footer_about()} · {m.app_name()}</title></svelte:head>

<div class="about">
	<section>
		<h1>{t.title}</h1>
		<p>{t.intro}</p>
		<p>
			{t.article.before}<a href="https://blog.pfennig.tech/toodle.html" rel="noopener"
				>{t.article.link}</a
			>{t.article.after}
		</p>
		<p>{t.feedback}</p>
		<p class="muted small">
			<a href="https://pfennig.tech" rel="noopener">pfennig.tech</a>
			·
			<a href="https://chaos.social/@pfennig" rel="me noopener">@pfennig@chaos.social</a>
		</p>
	</section>

	<section>
		<h2>{t.features.title}</h2>
		<div class="groups">
			{#each t.features.groups as group, i (i)}
				<div class="card group">
					<h3>{group.title}</h3>
					<ul class="ticks">
						{#each group.items as item, j (j)}
							<li><Icon name="check" size={16} stroke={2.4} />{item}</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	</section>

	<section>
		<h2>{t.fit.title}</h2>
		<p>{t.fit.text}</p>
		<ul class="ticks">
			{#each t.fit.items as item, i (i)}
				<li><Icon name="check" size={16} stroke={2.4} />{item}</li>
			{/each}
		</ul>
		<p class="after">{t.fit.after}</p>
	</section>

	<section>
		<h2>{t.privacy.title}</h2>
		<ul class="ticks">
			{#each t.privacy.items as item, i (i)}
				<li><Icon name="eye" size={16} />{item}</li>
			{/each}
		</ul>
	</section>

	<section>
		<h2>{t.costs.title}</h2>
		<p>
			{t.costs.before}<a href="https://pfennig.tech" rel="noopener">pfennig</a>{t.costs.after}
		</p>
		<p>
			{t.costs.coffee}
			<a href="https://buymeacoffee.com/pfennig42" rel="noopener">buymeacoffee.com/pfennig42</a>
		</p>
	</section>

	<section>
		<h2>{t.faq.title}</h2>
		<dl class="faq">
			{#each t.faq.items as item, i (i)}
				<div>
					<dt>{item.q}</dt>
					<dd>{item.a}</dd>
				</div>
			{/each}
		</dl>
	</section>
</div>

<style>
	.about {
		display: flex;
		flex-direction: column;
		gap: var(--space-8);
		max-width: 38rem;
		margin-inline: auto;
		padding-top: var(--space-4);
	}

	h1 {
		margin: 0 0 var(--space-4);
		font-size: var(--fs-display);
		line-height: 1.15;
		letter-spacing: -0.02em;
	}

	h2 {
		margin: 0 0 var(--space-3);
		font-size: var(--fs-headline);
	}

	p {
		margin: 0 0 var(--space-3);
		line-height: 1.6;
	}

	section > :last-child {
		margin-bottom: 0;
	}

	h3 {
		margin: 0 0 var(--space-2);
		font-size: var(--fs-body);
	}

	.groups {
		display: grid;
		gap: var(--space-3);
	}

	.ticks {
		display: grid;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
		line-height: 1.5;
	}

	.ticks li {
		display: flex;
		align-items: flex-start;
		gap: var(--space-2);
	}

	.ticks li > :global(svg) {
		margin-top: 0.2rem;
		color: var(--accent);
	}

	.after {
		margin-top: var(--space-3);
		color: var(--text-muted);
	}

	.faq {
		margin: 0;
		display: grid;
		gap: var(--space-4);
	}

	.faq dt {
		font-weight: 600;
		font-size: var(--fs-subhead);
		margin-bottom: var(--space-1);
	}

	.faq dd {
		margin: 0;
		line-height: 1.6;
	}
</style>
