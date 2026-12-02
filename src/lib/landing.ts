/**
 * Texts of the start page (/ when logged out) and of /about. Longer prose than the rest of the
 * app, so it lives here per language instead of in single message keys.
 * The start page: a few personal lines, a picture, the example, and plainly what happens to
 * data and how the matching works. Features, fit and questions are on /about.
 * English is the source for new texts; the German version is translated by hand.
 * Style: short sentences, concrete, first person where it's personal, no sales pitch.
 */
import type { Locale } from './paraglide/runtime.js';

/** A sentence with one link in it. */
export type Linked = { before: string; link: string; after: string };

export type Home = {
	intro: { title: string; text: string; signature: string; cta: string; demo: string };
	/** what the animation shows, for screen readers – and its legend */
	scene: { label: string; driver: string; seeker: string; event: string };
	steps: { title: string; items: string[] };
	data: { title: string; items: string[] };
	matching: { title: string; items: string[] };
	more: string;
};

/* The source text of the start page. */
const enHome: Home = {
	intro: {
		title: 'Event sign-up with carpooling built in.',
		text: "I built toodle for events that are hard to reach without a car: a youth camp, a club weekend, a wedding in the countryside. When people sign up, they also say where they're starting from and whether they have room in their car. Then everyone can see who could take whom.",
		signature: 'pfennig',
		cta: 'Create an event',
		demo: 'Try the example'
	},
	scene: {
		label:
			'A map: two cars drive to the event and pick up three people on the way who need a ride.',
		driver: 'drives',
		seeker: 'needs a ride',
		event: 'the event'
	},
	steps: {
		title: 'How it works',
		items: [
			'You create the event: title, place, dates. Add your own questions if you need any.',
			'You share the link. Guests sign up without an account.',
			"Everyone who signed up sees who is on their way and gets in touch directly. toodle doesn't book seats."
		]
	},
	data: {
		title: 'What happens to your data',
		items: [
			'Stored: name, e-mail address, the days you come, your answers, and for each trip a starting point and a rough time.',
			'Other guests see the town or district of your starting point, never the address. Contact details are only shown to people at the same event.',
			'Registrations are deleted one year after the event. You can delete your account at any time.',
			'No analytics, no ads, no external scripts or fonts. The Content Security Policy only allows this server, which you can check in your browser.'
		]
	},
	matching: {
		title: 'How the matching works',
		items: [
			'Detours are estimated from the distance: straight line × 1.3 at 60 km/h. If an instance runs its own OSRM server, real driving times are used instead.',
			'The address search goes through this server to Photon (komoot), map tiles come from OpenStreetMap the same way. They get the search term or the map section, not your IP address.'
		]
	},
	more: 'Features and questions'
};

export type About = {
	title: string;
	intro: string;
	article: Linked;
	feedback: string;
	features: { title: string; groups: { title: string; items: string[] }[] };
	fit: { title: string; text: string; items: string[]; after: string };
	privacy: { title: string; items: string[] };
	costs: { title: string; before: string; after: string; coffee: string };
	faq: { title: string; items: { q: string; a: string }[] };
};

export type Landing = { home: Home; about: About };

