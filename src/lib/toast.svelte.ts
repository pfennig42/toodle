/**
 * One short confirmation at a time („Link kopiert“, „Gespeichert“), shown at the bottom
 * of the screen and gone after a few seconds. Rendered once in the root layout.
 */
type Toast = { id: number; text: string; tone: 'success' | 'info' };

let current = $state<Toast | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
let next = 1;

export const toast = {
	get current() {
		return current;
	},
	show(text: string, tone: Toast['tone'] = 'success', ms = 3500) {
		clearTimeout(timer);
		current = { id: next++, text, tone };
		timer = setTimeout(() => (current = null), ms);
	},
	dismiss() {
		clearTimeout(timer);
		current = null;
	}
};
