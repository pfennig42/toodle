/**
 * One short confirmation at a time („Link kopiert“, „Gespeichert“), shown at the bottom
 * of the screen and gone after a few seconds. Rendered once in the root layout.
 */
type Action = { label: string; run: () => void | Promise<void> };
type Toast = { id: number; text: string; tone: 'success' | 'info'; action?: Action };

let current = $state<Toast | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;
let next = 1;

export const toast = {
	get current() {
		return current;
	},
	/** With an action (e.g. „Undo“) it stays a little longer, so there's time to press it. */
	show(text: string, tone: Toast['tone'] = 'success', ms = 3500, action?: Action) {
		clearTimeout(timer);
		current = { id: next++, text, tone, action };
		timer = setTimeout(() => (current = null), ms);
	},
	/** Runs the toast's action and closes it. */
	act() {
		const action = current?.action;
		this.dismiss();
		void action?.run();
	},
	dismiss() {
		clearTimeout(timer);
		current = null;
	}
};
