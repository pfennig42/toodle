<script lang="ts">
	import { toast } from '#lib/toast.svelte.js';
	import { enhance } from '$app/forms';
	import { m } from '#lib/paraglide/messages.js';
	import EventDetailsForm from '#lib/components/EventDetailsForm.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	// „Gespeichert“ down at the bottom, like everywhere
	$effect(() => {
		if (form?.saved) toast.show(form.notified ? `${m.saved()} ${m.details_notified()}` : m.saved());
	});
</script>

{#if data.copied}
	<p class="notice copied" role="status">{m.event_copied_notice()}</p>
{/if}

<form
	method="post"
	class="card"
	use:enhance={() =>
		async ({ update }) =>
			update({ reset: false })}
>
	{#key data.values}
		<EventDetailsForm
			values={form?.values ?? data.values}
			errors={form?.errors ?? []}
			submitLabel={m.save()}
			savedVisibility={data.savedVisibility}
			savedAttendees={data.savedAttendees}
			registrations={data.registrations}
			offerNotify={data.event.status === 'published' && data.registrations > 0}
		/>
	{/key}
</form>

<style>
	.copied {
		margin-bottom: var(--space-4);
	}
</style>
