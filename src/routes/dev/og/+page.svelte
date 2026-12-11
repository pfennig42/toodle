<script lang="ts">
	import { asset } from '$app/paths';

	/*
	 * Source of static/og.png, the picture shown with shared links (development only): the logo
	 * and the name, in the middle – messengers that crop it to a square still show both.
	 * Re-create it with a 1200×630 screenshot of .og in the light theme.
	 */
</script>

<div class="og">
	<img src={asset('icons/favicon.svg')} alt="" width="240" height="240" />
	<span class="name">toodle<span class="dot">.</span><span class="tld">lu</span></span>
</div>

<style>
	.og {
		position: fixed;
		inset: 0 auto auto 0;
		z-index: 100;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 28px;
		width: 1200px;
		height: 630px;
		background: var(--bg);
	}

	.name {
		font-size: 84px;
		font-weight: 700;
		line-height: 1;
		letter-spacing: -0.03em;
		color: var(--text);
	}

	.dot {
		color: var(--highlight);
	}

	.tld {
		font-weight: 400;
	}
</style>
