# UI/UX-Changelog – Version 3.0 „Premium“

Branch: `claude/fif-premium-design` (aufbauend auf `claude/iphone-web-app`). Nicht nach `main` gemergt.
Vorher/Nachher-Bilder: `docs/screenshots/premium-3/` (je Screen hell und dunkel).

## Marke und Designsystem
- Eigene Marke statt Fremdlogo: Bildmarke „Ring mit goldenem Kern“, Wortmarke „FiF Trainer“.
  `assets/mobiel-logo.png` und `.svg` entfernt.
- Neues App-Icon, Android-Adaptive-Icon (mit Monochrom-Variante für Android 13+), Splash, Favicon, PWA-Icons.
- Farbpalette Deep Navy · Electric Blue · Premium Cyan · Soft White · Gold, hell und dunkel, alle Paare geprüft.
- Design-Tokens für Abstände, Rundungen, Schrift, Bewegung (`src/lib/theme.ts`).
- Zweistufige Schatten, Lichtschein und Glanz; Inhalte auf Tablet/Desktop auf 760 px begrenzt.

## Start (Dashboard)
- Kopf mit Bildmarke, Lernserie, persönlicher Begrüßung (Vorname), Level-Fortschritt in Gold und
  **animiertem Prüfungsreife-Ring** (echter Wert aus `computeReadiness`).
- **„Weiterlernen“ als schwebende Hauptkarte** direkt unter dem Kopf, neigt sich beim Antippen in 3D.
- Tagesziel (Ring) und „Diese Woche“ (hochzählende Zahl) nebeneinander.
- Neu: **„Hier lohnt sich Üben“** – die drei Themen mit der niedrigsten Trefferquote (ab 3 Antworten, unter 80 %),
  direkt startbar. Erscheint nur, wenn echte Daten vorliegen.
- **Schnellzugriff** als einheitliches Kachelraster (Fehler, Karten, Prüfung, KI-Coach, Blitz, Fokus,
  Berichtsheft, Erfolge, Suche) statt vier verschiedener Kartenformen; 2 Spalten unter 360 pt Breite.
- Fächer-Karten bleiben unten.

## Karteikarten
- Kartenstapel: die nächste Karte liegt sichtbar dahinter.
- **Wischgesten** nach dem Umdrehen: rechts = gewusst, links = nochmal; Karte dreht sich beim Ziehen leicht,
  „Gewusst“/„Nochmal“ blenden sich ein. Bewertung per Knopf lässt die Karte ebenfalls zur Seite fliegen.
- Rückseite mit Navy-Blau-Verlauf und Lichtschein; Vorderseite mit tiefem Schatten.
- Tastatur (Web): Leertaste dreht um, Pfeil rechts/links bewertet.
- Ende der Runde: Ring „x von y gewusst“, bei ≥ 70 % dezente Erfolgsanimation.
- Fehler behoben: doppelte Aufzählungspunkte in Antworten.
- Bewertung nur nach dem Umdrehen möglich (Wischen ist vorher gesperrt).

## Statistik
- Neue Übersichtskarte: Prüfungsreife-Ring, geschätzte Note, Stufe, bearbeitete Fragen – mit Hinweis, wie geschätzt wird.
- Kennzahlen hochzählend: Serie, Trefferquote, sicher gelernt, **Lernzeit** (Summe echter Sitzungsdauern).
- Wochen-Diagramm mit wachsenden Verlaufsbalken; goldener Balken = Tagesziel erreicht; Werte über den Balken.
- Neu: **Prüfungssimulationen** – die letzten fünf echten Prüfungen mit Note, Datum, Ergebnis, Dauer.

## Quiz und Prüfung
- Prüfung bleibt bewusst ruhig: keine 3D-Effekte, kein Glanz während der Bearbeitung.
- Ergebnis: Ring füllt sich mit Farbverlauf, Prozentzahl zählt hoch; bei bestandener Prüfung (≥ 50 %)
  bzw. ≥ 81 % in Übungen dezente Lichtpunkte.
- **Level-up-Karte**, wenn in der Runde ein neues Level erreicht wurde (räumlich, mit Glanz).

## Laden
- Skeleton-Platzhalter, während die Fragen vom Server geladen werden.

## Rechtliches und Konto
- Neue Seite **„Datenschutz & Impressum“** (`/rechtliches`), erreichbar beim Beitritt und unter Konto.
  Inhalte beschreiben die tatsächliche Datenverarbeitung; Pflichtangaben sind als Lücken markiert, die App
  zeigt einen Entwurfshinweis, bis sie ausgefüllt sind (`src/data/legal.ts`).
- „Gruppe verlassen“ heißt jetzt **„Konto löschen“** (Pflicht in App Store und Google Play: leicht auffindbar).
- Hinweis beim Beitritt, welche Daten gespeichert werden.

## Barrierefreiheit
- Alle neuen Elemente mit Rollen und Namen (Ringe als `progressbar`, dekorative Lichter versteckt).
- Kontrastfehler behoben: halbtransparentes Weiß auf Blau (Üben, Karten, Prüfung, Fragen, Rangliste).
- Dunkelmodus: `primary` aufgehellt (`#3A66DD`), damit ausgewählte Chips ≥ 3:1 zum Grund haben (neuer Test).

## App-Konfiguration
- Version 3.0.0, Android `versionCode` 4, iOS `buildNumber` 1.
- iOS: Text für den Fotozugriff (Profilbild); Kamera und Mikrofon ausdrücklich nicht angefordert.
- Android: Kamera, Mikrofon und alter Speicherzugriff blockiert.
- Benachrichtigungs-Symbol und -Farbe gesetzt; Splash, Theme- und Hintergrundfarben auf Navy.
- `eas.json`: Einreichungsprofil für Google Play (interner Test, Entwurf).

## Unverändert (bewusst)
- Alle Funktionen, Datenformate und Server-Schnittstellen. Lernfortschritt und Konten bleiben erhalten
  (keine Änderungen an `progress.tsx`-Speicherformat oder Server-Datenbank).