const de: Landing = {
	// TODO(translate): German start page – the English source is used until it's translated.
	home: enHome,
	about: {
		title: 'Über toodle',
		intro:
			'toodle probiert eine Idee aus: Mitfahrgelegenheiten entstehen bei der Anmeldung zur Veranstaltung, nicht in einer eigenen App. Wer sich sowieso anmeldet, sagt dabei auch, von wo die Anreise losgeht.',
		article: {
			before: 'Wie es dazu kam, steht ausführlich im Blog: ',
			link: 'Tüdelü, bis später!',
			after: ''
		},
		feedback:
			'Ob die Idee aufgeht, zeigt sich erst im Einsatz. Wenn du toodle für eine Veranstaltung nutzt, freue ich mich über Rückmeldung, was funktioniert hat und was nicht.',
		features: {
			title: 'Funktionen',
			groups: [
				{
					title: 'Bei der Anmeldung',
					items: [
						'Hin- und Rückfahrt getrennt. Die Rückfahrt übernimmt die Hinfahrt, bis du sie änderst.',
						'Mehrere Abholorte, zum Beispiel zu Hause oder am Bahnhof im Nachbarort.',
						'Gespeicherte Orte aus dem Profil. Bei der nächsten Anmeldung ist das ein Klick.',
						'Änderbar bis zum Anmeldeschluss, die Reiseangaben auch danach.'
					]
				},
				{
					title: 'Beim Mitfahren',
					items: [
						'Passende Fahrten, sortiert nach geschätztem Umweg.',
						'Kontakt über den Weg, den die Person angegeben hat: Telefon, Signal, WhatsApp, Telegram oder E-Mail.',
						'Eintragen, wer bei wem mitfährt. Unverbindlich, aber alle sehen den Stand.',
						'Hinweis per Mail, wenn jemand Passendes dazukommt. Abbestellbar.'
					]
				},
				{
					title: 'Für die Orga',
					items: [
						'Teilnehmendenliste mit allen Antworten, als CSV exportierbar.',
						'Übersicht pro Tag, wer da ist. Zum Planen von Essen und Betten.',
						'Übersicht, wer noch keine Mitfahrt hat. Zuordnungen kann die Orga selbst eintragen.',
						'Einstellbar, wie viel die Teilnehmenden voneinander sehen.',
						'Mehrere Personen in der Orga. Veranstaltungen vom Vorjahr kopieren.'
					]
				}
			]
		},
		fit: {
			title: 'Wann es sich lohnt',
			text: 'toodle hilft vor allem, wenn drei Dinge zusammenkommen:',
			items: [
				'Der Ort ist mit Bus und Bahn schlecht erreichbar.',
				'Die Veranstaltung hat einen festen Beginn und ein festes Ende.',
				'Die Teilnehmenden kommen grob aus ähnlichen Richtungen.'
			],
			after:
				'Also das Sommerfest, die Freizeit oder die Hochzeit auf dem Land. Mitten in der Stadt oder bei offenen Zeiten bringt die Mitfahr-Übersicht wenig.'
		},
		privacy: {
			title: 'Daten',
			items: [
				'Andere Teilnehmende sehen nur Ort oder Stadtteil, nie deine Adresse.',
				'Kontaktwege sehen nur Teilnehmende derselben Veranstaltung.',
				'Login per Link in der Mail. Ein Passwort ist freiwillig.',
				'Dein Konto samt Anmeldungen kannst du jederzeit selbst löschen.'
			]
		},
		costs: {
			title: 'Kosten',
			before:
				'toodle ist kostenlos und bleibt es. Es gibt keine Werbung, kein Tracking und keinen Bezahl-Tarif. Die Seite läuft auf einem eigenen Server und wird von ',
			after: ' in der Freizeit gebaut.',
			coffee: 'Wenn du mich und das Projekt unterstützen willst, lad mich auf einen Kaffee ein:'
		},
		faq: {
			title: 'Kurze Fragen',
			items: [
				{
					q: 'Brauchen meine Gäste ein Konto?',
					a: 'Nein. Zum Anmelden reichen Name und E-Mail. Wer später wieder rein will, bekommt einen Link per Mail. Ein Passwort ist freiwillig.'
				},
				{
					q: 'Wer sieht, von wo ich komme?',
					a: 'Die Orga und, je nach Einstellung der Veranstaltung, die anderen Teilnehmenden. Angezeigt wird nur der Ort oder Stadtteil, nie deine Adresse. Im Anmeldeformular steht, wer deine Fahrt sieht.'
				},
				{
					q: 'Bucht toodle Plätze oder teilt mich einem Auto zu?',
					a: 'Nein. toodle sortiert nur, wer passen könnte. Absprechen tut ihr euch selbst, per Nachricht, Anruf oder in der Gruppe.'
				},
				{
					q: 'Was passiert nach der Veranstaltung mit den Daten?',
					a: 'Erst mal nichts. Die Veranstaltung bleibt, damit man sie nächstes Jahr wiederverwenden kann. Die Orga kann sie archivieren oder löschen. Dein Konto samt Anmeldungen kannst du jederzeit selbst löschen.'
				}
			]
		}
	}
};

// TODO en/fr/nl: translate once the German text is settled; until then German is shown.
const texts: Partial<Record<Locale, Landing>> = { de };

export const landing = (locale: Locale): Landing => texts[locale] ?? de;
