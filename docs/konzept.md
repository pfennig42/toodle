# toodle.lu – Konzept & Plan

> _Tüddelü – bis bald._ Veranstaltungsanmeldung, bei der die Mitfahrgelegenheit nebenbei sichtbar wird.

## 1. Leitidee

Mitfahrgelegenheiten scheitern selten am Willen, sondern am Aufwand. Autofahrende nehmen gerne Leute aus ihrer
Peergroup mit, wollen dafür aber nichts extra eintragen, buchen oder verwalten. toodle koppelt deshalb die ohnehin
nötige Anmeldung zu einer Veranstaltung mit der Frage „Wie kommst du hin?“ – und macht sichtbar, wer von wo fährt.

**Prinzipien**

1. **Sichtbarkeit statt Vermittlung.** toodle zeigt, wer wann von wo fährt oder sucht. Absprachen passieren dort, wo
   sie sowieso passieren (Telefon, Messenger). Keine Buchungen, keine Platzverwaltung, kein In-App-Chat.
2. **Null Mehraufwand für Fahrende.** Fahren = ein Klick bei der Anmeldung. Alles weitere ist optional.
3. **Formular zuerst.** Die Anmeldung ist ein normales Formular (à la Nextcloud Forms). Die Reise-/Mitfahrangabe ist
   ein spezieller, optionaler Feldtyp darin.
4. **Wiederverwenden statt neu eingeben.** Orte (Zuhause, Arbeit, Bahnhof …) werden einmal im Profil gespeichert;
   Events lassen sich duplizieren.
5. **Neutral & selbst hostbar.** Kein Marketing, kein Corporate-Look, keine Tracker. Ein Container, eine Datenbankdatei.

## 2. Lehren aus Version 1

| Version 1                                             | Erfahrung                             | Version 2                                         |
| ----------------------------------------------------- | ------------------------------------- | ------------------------------------------------- |
| Automatisches Matching und Zuordnung in Autos (Motis) | Leute stimmen sich trotzdem extern ab | Sortierte Liste „Wer passt zu dir“ + Kontaktlinks |
| Fahrten buchen, Plätze/Gepäck verwalten               | Wurde nie gepflegt                    | Fällt weg; nur ein Status pro Fahrt               |
| Anonym, ohne E-Mail                                   | Kein Vertrauen, keine Kontinuität     | E-Mail-Pflicht, Login per Magic Link              |
| Events löschen sich selbst                            | Keine Wiederverwendung                | Dashboard, Archiv, Duplizieren                    |
| Pro Event alles neu eingeben                          | Hoher Aufwand                         | Gespeicherte Orte im Profil                       |

## 3. Rollen

Es gibt keine getrennten Nutzertypen. Jede Person kann Events anlegen (→ Veranstalter:in dieses Events) und sich
für Events anmelden. Fahrende sind Teilnehmende, die bei einer Fahrt „Auto“ gewählt haben.

Ein Event kann mehrere Veranstalter:innen haben (Co-Orga per Einladung).

## 4. Funktionen

### 4.1 Account & Profil

- E-Mail ist Pflicht. Login wahlweise per **Passwort** (optional im Profil setzbar – angenehm für Menschen mit
  Passwortmanager) oder per **Login-Mail** mit Link und 6-stelligem Code (immer verfügbar, Fallback und
  „Passwort vergessen“ zugleich).
- Profil: Anzeigename, bevorzugte Kontaktwege (Telefon, Signal, WhatsApp, Telegram, E-Mail – jeweils optional,
  Sichtbarkeit nur für Mitteilnehmende eines Events), Sprache, Theme.
- **Gespeicherte Orte**: Name („Zuhause“, „Arbeit“, „Bhf. Musterstadt“) + Koordinate über Adresssuche/Karte.
  Angezeigt wird anderen nur ein grober Ortsname (Ort/Stadtteil), nie die Adresse; auf der Mitfahr-Karte ein Punkt,
  der auf die Mitte eines 500-m-Quadrats gerundet ist (genau dieselben Leute wie in den Listen).
- Kurzes Onboarding beim ersten Login: Name, ein Kontaktweg, ein bis zwei Orte – alles überspringbar.

### 4.2 Veranstalter-Dashboard

