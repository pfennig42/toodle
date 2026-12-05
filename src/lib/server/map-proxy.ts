/**
 * The vector map on the ride page (OpenFreeMap by default), fetched through the app like the
 * raster tiles: visitors' IP addresses are not passed on. Only the three kinds of files the
 * map needs are let through – the tile index, the tiles and the label fonts.
 */
import { MAP_TILES_URL } from '$app/env/private';
import { cached } from './tiles.js';

const ALLOWED = [
	// the index (TileJSON): which tile set is current
	/^planet$/,
	/^planet\/[\w-]{1,40}\/\d{1,2}\/\d{1,6}\/\d{1,6}\.pbf$/,
	// label glyphs, by font and Unicode range
	/^fonts\/[A-Za-z ]{1,40}\/\d{1,5}-\d{1,5}\.pbf$/
];

/** Whether a path below /api/map is one of the map's own files. */
export const mapPathAllowed = (path: string) => ALLOWED.some((re) => re.test(path));

const HOUR = 60 * 60 * 1000;

const base = () => MAP_TILES_URL.replace(/\/+$/, '');

export async function getMapFile(path: string, origin: string, now = Date.now()) {
	const url = `${base()}/${path.split('/').map(encodeURIComponent).join('/')}`;
	// the index points to the current tile set, which changes about weekly
	const file = await cached(`map:${path}`, url, now, path === 'planet' ? HOUR : undefined);
	if (path !== 'planet') return file;
	// the index names the tile server's URLs – the browser asks us instead
	const text = new TextDecoder().decode(file.body).replaceAll(`${base()}/`, `${origin}/api/map/`);
	return { ...file, body: new TextEncoder().encode(text), type: 'application/json' };
}
