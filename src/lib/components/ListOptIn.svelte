<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { AttendeeVisibility } from '#lib/attendee-visibility.js';

	/** „Mich in der Liste ‚Wer kommt?‘ zeigen“ – only where the event has the list (konzept 4.9). */
	let {
		visibility,
		checked = true,
		answer = 'yes'
	}: {
		visibility: AttendeeVisibility;
		checked?: boolean;
		/** what is shown: coming, still deciding or not coming – the wording follows */
		answer?: 'yes' | 'maybe' | 'no';
	} = $props();

	const text = $derived(
		answer === 'no'
			? m.attendees_show_me_no()
			: answer === 'maybe'
				? m.attendees_show_me_maybe()
				: m.attendees_show_me()
	);
	const who = $derived(
		visibility === 'public' ? m.attendees_who_public() : m.attendees_who_participants()
	);

	// bind:checked keeps a click made before hydration
	// svelte-ignore state_referenced_locally
	let on = $state(checked);
</script>

{#if visibility !== 'off'}
	<input type="hidden" name="showInListAsked" value="1" />
	<label class="check">
		<input type="checkbox" name="showInList" bind:checked={on} />
		<span>{text}</span>
		<span class="hint-text"
			>{answer === 'no' ? m.attendees_only_name() : m.attendees_name_and_days()} – {who}</span
		>
	</label>
{/if}