- Liste eigener Events: Entwurf · offen · Anmeldung geschlossen · vergangen · archiviert.
- Event anlegen: Titel, Beschreibung, Ort (Karte), Zeitraum (Start/Ende, mehrtägig), Anmeldefrist, optional
  Kapazität.
- **Duplizieren** (inkl. Formular, ohne Anmeldungen) – z. B. „Sommerfreizeit 2027“ aus 2026.
- Öffentlicher Link (unratbarer Slug) + QR-Code zum Teilen.
- Co-Orga einladen.
- Events löschen sich nie automatisch; Archivieren ist manuell.

### 4.3 Formular-Builder

Normales Formular mit Feldtypen:

- Kurztext, Langtext, Zahl, Datum/Uhrzeit
- Einfachauswahl, Mehrfachauswahl, Checkbox (z. B. „vegetarisch“)
- **Reise** (Spezialfeld, optional, max. einmal pro Formular) → siehe 4.4

Felder können Pflicht oder optional sein, haben eine Reihenfolge und einen Hilfetext. Das Formular ist bewusst
schlicht – keine Bedingungslogik im MVP.

Der Name und die E-Mail sind keine Formularfelder: Sie kommen aus dem Account – bei Gästen (ohne Login, siehe 5)
stehen sie ganz am Ende des Formulars.

### 4.4 Feldtyp „Reise“

> **Stand (nach Nutzertests):** Im Formular zuerst: 🤝 Gemeinsam fahren · 🤷 Egal (= Keine Angabe). Nur bei
> „Gemeinsam fahren“ folgt: 🙋 Suche Mitfahrt · 🚗 Auto · 🔄 Flexibel.
> „ÖV“ ist in „Suche Mitfahrt“ aufgegangen: Wer mitfahren will, nennt einen oder mehrere Abholorte (zu Hause, Bahnhof …,
> Uhrzeit optional). Beim Auto kommt zuerst „Nimmst du Leute mit?“ – Ort und Zeit nur, wenn ja. Der Tag ist aus der
> Veranstaltung vorbelegt, die Uhrzeit optional. Die Abreise übernimmt die Anreise, bis man sie ändert. Ältere
> ÖV-Angaben werden weiter angezeigt und abgeglichen.
> „Flexibel“: kann selbst fahren oder mitfahren, je nach Bedarf. Angegeben wird nur der Startort (+ Zeit/Notiz
> optional); man erscheint bei den Fahrer:innen _und_ bei den Suchenden. Sobald man jemanden mitnimmt, ist man nur
> noch Fahrer:in – sobald man mitfährt, nur noch Mitfahrer:in (keine Ketten).
> Offen ist nur, was alle beantworten (Wie? · Platz frei? · Von wo?). Tag als Text („Fr., 27. Nov. · ändern“),
> Uhrzeit, Notiz und weitere Abholorte hinter „+ …“; der erste Ort wird still als „Zuhause“ gespeichert (keine
> Bezeichnung, kein Häkchen). Solange die Abreise der Anreise folgt, ist sie nur eine Zeile („↩ Rückfahrt genauso ·
> anders zurück?“).
> Darunter eine eingeklappte Karte („Auf der Karte zeigen“, Leaflet erst beim Öffnen geladen): ★ Veranstaltungsort und die
> gewählten Orte nummeriert; ein Klick in die Karte sucht die Adresse dort (Photon `/reverse`) und fügt sie als
> weiteren Abholort bzw. als Startort hinzu. Kacheln laufen über `/api/tiles` (`TILE_URL`, Cache im Speicher), damit
> die IP-Adressen der Gäste nicht beim Kachel-Server landen.
> Kompakter (Dez. 2026): die erste Frage ist ein kleiner Umschalter („Fahrgemeinschaft | Komme selbst hin“, die
> Erklärung als Tooltip), die Wahl darunter einzeilige Kacheln. Tag · „+ Uhrzeit“ · „+ Notiz“ · „+ weiterer Ort“ ·
> „Karte“ stehen zusammen in einer Zeile; kein Rahmen mehr um die Details.

Erfasst Hin- und Rückfahrt getrennt. Pro Richtung:

| Angabe        | Beispiel                                            |
| ------------- | --------------------------------------------------- |
| Wann          | Fr ca. 12:00 / „nach Ende“                          |
| Von bzw. nach | gespeicherter Ort _Arbeit_ oder neuer Ort           |
| Wie           | 🚗 Auto · 🚆 ÖV · 🙋 suche Mitfahrt · 🤷 noch offen |

