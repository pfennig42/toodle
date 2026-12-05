<script lang="ts">
	import { onMount } from 'svelte';
	import type { Map as MapLibreMap, GeoJSONSource, StyleSpecification } from 'maplibre-gl';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { ICONS } from '#lib/components/Icon.svelte';
	import {
		baseStyle,
		DARK,
		FONT,
		FONT_BOLD,
		LIGHT,
		onThemeChange,
		prefersDark
	} from '#lib/map-style.js';
	import { MARK_ICON, markState, type MarkKind, type ViewerRole } from '#lib/ride-marks.js';
	import type { RideMapData } from '#lib/server/ride-view.js';

	/**
	 * Everyone in the ride lists on one map, as a car or a raised hand: your options filled,
	 * the rest outlined, whoever is sorted out already small and grey – with a word on it
	 * („full“, „rides with Jonas“, „+4 min detour“). Other people sit at points rounded on the
	 * server (about 500 m), never an address. The table below has the same people; picking one
	 * here picks them there and the other way round.
	 */
	let {
		data,
		role,
		notes = {},
		pickVia = null,
		selected = null,
		hovered = null,
		onselect
	}: {
		data: RideMapData;
		/** the viewer's role in this direction – decides who is an option and which way a route goes */
		role: ViewerRole;
		/** the small second line under a name, by person */
		notes?: Record<string, string>;
		/** where the picked person would meet you – one of your pick-up places, by its name */
		pickVia?: string | { lat: number; lon: number } | null;
		selected?: string | null;
		hovered?: string | null;
		onselect: (id: string) => void;
	} = $props();

	let el = $state<HTMLDivElement>();
	let map: MapLibreMap | undefined;
	let ready = $state(false);

	type Pt = [number, number];
	const pt = (p: { lat: number; lon: number }): Pt => [p.lon, p.lat];

	const byId = $derived(new Map(data.people.map((p) => [p.id, p])));

	/** People at the same rounded point share one mark and one label. */
	const groups = $derived.by(() => {
		const by: Record<string, (typeof data.people)[number][]> = {};
		for (const p of data.people) (by[`${p.lat}|${p.lon}`] ??= []).push(p);
		return Object.values(by);
	});

	const STATE_RANK = { open: 2, other: 1, done: 0 };

	/** Under the mouse on the map itself – its name shows, like the picked one's. */
	let mapHover = $state<string | null>(null);

	const people = $derived({
		type: 'FeatureCollection' as const,
		features: groups.map((g) => {
			// the most useful one of the group decides how the mark looks
			const lead = [...g].sort(
				(a, b) =>
					STATE_RANK[markState(role, b.kind, b.settled)] -
					STATE_RANK[markState(role, a.kind, a.settled)]
			)[0];
			const ids = g.map((p) => p.id);
			const state = markState(role, lead.kind, lead.settled);
			const hot = [selected, hovered, mapHover].some((id) => !!id && ids.includes(id));
			return {
				type: 'Feature' as const,
				geometry: { type: 'Point' as const, coordinates: pt(g[0]) },
				properties: {
					id: lead.id,
					name: g.map((p) => p.name).join(', '),
					note: g.length === 1 ? (notes[lead.id] ?? '') : '',
					// the quiet ones come forward when you point at them
					icon: `${lead.kind}-${state}${hot ? 'hot' : ''}`,
					state,
					picked: ids.includes(selected ?? ''),
					hot,
					// drawn on top / labelled first: the picked one, then your options
					rank: (hot ? 10 : 0) + STATE_RANK[state]
				}
			};
		})
	});

	/**
	 * Three kinds of lines: your own way (faint, through your pickup places, so they read as
	 * yours), who already rides together, and the picked person's way.
	 */
	const lines = $derived.by(() => {
		const ev = pt(data.event);
		const me = data.me && pt(data.me);
		const out: { kind: string; path: Pt[] }[] = [];
		const nearest = (from: Pt) => (a: Pt, b: Pt) =>
			(a[0] - from[0]) ** 2 + (a[1] - from[1]) ** 2 - (b[0] - from[0]) ** 2 - (b[1] - from[1]) ** 2;
		const myDriver = data.myDriver ? byId.get(data.myDriver) : undefined;
		const myMeet = myDriver && data.myMeet ? pt(data.myMeet) : null;
		const passengerMeets = Object.values(data.passengerMeets).map(pt);
		if (me) {
			// your way: to where you meet your driver – no place agreed: to the driver, on from
			// there; past where you pick people up; or past your other places
			const via = myDriver
				? [myMeet ?? pt(myDriver)]
				: passengerMeets.length
					? passengerMeets.sort(nearest(me))
					: data.spots.map(pt).sort(nearest(me));
			out.push({ kind: 'mine', path: [me, ...via, ev] });
		}
		for (const p of data.people) {
			const driver = p.with ? byId.get(p.with) : undefined;
			if (driver) out.push({ kind: 'ride', path: [pt(p), pt(driver)] });
			// where a driver meets someone: their way goes there (yours is drawn as yours below)
			if (p.id !== data.myDriver)
				for (const s of p.stops) out.push({ kind: 'ride', path: [pt(p), pt(s)] });
		}
		if (me) {
			// the driver's way to where you meet (without one, your own line goes to them)
			if (myDriver && myMeet) out.push({ kind: 'ride', path: [pt(myDriver), myMeet] });
			for (const id of data.myPassengers) {
				const p = byId.get(id);
				const meet = data.passengerMeets[id];
				if (p) out.push({ kind: 'ride', path: [pt(p), meet ? pt(meet) : me] });
			}
		}
		// the picked person: how the trip would go together – or simply their way there
		const pick = selected ? byId.get(selected) : undefined;
		if (pick) {
			const drives = pick.kind !== 'seeker';
			// where you'd meet: one of your places by name (your first one is home), a searched
			// place – or none: then you go to the driver and on from there
			const spot =
				typeof pickVia === 'string'
					? (data.spots.find((s) => s.label === pickVia) ?? data.me)
					: pickVia;
			const meet = spot ? pt(spot) : null;
			// a driver who already stops somewhere goes there first
			const stops = pick.stops.map(pt).sort(nearest(pt(pick)));
			const path: Pt[] =
				drives && role !== 'driver'
					? meet
						? [pt(pick), ...stops, meet, ev]
						: me
							? [me, pt(pick), ...stops, ev]
							: [pt(pick), ...stops, ev]
					: me && !drives && (role === 'driver' || role === 'flexible')
						? [me, ...passengerMeets, pt(pick), ev]
						: [pt(pick), ...stops, ev];
			out.push({ kind: 'pick', path });
		}
		return {
			type: 'FeatureCollection' as const,
			features: out.map((l) => ({
				type: 'Feature' as const,
				geometry: { type: 'LineString' as const, coordinates: l.path },
				properties: { kind: l.kind, tone: myKind }
			}))
		};
	});

	/** You, as what you do in this direction. */
	const myKind = $derived<MarkKind>(
		role === 'seeker' || data.myDriver ? 'seeker' : role === 'flexible' ? 'flexible' : 'driver'
	);

	const fixed = $derived({
		type: 'FeatureCollection' as const,
		features: [
			{
				type: 'Feature' as const,
				geometry: { type: 'Point' as const, coordinates: pt(data.event) },
				properties: { icon: 'event', name: data.event.label ?? m.rides_map_event() }
			},
			...(data.me
				? [
						{
							type: 'Feature' as const,
							geometry: { type: 'Point' as const, coordinates: pt(data.me) },
							properties: { icon: `me-${myKind}`, name: m.rides_you_row() }
						}
					]
				: []),
			// your other pick-up places look like you – they are yours; so do your meeting points
			...[
				...(data.myDriver && data.myMeet ? [data.myMeet] : data.spots),
				...Object.values(data.passengerMeets)
			].map((s) => ({
				type: 'Feature' as const,
				geometry: { type: 'Point' as const, coordinates: pt(s) },
				properties: { icon: `spot-${myKind}`, name: s.label, small: true }
			})),
			// where other drivers stop: a small ring, named when you point at the driver
			...data.people.flatMap((p) =>
				(p.id === data.myDriver ? [] : p.stops).map((s) => ({
					type: 'Feature' as const,
					geometry: { type: 'Point' as const, coordinates: pt(s) },
					properties: {
						icon: `stop-${p.kind}`,
						name: [selected, hovered, mapHover].includes(p.id) ? s.label : '',
						small: true
					}
				}))
			)
		]
	});

	/* ------------------------------------------------------------------ the marks */

	let colors = { accent: '', highlight: '', text: '', muted: '', land: '' };
	let theme = 'l';

	/**
	 * One mark as a picture: a round badge with the app's own icon in it – or, for the ones
	 * that aren't for you, just a small quiet dot. Drawn when the map first asks for it:
	 * `l-driver-open`, `d-seeker-otherhot`, `l-me-seeker`, `l-spot-seeker`, `l-event`.
	 */
	function drawMark(name: string) {
		const [, who, rest = ''] = name.split('-') as [string, string, string?];
		const mine = who === 'me' || who === 'spot' || who === 'stop';
		const kind = (mine ? rest : who) as MarkKind | 'event';
		const hot = rest.endsWith('hot');
		const state = rest.replace(/hot$/, '');
		const tint =
			kind === 'seeker' ? colors.highlight : kind === 'event' ? colors.text : colors.accent;
		const { land, text, muted } = colors;
		const badge = (
			d: number,
			fill: string,
			ring: string,
			ringW: number,
			icon: string,
			alpha = 1
		) => ({
			d,
			fill,
			ring,
			ringW,
			icon,
			alpha
		});
		const look =
			who === 'me'
				? badge(30, tint, text, 3, land)
				: who === 'spot'
					? badge(22, tint, text, 2.5, land)
					: who === 'stop'
						? badge(10, land, tint, 2.5, '')
						: kind === 'event'
							? badge(28, text, land, 2.5, land)
							: state === 'open'
								? badge(hot ? 30 : 26, tint, hot ? text : land, 2, land)
								: state === 'other'
									? hot
										? badge(24, land, tint, 2, tint)
										: badge(9, land, tint, 2, '', 0.75)
									: hot
										? badge(22, muted, land, 1.5, land, 0.8)
										: badge(8, muted, land, 1.5, '', 0.55);
		const ratio = 2;
		const size = Math.ceil(look.d + look.ringW * 2);
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = size * ratio;
		const ctx = canvas.getContext('2d')!;
		ctx.scale(ratio, ratio);
		ctx.globalAlpha = look.alpha;
		ctx.beginPath();
		ctx.arc(size / 2, size / 2, look.d / 2, 0, Math.PI * 2);
		ctx.fillStyle = look.fill;
		ctx.fill();
		ctx.lineWidth = look.ringW;
		ctx.strokeStyle = look.ring;
		ctx.stroke();
		if (!look.icon) return { data: ctx.getImageData(0, 0, canvas.width, canvas.height), ratio };
		const scale = (look.d * 0.6) / 24;
		ctx.translate(size / 2 - 12 * scale, size / 2 - 12 * scale);
		ctx.scale(scale, scale);
		ctx.lineWidth = 2.2;
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		ctx.strokeStyle = look.icon;
		ctx.stroke(new Path2D(ICONS[MARK_ICON[kind]]));
		return { data: ctx.getImageData(0, 0, canvas.width, canvas.height), ratio };
	}

	/** The base map plus our own layers, in the page's colours (light or dark). */
	function style(): StyleSpecification {
		const css = getComputedStyle(el!);
		const v = (name: string) => css.getPropertyValue(name).trim();
		const dark = prefersDark();
		const palette = dark ? DARK : LIGHT;
		theme = dark ? 'd' : 'l';
		colors = {
			accent: v('--ride-driver'),
			highlight: v('--ride-seeker'),
			text: v('--text'),
			muted: v('--text-muted'),
			land: palette.land
		};
		const { text, muted } = colors;
		const base = baseStyle(location.origin, palette, getLocale());
		const icon = ['concat', `${theme}-`, ['get', 'icon']];
		const label = {
			'text-font': FONT_BOLD,
			'text-size': 12.5,
			'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
			'text-radial-offset': 1.25,
			'text-justify': 'auto',
			'text-max-width': 14,
			'text-padding': 2
		};
		const halo = { 'text-halo-color': palette.land, 'text-halo-width': 2 };
		return {
			...base,
			sources: {
				...base.sources,
				lines: { type: 'geojson', data: lines },
				people: { type: 'geojson', data: people },
				fixed: { type: 'geojson', data: fixed }
			},
			layers: [
				...base.layers,
				{
					id: 'r-mine',
					type: 'line',
					source: 'lines',
					filter: ['==', ['get', 'kind'], 'mine'],
					layout: { 'line-cap': 'round', 'line-join': 'round' },
					paint: {
						'line-color': ['match', ['get', 'tone'], 'seeker', colors.highlight, colors.accent],
						'line-opacity': 0.45,
						'line-width': 3
					}
				},
				{
					id: 'r-ride',
					type: 'line',
					source: 'lines',
					filter: ['==', ['get', 'kind'], 'ride'],
					layout: { 'line-cap': 'round' },
					paint: { 'line-color': muted, 'line-opacity': 0.55, 'line-width': 2.5 }
				},
				{
					id: 'r-pick',
					type: 'line',
					source: 'lines',
					filter: ['==', ['get', 'kind'], 'pick'],
					layout: { 'line-cap': 'round', 'line-join': 'round' },
					paint: { 'line-color': text, 'line-width': 2.5, 'line-dasharray': [1.5, 1.5] }
				},
				{
					// you: below the others – the ones near you are what you're looking for
					id: 'r-me',
					type: 'symbol',
					source: 'fixed',
					filter: ['!=', ['get', 'icon'], 'event'],
					layout: {
						'icon-image': icon,
						'icon-allow-overlap': true,
						'icon-ignore-placement': true
					}
				},
				{
					id: 'r-mark',
					type: 'symbol',
					source: 'people',
					layout: {
						'icon-image': icon,
						'icon-size': ['case', ['get', 'picked'], 1.25, ['get', 'hot'], 1.15, 1],
						'icon-allow-overlap': true,
						'icon-ignore-placement': true,
						// later in the list = drawn on top: your options above the rest
						'symbol-sort-key': ['get', 'rank']
					}
				},
				{
					id: 'r-name',
					type: 'symbol',
					source: 'people',
					// names only for the one you point at or picked – the map stays quiet
					filter: ['get', 'hot'],
					layout: {
						...label,
						'text-field': [
							'format',
							['get', 'name'],
							{},
							['case', ['==', ['get', 'note'], ''], '', ['concat', '\n', ['get', 'note']]],
							{ 'font-scale': 0.88, 'text-font': ['literal', FONT] }
						],
						// placed first when names collide: the picked one, then your options
						'symbol-sort-key': ['-', 20, ['get', 'rank']]
					},
					paint: {
						...halo,
						'text-color': ['case', ['==', ['get', 'state'], 'done'], muted, text]
					}
				},
				{
					id: 'r-event',
					type: 'symbol',
					source: 'fixed',
					filter: ['==', ['get', 'icon'], 'event'],
					// only the pin: everyone knows where they're going – the legend names it
					layout: { 'icon-image': icon, 'icon-allow-overlap': true }
				},
				{
					// …but your name on top, and placed first: the others make room for it
					id: 'r-me-name',
					type: 'symbol',
					source: 'fixed',
					filter: ['!=', ['get', 'icon'], 'event'],
					layout: {
						...label,
						'text-field': ['get', 'name'],
						// your other pick-up places: smaller, but named
						'text-size': ['case', ['has', 'small'], 12, 14],
						'text-radial-offset': ['case', ['has', 'small'], 0.8, 1.4]
					},
					paint: { ...halo, 'text-color': text }
				}
			]
		} as StyleSpecification;
	}

	onMount(() => {
		let stop = () => {};
		let gone = false;
		(async () => {
			const lib = await import('maplibre-gl');
			const worker = (await import('maplibre-gl/dist/maplibre-gl-worker.mjs?url')).default;
			await import('maplibre-gl/dist/maplibre-gl.css');
			if (gone || !el) return;
			lib.setWorkerUrl(worker);
			// first look: you, your way and the event – everyone else is hinted at the edge
			const mine = [data.myDriver, ...data.myPassengers]
				.map((id) => (id ? byId.get(id) : undefined))
				.filter((p) => !!p);
			const points: Pt[] = [
				pt(data.event),
				...(data.me
					? [
							pt(data.me),
							...data.spots.map(pt),
							...mine.map(pt),
							...(data.myMeet ? [pt(data.myMeet)] : []),
							...Object.values(data.passengerMeets).map(pt)
						]
					: data.people.map(pt))
			];
			const bounds = points.reduce(
				(b, p) => b.extend(p),
				new lib.LngLatBounds(points[0], points[0])
			);
			const created = new lib.Map({
				container: el,
				style: style(),
				bounds,
				fitBoundsOptions: { padding: { top: 56, bottom: 56, left: 56, right: 88 }, maxZoom: 12 },
				maxZoom: 15,
				dragRotate: false,
				pitchWithRotate: false,
				touchPitch: false,
				// with a mouse the wheel just zooms; on touch, one finger still scrolls the page
				cooperativeGestures: matchMedia('(pointer: coarse)').matches,
				attributionControl: false,
				locale: {
					'CooperativeGesturesHandler.MobileHelpText': m.map_gesture_touch(),
					'NavigationControl.ZoomIn': m.map_zoom_in(),
					'NavigationControl.ZoomOut': m.map_zoom_out()
				}
			});
			created.touchZoomRotate.disableRotation();
			created.addControl(new lib.NavigationControl({ showCompass: false }), 'top-right');
			// the credits come with the tile index (OpenFreeMap, OpenMapTiles, OpenStreetMap)
			created.addControl(new lib.AttributionControl({ compact: true }), 'bottom-right');
			created.on('click', 'r-mark', (e) => {
				const id = e.features?.[0]?.properties?.id;
				if (typeof id === 'string') onselect(id);
			});
			created.on('mousemove', 'r-mark', (e) => {
				created.getCanvas().style.cursor = 'pointer';
				const id = e.features?.[0]?.properties?.id;
				mapHover = typeof id === 'string' ? id : null;
			});
			created.on('mouseleave', 'r-mark', () => {
				created.getCanvas().style.cursor = '';
				mapHover = null;
			});
			// the marks are drawn on demand – also again after switching light/dark
			created.setMissingStyleImageResolver((id) => {
				if (!/^[ld]-(driver|seeker|flexible|me|event|spot|stop)/.test(id) || created.hasImage(id))
					return;
				const { data: image, ratio } = drawMark(id);
				created.addImage(id, image, { pixelRatio: ratio });
			});
			created.on('move', () => placeEdges(created));
			created.on('load', () => {
				ready = true;
				placeEdges(created);
			});
			map = created;
			// the demo video (e2e/video) finds the map here, to fly people onto it
			(el as HTMLElement & { map?: MapLibreMap }).map = created;
			// the box settles its size after the page's own layout and fade-in
			const resize = new ResizeObserver(() => created.resize());
			resize.observe(el);
			const unwatch = onThemeChange(() => created.setStyle(style()));
			stop = () => {
				resize.disconnect();
				unwatch();
			};
		})();
		return () => {
			gone = true;
			stop();
			map?.remove();
		};
	});

	// the lists changed (someone picked, hovered, linked): only the data, not the map
	$effect(() => {
		const sources = { people, lines, fixed };
		if (!ready || !map) return;
		for (const [id, collection] of Object.entries(sources))
			(map.getSource(id) as GeoJSONSource | undefined)?.setData(collection);
		placeEdges(map);
	});

	/**
	 * Whoever is off the map's edge: a small arrow on the edge, pointing where they are –
	 * so the first look stays on your own way, but nobody is out of mind. Tap one to go there.
	 */
	type Edge = {
		id: string;
		name: string;
		kind: MarkKind;
		state: string;
		x: number;
		y: number;
		angle: number;
	};
	let edges = $state<Edge[]>([]);
	const EDGE_INSET = 14;

	function placeEdges(at: MapLibreMap) {
		const box = at.getContainer();
		const w = box.clientWidth;
		const h = box.clientHeight;
		const cx = w / 2;
		const cy = h / 2;
		const out: Edge[] = [];
		for (const f of people.features) {
			const { state, id, name } = f.properties;
			if (state === 'done') continue;
			const [lon, lat] = f.geometry.coordinates;
			const p = at.project([lon, lat]);
			if (p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h) continue;
			const dx = p.x - cx;
			const dy = p.y - cy;
			// along the line from the middle towards them, up to the edge
			const t = Math.min(
				dx ? (cx - EDGE_INSET) / Math.abs(dx) : Infinity,
				dy ? (cy - EDGE_INSET) / Math.abs(dy) : Infinity
			);
			out.push({
				id,
				name,
				kind: byId.get(id)?.kind ?? 'driver',
				state,
				x: cx + dx * t,
				y: cy + dy * t,
				angle: (Math.atan2(dy, dx) * 180) / Math.PI
			});
		}
		edges = out;
	}

	// picked in the list, but off the map's edge: move it into view
	$effect(() => {
		const p = selected ? byId.get(selected) : undefined;
		if (!ready || !map || !p) return;
		if (!map.getBounds().contains(pt(p))) map.easeTo({ center: pt(p) });
	});
