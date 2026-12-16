# FiF Trainer – Premium-Designsystem 3.0

Alle Werte liegen zentral in `src/lib/theme.ts`; Bausteine in `src/components/premium.tsx`,
`src/components/ui.tsx` und `src/components/motion.tsx`. Kontraste werden automatisch geprüft
(`tests/contrast.test.mjs`, Teil von `npm test`).

## Markenidee

**Ruhige Präzision.** Der FiF Trainer soll sich anfühlen wie ein gut geführter Leitstand:
dunkles Navy als Grund, elektrisches Blau für alles, was man bedienen kann, Cyan als Licht,
Gold nur dort, wo es um Erfolg und die wichtigste Aktion geht.

**Bildmarke:** ein Ring mit goldenem Kern – zugleich Haltestelle, Fahrplan-Kreislauf und
„Ziel im Blick“. Ein Cyan-Segment auf dem Ring steht für Fortschritt. Keine fremden Logos,
keine Fahrzeugsilhouetten bekannter Hersteller.

Erzeugt mit `tools/brand-icons.py` (pycairo), Dateien: `assets/icon.png`, `assets/adaptive-icon.png`,
`assets/monochrome-icon.png`, `assets/splash-icon.png`, `assets/favicon.png`, `public/apple-touch-icon.png`,
`public/icon-192.png`, `public/icon-512.png`. Im Code: `<BrandMark />`.

## Farben

| Token | Hell | Dunkel | Verwendung |
|---|---|---|---|
| `primary` | `#0B1E46` Deep Navy | `#3A66DD` | Hauptknöpfe, ausgewählte Chips (weiße Schrift) |
| `primary2` / `link` | `#1D5AE0` Electric Blue | `#6EA8FF` | Links, aktive Elemente, Fortschritt |
| `cyan` | `#22D3EE` | `#22D3EE` | Licht, Verläufe, Grafik – **nie Text auf Hell** |
| `accent` | `#F2B640` Gold | `#F2B640` | Fläche der wichtigsten Aktion, Erfolg (dunkle Schrift `onAccent #2A1F00`) |
| `accentText` | `#8A5A00` | `#F2C14E` | Gold als Text/Symbol |
| `bg` | `#F4F7FC` Soft White | `#070D1F` | Seitengrund |
| `card` / `cardAlt` | `#FFFFFF` / `#EEF3FA` | `#0E1830` / `#14213F` | Flächen |
| `text` / `muted` | `#0B1530` / `#55627A` | `#EEF3FF` / `#9DB0D0` | Schrift |
| `success` / `error` | `#15803D` / `#C4262E` | `#4ADE80` / `#F87171` | Richtig / falsch |
| `heroGradient` | Navy → `#163A8C` → Electric Blue | Navy → `#12306F` → `#1A4FC4` | Kopfbereich, Rückseite der Karte |

Fachfarben: Personenverkehr `#466DE3`, Planung & Disposition `#0B7F98`, WiSo `#946E14`.

**Regeln:** Text ≥ 4,5:1, Bedienelemente und Grafiken ≥ 3:1 (WCAG 2.2 AA). Sekundärtext auf dem
Hero-Verlauf ist `#E3EBFC` (≥ 4,5:1 auf allen Verlaufsfarben), nie transparentes Weiß.

## Typografie (`type`)

| Stufe | Größe / Zeile / Stärke |
|---|---|
| display | 34 / 40 / 800, −0,8 Laufweite |
| h1 | 28 / 34 / 800 |
| h2 | 22 / 28 / 700 |
| h3 | 17 / 23 / 700 |
| body | 16 / 23 / 400 |
| small | 14 / 20 / 400 |
| caption | 12 / 16 / 600 |
| overline | 12 / 16 / 700, Versalien, +1,2 Laufweite |

Systemschrift (San Francisco / Roboto / Inter im Browser) – keine zusätzliche Schriftdatei, schnellster Start.
Lange deutsche Wörter brechen mit Silbentrennung (`WRAP`).

## Abstände, Rundungen, Flächen

- Abstände (4er-Raster): `xs 4 · sm 8 · md 12 · lg 16 · xl 20 · xxl 28 · xxxl 40`
- Rundungen: `sm 10 · md 16 · lg 22 · xl 28 · pill 999`
- Inhaltsbreite maximal **760 px**, zentriert (Tablet, Desktop).
- Touch-Ziele mindestens 44 × 44 pt.

## Tiefe und Licht

