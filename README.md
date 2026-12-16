# FiF Trainer – Lern-App (Expo)

Lern-App für Auszubildende **Fachkraft im Fahrbetrieb** zur Vorbereitung auf die IHK-Abschlussprüfung.

> **Interne Veröffentlichung:** Schritt-für-Schritt in [RELEASE.md](RELEASE.md), Anleitung für Azubis in
> [docs/onboarding-azubis.md](docs/onboarding-azubis.md). Live-Server und Web-Version: https://fif-trainer-api.onrender.com

**Inhalt:** 1476 Multiple-Choice-Fragen aus 20 IHK-Abschlussprüfungen (S2016–W2025) und 104 Karteikarten,
aufgeteilt auf die Fächer *Personenverkehr & Beförderungsleistungen*, *Planung & Disposition* und *WiSo*
sowie 13 Themen.

## Funktionen
- **Start:** Tagesziel-Ring, Lernserie 🔥, „Weiterlernen“ (10 Fragen, ausgewählt nach dem, was du noch nicht kannst),
  Fortschritt je Fach
- **Üben:** sortierbar nach **Thema**, **Fach** oder **Lehrjahr** (plus nach Prüfung) – mit sofortigem Feedback und Erklärung
- **Prüfung:** echte Prüfungen unter Prüfungsbedingungen, Timer, Auswertung mit IHK-Note und „bestanden/nicht bestanden“
- **Karteikarten:** zum Umdrehen, Wiederholung nach Lernkartei-System (1, 3, 7, 14, 30 Tage)
- **Statistik & Erfolge:** Trefferquote, letzte 7 Tage, Schwächen je Thema, Tagesziel, 17 Abzeichen (Serien, Meilensteine, Prüfungen)
- **Suche:** Volltextsuche über alle Fragen (Frage, Antworten, Erklärung, Thema)
- **Digitales Berichtsheft:** Wochennachweis (Abteilung, Stunden, Tätigkeiten, Unterweisungen, Berufsschule) –
  Azubi reicht ein, Ausbilder zeichnet ab oder gibt mit Anmerkung zurück; abgezeichnete Wochen als PDF
- **Nachrichten:** Ankündigungen vom Ausbilder an alle, ein Lehrjahr oder einzelne Azubis (auch „wichtig“)
- **Eigene Fragen:** Ausbilder erstellen Fragen aus dem eigenen Betrieb – zum Üben und für Tests
- **Rangliste:** Prüfungsreife in % (wie bei Fahrschul-Apps), Notenspiegel (Note 1–6 nach IHK-Schlüssel) und Wochen-Ranking der Lerngruppe
- **Ausbilder-Dashboard:** Lernstand, Aktivität, Prüfungssimulationen und Schwachstellen aller Azubis;
  Azubis verwalten (Lehrjahr ändern, deaktivieren, entfernen), **Lernstands-Zertifikat als PDF**, **Export als CSV** (Excel)
- **Tests:** Ausbilder stellen Tests zusammen (nach Lehrjahr, Fach, Thema) und schicken sie an alle, ein Lehrjahr
  oder einzelne Azubis – mit Abgabefrist. Azubis sehen offene Tests auf der Startseite, das Ergebnis geht automatisch zurück
- **Erklärungen:** zu jeder Frage eine kurze Erklärung. Erklärungen aus `content/erklaerungen/` sind KI-erstellt und in der App
  so gekennzeichnet; Ausbilder können jede Erklärung in der App korrigieren (gilt dann für die ganze Gruppe)
