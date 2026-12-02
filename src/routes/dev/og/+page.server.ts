import { dev } from '$app/env';
import { error } from '@sveltejs/kit';

/** The pattern library – only in development, never in a build. */
export const load = () => {
	if (!dev) error(404);
};
