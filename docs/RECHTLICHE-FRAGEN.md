# Offene rechtliche Fragen – Prüfungsinhalte

Stand: 15.12.2026 · Status: **ungeklärt** · Dieses Dokument ist keine Rechtsberatung.

## Worum es geht

Der FiF-Trainer enthält 1.476 Multiple-Choice-Aufgaben aus 20 IHK-Abschlussprüfungen
„Fachkraft im Fahrbetrieb“ (Sommer 2016 bis Winter 2025/26), dazu 104 Karteikarten, die aus diesen
Prüfungen abgeleitet sind. Die Aufgaben und Lösungen sind wortgleich übernommen.

Die IHK-Organisation weist in ihren Merkblättern darauf hin, dass Prüfungsaufgaben und
Lösungshinweise urheberrechtlich geschützt sind und ihre Vervielfältigung, Verbreitung und
öffentliche Wiedergabe nicht gestattet ist. Die zentralen Aufgabenstellen prüfen nach eigener
Aussage jede gemeldete Veröffentlichung im Internet.

- IHK, FAQ zur Geheimhaltung von Prüfungsaufgaben:
  https://www.ihk.de/blueprint/servlet/resource/blob/5580466/c47f455df25fda4aaaf74553e1a91851/faq-zur-geheimhaltung-von-pruefungsaufgaben-1--data.pdf
- IHK Würzburg-Schweinfurt, Merkblatt Einsichtnahme:
  https://mobil.wuerzburg.ihk.de/fileadmin/user_upload/PDF/Fortbildung/Merkblatt_Einsichtnahme.pdf

## Was technisch umgesetzt ist (seit Version 2.0)

| Maßnahme | Wo |
|---|---|
| Jede Prüfung und jede Frage hat einen Freigabe-Status: `oeffentlich`, `intern` oder `deaktiviert` | `content/freigaben.json` |
| Standard für alle 20 Prüfungen: `intern` | `content/freigaben.json` |
| Das App-Paket (Android-APK, Web-Version) enthält **nur** `oeffentlich` – derzeit **nichts** | `scripts/build-data.mjs` → `src/data/content.json` |
| `intern` liefert nur der Gruppenserver aus, und nur an angemeldete, aktive Mitglieder | `GET /api/catalog` |
| `deaktiviert` wird nirgends ausgeliefert; die Daten bleiben im Repository erhalten | `server/catalog/catalog.json` |
| Ausbilder können Prüfungen in der App sperren und wieder freischalten, aber **nicht veröffentlichen** | Dashboard → „Prüfungsinhalte“ |
| Beim Abmelden werden interne Inhalte vom Gerät gelöscht | `src/lib/catalog.tsx` |
| Automatischer Test: Das App-Paket darf keine nicht freigegebenen Inhalte enthalten | `tests/server.test.mjs` |

Geprüft am 15.12.2026: Das gebaute Web-Bundle (`npx expo export --platform web`) enthält keine einzige
IHK-Aufgabe mehr. Vorher steckten alle 1.476 Aufgaben samt Lösungen im öffentlich abrufbaren JavaScript.

**Wichtig:** Die Trennung wirkt erst, wenn die neue Version überall läuft. Bereits verteilte APKs und
die aktuell veröffentlichte Netlify-Version (Stand vor 2.0) enthalten den vollständigen Katalog weiterhin.
Bis zur Klärung sollte die alte Web-Version offline genommen oder ersetzt werden.

## Offene Fragen

1. **Wer hält die Rechte?** Welche Stelle erstellt die Aufgaben für „Fachkraft im Fahrbetrieb“
   (Aufgabenerstellungseinrichtung der IHK-Organisation) und wer ist Ansprechpartner für Nutzungsanfragen?
2. **Ist eine interne Nutzung zulässig?** Darf ein Ausbildungsbetrieb alte Prüfungsaufgaben
   seinen eigenen Auszubildenden in einer passwortgeschützten App bereitstellen? Unter welchen Bedingungen
   (Gruppengröße, Zugangsschutz, Löschung nach Ausbildungsende)?
3. **Gibt es eine Lizenz?** Alte Prüfungen werden offiziell zum Kauf angeboten. Deckt ein Kauf
   (Einzel- oder Betriebslizenz) die digitale Nutzung in einer App ab?
4. **Sperrfristen:** Gelten für die jüngsten Prüfungen (z. B. Winter 2025/26) Sperrfristen, die eine
   Nutzung derzeit grundsätzlich ausschließen?
5. **Lösungen und Erklärungen:** 1.015 Erklärungen wurden per KI erstellt (in der App gekennzeichnet),
   die übrigen 461 stehen direkt in den Quelldaten – ihre Herkunft ist im Projekt nicht dokumentiert. Sind eigene Erklärungen zu fremden Aufgaben unproblematisch, wenn die Aufgabe selbst
   nicht gezeigt werden darf?
6. **Karteikarten:** Die 104 Karten sind aus Prüfungsaufgaben abgeleitet. Gilt für sie dasselbe?
7. **Verantwortung:** Wer ist bei einer internen Nutzung verantwortlich – der Ausbildungsbetrieb
   (Stadtwerke) oder die Person, die die App betreibt?

## Empfohlener Weg

1. Fragen 1–4 über die Ausbildungsleitung bzw. die Rechtsabteilung des Betriebs an die zuständige
   IHK richten (schriftlich).
2. Bis zur Antwort: Status `intern` beibehalten, alte öffentliche Versionen ersetzen.
3. Je nach Antwort in `content/freigaben.json` den Status setzen und `npm run data` ausführen:
   - erlaubt und öffentlich → `oeffentlich`
   - erlaubt nur intern → `intern` (so wie jetzt)
   - nicht erlaubt → `deaktiviert`, und mit „Eigene Fragen“ betriebseigene Aufgaben aufbauen
4. Entscheidung mit Datum und Quelle hier eintragen.

## Entscheidungen

| Datum | Prüfung(en) | Status | Grundlage |
|---|---|---|---|
| 15.12.2026 | alle | `intern` | Vorsorglich, Rechte ungeklärt |
