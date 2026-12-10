# Abbildungen aus den IHK-Prüfungen

Die App zeigt zu einer Frage die Original-Abbildung (Schild, Diagramm, Tabelle, Fahrplan),
wenn in `content/bilder/` eine Datei `<Frage-ID>.webp` liegt (z. B. `S2023-PuB-16.webp`).
Nach dem Hinzufügen `npm run data` ausführen – das trägt die Bilder in `src/data/images.ts` ein.
Nur interne Nutzung (Urheberrecht IHK / ZPA).

Ausschneiden: `python3 tools/pipeline/bild.py <pdf> <Frage-ID> <Seite> x0,y0,x1,y1 --farbe`
(`--vorschau` gibt die ganze Seite als /tmp/seite.png aus, um die Koordinaten zu finden).

## Fragen mit Abbildung im Original (Text beschreibt das Bild bisher nur)

| Prüfung | Teil | Nr. | Was |
|---|---|---|---|
| S2020 | PuB | 21 | Sicherheitszeichen (gelbes Dreieck, Blitz) |
| S2020 | WiSo | 16 | Diagramm Angebot/Nachfrage |
| S2021 | PuB | 21 | Rettungszeichen Notausgang |
| S2022 | PuB | 19 | Verbotszeichen Fußgänger |
| S2023 | PuB | 10 | Diagramm Zufriedenheit/Abwanderung |
| S2023 | PuB | 16 | Verkehrszeichen 11 t |
| S2023 | PuB | 21 | Gebotszeichen Anleitung beachten |
| S2023 | PuB | 25 | Preistabelle |
| S2023 | PuD | 10 | Zwei Tagesganglinien |
| W2017 | PuD | 10 | Grafischer Fahrplan (Bildfahrplan) |
| W2018 | PuB | 8 | Piktogramm Kinderwagen |
| W2019 | PuB | 20 | Verbotszeichen |
| W2020 | PuB | 13 | Liniennetzplan-Ausschnitt |
| W2021 | PuD | 4 | Zwei Tagesganglinien |
| W2021 | PuD | 9 | Aushangfahrplan |
| W2022 | PuB | 19 | Rettungszeichen Sammelstelle |
| W2022 | WiSo | 17 | Diagramm Angebot/Nachfrage |
| W2025 | PuB | 18 | Rettungszeichen Sammelstelle |

## Fragen, die bisher ganz fehlen (vermutlich Bildfragen ohne Textbeschreibung)

Lösung steht in `keys.py`; Frage abtippen, Bild ausschneiden, mit `mkexam.py` einbauen.

S2016 PuB 14 · S2018 PuB 9, PuD 4, 9, 11, 20 · S2019 PuB 10, 19, PuD 7, 15 ·
S2020 PuB 7, WiSo 11 · S2021 PuB 13 · S2024 PuB 10, 14 · S2025 PuB 15, 20, PuD 13 ·
W2020 PuB 19 · W2022 PuD 20 · W2023 PuB 19 · W2025 PuD 10, 14, 18