- **Fehler direkt wiederholen:** falsch beantwortete Fragen kommen in derselben Runde nochmal dran (bis zu 2×)
- **Erinnerung:** tägliche Benachrichtigung zur gewählten Uhrzeit – nur wenn das Tagesziel noch offen ist (Android/iOS)
- **Prüfungs-Countdown:** Prüfungstermin eintragen → Tage bis zur Prüfung, empfohlene Fragen pro Tag, 3 Fokus-Themen der Woche
- **Mündliche Prüfung:** Szenario-Karten (Kundengespräch, Notfall, Störung …) – laut antworten, dann mit Stichpunkten selbst prüfen
- **Duell:** zwei Azubis beantworten dieselben 10 Fragen; Ergebnis, sobald beide gespielt haben
- **Häufigste Fehlerfragen:** im Ausbilder-Dashboard, nur zusammengezählt (ohne Namen), mit „als Test schicken“
- Hell- und Dunkelmodus, Fortschritt lokal gespeichert (offline nutzbar) und mit Konto auf allen Geräten abgeglichen
- **Prüfungsmodus:** einstellbares Zeitlimit mit Warnung und automatischer Abgabe, Übersicht aller Fragen, Markieren
- **Barrierefreiheit:** Screenreader-Beschriftungen, Tastaturbedienung im Browser (1–5/A–E, Enter, Pfeile),
  sichtbarer Fokus, Farbkontraste nach WCAG 2.2 AA (automatisch geprüft)

## Starten
```bash
npm install
npx expo start
```
Dann den QR-Code mit der App **Expo Go** (iPhone: Kamera, Android: Expo-Go-App) scannen.
Im Browser: `npx expo start --web`.

## Lerngruppe: Rangliste & Ausbilder-Dashboard
Die Rangliste braucht einen kleinen Server, auf dem die Ergebnisse der Gruppe zusammenlaufen.
Er braucht **nur Node.js** – keine Datenbank, keine Zusatzpakete.

```bash
npm run server        # echter Betrieb
npm run server:demo   # mit 12 Demo-Azubis zum Ausprobieren
```
Im Fenster stehen danach die **Adresse** (z. B. `http://192.168.178.20:8787`), der **Gruppencode** für die Azubis
und der **Ausbilder-Code**. Die Codes stehen in `server/data/config.json` und lassen sich dort ändern
(z. B. `"groupName": "FiF Ausbildung 2025"`). Die Daten liegen in `server/data/db.json`.

1. In der App auf **Rangliste** tippen → Name, Gruppencode, Lehrjahr und Server-Adresse eingeben → *Beitreten*.
2. Ausbilder setzen zusätzlich den Haken **„Ich bin Ausbilder/in“** und geben den Ausbilder-Code ein.
   Dann erscheint der Knopf **Ausbilder-Dashboard**. Am PC ist das Dashboard zweispaltig.
3. Die App überträgt den Lernstand automatisch nach dem Lernen. Wenn kein Server erreichbar ist, wird lokal
   weitergelernt und später übertragen.

**Was wird geteilt?** Nur Kennzahlen: Prüfungsreife je Fach, Anzahl beantworteter Fragen, Lerntage,
Trefferquote je Thema und Ergebnisse der Prüfungssimulationen. Keine einzelnen Antworten.
Azubis können ihren Namen in der Rangliste ausblenden („Anonym“) – Ausbilder sehen ihn trotzdem.
„Konto löschen“ (Rangliste → Konto) löscht das Konto und alle Daten auf dem Server.

**Prüfungsreife:** Jede Frage zählt (seit 2.0 zählen 150 wortgleiche Wiederholungen aus mehreren Prüfungen nur einmal, also 1326 statt 1476): sicher gelernt (2× hintereinander richtig) = 100 %,
zuletzt richtig = 60 %, falsch/nie gesehen = 0 %. Mittelwert je Fach, Gesamtwert = Mittel der drei Fächer.
Noten nach IHK-Schlüssel: **1** ≥ 92 % · **2** ≥ 81 · **3** ≥ 67 · **4** ≥ 50 (bestanden) · **5** ≥ 30 · **6** darunter.
Zusätzlich wird eine Kommanote (z. B. 2,4) angezeigt.

**Tests verschicken:** Im Dashboard auf **Tests** → *Neuen Test erstellen*. Fragen nach Lehrjahr, Fach und Thema
filtern, Anzahl wählen (10–30, zufällig aus dem Pool), Empfänger und Frist festlegen. Jeder Azubi hat **einen**
Versuch; der Ausbilder sieht pro Test Abgaben, Punkte, Note und die am häufigsten falsch beantworteten Fragen.
Tests mit „alle“ oder einem Lehrjahr gelten auch für Azubis, die später beitreten.

