<script lang="ts">
	/**
	 * The idea of toodle in one picture: people from different places, a star for the event.
	 * Two cars set off and pick up who is on their way. Plain SVG; the cars move with SMIL
	 * (exact on a path in every browser), everything else with CSS on the same 10 s loop.
	 * With reduced motion it is a still picture of the end state.
	 */
	let {
		label,
		legend
	}: {
		/** what happens, for screen readers */
		label: string;
		legend: { driver: string; seeker: string; event: string };
	} = $props();

	const STAR = { x: 332, y: 124 };
	// route points: start, pick-ups …, event. Fractions along the way were measured for the timing.
	const routeA = 'M40 64 L122 92 L206 98 L332 124';
	const routeB = 'M64 206 L176 172 L332 124';

	type Person = { x: number; y: number; name: string; hue: number; pick?: 1 | 2 | 3 };
	const drivers: Person[] = [
		{ x: 40, y: 64, name: 'J', hue: 150 },
		{ x: 64, y: 206, name: 'S', hue: 30 }
	];
	const seekers: Person[] = [
		{ x: 122, y: 92, name: 'L', hue: 270, pick: 1 },
		{ x: 206, y: 98, name: 'M', hue: 330, pick: 2 },
		{ x: 176, y: 172, name: 'I', hue: 200, pick: 3 }
	];
	// others: on the bus, or not decided yet – they are part of the event too
	const others: Person[] = [
		{ x: 252, y: 40, name: 'N', hue: 90 },
		{ x: 262, y: 208, name: 'B', hue: 0 }
	];
	const all = [...drivers, ...seekers, ...others];

	const carPath =
		'M5 16H3.5a.5.5 0 0 1-.5-.5V12l2.2-4.4a1 1 0 0 1 .9-.6h11.8a1 1 0 0 1 .9.6L21 12v3.5a.5.5 0 0 1-.5.5H19M9 16h6M3 12h18M7 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z';
</script>

