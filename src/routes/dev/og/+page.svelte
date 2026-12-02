<script lang="ts">
	import { asset } from '$app/paths';
	import LandingScene from '#lib/components/LandingScene.svelte';

	/*
	 * Source of static/og.png, the picture shown with shared links (development only).
	 * Re-create it with a 1200×630 screenshot of .og about 7 s after load (all picked up).
	 */
</script>

<div class="og">
	<div class="brand">
		<img src={asset('icons/favicon.svg')} alt="" width="88" height="88" />
		<span>toodle<span class="dot">.</span><span class="tld">lu</span></span>
	</div>
	<div class="map">
		<LandingScene label="" legend={{ driver: '', seeker: '', event: '' }} />
	</div>
</div>

<style>
	.og {
		position: fixed;
		inset: 0 auto auto 0;
		z-index: 100;
		display: grid;
		grid-template-columns: 330px 1fr;
		align-items: center;
		gap: 40px;
		width: 1200px;
		height: 630px;
		padding: 0 60px;
		background: var(--bg);
	}

	.brand {
		display: flex;
		flex-direction: column;
		gap: 24px;
		font-size: 76px;
		font-weight: 700;
		letter-spacing: -0.03em;
		color: var(--text);
	}

	.dot {
		color: var(--highlight);
	}

	.tld {
		font-weight: 400;
	}

	.map :global(.legend) {
		display: none;
	}
</style>