**Lehrjahr-Zuordnung:** Die Prüfungen sind nicht nach Lehrjahren gegliedert. Die App ordnet jedes Thema einem
Lehrjahr zu (zur Orientierung, angelehnt an den Ausbildungsrahmenplan). Ändern lässt sich das in
`src/lib/theme.ts` (Feld `lj` bei `THEMEN`).

**Wo läuft der Server?** Zum Testen auf einem PC im selben WLAN. Für den Alltag auf einem Rechner,
den alle erreichen (Server im Betrieb, Raspberry Pi, kleiner Cloud-Server). Läuft er übers Internet,
unbedingt **HTTPS** davorschalten (z. B. Caddy oder nginx), sonst gehen Daten unverschlüsselt durchs Netz.
Wenn die Web-App gebaut ist (`npm run build:web`), liefert der Server sie gleich mit aus – dann reicht
für Ausbilder am PC ein Browser: `http://<server>:8787/ausbilder`.

**Datenschutz:** Jeder Azubi kann unter *Rangliste → Konto* alle über ihn gespeicherten Daten als Datei
herunterladen (Auskunft) und sein Konto samt Berichtsheft löschen. Ausbilder können Konten deaktivieren
(keine Anmeldung, nicht in der Rangliste, Daten bleiben) oder ganz entfernen.
Für den Echtbetrieb: Server in Deutschland/EU betreiben, HTTPS, regelmäßige Backups von `server/data/`,
Datenschutzerklärung und Abstimmung mit Datenschutzbeauftragtem bzw. Betriebsrat.
Das elektronische Berichtsheft muss im Ausbildungsvertrag als Form vereinbart sein – vorher mit der IHK klären.

## Bewusst (noch) nicht enthalten
- **Push-Benachrichtigungen** – brauchen eine fertig gebaute App (EAS) und einen Push-Dienst; bis dahin
  erscheinen Tests und Nachrichten als Hinweis auf der Startseite.
- **Datei-Upload bei Abgaben, Videos** – würde Speicher, Backups und Datenschutz deutlich aufwendiger machen.
- **KI-Fragen umschreiben** – Fragen aus den IHK-Prüfungen per KI umzuschreiben ist urheberrechtlich heikel.
  (Der KI-Lerncoach erklärt nur und ist nur aktiv, wenn auf dem Server ein Schlüssel eingetragen ist.)
- **Mehrere Betriebe / Super-Admin** – ein Server pro Lerngruppe reicht für den Anfang.

## Als APK bauen (Android)
Am einfachsten per Knopf auf GitHub: **Actions → „Android-APK bauen“ → Run workflow** (einmalig das Secret
`EXPO_TOKEN` anlegen, siehe [RELEASE.md](RELEASE.md)). Oder am eigenen PC:
```bash
npx eas login                       # Expo-Konto (akinefes-team)
npm run build:android-internal      # = eas build -p android --profile preview
```
Nach ca. 10–20 Minuten gibt es einen Download-Link zur APK. Die Server-Adresse ist fest eingebaut
(`EXPO_PUBLIC_API_URL` in `eas.json`, aktuell `https://fif-trainer-api.onrender.com`).
Vor jeder neuen APK in `app.json` `version` und `android.versionCode` erhöhen.
Ohne Cloud geht es lokal mit Android Studio: `npx expo prebuild -p android` und dann
`cd android && ./gradlew assembleRelease` (APK in `android/app/build/outputs/apk/release/`).

## Neue Prüfungen hinzufügen
1. Prüfung als JSON (gleiches Format wie `content/exams/W2025.json`) nach `content/exams/` legen.
   Werkzeuge zum Erstellen aus den PDFs liegen in `tools/pipeline/` (siehe `LIESMICH-Claude-Code.md`).