| Ebene | Umsetzung |
|---|---|
| Karte | zweistufiger Schatten: enger Kontaktschatten + weicher Raumschatten (`Card`) |
| Schwebend | stärkerer Schatten `shadowStrong` (Hauptaktion, Kachel, Lernkarte) |
| Licht | `Glow` – weicher Cyan-/Blau-Schein (Web: CSS-Radialverlauf; nativ: 7 transparente Kreise) |
| Reflex | `Shine` – einmaliger Glanz, der über den Kopfbereich gleitet |

## Bewegung (`motion`)

| Token | Wert | Einsatz |
|---|---|---|
| `fast` | 150 ms | Zustandswechsel |
| `base` | 250 ms | Karten fliegen beim Bewerten weg (260 ms) |
| `slow` | 450 ms | Flip der Lernkarte |
| `spring` | speed 14, bounciness 8 | Antippen, Einblenden |
| `springSoft` | speed 10, bounciness 4 | 3D-Neigung |

**Grundsätze**

1. Bewegung erklärt etwas (Ursache → Wirkung) – nie Dekoration in Schleife.
2. Nur `transform` und `opacity` auf dem nativen Treiber; Ringe/Balken (SVG-Länge) einmalig beim Erscheinen.
3. **„Bewegung reduzieren“** am Gerät schaltet alle Animationen ab (`useReduceMotion`): Werte erscheinen sofort,
   Karten wechseln ohne Flug, keine Erfolgspartikel, kein Glanz.
4. **Prüfungsmodus ohne 3D und ohne Effekte** – Konzentration geht vor. Animation erst im Ergebnis.
5. Haptik nur bei Entscheidungen (richtig/falsch, Karte bewertet), nie beim Scrollen.

## Bausteine

| Baustein | Datei | Was er tut |
|---|---|---|
| `Tilt3D` | premium.tsx | Fläche neigt sich beim Drücken räumlich zum Finger (max. 7–9°, Perspektive 900) |
| `AnimatedRing` | premium.tsx | Fortschrittsring mit Farbverlauf, füllt sich beim Erscheinen; `progressbar` für Screenreader |
| `CountUp` | premium.tsx | Zahl zählt hoch |
| `GrowBar` | premium.tsx | Balken wächst von unten, Verlauf Blau → Cyan |
| `Glow`, `Shine` | premium.tsx | Licht und Reflex (rein dekorativ, für Screenreader versteckt) |
| `Celebration` | premium.tsx | 18 Lichtpunkte steigen auf und verblassen (bestanden, gute Kartenrunde) |
| `Skeleton` | premium.tsx | pulsierender Platzhalter beim Laden |
| `BrandMark` | premium.tsx | Bildmarke + Wortmarke |
| `PressableScale`, `PopIn`, `Feedback`, `Pulse` | motion.tsx | Drücken, Einblenden, Richtig/Falsch-Rückmeldung |

## Interaktionszustände

| Zustand | Darstellung |
|---|---|
| Normal | Karte mit Schatten |
| Gedrückt | Skalierung 0,96–0,98, bei `Tilt3D` zusätzlich Neigung |
| Fokus (Tastatur, Web) | 3 px Rahmen `#1D5AE0`, 2 px Abstand |
| Ausgewählt | Fläche `primary` + weiße Schrift, `aria-checked`/`selected` |
| Deaktiviert | gestrichelter Rahmen statt blasser Schrift (Text bleibt lesbar) |
| Richtig / Falsch | `successSoft`/`errorSoft` + Symbol + Text (nie nur Farbe) |

## Warum keine 3D-Bibliotheken

Geprüft: React Native Reanimated, Skia, Expo GL, Three.js / React Three Fiber.

- In diesem Projekt lassen sich keine neuen nativen Pakete installieren, ohne die Kompatibilität mit
  Expo SDK 58 prüfen zu können (`npx expo install` war in der Arbeitsumgebung gesperrt).
- Reanimated würde zusätzlich eine neue native Build-Konfiguration erfordern; Skia/GL/Three.js bringen
  mehrere MB in das Web-Paket und kosten Akku – für Karten, Ringe und Neigungen nicht nötig.
- Alle Effekte laufen mit dem eingebauten `Animated` von React Native (`transform: perspective/rotateX/rotateY`)
  und `react-native-svg`, das schon im Projekt war. Ergebnis: **0 neue Abhängigkeiten**.

Wenn später echte 3D-Szenen gewünscht sind (z. B. ein drehbares Fahrzeugmodell), wäre
`@react-three/fiber` mit `expo-gl` der passende Weg – dann aber nur auf einem eigenen Screen, lazy geladen.