<figure class="scene">
	<svg viewBox="0 0 380 240" role="img" aria-label={label}>
		<!-- a few roads, nothing more: it's a diagram, not a map -->
		<g class="land" aria-hidden="true">
			<path class="road" d="M0 40 C 80 50, 160 70, 230 80 S 330 110, 390 120" />
			<path class="road" d="M30 240 C 70 200, 150 190, 220 160 S 320 130, 390 150" />
		</g>

		<!-- the routes, drawn while the cars drive -->
		<path class="route route-a" d={routeA} pathLength="1" />
		<path class="route route-b" d={routeB} pathLength="1" />

		<!-- the event -->
		<g class="event" transform="translate({STAR.x} {STAR.y})">
			<circle class="halo" r="22" />
			<circle class="pin" r="15" />
			<path
				class="star"
				d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"
				transform="translate(-8.4 -8.2) scale(0.7)"
			/>
		</g>

		<!-- people -->
		{#each all as p, i (i)}
			{@const kind = drivers.includes(p) ? 'driver' : seekers.includes(p) ? 'seeker' : 'other'}
			<g class="person-pos" transform="translate({p.x} {p.y})">
				<g class="person {kind}" style="--i: {i}" data-pick={p.pick}>
					<circle r="11" />
					<text dy="0.35em">{p.name}</text>
				</g>
			</g>
		{/each}

		<!-- the cars -->
		{#each [{ path: routeA, cls: 'car-a', times: '0;0.12;0.45;1' }, { path: routeB, cls: 'car-b', times: '0;0.3;0.58;1' }] as car (car.cls)}
			<g class="car {car.cls}">
				<circle r="12" />
				<path d={carPath} transform="translate(-7.2 -7.6) scale(0.6)" />
				<animateMotion
					dur="10s"
					repeatCount="indefinite"
					path={car.path}
					keyPoints="0;0;1;1"
					keyTimes={car.times}
					calcMode="linear"
				/>
			</g>
		{/each}
	</svg>

	<figcaption class="legend">
		<span><span class="key key-driver"></span>{legend.driver}</span>
		<span><span class="key key-seeker"></span>{legend.seeker}</span>
		<span><span class="key key-event"></span>{legend.event}</span>
	</figcaption>
</figure>

<style>
	.scene {
		margin: 0;
		padding: var(--space-3) var(--space-3) var(--space-4);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}

	@media (max-width: 30rem) {
		.scene {
			margin-inline: calc(-1 * var(--space-2));
			padding: var(--space-2) var(--space-1) var(--space-3);
		}
	}

	svg {
		display: block;
		width: 100%;
		height: auto;
		overflow: hidden;
		border-radius: var(--radius);
	}

	/* ----------------------------------------------------------- land */

	.road {
		fill: none;
		stroke: color-mix(in srgb, var(--text-muted) 22%, transparent);
		stroke-width: 3;
		stroke-linecap: round;
	}

	/* ----------------------------------------------------------- routes */
	.route {
		fill: none;
		stroke: var(--accent);
		stroke-width: 3.5;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
	}

	.route-a {
		animation: draw-a 10s linear infinite;
	}

	.route-b {
		animation: draw-b 10s linear infinite;
	}

	@keyframes draw-a {
		0%,
		12% {
			stroke-dashoffset: 1;
			opacity: 1;
		}
		45%,
		86% {
			stroke-dashoffset: 0;
			opacity: 1;
		}
		95%,
		100% {
			stroke-dashoffset: 0;
			opacity: 0;
		}
	}

	@keyframes draw-b {
		0%,
		30% {
			stroke-dashoffset: 1;
			opacity: 1;
		}
		58%,
		86% {
			stroke-dashoffset: 0;
			opacity: 1;
		}
		95%,
		100% {
			stroke-dashoffset: 0;
			opacity: 0;
		}
	}

	/* ----------------------------------------------------------- event */
	.pin {
		fill: var(--highlight);
	}

	.star {
		fill: #fff;
	}

	.halo {
		fill: var(--highlight);
		opacity: 0;
		transform-box: fill-box;
		transform-origin: center;
		animation: arrive 10s var(--ease) infinite;
	}

	/* a soft pulse each time a car arrives */
	@keyframes arrive {
		0%,
		44% {
			opacity: 0;
			transform: scale(0.7);
		}
		46% {
			opacity: 0.35;
			transform: scale(1);
		}
		52% {
			opacity: 0;
			transform: scale(1.5);
		}
		57% {
			opacity: 0;
			transform: scale(0.7);
		}
		59% {
			opacity: 0.35;
			transform: scale(1);
		}
		65%,
		100% {
			opacity: 0;
			transform: scale(1.5);
		}
	}

	/* ----------------------------------------------------------- people */
	.person {
		transform-box: fill-box;
		transform-origin: center;
		animation: pop 0.5s var(--ease) both;
		animation-delay: calc(var(--i) * 80ms);
	}

	.person circle {
		fill: var(--surface-2);
		stroke: var(--surface);
		stroke-width: 2.5;
	}

	.person text {
		fill: var(--text);
		font-size: 11px;
		font-weight: 700;
		text-anchor: middle;
	}

	.driver circle {
		fill: var(--accent);
	}

	.driver text {
		fill: var(--accent-text);
	}

	.other {
		opacity: 0.6;
	}

	/* seekers: dashed ring while waiting, green once a car came by */
	.seeker circle {
		stroke: var(--text-muted);
		stroke-width: 1.5;
		stroke-dasharray: 3 2.5;
	}

	.seeker[data-pick] {
		animation:
			pop 0.5s var(--ease) both,
			picked-1 10s linear infinite;
		animation-delay: calc(var(--i) * 80ms), 0s;
	}

	.seeker[data-pick='2'] {
		animation-name: pop, picked-2;
	}

	.seeker[data-pick='3'] {
		animation-name: pop, picked-3;
	}

	.seeker[data-pick] circle {
		animation: picked-ring-1 10s linear infinite;
	}

	.seeker[data-pick='2'] circle {
		animation-name: picked-ring-2;
	}

	.seeker[data-pick='3'] circle {
		animation-name: picked-ring-3;
	}

	/* scale bump when the car arrives at them */
	@keyframes picked-1 {
		0%,
		21% {
			transform: scale(1);
		}
		23% {
			transform: scale(1.25);
		}
		26%,
		100% {
			transform: scale(1);
		}
	}

	@keyframes picked-2 {
		0%,
		30% {
			transform: scale(1);
		}
		32% {
			transform: scale(1.25);
		}
		35%,
		100% {
			transform: scale(1);
		}
	}

	@keyframes picked-3 {
		0%,
		41% {
			transform: scale(1);
		}
		43% {
			transform: scale(1.25);
		}
		46%,
		100% {
			transform: scale(1);
		}
	}

	@keyframes picked-ring-1 {
		0%,
		21.5% {
			stroke: var(--text-muted);
			stroke-dasharray: 3 2.5;
		}
		22%,
		90% {
			stroke: var(--accent);
			stroke-dasharray: none;
			stroke-width: 3;
		}
		97%,
		100% {
			stroke: var(--text-muted);
			stroke-dasharray: 3 2.5;
		}
	}

	@keyframes picked-ring-2 {
		0%,
		30.5% {
			stroke: var(--text-muted);
			stroke-dasharray: 3 2.5;
		}
		31%,
		90% {
			stroke: var(--accent);
			stroke-dasharray: none;
			stroke-width: 3;
		}
		97%,
		100% {
			stroke: var(--text-muted);
			stroke-dasharray: 3 2.5;
		}
	}

	@keyframes picked-ring-3 {
		0%,
		41.5% {
			stroke: var(--text-muted);
			stroke-dasharray: 3 2.5;
		}
		42%,
		90% {
			stroke: var(--accent);
			stroke-dasharray: none;
			stroke-width: 3;
		}
		97%,
		100% {
			stroke: var(--text-muted);
			stroke-dasharray: 3 2.5;
		}
	}

	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0.3);
		}
	}

	/* ----------------------------------------------------------- cars */
	.car circle {
		fill: var(--accent);
		stroke: var(--surface);
		stroke-width: 2.5;
	}

	.car path {
		fill: none;
		stroke: var(--accent-text);
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.car-a {
		animation: car-a 10s linear infinite;
	}

	.car-b {
		animation: car-b 10s linear infinite;
	}

	/* visible while driving, gone into the event when they arrive */
	@keyframes car-a {
		0%,
		11% {
			opacity: 0;
		}
		12%,
		44% {
			opacity: 1;
		}
		47%,
		100% {
			opacity: 0;
		}
	}

	@keyframes car-b {
		0%,
		29% {
			opacity: 0;
		}
		30%,
		57% {
			opacity: 1;
		}
		60%,
		100% {
			opacity: 0;
		}
	}

	/* ----------------------------------------------------------- legend */
	.legend {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--space-1) var(--space-4);
		margin-top: var(--space-2);
		color: var(--text-muted);
		font-size: var(--fs-caption);
	}

	.legend > span {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
	}

	.key {
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 50%;
	}

	.key-driver {
		background: var(--accent);
	}

	.key-seeker {
		border: 1.5px dashed var(--text-muted);
	}

	.key-event {
		background: var(--highlight);
	}

	/* a still picture: everyone picked up, routes drawn */
	@media (prefers-reduced-motion: reduce) {
		.route,
		.halo,
		.person,
		.seeker[data-pick],
		.seeker[data-pick] circle {
			animation: none;
		}

		.route {
			stroke-dashoffset: 0;
		}

		.seeker[data-pick] circle {
			stroke: var(--accent);
			stroke-dasharray: none;
			stroke-width: 3;
		}

		.car {
			display: none;
		}
	}
</style>
