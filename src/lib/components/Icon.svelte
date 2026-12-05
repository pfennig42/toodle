<script lang="ts" module>
	/**
	 * The app's one icon set (24×24, 1.8 stroke, round caps) – no emoji, no icon font, no
	 * external requests. Add new icons here so everything keeps the same line.
	 */
	export const ICONS = {
		home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
		user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9a7 7 0 0 1 14 0',
		users:
			'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm-6 9a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M21 20a6 6 0 0 0-4-5.6',
		calendar:
			'M4 6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 10h16M8 3v4M16 3v4',
		pin: 'M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
		clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
		/* three sliders – "adjust this event", distinct from the app's gear */
		sliders: 'M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1M15 4v4M9 10v4M17 16v4',
		settings:
			'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.3l2-1.6-2-3.4-2.4 1a7.3 7.3 0 0 0-2.2-1.3L14.3 3h-4l-.4 2.4a7.3 7.3 0 0 0-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.6l-2 1.6 2 3.4 2.4-1a7.3 7.3 0 0 0 2.2 1.3l.4 2.4h4l.4-2.4a7.3 7.3 0 0 0 2.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3z',

		/* ways to travel */
		car: 'M5 16H3.5a.5.5 0 0 1-.5-.5V12l2.2-4.4a1 1 0 0 1 .9-.6h11.8a1 1 0 0 1 .9.6L21 12v3.5a.5.5 0 0 1-.5.5H19M9 16h6M3 12h18M7 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm10 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
		hand: 'M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-1V4.5a1.5 1.5 0 0 1 3 0V11m0-.5V6a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7h-.5A6.5 6.5 0 0 1 4 15.4L3.2 13a1.5 1.5 0 0 1 2.6-1.4L8 14',
		swap: 'M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7',
		train:
			'M7 3h10a2 2 0 0 1 2 2v10a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2zM5 11h14M9 14.5h.01M15 14.5h.01M8 18l-2 3m10-3 2 3',
		shrug: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 14h8',
		together:
			'M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 20a5.5 5.5 0 0 1 11 0m-1.6-3.7A5.5 5.5 0 0 1 21.5 20',
		navigate: 'M3 11 21 3l-8 18-2-8z',

		/* answers */
		check: 'M5 12.5 9.5 17 19 7.5',
		question: 'M9 9a3 3 0 1 1 4.2 2.75c-.7.3-1.2 1-1.2 1.75V14.5M12 18.5h.01',
		x: 'M6.5 6.5l11 11m0-11-11 11',
		'check-circle': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm-4-9 2.8 2.8L16 9.5',
		'x-circle': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 9l6 6m0-6-6 6',
		'help-circle':
			'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 17h.01',
		hourglass: 'M7 3h10M7 21h10M8 3v3.5a4 4 0 0 0 8 0V3M8 21v-3.5a4 4 0 0 1 8 0V21',

		/* actions */
		plus: 'M12 5v14M5 12h14',
		close: 'M6.5 6.5l11 11m0-11-11 11',
		'chevron-right': 'm9 5 7 7-7 7',
		'chevron-left': 'm15 5-7 7 7 7',
		'chevron-down': 'm5 9 7 7 7-7',
		'arrow-right': 'M5 12h14m-6-6 6 6-6 6',
		'arrow-left': 'M19 12H5m6-6-6 6 6 6',
		'arrow-up': 'M12 19V5m-6 6 6-6 6 6',
		'arrow-down': 'M12 5v14m-6-6 6 6 6-6',
		lock: 'M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zm2 0V7a4 4 0 0 1 8 0v4',
		mail: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm-1 1.5 9 6.5 9-6.5',
		share: 'M12 3v12M8 7l4-4 4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7',
		// ways to reach someone: phone, round chat (WhatsApp), square chat (Signal), plane (Telegram)
		phone:
			'M5.5 4h3l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5l1.5-2 4 1.5v3a1.5 1.5 0 0 1-1.5 1.5A16 16 0 0 1 4 5.5 1.5 1.5 0 0 1 5.5 4z',
		chat: 'M7.9 19.1A8.5 8.5 0 1 0 4.9 16.1L3.5 20.5z',
		'chat-square':
			'M5 4h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-4.5 4v-4H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z',
		send: 'M21 3 3 10.5l7 2.5 2.5 7.5zM10 13l11-10',
		copy: 'M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
		qr: 'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h2v2h-2zm4 4h2v2h-2zm-4 2h2m2-6h2',
		map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zm0 0v14m6-12v14',
		external: 'M14 4h6v6m0-6-9 9m7 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
		edit: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zm10-14 4 4',
		trash: 'M4 7h16m-10 4v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3',
		download: 'M12 4v11m-5-5 5 5 5-5M5 20h14',
		eye: 'M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
		link: 'M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
		logout: 'M15 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3M10 8l-4 4 4 4m-4-4h10',
		bell: 'M6 16v-5a6 6 0 1 1 12 0v5l2 2H4zm4 5h4',
		info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-10v5m0-8h.01',
		star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
		globe:
			'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
		sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0-13v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4',
		moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
		grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',

		/* question types in the form builder */
		'type-text': 'M5 7V5h14v2M12 5v14m-3 0h6',
		'type-long': 'M4 6h16M4 10h16M4 14h16M4 18h10',
		'type-number': 'M5 9h14M5 15h14M10 4 8 20m8-16-2 16',
		'type-single': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-6a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
		'type-multi': 'm4 7 2 2 3-3m-5 10 2 2 3-3m3-9h8m-8 10h8',
		'type-check':
			'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm3 8 3 3 5-6'
	} as const;

	export type IconName = keyof typeof ICONS;
</script>

<script lang="ts">
	let {
		name,
		size = 22,
		stroke = 1.8,
		label
	}: {
		name: IconName;
		size?: number;
		stroke?: number;
		/** Only for icons that stand alone and mean something; otherwise hidden from screen readers */
		label?: string;
	} = $props();
</script>

<svg
	class="icon"
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width={stroke}
	stroke-linecap="round"
	stroke-linejoin="round"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}><path d={ICONS[name]} /></svg
>

<style>
	.icon {
		flex-shrink: 0;
		vertical-align: -0.15em;
	}
</style>
