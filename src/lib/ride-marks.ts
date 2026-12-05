import type { IconName } from '#lib/components/Icon.svelte';

/**
 * How someone looks on the ride map (and in its legend and table) – the same rule everywhere:
 * - `open`: one of your options – a driver with room when you look for a ride, someone
 *   still looking when you drive. Filled, the loudest thing on the map.
 * - `other`: still open, but not for you (another seeker when you seek). Only outlined.
 * - `done`: sorted out already – a full car, or riding with someone. Small and grey.
 */
export type MarkKind = 'driver' | 'seeker' | 'flexible';
export type MarkState = 'open' | 'other' | 'done';
export type ViewerRole = 'driver' | 'seeker' | 'flexible' | 'other';

export const MARK_ICON: Record<MarkKind | 'event', IconName> = {
	driver: 'car',
	seeker: 'hand',
	flexible: 'swap',
	event: 'pin'
};

export function markState(role: ViewerRole, kind: MarkKind, settled: boolean): MarkState {
	if (settled) return 'done';
	if (kind === 'flexible' || role === 'flexible' || role === 'other') return 'open';
	return (role === 'driver') === (kind === 'seeker') ? 'open' : 'other';
}
