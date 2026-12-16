# Design-Audit FiF Trainer (Stand Version 2.0)

Stand: 16.12.2026 · Grundlage: Code auf Branch `claude/iphone-web-app` (2d51521) und 18 Bildschirmfotos
(390 × 844 pt, hell und dunkel) in `qa-ergebnisse/vorher/` (nicht im Repository, Vergleichsbilder in
`docs/screenshots/premium-3/`).

Bewertung je Screen von 1 (schlecht) bis 10 (sehr gut).

## Welche Screens es tatsächlich gibt

| Gewünscht | Vorhanden? | Datei |
|---|---|---|
| Startseite / Dashboard | ja (ein Screen) | `src/app/(tabs)/index.tsx` |
| Navigation | Tab-Leiste mit 5 Tabs + Stack | `src/app/(tabs)/_layout.tsx`, `src/app/_layout.tsx` |
| Prüfungsmodus | ja | `src/app/(tabs)/pruefung.tsx` (Auswahl), `src/app/quiz.tsx` (Durchführung, Ergebnis) |
| Übungsmodus | ja | `src/app/(tabs)/ueben.tsx`, `quiz.tsx`, `blitz.tsx`, `szenarien.tsx` (mündlich) |
| Karteikarten | ja | `src/app/(tabs)/karten.tsx`, `src/app/karten-lernen.tsx` |
| Lernstatistiken / Fortschritt | ja | `src/app/(tabs)/statistik.tsx` |
| KI-Coach | ja | `src/app/coach.tsx` |
| Berichtsheft | ja | `src/app/berichtsheft.tsx` |
| Ausbilder-Dashboard | ja | `src/app/ausbilder.tsx`, `inhalte.tsx`, `fragen.tsx`, `tests.tsx`, `test-neu.tsx` |
| Nachrichten | ja | `src/app/nachrichten.tsx` |
| Ranglisten | ja | `src/app/(tabs)/rangliste.tsx` |
| Profil, Einstellungen, Registrierung, Login | **kein eigener Screen** – alles steckt im Tab „Rangliste“ (Beitritt, Anmeldung, Konto, Passwort, Profilbild, Erinnerungen) | `rangliste.tsx` |
| Datenschutz / Impressum | **fehlte ganz** | – (neu in 3.0: `src/app/rechtliches.tsx`) |

## Bewertung je Screen (vorher)

| Screen | Design | Bedienung | Übersicht | Farben | Typo | Abstände | Animation | Responsiv | A11y | Kurzbefund |
|---|---|---|---|---|---|---|---|---|---|---|
| Start | 5 | 6 | 4 | 5 | 6 | 6 | 5 | 5 | 8 | Fremdlogo „moBiel“ im Kopf, Hauptaktion „Weiterlernen“ erst an 4. Stelle, 9 gleich gewichtete Karten untereinander |
| Üben | 6 | 7 | 6 | 6 | 6 | 7 | 4 | 6 | 8 | solide, aber Standard-Optik; Filter-Chips und Themenkacheln gleich laut |
| Prüfung (Auswahl) | 6 | 7 | 6 | 6 | 6 | 7 | 4 | 6 | 8 | übersichtlich, viel Erklärtext |
| Quiz / Prüfung | 7 | 8 | 7 | 6 | 7 | 7 | 6 | 7 | 9 | funktional gut (Countdown, Übersicht, Tastatur); Orange als einzige Akzentfarbe wirkt grell |
| Ergebnis | 6 | 7 | 7 | 6 | 7 | 7 | 4 | 7 | 8 | statischer Ring, kein Erfolgsmoment, kein Level-up |
| Karteikarten | 6 | 6 | 7 | 6 | 7 | 7 | 6 | 5 | 8 | Flip vorhanden, aber flach; keine Wischgesten; Antwort mit doppelten Aufzählungspunkten; auf Tablets volle Breite |
| Statistik | 5 | 6 | 5 | 6 | 6 | 6 | 3 | 6 | 8 | Balkendiagramm meist leer und klein, keine Prüfungsreife, keine Lernzeit, kein Prüfungsverlauf |
| Rangliste / Konto | 5 | 5 | 4 | 6 | 6 | 6 | 3 | 6 | 8 | Profil, Login, Einstellungen und Rangliste in einem langen Screen; Kontolöschung hieß „Gruppe verlassen“ |
| KI-Coach | 6 | 7 | 7 | 6 | 6 | 7 | 4 | 6 | 8 | Standard-Chat |
| Berichtsheft | 6 | 7 | 6 | 6 | 6 | 7 | 3 | 6 | 8 | funktional |
| Ausbilder | 5 | 6 | 5 | 6 | 6 | 6 | 3 | 6 | 8 | sehr viele Karten, wenig Hierarchie |
| Nachrichten | 6 | 7 | 7 | 6 | 6 | 7 | 3 | 6 | 8 | funktional |

Barrierefreiheit war schon vor 3.0 gut (axe: 0 Verstöße auf 29 Seiten, Reflow bei 320 px ohne Überlauf).

## Die größten gestalterischen Schwächen

1. **Keine eigene Marke.** Der Kopf der Startseite zeigte das Logo eines echten Verkehrsunternehmens
   (`assets/mobiel-logo.png`), App-Icon und Splash waren ein grünes Platzhalter-Icon. Das ist ein
   Markenrechtsproblem und macht die App austauschbar.
2. **Startseite ohne Hierarchie.** Neun Karten gleicher Größe untereinander; die wichtigste Aktion
   (Weiterlernen) stand unter Nachrichten, Tests und Tagesziel.
3. **Farbsystem ohne Konzept.** Navy, Hellblau, Orange, Lila, Grün je nach Screen; Orange als
   Primärakzent wirkt laut und billig. Keine Design-Tokens für Abstände, Radien, Schriften, Bewegung.
4. **Flache Flächen.** Ein einziger, schwacher Schatten; keine Tiefe, kein Licht, kein Verlauf außer im Kopf.
5. **Statistik leer und wenig aussagekräftig.** Das Wochen-Balkendiagramm war meist eine leere Fläche,
   wichtige echte Daten (Lernzeit, Prüfungsergebnisse, Prüfungsreife) fehlten.
6. **Karteikarten ohne Gefühl.** Flip ohne Stapel, keine Wischgesten, keine Bewertung per Geste.
7. **Kaum Erfolgsmomente.** Bestandene Prüfung und Level-up ohne Rückmeldung.
8. **Breite Bildschirme.** Auf Tablet und Desktop liefen Karten über die volle Breite (z. B. 1.280 px).
9. **Rechtliches fehlte.** Kein Impressum, keine Datenschutzhinweise in der App; Kontolöschung schlecht auffindbar
   (Pflicht in beiden App Stores).
10. **Dunkelmodus.** Ausgewählte Chips (Navy auf Dunkelblau) hoben sich kaum vom Grund ab.

Wie diese Punkte gelöst wurden: `docs/UI_UX_CHANGELOG.md`.
