<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import { toast } from '#lib/toast.svelte.js';
	import Icon from './Icon.svelte';

	/** The public link – copy, share (native share sheet on phones), QR code for print. */
	let { url, slug, title, qr }: { url: string; slug: string; title: string; qr: string } = $props();

	let copied = $state(false);
	let showQr = $state(false);

	async function copy() {
		try {
			await navigator.clipboard.writeText(url);
			copied = true;
			toast.show(m.copied());
			setTimeout(() => (copied = false), 2000);
		} catch {
			/* clipboard not available – the link is selectable anyway */
		}
	}

	async function share() {
		if (navigator.share) {
			await navigator.share({ title, url }).catch(() => {});
		} else {
			await copy();
		}
	}
</script>

<div class="share stack">
	<div class="link-row">
		<Icon name="link" size={18} />
		<input
			readonly
			value={url}
			aria-label={m.event_public_link()}
			onfocus={(e) => e.currentTarget.select()}
		/>
		<button type="button" class="btn small" onclick={copy}
			><Icon name={copied ? 'check' : 'copy'} size={16} />{copied ? m.copied() : m.copy()}</button
		>
	</div>
	<div class="actions">
		<button type="button" class="btn btn-primary" onclick={share}
			><Icon name="share" size={18} />{m.share_invite()}</button
		>
		<button type="button" class="btn" aria-expanded={showQr} onclick={() => (showQr = !showQr)}
			><Icon name="qr" size={18} />{m.event_qr()}</button
		>
		<a class="btn-plain" href={resolve('/e/[slug]', { slug })}
			><Icon name="eye" size={18} />{m.event_view_public()}</a
		>
	</div>
	{#if showQr}
		<div class="qr appear">
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- generated server-side from our own URL -->
			{@html qr}
		</div>
	{/if}
</div>

<style>
	.link-row {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--surface);
	}

	.link-row > :global(svg) {
		color: var(--text-muted);
	}

	.link-row input {
		flex: 1;
		min-width: 0;
		min-height: 2.25rem;
		padding: 0;
		border: 0;
		background: none;
		font-family: ui-monospace, monospace;
		font-size: var(--fs-caption);
		box-shadow: none;
	}

	.qr {
		max-width: 14rem;
		padding: var(--space-3);
		background: #fff;
		border-radius: var(--radius);
		box-shadow: var(--shadow-1);
	}

	.qr :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}
</style>