Zusätzlich je nach Modus:

- **🚗 Auto → Status** (jederzeit änderbar, ein Tap):
  - _nehme gerne Leute mit_ (Standard)
  - _Auto ist voll_
  - _nehme niemanden mit_ (z. B. weil Einkauf/Umweg geplant) – optional mit kurzem Grund
    Fahrende ohne Mitnahme bleiben trotzdem sichtbar (ausgegraut): Information für die Orga und für Absprachen
    („fährst du doch direkt?“).
- **🚆 ÖV → „letzte Meile“** (optional): _„Ich komme bis Bhf. X um ca. 16:40 und würde mich über eine Abholung
  freuen.“_ Es können **mehrere Alternativen** angegeben werden (max. 5): _„… in Waldheim um 16:40 oder in Talhausen
  um 17:10 – je nachdem, wer mich einsammeln kann.“_ Bei der Abreise entsprechend als Absetzpunkte („Bringt mich
  jemand zu Bhf. X oder Y?“). Jeder Abholpunkt ist ein Suchpunkt; in der Mitfahr-Ansicht zählt pro fahrender Person
  die Alternative mit dem kleinsten Umweg. Die Bahnhofssuche bevorzugt Treffer nahe der Veranstaltung.
- **🙋 suche Mitfahrt**: Suchpunkt ist der Start- bzw. Zielort.

Bei mehrtägigen Events ist das Datum von Hin- und Rückfahrt aus den Tagen der Zusage (4.8) vorbelegt: Anreise am
ersten, Abreise am letzten Tag mit ✓ oder ?. Ist der letzte Tag nur ein „?“, steht in der Mitfahr-Ansicht
„Rückfahrt noch unsicher“. Ältere Anmeldungen ohne Tagesangaben: Die Anwesenheit ergibt sich wie bisher aus
Hin-/Rückfahrt.

### 4.5 Mitfahr-Ansicht

Für angemeldete Teilnehmende, getrennt nach Hin- und Rückfahrt. Zeigt die jeweils passenden Personen:

- Wer sucht (inkl. letzte Meile) → sieht Fahrende, sortiert nach geschätztem Umweg und Zeitnähe.
- Wer fährt → sieht Suchende, deren Suchpunkt auf der eigenen Strecke liegt.

```
Hinfahrt Fr · Du: ÖV bis Bhf. Waldheim ~16:40, suchst Abholung

🚗 Anna M.    Köln-Lindenthal   Fr ~15:00   +3 min    nimmt mit        [Signal] [Tel]
🚗 Jonas K.   Bonn              Fr ~16:00   +6 min    Auto voll
🚗 Mia R.     Siegen            Fr ~14:00   +2 min    nimmt niemanden mit
🙋 Lea S.     Bhf. Waldheim     Fr ~16:40   sucht auch                 [WhatsApp]
```

**Umwegschätzung** (bewusst simpel, einheitlich für ganze Strecke und letzte Meile):
`Umweg ≈ (d(Start, Suchpunkt) + d(Suchpunkt, Ziel) − d(Start, Ziel)) × Faktor`, d = Luftlinie, Faktor ~1,3,
umgerechnet in Minuten. Rückfahrt spiegelbildlich. Echtes Routing ist eine spätere Option, nicht MVP.

**Mitfahr-Zuordnung (weiches Signal)**: „Ich fahre bei Anna mit“ / „Ich nehme Lea mit“. Unverbindlich, ohne
Bestätigungsschritt; dient dem Überblick („Lea ist versorgt“). Setzen können es:

- die beiden beteiligten Personen,
- **die Veranstaltungsleitung manuell** (z. B. wenn sie mitbekommen hat, wer bei wem mitfährt).

Wer zugeordnet ist, verschwindet in den Listen anderer nach unten bzw. wird als „versorgt“ markiert.

**Sichtbarkeit** (pro Veranstaltung, `event.ride_visibility`). Die Orga sieht immer alles; Teilnehmende je nach Stufe:

