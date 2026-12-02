<script lang="ts">
	import { hue, initials } from '#lib/avatar.js';

	let { name, size = 36 }: { name: string | null | undefined; size?: number } = $props();
</script>

<span
	class="avatar"
	style:--hue={hue(name)}
	style:width="{size}px"
	style:height="{size}px"
	style:font-size="{Math.round(size * 0.38)}px"
	aria-hidden="true">{initials(name)}</span
>
