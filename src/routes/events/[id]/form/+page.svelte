<script lang="ts">
	import { toast } from '#lib/toast.svelte.js';
	import { enhance } from '$app/forms';
	import { m } from '#lib/paraglide/messages.js';
	import FormBuilder from '#lib/components/FormBuilder.svelte';
	import { builderErrorText } from '#lib/builder-errors.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let saving = $state(false);

	$effect(() => {
		if (form && 'saved' in form) toast.show(m.saved());
	});

	const errorText = $derived(builderErrorText(form && 'error' in form ? form.error : null));
</script>

<form
	method="post"
	novalidate
	use:enhance={() => {
		saving = true;
		return async ({ update }) => {
			// Reloads the fields (now with ids); the builder is re-created below.
			await update({ reset: false });
			saving = false;
		};
	}}
>
	{#if errorText}<p class="notice callout-danger error-box" role="alert">{errorText}</p>{/if}
	{#key data.fields}
		<FormBuilder initial={data.fields} {saving} />
	{/key}
</form>

<style>
	.error-box {
		margin-bottom: var(--space-3);
	}
</style>