| Stufe                      | Teilnehmende sehen                                                                                                                                                                                                                                                                                   | Zuordnen                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Öffentlich (Standard)      | alle Fahrenden und Suchenden                                                                                                                                                                                                                                                                         | Beteiligte + Orga                                |
| Halböffentlich (`matched`) | nur passende Fahrten: Suchende sehen Fahrende mit freiem Platz, Fahrende sehen offene Suchende, jeweils Umweg ≤ 20 min und passende Zeit (dasselbe Kriterium wie die Hinweis-Mails), höchstens 8. Dazu die eigenen Zuordnungen. Der Rest nur als Anzahl; wer bei anderen mitfährt, bleibt verborgen. | Beteiligte (nur mit angezeigten Treffern) + Orga |
| Intern                     | nur die eigene Fahrt und die von der Orga zugeteilte Person (mit Kontakt); keine Treffer-Hinweise                                                                                                                                                                                                    | nur Orga                                         |

Gefiltert wird auf dem Server, bevor Daten an den Browser gehen. Ab 100 erwarteten Personen (Max. Teilnehmende) oder
Anmeldungen empfiehlt toodle „Halböffentlich“. Wird die Sichtbarkeit nach den ersten Anmeldungen erweitert, muss die
Orga das bestätigen. Im Anmeldeformular steht, wer die eigene Fahrt sieht.

### 4.6 Orga-Übersicht

- Teilnehmendenliste mit allen Formularantworten, filter-/sortierbar, **CSV-Export**. Gruppiert nach
  Dabei · Klärt noch · Warteliste · Abgesagt (mit Kommentar); im CSV Status und eine Spalte pro Tag.
- **Belegung pro Tag** (wer ist wann da) aus den Tagesangaben (4.8): „Sa: 14 ✓ · 3 ?“ – Grundlage für Essens- und
  Raumplanung; Zusammenfassung von Auswahlfeldern („12 × vegetarisch“).
- **Mobilitätsübersicht**: wie viele Auto/ÖV/suchend/offen; wer hat noch keine Lösung; alle Zuordnungen.
  Hier kann die Orga Zuordnungen manuell setzen/lösen.
- Teilnehmende manuell hinzufügen (Name + E-Mail; die Person bekommt eine Mail zum Ergänzen) und entfernen.
- **Warteliste**: Ist die Kapazität erreicht, trägt man sich auf die Warteliste ein. Wird ein Platz frei (Abmeldung,
  mehr Plätze), rückt die erste Person automatisch nach und bekommt eine Mail; die Orga kann auch direkt aufnehmen.
- **Rundmail** an alle Angemeldeten (optional auch die Warteliste), Antworten an die Kontaktadresse, höchstens 5 pro
  Tag.

### 4.7 Benachrichtigungen (nach MVP)

Per E-Mail, später Web-Push (PWA):

- an Suchende: „Neu: Anna fährt Freitag aus Köln, ca. 3 min Umweg.“
- an Fahrende: „2 Leute auf deiner Strecke suchen noch eine Mitfahrt.“ – der eigentliche soziale Hebel.
- Erinnerungen: Reise noch „offen“; „Bald geht's los“ 2 Tage vor Beginn (die Leute sind ja schon angemeldet – eine
  Erinnerung an die Anmeldefrist bringt ihnen nichts).
- Termin oder Ort geändert → Mail an alle (abwählbar), Reisetage wandern mit; Veranstaltung gelöscht → Absage.
- Jede Benachrichtigungsart abbestellbar.

Umgesetzt (M6): Anmeldebestätigung mit Kalendereintrag; Mitfahr-Hinweise als Sammelmail (Umweg ≤ 20 min, Zeit passt;
höchstens alle 3 h, jede Person nur einmal); Hinweis an Betroffene, wenn jemand anderes – z. B. die Orga – eine
Mitfahrt einträgt; einmalige Erinnerung bei offener Reise (7 Tage vorher bzw. 2 Tage vor Anmeldeschluss). Abbestellen
pro Art im Profil oder per Link ohne Login (Bestätigung per Knopf, damit Mail-Scanner nichts auslösen).

Neu mit 4.8: Wer noch „?“-Tage hat und eine E-Mail-Adresse angegeben hat, bekommt einmal „Weißt du schon mehr?“
(3 Tage vor Anmeldeschluss, ohne Frist 7 Tage vor Beginn) mit Link zur eigenen Zusage. Abbestellbar wie alle anderen.