2. Freigabe-Status in `content/freigaben.json` eintragen (ohne Eintrag gilt `intern`).
3. `npm run data` ausführen → erzeugt `src/data/content.json` (nur öffentliche Inhalte, im App-Paket) und
   `server/catalog/catalog.json` (alles, nur auf dem Server).

## Fragenkatalog und Nutzungsrechte (ab 2.0)
Die IHK-Aufgaben stecken **nicht mehr im App-Paket**. Jede Prüfung hat in `content/freigaben.json` einen Status:

| Status | App-Paket (APK/Web) | Gruppenserver |
|---|---|---|
| `oeffentlich` | ja | ja |
| `intern` (Standard, alle 20 Prüfungen) | nein | nur an angemeldete, aktive Mitglieder |
| `deaktiviert` | nein | nein |

Nach der Anmeldung lädt die App den Katalog (komprimiert ca. 250 KB, beim nächsten Mal nur ein Versionsabgleich) und hält ihn offline vor; beim Abmelden
wird er gelöscht. Ausbilder können Prüfungen unter *Dashboard → Prüfungsinhalte* sperren und wieder freischalten,
aber nichts veröffentlichen. Offene Rechtsfragen: [docs/RECHTLICHE-FRAGEN.md](docs/RECHTLICHE-FRAGEN.md).

## Lernfortschritt auf mehreren Geräten (ab 2.0)
Mit Konto wird der Fortschritt automatisch auf dem Server gesichert und mit allen Geräten abgeglichen
(`shared/progress-sync.cjs`). Offline wird lokal weitergelernt; beim nächsten Abgleich wird zusammengeführt,
nicht überschrieben: je Frage gilt die neueste Antwort, Lerntage und Prüfungsverläufe werden vereinigt.
„Alles zurücksetzen“ gilt auf allen Geräten. Der Server bewahrt zusätzlich den vorherigen Stand auf.

## Tests und Prüfungen vor dem Ausliefern
```bash
npm run typecheck   # TypeScript
npm test            # 34 automatisierte Tests: Anmeldung, Berechtigungen, Katalog, Auswertung, Fortschritt, Kontraste
```
Die Server-Tests starten jeweils einen eigenen Server mit leerem Testordner – keine echten Daten nötig.

## Projektstruktur
- `src/app/` – Bildschirme (Expo Router): Tabs `index`, `ueben`, `pruefung`, `rangliste`, `statistik`; `quiz`, `karten`,
  `karten-lernen`, `ausbilder`, `tests`, `test-neu`, `nachrichten`, `berichtsheft`, `fragen`, `suche`
- `src/components/ui.tsx` – Design-Bausteine (Karten, Buttons, Ringe, Balken)
- `src/lib/` – Farben/Theme, Fortschritt (AsyncStorage), Fragenauswahl, Konto/Server, Erfolge (`badges.ts`),
  Berichtsheft (`reports.ts`), eigene Fragen (`custom.tsx`), Drucken/PDF/Export (`share.ts`)
- `server/index.mjs` – Gruppen-Server: Rangliste, Dashboard, Tests, Nachrichten, Berichtsheft, eigene Fragen, Export,
  Fragenkatalog, Lernfortschritt
- `server/catalog/catalog.json` – kompletter Fragenkatalog mit Freigabe-Status (erzeugt, nur Server)
- `shared/` – Logik, die App und Server gemeinsam nutzen (Auswertung, Fortschritts-Abgleich)
- `tests/` – automatisierte Tests (`npm test`)
- `content/exams/` – Quelldaten der Prüfungen, `content/freigaben.json` – Nutzungsrechte je Prüfung

## Wichtig: Urheberrecht
Die Prüfungsaufgaben sind urheberrechtlich geschützt und nicht für den freien Verkehr bestimmt.
Die App deshalb **nicht öffentlich** in App Store / Play Store oder ins Internet stellen – nur intern verwenden.
Ab Version 2.0 enthält das App-Paket keine ungeklärten Inhalte mehr; ältere APKs und Web-Versionen schon –
diese bitte ersetzen. Details und offene Fragen: [docs/RECHTLICHE-FRAGEN.md](docs/RECHTLICHE-FRAGEN.md).
