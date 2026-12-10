/**
 * Texts of the start page (/ when logged out) and of /about. Longer prose than the rest of the
 * app, so it lives here per language instead of in single message keys.
 * The start page: a short description, the demo film, the example, and plainly what happens to
 * data and how the matching works. Features, fit and questions are on /about.
 * English is the source for new texts; the German version is translated from it.
 * Style: short sentences, concrete, first person where it's personal, no sales pitch.
 */
import type { Locale } from './paraglide/runtime.js';

/** A sentence with one link in it. */
export type Linked = { before: string; link: string; after: string };

export type Home = {
	intro: { title: string; text: string; cta: string; demo: string };
	/** what the demo film shows, for screen readers */
	video: string;
	steps: { title: string; items: string[] };
	data: { title: string; items: string[] };
	matching: { title: string; items: string[] };
	more: string;
};

/* The source text of the start page. */
const enHome: Home = {
	intro: {
		title: 'Event sign-up with carpooling built in.',
		text: "Guests sign up for your event as usual and can say right away where they're starting from and whether they have free seats in their car. toodle brings this together and shows who can give whom a ride. That makes travelling there together easy, especially for events that are hard to reach without a car.",
		cta: 'Create an event',
		demo: 'Try the example'
	},
	video:
		'A short film: Anne creates a wine festival and adds her own question; the rides come with it. Lena signs up and says she needs a ride. Everyone who signed up appears on a map, and Lena rides with Kemal, who drives right past.',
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
			'Other guests see the town or district of your starting point and, on the map, a point rounded to a 500 m square. Never the address. Contact details are only shown to people at the same event.',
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

const deHome: Home = {
	intro: {
		title: 'Anmeldung für Veranstaltungen, mit Fahrgemeinschaften gleich dabei.',
		text: 'Gäste melden sich ganz normal zu deiner Veranstaltung an und können direkt angeben, von wo sie losfahren und ob sie noch Plätze im Auto frei haben. toodle bringt die Infos zusammen und zeigt, wer wen mitnehmen kann. So wird die gemeinsame Anreise ganz einfach – gerade bei Veranstaltungen, die sonst nur schwer ohne Auto zu erreichen sind.',
		cta: 'Veranstaltung anlegen',
		demo: 'Beispiel ausprobieren'
	},
	video:
		'Ein kurzer Film: Anne legt ein Weinfest an und fügt eine eigene Frage hinzu, die Mitfahrten sind schon dabei. Lena meldet sich an und sagt, dass sie eine Mitfahrt sucht. Alle Angemeldeten erscheinen auf einer Karte, und Lena fährt bei Kemal mit, der direkt an ihr vorbeifährt.',
	steps: {
		title: 'So funktioniert es',
		items: [
			'Du legst die Veranstaltung an: Titel, Ort, Termin. Eigene Fragen kannst du dazunehmen, wenn du welche brauchst.',
			'Du teilst den Link. Gäste melden sich ohne Konto an.',
			'Alle Angemeldeten sehen, wer auf ihrem Weg liegt, und melden sich direkt beieinander. toodle bucht keine Plätze.'
		]
	},
	data: {
		title: 'Was mit deinen Daten passiert',
		items: [
			'Gespeichert werden: Name, E-Mail-Adresse, an welchen Tagen du kommst, deine Antworten und für jede Fahrt ein Startpunkt und eine ungefähre Uhrzeit.',
			'Andere Gäste sehen den Ort oder Stadtteil, an dem deine Fahrt losgeht, und auf der Karte einen Punkt, der auf ein 500‑m‑Quadrat gerundet ist. Nie die Adresse. Kontaktwege sehen nur Leute derselben Veranstaltung.',
			'Anmeldungen werden ein Jahr nach der Veranstaltung gelöscht. Dein Konto kannst du jederzeit löschen.',
			'Keine Statistik-Tools, keine Werbung, keine fremden Skripte oder Schriften. Die Content Security Policy lässt nur diesen Server zu, das kannst du im Browser nachprüfen.'
		]
	},
	matching: {
		title: 'Wie toodle Fahrten zusammenbringt',
		items: [
			'Umwege werden aus der Entfernung geschätzt: Luftlinie × 1,3 bei 60 km/h. Betreibt eine Instanz einen eigenen OSRM-Server, rechnet toodle stattdessen mit echten Fahrzeiten.',
			'Die Adresssuche läuft über diesen Server zu Photon (komoot), Kartenkacheln kommen auf demselben Weg von OpenStreetMap. Die Dienste bekommen den Suchbegriff oder den Kartenausschnitt, aber nicht deine IP-Adresse.'
		]
	},
	more: 'Funktionen und Fragen'
};

const de: Landing = {
	home: deHome,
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
				'Andere Teilnehmende sehen Ort oder Stadtteil und auf der Karte einen auf 500 m gerundeten Punkt, nie deine Adresse.',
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
					a: 'Die Orga und, je nach Einstellung der Veranstaltung, die anderen Teilnehmenden. Angezeigt werden der Ort oder Stadtteil und auf der Karte ein Punkt, der auf ein 500‑m‑Quadrat gerundet ist, nie deine Adresse. Im Anmeldeformular steht, wer deine Fahrt sieht.'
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
/* English start page for everyone but German; the about page exists in German only so far. */
const en: Landing = { ...de, home: enHome };
const texts: Partial<Record<Locale, Landing>> = { de, en };

export const landing = (locale: Locale): Landing => texts[locale] ?? en;