**Aufbau der Event-Seite**: Wer noch nicht geantwortet hat, sieht Einladungstext, dann das Raster (4.8). Wer
geantwortet hat, sieht die eigene Antwort zuerst – kompakt: Status, eine Zeile pro Richtung, „Mitfahrten ansehen“
und „Ändern“; Formularantworten eingeklappt unter „Deine Angaben“. Der Einladungstext steht dann darunter, gekürzt
mit „mehr lesen“. Ganz unten „Wer kommt?“ (4.9). Die Orga sieht oben „Das ist deine Veranstaltung · Bearbeiten ·
Zur Verwaltung“.

### 4.8 Zusage: dabei · klär ich noch · leider nicht

Auf der Event-Seite steht direkt ein Raster wie bei einer Terminumfrage (Nextcloud Polls, Doodle): eine Zeile pro
Tag mit ✓ / ? / ✗ (eintägig: eine Zeile), darunter „Weiter“. Nicht angeklickte Tage zählen als ✗. Aus den Tagen
ergibt sich die Antwort und damit, was als Nächstes kommt (die Tage sind dort schon ausgefüllt):

| Antwort                | Bedeutung  | Danach                                                     |
| ---------------------- | ---------- | ---------------------------------------------------------- |
| ✓ Ich bin dabei        | Zusage     | ganzes Formular (inkl. Reise)                              |
| ? Muss ich noch klären | Vielleicht | nur Name (+ optional E-Mail für die Erinnerung), Kommentar |
| ✗ Leider nicht         | Absage     | nur Name, optional ein Kommentar an die Orga               |

**Pro Tag**: Im folgenden Formular stehen die Tageszeilen (bei mehrtägigen Events) noch einmal zum Ändern. So geht
„Fr und Sa sicher, ob ich Sonntag noch bleibe, weiß ich nicht“:

```
          ✓   ?   ✗
Fr 11.   [●] [ ] [ ]
Sa 12.   [●] [ ] [ ]
So 13.   [ ] [●] [ ]
```

Die Gesamt-Antwort ergibt sich aus den Tagen: mindestens ein ✓ → **dabei**; sonst mindestens ein ? → **klärt
noch**; alles ✗ → **abgesagt**. Bei „klär ich noch“ gibt es nur ? und ✗ – wer sicher ist, wechselt über „Ich bin
dabei“ ins ganze Formular (dort braucht es mindestens ein ✓).

- **Plätze**: Einen Platz (Kapazität) belegt, wer dabei ist – egal an wie vielen Tagen. „Klärt noch“ belegt keinen;
  ist das Event voll, führt der Wechsel zu ✓ auf die Warteliste.
- **Ändern**: Bis zur Frist alles. Danach darf man immer weniger (✓/? → ✗, ✓ → ?) und wer dabei ist, kann ?-Tage
  noch auf ✓ setzen. Aus „klärt noch“ oder „abgesagt“ neu zusagen geht nach der Frist nicht mehr („Melde dich bei
  der Orga“). Absagen geht immer, auch nach der Frist.
- **Ändern statt Extra-Knöpfe**: Wer angemeldet ist, sieht nur „Ändern“. Im Formular stehen oben die Tage (auch
  bei eintägigen Events); stellt man alle auf ? oder ✗, wird daraus „klär ich noch“ bzw. „leider nicht“. Wer schon
  „klär ich noch“ oder „leider nicht“ geantwortet hat, bekommt mit „Ändern“ das Raster mit der bisherigen Antwort.
- **Abmelden** ist künftig dasselbe wie „Leider nicht“: Der Status wechselt auf `declined`,
  Antworten und Reise bleiben für die Orga erhalten. Wer auf der Warteliste stand und absagt, verlässt sie.
  `withdrawn` heißt nur noch „von der Orga entfernt“ (und Abmeldungen von vorher).
- **Gäste ohne E-Mail** (Absage, „klärt noch“ ohne Erinnerung): Die Antwort hängt an keinem Konto, sondern hat nur
  einen Namen (eigene Tabelle `guest_reply`). Das Gerät bekommt ein Cookie, mit dem es die Antwort später ändern kann; geht das verloren, ändert
  die Orga sie. Mitfahr-Ansicht und Mails gibt es dafür nicht – wer zusagt, gibt die E-Mail ja ohnehin an.
- **Eintägige Events**: eine Zeile im Raster, im Formular danach keine Tageszeilen.
- **Mitfahr-Ansicht**: Ist der erste bzw. letzte Tag nur ein ?, steht bei der Fahrt „Anreise/Rückfahrt noch
  unsicher“.

