import type { StyleSpecification } from 'maplibre-gl';

/**
 * The base map behind the ride map: deliberately little of it. Water, a hint of woods and
 * towns, the bigger roads and place names – enough to see where people are, quiet enough that
 * the people stay the loudest thing on it. Tiles and fonts come through /api/map.
 */
export type MapPalette = {
	land: string;
	wood: string;
	town: string;
	water: string;
	road: string;
	roadMinor: string;
	border: string;
	label: string;
	halo: string;
};

export const LIGHT: MapPalette = {
	land: '#f6f7f6',
	wood: '#e8eee9',
	town: '#eceeed',
	water: '#d4e1e6',
	road: '#d5dad7',
	roadMinor: '#e2e5e3',
	border: '#bcc3bf',
	label: '#6d7470',
	halo: '#f6f7f6'
};

export const DARK: MapPalette = {
	land: '#1a1d1b',
	wood: '#1d231f',
	town: '#212523',
	water: '#16242b',
	road: '#323835',
	roadMinor: '#2a2f2c',
	border: '#4a524e',
	label: '#8f9893',
	halo: '#1a1d1b'
};

export const FONT = ['Noto Sans Regular'];
export const FONT_BOLD = ['Noto Sans Bold'];

const zoomed = (...stops: number[]) =>
	['interpolate', ['exponential', 1.5], ['zoom'], ...stops] as unknown as number;

export function baseStyle(origin: string, p: MapPalette, locale: string): StyleSpecification {
	const name = ['coalesce', ['get', `name:${locale}`], ['get', 'name:latin'], ['get', 'name']];
	const place = (
		id: string,
		classes: string[],
		minzoom: number,
		size: number[],
		color = p.label
	) => ({
		id,
		type: 'symbol' as const,
		source: 'base',
		'source-layer': 'place',
		minzoom,
		filter: ['in', ['get', 'class'], ['literal', classes]],
		layout: {
			'text-field': name,
			'text-font': FONT,
			'text-size': zoomed(...size),
			'text-max-width': 8,
			'symbol-sort-key': ['get', 'rank']
		},
		paint: { 'text-color': color, 'text-halo-color': p.halo, 'text-halo-width': 1.4 }
	});
	const road = (
		id: string,
		classes: string[],
		minzoom: number,
		width: number[],
		color: string
	) => ({
		id,
		type: 'line' as const,
		source: 'base',
		'source-layer': 'transportation',
		minzoom,
		filter: ['in', ['get', 'class'], ['literal', classes]],
		layout: { 'line-cap': 'round' as const, 'line-join': 'round' as const },
		paint: { 'line-color': color, 'line-width': zoomed(...width) }
	});

	return {
		version: 8,
		glyphs: `${origin}/api/map/fonts/{fontstack}/{range}.pbf`,
		sources: { base: { type: 'vector', url: `${origin}/api/map/planet` } },
		layers: [
			{ id: 'land', type: 'background', paint: { 'background-color': p.land } },
			{
				id: 'wood',
				type: 'fill',
				source: 'base',
				'source-layer': 'landcover',
				filter: ['==', ['get', 'class'], 'wood'],
				paint: { 'fill-color': p.wood }
			},
			{
				id: 'town',
				type: 'fill',
				source: 'base',
				'source-layer': 'landuse',
				minzoom: 8,
				filter: ['in', ['get', 'class'], ['literal', ['residential', 'suburb', 'neighbourhood']]],
				paint: { 'fill-color': p.town }
			},
			{
				id: 'water',
				type: 'fill',
				source: 'base',
				'source-layer': 'water',
				paint: { 'fill-color': p.water }
			},
			{
				id: 'river',
				type: 'line',
				source: 'base',
				'source-layer': 'waterway',
				minzoom: 8,
				filter: ['==', ['get', 'class'], 'river'],
				paint: { 'line-color': p.water, 'line-width': zoomed(8, 0.6, 14, 3) }
			},
			{
				id: 'border',
				type: 'line',
				source: 'base',
				'source-layer': 'boundary',
				filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
				paint: { 'line-color': p.border, 'line-width': 1, 'line-dasharray': [3, 2] }
			},
			road('road-minor', ['secondary', 'tertiary'], 10, [10, 0.4, 14, 2.5], p.roadMinor),
			road('road-main', ['trunk', 'primary'], 7, [7, 0.4, 14, 3.5], p.road),
			road('road-motorway', ['motorway'], 5, [5, 0.5, 14, 4], p.road),
			place('place-small', ['village', 'suburb'], 11, [11, 10, 14, 12]),
			place('place-town', ['town'], 8, [8, 10, 12, 13]),
			place('place-city', ['city'], 4, [5, 11, 10, 15], p.label)
		]
	} as StyleSpecification;
}

/** The page's own light or dark – as set in the footer, or the system's. */
export function prefersDark() {
	const theme = document.documentElement.dataset.theme;
	return (
		theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
	);
}

/** Calls back when the page switches between light and dark. Returns the unsubscribe. */
export function onThemeChange(run: () => void) {
	const media = matchMedia('(prefers-color-scheme: dark)');
	const observer = new MutationObserver(run);
	observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
	media.addEventListener('change', run);
	return () => {
		observer.disconnect();
		media.removeEventListener('change', run);
	};
}
