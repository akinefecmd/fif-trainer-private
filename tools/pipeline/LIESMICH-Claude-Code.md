# FiF Trainer – Übergabe an Claude Code

Stand: 13 von 20 Prüfungen eingebaut (S2017–S2025, W2021–W2025 außer W2020 ff.).
Noch offen: W2020 (PuB/PuD fast fertig gelesen), S2020, W2019, W2018, W2017, W2016, S2016; Karteikarten Teil 2.

Ablauf pro Prüfung:
1. Lösungsschlüssel stehen fertig in keys.py (alle 20 Prüfungen, geprüft). `python3 keyshow.py W2020` zeigt sie nummeriert.
2. Fragen aus den PDFs (gescannt, OCR: `sh colocr.sh <pdf>` → col/, `python3 clean.py <id-präfix>`) abtippen nach src/<X>.py (Format siehe src/S2023.py).
3. `python3 mkexam.py <X>` prüft gegen den Schlüssel und schreibt content/exams/<X>.json (danach im Projektordner `npm run data`).
4. `python3 build.py` baut FiF-Trainer.html, Ausbilder-Dashboard.html und die Webversion (ZIP).

Datei-IDs (Präfix des PDF-Dateinamens) je Prüfung: PuB T1 / PuD T1 / WiSo
W2020 9a8cd04b / 3146cd69 / 13479193 · S2020 56e83175 / ac110856 / 87bac6e9
W2019 5ca97490 / 61c2d54f / 5936fee1 · W2018 d6f23c06 / 82bc9df3 / 2cdcebeb
W2017 41b32aeb / ba7af068 / a6e7217e · W2016 83f1773a / 8e043fd3 / 168af91d
S2016 0ad86f2b / 9a0e3684 / 036bd56e
Hinweise: W2021 PuB ≈ W2017 PuB (wiederverwendet). Bildfragen ohne Textbeschreibung weglassen.
Pfade in den Skripten zeigen auf /home/claude und /mnt/user-data/uploads – bei Bedarf anpassen.