### 4.9 Wer kommt?

Damit Freund:innen sehen, wer da ist. Pro Event einstellbar (`event.attendee_visibility`):

| Stufe                       | Wer sieht die Liste                                       |
| --------------------------- | --------------------------------------------------------- |
| Aus                         | niemand außer der Orga; öffentlich nur die Anzahl         |
| Teilnehmende (Standard neu) | alle, die geantwortet haben (dabei, klärt noch, abgesagt) |
| Alle mit Link               | auch nicht Angemeldete auf der öffentlichen Event-Seite   |

Bestehende Events starten mit „Aus“. Wird die Stufe nach den ersten Antworten erweitert, muss die Orga das
bestätigen (wie bei der Mitfahr-Sichtbarkeit).

Gezeigt werden nur der **Name** (so wie eingegeben) und die **Tage**: keine Orte, Zeiten, Kontakte oder
Formularantworten. Mehrtägig als Raster, eintägig als einfache Liste:

```
Wer kommt?          Fr  Sa  So
Pfennig             ●   ●   ●
Anna M.             ●   ●   ?
Jonas                   ●   ●
Klärt noch: Mia (Sa ?)
Kann nicht: Lea, Tom
```

Ältere Anmeldungen ohne Tagesangaben bekommen ihre Tage aus An- und Abreise. Konten ohne Namen erscheinen als
„Ohne Namen“ (nie mit der E-Mail-Adresse). Die Warteliste erscheint nicht. Im Formular steht „Mich in der Liste ‚Wer kommt?‘ zeigen“ (bei „klär ich noch“: „… zeigen, dass ich noch
überlege“, bei Absagen: „Allen … zeigen, dass ich nicht komme“; Standard: an) – wer
das abwählt, zählt nur in der Anzahl mit. Die Liste steht als eigener, eingeklappter Abschnitt unter der
Antwort: „maalik, Pfennig, Rhesus – alle Tage“, eine eigene Zeile nur für Abweichungen („Jonas – Sa–So (So ?)“).
„3 sind schon dabei“ oben springt dorthin; ohne Zugriff bleibt es reiner Text. Gefiltert wird auf dem Server.

## 5. Anmelde-Ablauf

1. Person öffnet den öffentlichen Link → sieht Event-Infos und das Tages-Raster aus 4.8.
2. Nicht eingeloggt: **Ohne Konto ist der Standard.** „Ich bin dabei“ öffnet direkt das Formular, ganz am Ende Name
   und E-Mail. Keine Bestätigung per Mail – nur die Info „Wir haben dir alle Infos zur Veranstaltung geschickt“.
   Darüber eine Zeile „Schon ein Konto? Anmelden“ (Passwort, Login-Code oder Magic Link → zurück zum Formular).
   „Klär ich noch“ und „Leider nicht“ fragen nur den Namen (siehe 4.8).
   - Die Login-Mail enthält neben dem Link einen **6-stelligen Code**, den man im selben Tab eintippt. So landet
     man nicht in einem anderen Browser (Mail-App, installierte App). Code und Link sind 15 Minuten gültig und
     einmal nutzbar; höchstens 5 Fehlversuche pro Code.
   - Dahinter steht ein **stilles Konto** (ohne Passwort, E-Mail unbestätigt); das Gerät bleibt eingeloggt. So
     funktionieren Mitfahr-Ansicht, Ändern und Hinweise wie bei allen anderen.
   - Gibt es zur E-Mail schon ein Konto, wird die Anmeldung diesem zugeordnet, das Gerät aber **nicht** eingeloggt
     (eine eingetippte Adresse beweist nichts). Eine bestehende Anmeldung lässt sich so nicht überschreiben.
   - Der erste Login per Mail (Link oder Code) bestätigt die Adresse: andere Sitzungen und ein vorher gesetztes Passwort verfallen – wer
     mit fremder Adresse ein Konto angelegt hat, verliert den Zugang.
3. Formular ausfüllen; im Reise-Feld werden gespeicherte Orte angeboten, neue Orte können direkt im Profil
   gespeichert werden.
4. Nach dem Absenden: direkt die Mitfahr-Ansicht.
5. Anmeldung ist bis zur Frist änderbar; Reise-Angaben, Fahrstatus und Absagen auch danach (Regeln in 4.8).

