<script lang="ts" module>
	/** Who is in the picture – the same people as in the example at /demo. */
	export const SCENE_PEOPLE = ['jonas', 'lena', 'mia', 'sara', 'ida', 'ben'] as const;
	export type ScenePerson = (typeof SCENE_PEOPLE)[number];

	export type SceneText = {
		/** what happens, for screen readers */
		label: string;
		driver: string;
		seeker: string;
		transit: string;
		event: string;
		/** the detour to pick up Mia, „+4 min“ */
		detour: string;
		/** the station's label, „Stn.“ */
		station: string;
		/** link from a person to the example */
		demo: string;
		/** before anyone is picked: „Tap someone …“ */
		hint: string;
		people: Record<ScenePerson, { area: string; text: string }>;
	};
</script>

<script lang="ts">
	import { resolve } from '$app/paths';

	/**
	 * The idea of toodle in one picture, told by `progress` (0 → 1, the page plays it in a loop):
	 * six people each on their own way to the event; then two cars set off, one makes a small
	 * detour, one picks up Ben at the station where his train arrives – six people, two cars,
	 * one train. Every state is drawn from `progress`. A tap on a
	 * person tells who they are and leads to the example.
	 */
	let {
		progress = 1,
		t = null
	}: {
		progress?: number;
		/** without texts (the share picture): no legend, nothing to tap */
		t?: SceneText | null;
	} = $props();

	type P = [number, number];
	const E: P = [340, 120];
	const T: P = [262, 186]; // the station
	const at = {
		jonas: [36, 40],
		lena: [118, 66],
		mia: [196, 112],
		sara: [46, 172],
		ida: [150, 160],
		ben: [40, 244]
	} satisfies Record<ScenePerson, P>;
	const NAMES: Record<ScenePerson, string> = {
		jonas: 'Jonas',
		lena: 'Lena',
		mia: 'Mia',
		sara: 'Sara',
		ida: 'Ida',
		ben: 'Ben'
	};
	const KIND: Record<ScenePerson, 'driver' | 'seeker' | 'transit'> = {
		jonas: 'driver',
		lena: 'seeker',
		mia: 'seeker',
		sara: 'driver',
		ida: 'seeker',
		ben: 'transit'
	};
	/** the two examples' personas – everyone else opens the example as it is */
	const PERSONA: Partial<Record<ScenePerson, string>> = { jonas: 'jonas', lena: 'lena' };

	// where the two cars park: side by side next to the star, never on top of each other
	const parkA: P = [312, 104];
	const parkB: P = [322, 141];
	const routeA: P[] = [at.jonas, at.lena, at.mia, parkA];
	const routeB: P[] = [at.sara, at.ida, T, parkB];
	const rail: P[] = [
		[0, 254],
		[262, 186],
		[380, 158]
	];
	const benRide: P[] = [at.ben, T];

	const dist = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);
	const total = (pts: P[]) => pts.slice(1).reduce((s, p, i) => s + dist(pts[i], p), 0);
	/** distance from the start of a route to one of its points */
	const upTo = (pts: P[], k: number) => total(pts.slice(0, k + 1));
	function pointAt(pts: P[], d: number): P {
		for (let i = 1; i < pts.length; i++) {
			const seg = dist(pts[i - 1], pts[i]);
			if (d <= seg) {
				const f = seg ? d / seg : 0;
				return [
					pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f,
					pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f
				];
			}
			d -= seg;
		}
		return pts[pts.length - 1];
	}
	const line = (pts: P[]) => pts.map((p) => p.join(',')).join(' ');
	const clamp = (x: number) => Math.min(1, Math.max(0, x));

	const lenA = total(routeA);
	const lenB = total(routeB);
	const pickLena = upTo(routeA, 1);
	const pickMia = upTo(routeA, 2);
	const pickIda = upTo(routeB, 1);
	const pickBen = upTo(routeB, 2);
	// Ben's train is at the station a little before Sara gets there
	const benArrives = (pickBen / lenB) * 0.8;

	// The story: 0–0.25 everyone on their own · 0.3–0.45 the routes appear · 0.45–0.95 the drive
	const p = $derived(clamp(progress));
	const alone = $derived(clamp((0.35 - p) / 0.1));
	const routes = $derived(clamp((p - 0.3) / 0.15));
	const drive = $derived(clamp((p - 0.45) / 0.5));
	// setting off gently and slowing down to park, like cars do
	const go = $derived((1 - Math.cos(Math.PI * drive)) / 2);
	const dA = $derived(go * lenA);
	const dB = $derived(go * lenB);
	const arrived = $derived(drive >= 1);
	// „+4 min“ only while Jonas drives the detour to Mia
	const detourShown = $derived(
		Math.min(clamp((dA - pickLena + 10) / 20), clamp((pickMia + 50 - dA) / 20))
	);
	const carA = $derived(pointAt(routeA, dA));
	const carB = $derived(pointAt(routeB, dB));
	const ben = $derived(pointAt(benRide, clamp(go / benArrives) * total(benRide)));
	const picked = $derived({
		lena: dA >= pickLena,
		mia: dA >= pickMia,
		ida: dB >= pickIda,
		ben: dB >= pickBen
	});
	const seatsA = $derived(Number(picked.lena) + Number(picked.mia));
	const seatsB = $derived(Number(picked.ida) + Number(picked.ben));

	let selected = $state<ScenePerson | null>(null);
	const toggle = (who: ScenePerson) => (selected = selected === who ? null : who);
	const onKey = (e: KeyboardEvent, who: ScenePerson) => {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			toggle(who);
		}
	};

	const carIcon =
		'M5 16H3.5a.5.5 0 0 1-.5-.5V12l2.2-4.4a1 1 0 0 1 .9-.6h11.8a1 1 0 0 1 .9.6L21 12v3.5a.5.5 0 0 1-.5.5H19M9 16h6M3 12h18M7 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z';
