<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '#lib/components/Icon.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<section class="sheet">
	{#if data.title && !form?.invalid}
		<span class="sheet-icon"><Icon name="users" size={26} /></span>
		<h1>{m.invite_title()}</h1>
		<p>{m.invite_text({ title: data.title })}</p>
		<form method="post">
			<button class="btn btn-primary">{m.invite_accept()}</button>
		</form>
	{:else}
		<span class="sheet-icon highlight"><Icon name="link" size={26} /></span>
		<h1>{m.invite_invalid_title()}</h1>
		<p class="muted">{m.invite_invalid_text()}</p>
		<a class="btn" href={resolve('/')}>{m.error_back_home()}</a>
	{/if}
</section>