## 6. Nicht-funktionale Anforderungen

- **PWA**: installierbar, responsive (mobile first), Offline-Ansicht der eigenen Anmeldungen. Umgesetzt: Dashboard,
  Event-Seiten und Mitfahr-Ansicht werden beim Besuch gespeichert (Netz zuerst, Kopie als Rückfall) und beim
  Abmelden gelöscht; sonst eine Offline-Seite.
- **Theme**: hell/dunkel, folgt dem System, manuell umschaltbar.
- **Sprachen**: Deutsch und Englisch; alle Texte über i18n, sodass weitere EU-Sprachen nur Übersetzungsdateien sind.
  Datums-/Zeitformate nach Locale; Zeitzone pro Event.
- **Design**: neutral, ruhig, zugänglich (Kontrast, Tastaturbedienung). Die Startseite zeigt die Idee (ein Bild, drei Schritte, ein Beispiel zum Ausprobieren unter /demo) statt zu werben; alles Weitere steht auf /about.
- **Datenschutz**: Datensparsam; grobe Ortsangaben nach außen; Kontaktdaten nur für Mitteilnehmende desselben
  Events; eine Namensliste („Wer kommt?“, nur Name + Tage) nur, wenn die Orga sie einschaltet und man sich
  nicht abgewählt hat; Account samt Daten
  selbst löschbar (allein organisierte Events gehen mit, Angemeldete bekommen eine Absage); keine externen Tracker.
  Anmeldungen werden ein Jahr nach der Veranstaltung gelöscht, das Event bleibt zum Duplizieren. E-Mail-Adresse
  änderbar (Bestätigung an die neue Adresse). Impressum und Datenschutzerklärung in vier Sprachen.
- **Self-Hosting**: ein Docker-Image, SQLite-Datei auf einem Volume, Konfiguration über Umgebungsvariablen (Base-URL,
  SMTP). Einfaches Backup = Datei kopieren.

## 7. Technik (Vorschlag)

| Bereich    | Wahl                                                                                                                                 | Begründung                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| Framework  | SvelteKit (Svelte 5, TypeScript), Node-Adapter                                                                                       | Server + UI in einem, wenig Ballast, gute PWA-Unterstützung |
| Datenbank  | SQLite + Drizzle ORM                                                                                                                 | Kein separater DB-Container, triviales Backup               |
| Auth       | Eigene Implementierung: optionales Passwort (scrypt aus `node:crypto`) + Login-Mail mit Link und Code (Hashes in DB), Session-Cookie | Klein, keine Abhängigkeit                                   |
| Mail       | SMTP via Nodemailer; Betrieb über Brevo (smtp-relay.brevo.com)                                                                       | Anbieter bleibt austauschbar                                |
| i18n       | Paraglide JS                                                                                                                         | Typsicher, gut mit SvelteKit                                |
| Styling    | Eigenes CSS mit Custom Properties (Light/Dark-Tokens)                                                                                | Neutral, keine Framework-Optik                              |
| Karten     | Leaflet + OSM-Tiles; Adresssuche über Photon/Nominatim (Endpoint konfigurierbar)                                                     | Offen, selbst hostbar                                       |
| PWA        | @vite-pwa/sveltekit                                                                                                                  | Manifest + Service Worker                                   |
| Deployment | Docker Compose, hinter vorhandenem Caddy-Container (`/srv/edge`, `network_mode: host`); toodle lauscht auf `127.0.0.1:3100`          | Koexistenz mit OpenDogMap                                   |

## 8. Datenmodell (Entwurf)