</script>

{#snippet seats(x: number, y: number, taken: number, below: boolean)}
	{#each [0, 1, 2] as i (i)}
		<circle
			class="seat"
			class:taken={i < taken}
			cx={x - 7 + i * 7}
			cy={y + (below ? 17 : -16)}
			r="2.6"
		/>
	{/each}
{/snippet}

{#snippet car(pos: P, taken: number, who: ScenePerson, below = false)}
	<!-- on the road, the car is its driver: tapping it tells about them -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<g
		class="car"
		class:selected={selected === who}
		transform="translate({pos[0]} {pos[1]})"
		role={t ? 'button' : undefined}
		tabindex={t ? 0 : undefined}
		aria-label={t ? NAMES[who] : undefined}
		aria-pressed={t ? selected === who : undefined}
		onclick={t ? () => toggle(who) : undefined}
		onkeydown={t ? (e) => onKey(e, who) : undefined}
	>
		<circle class="hit" r="17" />
		<circle class="body" r="11" />
		{#if arrived}
			<!-- there: a tick instead of the car -->
			<path class="tick" d="M-5 0.5l3.5 3.5L5.5-4" />
		{:else}
			<path d={carIcon} transform="translate(-7.2 -7.6) scale(0.6)" />
		{/if}
	</g>
	{@render seats(pos[0], pos[1], taken, below)}
{/snippet}

<figure class="scene">
	<svg
		viewBox="0 0 380 260"
		role="group"
		aria-label={t?.label}
		aria-hidden={t ? undefined : 'true'}
	>
		<!-- the land: two roads and the railway, always there -->
		<polyline class="road" points={line(routeA)} />
		<polyline class="road" points={line(routeB)} />
		<polyline class="rail" points={line(rail)} />
		<polyline class="rail-ties" points={line(rail)} />
		<g class="station" transform="translate({T[0]} {T[1]})">
			<rect x="-7" y="-5" width="14" height="10" rx="2" />
			{#if t}<text y="20">{t.station}</text>{/if}
		</g>

		<!-- before: everyone on their own -->
		<g class="alone" style:opacity={alone}>
			{#each SCENE_PEOPLE as who (who)}
				<line x1={at[who][0]} y1={at[who][1]} x2={E[0]} y2={E[1]} />
			{/each}
		</g>

		<!-- after: two routes -->
		<polyline
			class="route"
			points={line(routeA)}
			pathLength="1"
			style:stroke-dashoffset={1 - routes}
		/>
		<polyline
			class="route"
			points={line(routeB)}
			pathLength="1"
			style:stroke-dashoffset={1 - routes}
		/>
		{#if t}
			<text class="detour" x={at.mia[0] + 10} y={at.mia[1] + 20} style:opacity={detourShown}
				>{t.detour}</text
			>
		{/if}

		<!-- the event -->
		<path
			class="event"
			d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"
			transform="translate({E[0] - 14} {E[1] - 14}) scale(1.15)"
		/>

		<!-- people: waiting where they start until somebody picks them up -->
		{#each SCENE_PEOPLE as who (who)}
			{@const kind = KIND[who]}
			{@const gone =
				kind === 'driver'
					? drive > 0
					: kind === 'transit'
						? picked.ben
						: picked[who as 'lena' | 'mia' | 'ida']}
			{@const pos = who === 'ben' ? ben : at[who]}
			{#if !gone}
				<!-- a button only with texts; without (the share picture) it's just a drawing -->
				<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
				<g
					class="person {kind}"
					class:selected={selected === who}
					transform="translate({pos[0]} {pos[1]})"
					role={t ? 'button' : undefined}
					tabindex={t ? 0 : undefined}
					aria-label={t ? NAMES[who] : undefined}
					aria-pressed={t ? selected === who : undefined}
					onclick={t ? () => toggle(who) : undefined}
					onkeydown={t ? (e) => onKey(e, who) : undefined}
				>
					<circle class="hit" r="17" />
					{#if kind === 'transit'}
						<rect class="mark" x="-9" y="-9" width="18" height="18" rx="4" />
					{:else}
						<circle class="mark" r="9.5" />
					{/if}
					<text dy="0.35em">{NAMES[who][0]}</text>
				</g>
			{/if}
		{/each}

		<!-- the cars, once they're on the road -->
		{#if drive > 0}
			{@render car(carA, seatsA, 'jonas')}
			{@render car(carB, seatsB, 'sara', true)}
		{/if}
	</svg>

	{#if t}
		<figcaption>
			<span class="legend">
				<span><i class="key driver"></i>{t.driver}</span>
				<span><i class="key seeker"></i>{t.seeker}</span>
				<span><i class="key transit"></i>{t.transit}</span>
				<span><i class="key event"></i>{t.event}</span>
			</span>
			<span class="who" aria-live="polite">
				{#if selected}
					{@const persona = PERSONA[selected]}
					<strong>{NAMES[selected]}</strong> · {t.people[selected].area} · {t.people[selected].text}
					<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved path plus query -->
					<!-- loading it switches the example to that person: only when tapped, not on hover -->
					<a
						href={resolve('/demo') + (persona ? `?as=${persona}` : '')}
						data-sveltekit-preload-data="tap">{t.demo}</a
					>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{:else}
					<span class="hint">{t.hint}</span>
				{/if}
			</span>
		</figcaption>
	{/if}
</figure>

<style>
	.scene {
		margin: 0;
		padding: var(--space-3);
		border: 1px solid var(--border);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}

	svg {
		display: block;
		width: 100%;
		height: auto;
		overflow: hidden;
		font-family: var(--font);
	}

	.road {
		fill: none;
		stroke: var(--border);
		stroke-width: 7;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.rail {
		fill: none;
		stroke: var(--text-muted);
		stroke-width: 1.5;
		opacity: 0.6;
	}

	.rail-ties {
		fill: none;
		stroke: var(--text-muted);
		stroke-width: 6;
		stroke-dasharray: 1.5 6;
		opacity: 0.5;
	}

	.station rect {
		fill: var(--surface);
		stroke: var(--text-muted);
		stroke-width: 1.5;
	}

	.station text,
	.detour {
		fill: var(--text-muted);
		font-family: var(--font-mono);
		font-size: 10px;
		text-anchor: middle;
	}

	.detour {
		text-anchor: start;
	}

	.alone line {
		stroke: var(--text-muted);
		stroke-width: 1;
		stroke-dasharray: 3 4;
	}

	.route {
		fill: none;
		stroke: var(--accent);
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 1 1;
	}

	.event {
		fill: var(--highlight);
		stroke: var(--surface);
		stroke-width: 1.2;
	}

	.person text {
		fill: var(--text);
		font-size: 10px;
		font-weight: 700;
		text-anchor: middle;
		pointer-events: none;
	}

	.person .hit {
		fill: transparent;
	}

	.person[role='button'] {
		cursor: pointer;
		outline: none;
	}

	.person .mark {
		fill: var(--surface);
		stroke: var(--accent);
		stroke-width: 2.5;
	}

	.person.driver .mark {
		fill: var(--accent);
	}

	.person.driver text {
		fill: var(--accent-text);
	}

	.person.transit .mark {
		stroke: var(--text-muted);
	}

	.person.selected .mark,
	.person:focus-visible .mark {
		stroke: var(--text);
		stroke-width: 3;
	}

	.car .body {
		fill: var(--accent);
	}

	.car .tick {
		fill: none;
		stroke: var(--accent-text);
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.car .hit {
		fill: transparent;
	}

	.car[role='button'] {
		cursor: pointer;
		outline: none;
	}

	.car.selected .body,
	.car:focus-visible .body {
		stroke: var(--text);
		stroke-width: 3;
	}

	.car path {
		fill: none;
		stroke: var(--accent-text);
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.seat {
		fill: var(--surface);
		stroke: var(--accent);
		stroke-width: 1.2;
	}

	.seat.taken {
		fill: var(--accent);
	}

	figcaption {
		display: grid;
		gap: var(--space-2);
		margin-top: var(--space-2);
		font-size: var(--fs-caption);
		color: var(--text-muted);
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-4);
	}

	.legend span {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
	}

	.who {
		min-height: 1.5em;
		color: var(--text);
		font-size: var(--fs-callout);
	}

	.hint {
		color: var(--text-muted);
		font-size: var(--fs-caption);
	}

	.who a {
		margin-left: var(--space-1);
	}

	.key {
		display: inline-block;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 50%;
		box-sizing: border-box;
	}

	.key.driver {
		background: var(--accent);
	}

	.key.seeker {
		border: 2px solid var(--accent);
	}

	.key.transit {
		border: 2px solid var(--text-muted);
		border-radius: 3px;
	}

	.key.event {
		background: var(--highlight);
		clip-path: polygon(
			50% 0,
			62% 36%,
			100% 38%,
			70% 60%,
			80% 100%,
			50% 76%,
			20% 100%,
			30% 60%,
			0 38%,
			38% 36%
		);
		border-radius: 0;
	}
</style>
