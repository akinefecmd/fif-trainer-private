# FiF Trainer – Lern-App (Expo)

Lern-App für Auszubildende **Fachkraft im Fahrbetrieb** zur Vorbereitung auf die IHK-Abschlussprüfung.

**Inhalt:** 1476 Multiple-Choice-Fragen aus 20 IHK-Abschlussprüfungen (S2016–W2025) und 104 Karteikarten,
aufgeteilt auf die Fächer *Personenverkehr & Beförderungsleistungen*, *Planung & Disposition* und *WiSo*
sowie 13 Themen.

## Funktionen
- **Start:** Tagesziel-Ring, Lernserie 🔥, „Weiterlernen“ (10 Fragen, ausgewählt nach dem, was du noch nicht kannst),
  Fortschritt je Fach
- **Üben:** nach Fach, Thema oder Prüfung – mit sofortigem Feedback und Erklärung
- **Prüfung:** echte Prüfungen unter Prüfungsbedingungen, Timer, Auswertung mit IHK-Note und „bestanden/nicht bestanden“
- **Karteikarten:** zum Umdrehen, Wiederholung nach Lernkartei-System (1, 3, 7, 14, 30 Tage)
- **Statistik:** Trefferquote, letzte 7 Tage, Schwächen je Thema, Tagesziel einstellen
- Hell- und Dunkelmodus, Fortschritt wird lokal auf dem Gerät gespeichert (offline nutzbar)

## Starten
```bash
npm install
npx expo start
```
Dann den QR-Code mit der App **Expo Go** (iPhone: Kamera, Android: Expo-Go-App) scannen.
Im Browser: `npx expo start --web`.

## Neue Prüfungen hinzufügen
1. Prüfung als JSON (gleiches Format wie `content/exams/W2025.json`) nach `content/exams/` legen.
   Werkzeuge zum Erstellen aus den PDFs liegen in `tools/pipeline/` (siehe `LIESMICH-Claude-Code.md`).
2. `npm run data` ausführen → erzeugt `src/data/content.json`.

## Projektstruktur
- `src/app/` – Bildschirme (Expo Router): Tabs `index`, `ueben`, `pruefung`, `karten`, `statistik`; `quiz`, `karten-lernen`
- `src/components/ui.tsx` – Design-Bausteine (Karten, Buttons, Ringe, Balken)
- `src/lib/` – Farben/Theme, Fortschritt (AsyncStorage), Fragenauswahl
- `content/exams/` – Quelldaten der Prüfungen

## Wichtig: Urheberrecht
Die Prüfungsaufgaben sind urheberrechtlich geschützt (IHK/PAL) und nicht für den freien Verkehr bestimmt.
Die App deshalb **nicht öffentlich** in App Store / Play Store oder ins Internet stellen – nur intern verwenden.
