/**
 * Initials and a stable color per name – faces without photos. The same name always gets
 * the same hue, so people are recognizable across lists.
 */
export function initials(name: string | null | undefined): string {
	const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
	if (!parts.length) return '?';
	const first = [...parts[0]][0] ?? '';
	const last = parts.length > 1 ? ([...parts[parts.length - 1]][0] ?? '') : '';
	return (first + last).toUpperCase();
}

export function hue(name: string | null | undefined): number {
	let h = 0;
	for (const ch of (name ?? '').trim().toLowerCase()) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
	// a calm range of the color wheel, in steps far enough apart to tell neighbours apart
	return (h % 12) * 30;
}
