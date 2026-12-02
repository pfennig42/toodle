<script lang="ts">
	import { onMount } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';

	type InstallPrompt = Event & { prompt: () => Promise<void> };

	let promptEvent = $state<InstallPrompt | null>(null);
	let installed = $state(false);
	let ios = $state(false);

	onMount(() => {
		installed =
			window.matchMedia('(display-mode: standalone)').matches ||
			(navigator as Navigator & { standalone?: boolean }).standalone === true;
		// Safari on iPhone/iPad has no install prompt – people use "Add to Home Screen".
		ios =
			/iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);

		const onPrompt = (e: Event) => {
			e.preventDefault();
			promptEvent = e as InstallPrompt;
		};
		const onInstalled = () => {
			installed = true;
			promptEvent = null;
		};
		window.addEventListener('beforeinstallprompt', onPrompt);
		window.addEventListener('appinstalled', onInstalled);
		return () => {
			window.removeEventListener('beforeinstallprompt', onPrompt);
			window.removeEventListener('appinstalled', onInstalled);
		};
	});

	async function install() {
		if (!promptEvent) return;
		await promptEvent.prompt();
		promptEvent = null;
	}
</script>

{#if !installed && (promptEvent || ios)}
	<div class="install">
		<span class="text">
			<span>{m.install_title()}</span>
			<span class="caption">{promptEvent ? m.install_hint() : m.install_ios()}</span>
		</span>
		{#if promptEvent}
			<button type="button" class="btn small" onclick={install}>{m.install_button()}</button>
		{/if}
	</div>
{/if}

<style>
	.install {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		padding-top: var(--space-3);
		border-top: 1px solid var(--separator);
	}

	.text {
		display: flex;
		flex-direction: column;
		flex: 1 1 14rem;
	}
</style>