```
user            id, email, name, password_hash (nullable), locale, theme, created_at
contact         id, user_id, kind (phone|signal|whatsapp|telegram|email), value
place           id, user_id, label, lat, lon, display_name
login_token     id, email, token_hash, expires_at, used_at
session         id, user_id, expires_at

event           id, slug, title, description, location_label, lat, lon,
                starts_at, ends_at, timezone, registration_deadline, capacity,
                ride_visibility (public|matched|internal),
                status (draft|open|closed|archived), created_by, created_at
event_organizer event_id, user_id
form_field      id, event_id, position, type, label, help, required, options(json)

event           … attendee_visibility (off|participants|public)
registration    id, event_id, user_id, status (active|waitlisted|maybe|declined|withdrawn), days(json),
                show_in_list, comment, queued_at, created_at, updated_at
                -- days: { "2026-12-11": "yes"|"maybe"|"no", … } nur bei mehrtägigen Events;
                -- withdrawn = von der Orga entfernt
guest_reply     id, event_id, name, status (maybe|declined), days(json), show_in_list, comment, token_hash
                -- nur Name, ohne Konto; das Gerät hält den Token im Cookie
login_token     … code_hash, code_attempts
answer          registration_id, field_id, value(json)
travel_leg      id, registration_id, direction (to|from),
                time, time_flexible ("nach Ende"), place_lat, place_lon, place_label,
                mode (car|flexible|transit|seeking|undecided),
                car_status (offering|full|not_offering), car_note,
pickup_option   id, leg_id, position, label, area, lat, lon, time   -- Alternativen für die letzte Meile
ride_link       id, event_id, direction, driver_leg_id, passenger_leg_id, set_by_user_id, created_at
```

Ortsangaben werden in `travel_leg` kopiert (Snapshot), damit spätere Profiländerungen alte Anmeldungen nicht
verändern.

## 9. Meilensteine

| #   | Inhalt                                                                                                                     | Ergebnis                                    |
| --- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| M0  | Projektgerüst: SvelteKit, Drizzle/SQLite, i18n DE/EN, Theme-Tokens hell/dunkel, Docker, Caddy-Snippet                      | Leere App läuft auf dem Server              |
| M1  | Login (Passwort + Magic Link), Profil, Kontaktwege, gespeicherte Orte (mit Adresssuche), Onboarding                        | Man kann sich anmelden und Orte pflegen     |
| M2  | Events anlegen/bearbeiten, Formular-Builder (inkl. Reise-Feld), Dashboard, Duplizieren, Archiv, Co-Orga, öffentlicher Link | Orga kann ein Event vollständig vorbereiten |
| M3  | Anmeldung ausfüllen/ändern/zurückziehen, Reise-Feld mit Fahrstatus und letzter Meile                                       | Teilnehmende können sich anmelden           |
| M4  | Mitfahr-Ansicht mit Umwegschätzung, Kontaktlinks, Zuordnung (selbst + Orga)                                                | **Kernnutzen erreicht**                     |
| M5  | Orga-Übersicht: Tabelle, CSV-Export, Belegung pro Tag, Mobilitätsübersicht                                                 | Event ist planbar                           |
| M6  | E-Mail-Benachrichtigungen, PWA-Feinschliff (Offline, Installierbarkeit)                                                    | Spontane Fahrende werden aktiviert          |
| M7  | Web-Push, weitere Sprachen, optional echtes Routing                                                                        | Ausbau                                      |

Stand M7: Web-Push pro Gerät (ersetzt Hinweis-Mails, Bestätigungen bleiben Mail), Sprachen DE/EN/FR/NL, optionales
Routing über einen selbst betriebenen OSRM-Server (`ROUTING_URL`), sonst Luftlinien-Schätzung.

## 10. Bewusst nicht

Platz- und Gepäckverwaltung · verbindliche Buchungen · automatische Zuordnung in Autos · In-App-Chat · Bezahlung ·
Bewertungen/Profile mit Reputation · Marketing-Seiten.

## 11. Entscheidungen

- ~~Login vor dem Formular~~ → Anmeldung auch ohne Login: Formular zuerst, Name + E-Mail am Ende, stilles Konto
  dahinter (siehe 5). Login weiterhin per Passwort oder Magic Link.
- ~~Login-Seite als erster Schritt~~ → Formular ohne Konto ist der Standard, „Anmelden“ nur noch als Zeile darüber.
  Login-Mail mit Code zusätzlich zum Link, weil Magic Links oft im falschen Browser landen.
- ~~Teilnehmende sehen keine vollständige Namensliste~~ → „Wer kommt?“ (4.9), von der Orga einschaltbar, pro
  Person abwählbar, nur Name + Tage.
- Antwort in drei Stufen (dabei · klär ich noch · leider nicht), bei mehrtägigen Events pro Tag (4.8). Absagen
  brauchen nur einen Namen und gehen auch nach der Frist.
- Mails über Brevo (SMTP-Relay).
- Caddy läuft als Container unter `/srv/edge` mit `network_mode: host`; Domain `toodle.lu`.
