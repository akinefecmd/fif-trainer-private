# Browser-Prüfungen (Qualitätssicherung)

Diese Skripte spielen die Web-App in einem echten Chrome durch. Sie ergänzen `npm test`
(Server und Logik) um Prüfungen der Oberfläche.

| Skript | Prüft |
|---|---|
| `flow.py` | Beitritt, Prüfung mit Countdown, Tastatur, Übersicht, Abgabe, Gerätewechsel (Fortschritt auf 2. Gerät) |
| `trainer.py` | Ausbilder: Prüfung sperren, Einmal-Passwort, Pflicht zur Passwortänderung, CSP ohne Fehler |
| `loop.py` | Kein Dauer-Abgleich: nach dem Lernen genau ein Fortschritts-Upload |
| `axe.py light` / `axe.py dark` | Automatischer WCAG-2.2-A/AA-Scan (axe-core) von 29 Seiten |
| `reflow.py` | Nichts läuft bei 320 px Breite über den Rand (WCAG 1.4.10) |
| `ankreuzen.py` | Ankreuzen ohne sofortige Auflösung, „Antwort prüfen“, Mehrfachauswahl, Mischen von Fragen und Antworten |
| `iphone.py` | iPhone-Simulation: App-Symbol, Vollbild-Einstellungen, Manifest, Startseite |
| `karten.py` | Karteikarten: Lösung steht erst nach dem Umdrehen auf der Seite (nicht durchscheinend, nicht markierbar) |

## Ausführen

```bash
pip install playwright && python -m playwright install chromium
npm install --no-save axe-core@4          # nur für axe.py
npm run build:web                          # Web-App bauen (dist/)

# Testserver mit leerem Ordner starten (keine echten Daten!)
DATA_DIR=/tmp/fif-qa PORT=8790 GROUP_CODE=G1 AZUBI_PASSWORD=azubi-gruppe \
  TEST_PASSWORD=test-pw-123 TRAINER_PASSWORD=ausbilder-pw node server/index.mjs --demo &

python tools/qa/flow.py        # jeweils mit frischem Testordner starten
python tools/qa/axe.py light
```

Screenshots landen in `qa-ergebnisse/`.

**Grenzen:** axe-core findet nur einen Teil der WCAG-Probleme automatisch (Struktur, Kontrast,
Beschriftungen). Bedienung mit TalkBack/VoiceOver und Verständlichkeit müssen von Hand geprüft werden.

Stand 15.12.2026: `axe.py` 0 Verstöße hell und dunkel, `reflow.py` 0 Überläufe, alle Abläufe grün.

## Neu in 3.0
- `python tools/qa/screens.py <ordner> <tag>` – Bildschirmfotos aller Haupt-Screens hell/dunkel.
  Größe über `W=… H=…` (z. B. `W=320 H=640`, `W=820 H=1180`).
- `python tools/qa/perf.py` – Bildrate beim Einblenden, Scrollen, Umdrehen und Bewerten, normal und mit 4-fach gedrosselter CPU.
- App-Icons neu erzeugen: `pip install cairocffi && python tools/brand-icons.py <ausgabeordner>`.
