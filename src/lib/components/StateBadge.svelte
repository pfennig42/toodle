<script lang="ts">
	import { stateLabel, type RegistrationState } from '#lib/event-status.js';

	let { state }: { state: RegistrationState } = $props();
	const tone: Partial<Record<RegistrationState, string>> = {
		open: 'badge-accent',
		draft: 'badge-highlight'
	};
</script>

<span class="badge {tone[state] ?? ''}">{stateLabel(state)}</span>
