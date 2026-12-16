# Release-Checkliste FiF Trainer 3.0

Legende: ✅ erledigt · ⬜ offen (du) · ⚠️ rechtlich ungeklärt – **blockiert die öffentliche Veröffentlichung**

## A. Rechtliches (zuerst!)
- ⚠️ Nutzungsrechte an den 1.476 IHK-Prüfungsaufgaben und 104 abgeleiteten Karteikarten klären
  (`docs/RECHTLICHE-FRAGEN.md`). Bis dahin: Inhalte bleiben `intern`, nur für angemeldete Gruppenmitglieder.
- ⚠️ Herkunft von 461 Erklärungen aus den Quelldaten ungeklärt.
- ⚠️ Wer ist Anbieter/Verantwortlicher: du privat oder der Ausbildungsbetrieb? (bestimmt Store-Konto, Impressum, Haftung)
- ⚠️ Zustimmung des Betriebs, falls der Name „Stadtwerke“ oder interne Inhalte genannt werden.
- ⬜ `src/data/legal.ts` ausfüllen (Name, Anschrift, E-Mail, Server-Region, KI-Anbieter), Text prüfen lassen.
- ⚠️ Impressumspflicht: Ob ein privates, unentgeltliches Gruppenangebot ein Impressum braucht (§ 5 DDG), ist im
  Einzelfall zu prüfen; im App Store wird ohnehin eine Kontaktadresse angezeigt.
- ⬜ KI-Coach: Auftragsverarbeitung/Übermittlung an den KI-Anbieter (USA) in der Datenschutzerklärung beschreiben
  oder Coach in der Store-Version abschalten (`GEMINI_API_KEY`/`ANTHROPIC_API_KEY` leer lassen).
- ✅ Keine fremden Marken/Logos mehr in App, Icon und Splash.
- ✅ Keine Werbung, kein Tracking.
- ✅ Konto-Löschung und Datenexport in der App.

## B. Technik
- ✅ Version 3.0.0, Android versionCode 4, iOS buildNumber 1
- ✅ Bundle ID / Package `de.fif.trainer`
- ✅ Icon, Adaptive Icon, Monochrom-Icon, Splash, Favicon, PWA-Icons (eigene Marke)
- ✅ Berechtigungen minimal: nur Fotos (Profilbild) und Benachrichtigungen; Kamera/Mikrofon blockiert
- ✅ `ITSAppUsesNonExemptEncryption: false` (nur HTTPS)
- ✅ Produktions-API `https://fif-trainer-api.onrender.com` in `eas.json`
- ✅ KI-Schlüssel nur auf dem Server, nicht in der App
- ✅ `npm test` 48/48, Typprüfung ohne Fehler, Web-Build ok
- ⬜ `npx expo install expo-splash-screen` + Plugin eintragen (hier wegen Netzsperre nicht möglich)
- ⬜ `npx expo-doctor` auf deinem Rechner (Schema-Prüfung brauchte Internet)
- ⬜ `eas-cli` aus `devDependencies` entfernen (Expo-Empfehlung; Workflow nutzt `npx eas`)
- ⬜ Server dauerhaft: Turso eingerichtet? Render-Region EU?
- ⬜ Ersten Android-Build (`--profile production`) und iOS-Build in EAS starten

## C. Store-Materialien (fertig zum Kopieren)

**App-Name:** FiF Trainer – Prüfungstraining
**Untertitel (Apple, ≤ 30 Zeichen):** Fachkraft im Fahrbetrieb
**Kurzbeschreibung (Google, ≤ 80 Zeichen):** Lernen für die Abschlussprüfung Fachkraft im Fahrbetrieb – mit Lerngruppe.

**Ausführliche Beschreibung:**
> Der FiF Trainer begleitet Auszubildende zur Fachkraft im Fahrbetrieb durch die Ausbildung – vom ersten
> Lehrjahr bis zur Abschlussprüfung.
>
> • Prüfung simulieren: mit Zeitlimit, Fragenübersicht und Auswertung nach IHK-Notenschlüssel
> • Gezielt üben: nach Fach, Thema und Lehrjahr – die App wiederholt, was du noch nicht sicher kannst
> • Karteikarten mit Umdrehen und Wischen
> • Prüfungsreife auf einen Blick: Note, Stärken, Schwächen, Lernzeit, Prüfungsverlauf
> • Lerngruppe: Rangliste, Duelle, Nachrichten und Tests von deinen Ausbildern
> • Digitales Berichtsheft
> • KI-Lerncoach für Erklärungen (optional)
> • Hell- und Dunkelmodus, barrierearm, funktioniert offline
>
> Die Prüfungsinhalte stehen nur Mitgliedern einer Lerngruppe zur Verfügung. Keine Werbung, kein Tracking.
> Der FiF Trainer ist ein privates Lernprojekt und kein Angebot der IHK.

**Funktionsübersicht (Screenshot-Reihenfolge):**
1. Start – „Dein Weg zur Prüfung“ (Prüfungsreife-Ring, Weiterlernen)
2. Prüfung simulieren – Countdown und Übersicht (mit **eigener** Beispielfrage)
3. Ergebnis mit Note
4. Karteikarten – Rückseite mit Wischhinweis
5. Statistik – Ring, Wochendiagramm, Prüfungsverlauf
6. Lerngruppe – Rangliste und Duell
7. Dunkelmodus
Text auf den Bildern kurz (max. 5 Wörter), Hintergrund im Navy-Verlauf.

**Release Notes 3.0:**
> Komplett neues Design: übersichtlicher Start mit Prüfungsreife, Karteikarten mit Wischgesten, neue
> Statistik mit Lernzeit und Prüfungsverlauf, Level-up und Erfolgsmomente. Dazu ein eigenes App-Symbol,
> Datenschutzseite und einfachere Konto-Löschung.

**Support-Informationen:** Support-URL `https://<domain>/rechtliches`, Support-E-Mail aus `legal.ts`,
Kategorie Bildung, Preis kostenlos, keine In-App-Käufe.

## D. Datenschutz-Checkliste
- ⬜ Datenschutzerklärung öffentlich erreichbar (URL)
- ✅ Datensparsamkeit: nur Name, Passwort-Prüfwert, Lernfortschritt, freiwillig Profilbild/Berichtsheft/Nachrichten
- ✅ Passwörter und Sitzungen nur als Hash gespeichert
- ✅ Export (Auskunft) und Löschung in der App
- ⬜ Server-Region EU wählen bzw. Drittlandübermittlung beschreiben
- ⬜ KI-Coach: Hinweis „keine persönlichen Daten eingeben“ ✅ vorhanden; Anbieter eintragen ⬜
- ⬜ Löschfristen festlegen (z. B. Konten nach Ausbildungsende löschen) und in die Erklärung schreiben
- ✅ Keine Cookies, keine Drittanbieter-Skripte im Web

## E. Vor jedem Release
1. `npm test && npx tsc --noEmit && npm run build:web`
2. QA: `tools/qa/README.md` (flow, trainer, ankreuzen, karten, axe hell/dunkel, reflow, perf)
3. Versionsnummern erhöhen
4. **Deine ausdrückliche Freigabe** → Merge nach `main` → Render baut → Store-Builds
