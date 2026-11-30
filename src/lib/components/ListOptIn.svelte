<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { AttendeeVisibility } from '#lib/attendee-visibility.js';

	/** „Mich in der Liste ‚Wer kommt?‘ zeigen“ – only where the event has the list (konzept 4.9). */
	let { visibility, checked = true }: { visibility: AttendeeVisibility; checked?: boolean } =
		$props();

	// bind:checked keeps a click made before hydration
	// svelte-ignore state_referenced_locally
	let on = $state(checked);
</script>

{#if visibility !== 'off'}
	<input type="hidden" name="showInListAsked" value="1" />
	<label class="opt-in">
		<input type="checkbox" name="showInList" bind:checked={on} />
		<span>
			{m.attendees_show_me()}
			<span class="muted small"
				>{visibility === 'public'
					? m.attendees_show_me_public()
					: m.attendees_show_me_participants()}</span
			>
		</span>
	</label>
{/if}

<style>
	.opt-in {
		display: flex;
		gap: var(--space-2);
		align-items: flex-start;
		cursor: pointer;
	}

	.opt-in input {
		margin-top: 0.25rem;
		width: 1.1rem;
		height: 1.1rem;
		flex: none;
	}

	.opt-in span {
		display: grid;
		gap: 0.1rem;
	}
</style>
