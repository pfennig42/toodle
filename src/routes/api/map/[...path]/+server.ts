import { error } from '@sveltejs/kit';
import { createRateLimiter } from '#lib/server/auth/rate-limit.js';
import { getMapFile, mapPathAllowed } from '#lib/server/map-proxy.js';
import { fromOwnPage, TileBusyError } from '#lib/server/tiles.js';
import type { RequestHandler } from './$types';

// A map view needs ~15 tiles and a few font files, panning and zooming a few dozen more.
const perMinute = createRateLimiter(300, 60 * 1000);
const perHour = createRateLimiter(2000, 60 * 60 * 1000);

export const GET: RequestHandler = async ({ params, request, url, getClientAddress }) => {
	if (!mapPathAllowed(params.path)) error(404, 'Not a map file');
	// for the maps on toodle's own pages – not a tile server for other sites and scripts
	if (!fromOwnPage(request.headers, url.origin)) error(403, 'Map for toodle pages only');
	const ip = getClientAddress();
	if (!perMinute.take(ip) || !perHour.take(ip)) error(429, 'Too many requests');
	try {
		const { body, type } = await getMapFile(params.path, url.origin);
		return new Response(body as BodyInit, {
			headers: {
				'content-type': type,
				'cache-control': `private, max-age=${params.path === 'planet' ? 3600 : 604800}`
			}
		});
	} catch (err) {
		if (err instanceof TileBusyError) error(503, 'Map busy, try again later');
		console.error('[map]', err);
		error(502, 'Map server unavailable');
	}
};
