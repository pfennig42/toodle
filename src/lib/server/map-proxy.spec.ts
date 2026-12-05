import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/env/private', () => ({
	TILE_URL: 'https://tiles.example/{z}/{x}/{y}.png',
	MAP_TILES_URL: 'https://vector.example/',
	ORIGIN: 'https://toodle.test'
}));
const { getMapFile, mapPathAllowed } = await import('./map-proxy.js');

describe('map proxy', () => {
	it('lets through only the index, tiles and label fonts', () => {
		expect(mapPathAllowed('planet')).toBe(true);
		expect(mapPathAllowed('planet/20261122_124456_pt/9/267/174.pbf')).toBe(true);
		expect(mapPathAllowed('fonts/Noto Sans Bold/0-255.pbf')).toBe(true);
		expect(mapPathAllowed('styles/positron')).toBe(false);
		expect(mapPathAllowed('planet/../../etc/passwd')).toBe(false);
		expect(mapPathAllowed('fonts/../x/0-255.pbf')).toBe(false);
		expect(mapPathAllowed('natural_earth/ne2sr/1/0/0.png')).toBe(false);
	});

	it('points the index at toodle instead of the tile server', async () => {
		const index = { tiles: ['https://vector.example/planet/v1/{z}/{x}/{y}.pbf'] };
		const fetchMock = vi.fn(async () => new Response(JSON.stringify(index)));
		vi.stubGlobal('fetch', fetchMock);
		const file = await getMapFile('planet', 'https://toodle.test');
		expect(fetchMock).toHaveBeenCalledWith('https://vector.example/planet', expect.anything());
		expect(JSON.parse(new TextDecoder().decode(file.body)).tiles).toEqual([
			'https://toodle.test/api/map/planet/v1/{z}/{x}/{y}.pbf'
		]);
		// font names with spaces reach the tile server encoded
		await getMapFile('fonts/Noto Sans Bold/0-255.pbf', 'https://toodle.test');
		expect(fetchMock).toHaveBeenLastCalledWith(
			'https://vector.example/fonts/Noto%20Sans%20Bold/0-255.pbf',
			expect.anything()
		);
		vi.unstubAllGlobals();
	});
});