</script>

<div class="shell">
	<div class="rides-map" bind:this={el} role="region" aria-label={m.rides_map_label()}></div>
	<!-- the table below lists everyone: these are only a pointer, not for the keyboard -->
	{#each edges as e (e.id)}
		<button
			type="button"
			class="edge {e.kind} {e.state}"
			style:left="{e.x}px"
			style:top="{e.y}px"
			style:rotate="{e.angle}deg"
			title={e.name}
			aria-hidden="true"
			tabindex="-1"
			onclick={() => onselect(e.id)}
			><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2.5 14 8 3 13.5 6 8Z" /></svg
			></button
		>
	{/each}
</div>

<style>
	.shell {
		position: relative;
		width: 100%;
		height: 100%;
	}

	/* an arrowhead pointing outwards, towards the person beyond the edge */
	.edge {
		position: absolute;
		z-index: 1;
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		min-height: 0;
		margin: -0.75rem 0 0 -0.75rem;
		padding: 0;
		border: 0;
		background: none;
		color: var(--ride-driver);
		cursor: pointer;
		transition: scale var(--dur) var(--ease);
	}

	.edge svg {
		width: 1rem;
		height: 1rem;
		fill: currentColor;
		stroke: var(--surface);
		stroke-width: 1.5;
		stroke-linejoin: round;
		paint-order: stroke;
	}

	.edge.seeker {
		color: var(--ride-seeker);
	}

	/* not one of your options: smaller and a little quieter, but still in colour */
	.edge.other svg {
		width: 0.75rem;
		height: 0.75rem;
		opacity: 0.75;
	}

	.edge:hover {
		scale: 1.3;
	}

	.rides-map {
		position: relative;
		width: 100%;
		height: 100%;
		background: var(--surface-2);
		font: inherit;
	}

	.rides-map :global(.maplibregl-ctrl-attrib) {
		font-size: 0.6875rem;
		background: color-mix(in srgb, var(--surface) 85%, transparent);
		color: var(--text-muted);
	}

	.rides-map :global(.maplibregl-ctrl-attrib a) {
		color: inherit;
	}

	/* MapLibre's own details/summary – not the app's folding arrow */
	.rides-map :global(.maplibregl-ctrl-attrib > summary) {
		display: block;
		min-height: 0;
	}

	.rides-map :global(.maplibregl-ctrl-attrib > summary::before) {
		display: none;
	}

	.rides-map :global(.maplibregl-ctrl-group) {
		border-radius: var(--radius);
		box-shadow: none;
		border: 1px solid var(--border);
		background: var(--surface);
	}

	.rides-map :global(.maplibregl-ctrl-group button + button) {
		border-top-color: var(--border);
	}

	:global([data-theme='dark']) .rides-map :global(.maplibregl-ctrl-icon) {
		filter: invert(1);
	}

	@media (prefers-color-scheme: dark) {
		:global([data-theme='system']) .rides-map :global(.maplibregl-ctrl-icon) {
			filter: invert(1);
		}
	}

	.rides-map :global(.maplibregl-cooperative-gesture-screen) {
		font-size: var(--fs-callout);
	}
</style>
