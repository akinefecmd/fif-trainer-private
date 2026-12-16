# Google Play – Schritt für Schritt

Stand der Anforderungen: 16.12.2026 (Quellen am Ende). Keine Rechtsberatung.

> **Vorab:** Wie bei Apple gilt: technisch vorbereitet, **öffentlich erst nach Klärung der Rechte**
> an den Prüfungsinhalten. Die bisherige APK (internes Teilen) funktioniert unabhängig davon weiter.

## Kosten und Konten

| Was | Kosten |
|---|---|
| Google Play Console | **25 USD einmalig** |
| Expo/EAS | Free-Tarif reicht |

**Kontoart entscheiden:**
- **Privat (personal):** Neue private Konten (erstellt nach dem 13.11.2023) müssen vor der Freigabe einen
  **geschlossenen Test mit mindestens 12 Testern über 14 Tage ohne Unterbrechung** durchführen. Danach Antrag auf
  Produktionszugang, Prüfung durch Google. Plane mindestens 3 Wochen ein.
- **Organisation:** keine 12-Tester-Pflicht, braucht aber eine D-U-N-S-Nummer (kann bis zu 30 Tage dauern).

Für eure Gruppe passt das gut: Die Azubis und Ausbilder sind die 12 Tester.

## 1. Google Play Developer Account
play.google.com/console → registrieren, Identität bestätigen (Ausweis), 25 USD zahlen,
Gerät mit der Play-Console-App bestätigen.

## 2. App-Signierung
„Play App Signing“ (Standard) verwenden. EAS erzeugt beim ersten Build einen Upload-Schlüssel und
speichert ihn sicher; Google verwaltet den eigentlichen Signaturschlüssel. Upload-Schlüssel nie weitergeben.

## 3. Package Name
Gesetzt: `de.fif.trainer` (`app.json` → `android.package`). Nach dem ersten Upload nicht mehr änderbar.

## 4. Android App Bundle (AAB)
```bash
npx eas-cli@latest build --platform android --profile production
```
Das Profil `production` erzeugt ein `.aab`. **Ziel-API:** Seit 31.08.2026 müssen neue Apps
**Android 16 (API 36)** als Ziel haben. Expo SDK 58 setzt das Ziel automatisch; die Play Console zeigt nach
dem Upload eine Warnung, falls nicht – dann Expo-SDK aktualisieren.

## 5. App-Icon
Store-Icon 512 × 512: `public/icon-512.png`. In der App: Adaptive Icon mit Vordergrund, Navy-Hintergrund
und Monochrom-Variante (`assets/adaptive-icon.png`, `assets/monochrome-icon.png`).

## 6. Screenshots
2–8 Handy-Screenshots (z. B. 1080 × 1920 oder größer, 9:16) und eine **Vorstellungsgrafik 1024 × 500**.
Erzeugen wie bei Apple; keine echten IHK-Aufgaben zeigen, solange die Rechte offen sind.

## 7. Store-Beschreibung
Texte fertig in `docs/RELEASE_CHECKLIST.md` (Kurzbeschreibung ≤ 80 Zeichen, ausführliche Beschreibung ≤ 4.000).

## 8. Datenschutzerklärung
Öffentliche URL Pflicht. Vorlage: `/rechtliches` in der Web-App – Angaben in `src/data/legal.ts` ausfüllen,
rechtlich prüfen lassen.

## 9. Data Safety (Datensicherheit)
| Frage | Antwort |
|---|---|
| Daten erhoben? | Ja |
| Verschlüsselt übertragen? | Ja (HTTPS) |
| Löschung möglich? | Ja – in der App und per Web |
| Name | erhoben, App-Funktion, nicht geteilt |
| Fotos | optional (Profilbild), App-Funktion |
| App-Aktivität (Lernfortschritt), Nutzerinhalte (Berichtsheft, Nachrichten) | erhoben, App-Funktion |
| Nachrichten an KI-Coach | werden an den KI-Anbieter **übertragen** → als „geteilt mit Dienstleister“ angeben, sofern aktiv |
| Standort, Kontakte, Werbe-ID | nein |
**Konto-Löschung per Weblink** ist Pflicht für Apps mit Kontoerstellung: Link auf die Web-App eintragen
(`https://<domain>/rangliste` → anmelden → „Konto löschen“) und auf der Datenschutzseite beschreiben.

## 10. Altersfreigabe
IARC-Fragebogen in der Play Console: keine Gewalt, kein Glücksspiel; **Nutzer können miteinander
kommunizieren** (Nachrichten, Duelle) und es gibt KI-Inhalte → wahrscheinlich „USK ab 0/6“ mit Hinweis
„Nutzerinteraktion“. Zielgruppe: ab 16 (Auszubildende).

## 11. Interne Tests
Release → Testen → Interner Test: bis 100 Tester per E-Mail. Sofort verfügbar, ohne Prüfung.
```bash
npx eas-cli@latest submit --platform android --latest
```
(`eas.json` ist auf Track `internal`, Status Entwurf eingestellt.)

## 12. Geschlossene Tests
Geschlossener Test → Tester-Liste (Google-Konten der Azubis) → Release hochladen → Link teilen.
**12+ Tester müssen 14 Tage am Stück eingetragen bleiben und die App wirklich nutzen.** Lieber 15–20 einladen.

## 13. Produktionsfreigabe
Nach 14 Tagen: „Produktionszugriff beantragen“, Fragen zum Test beantworten. Prüfung meist wenige Tage.

## 14. Veröffentlichung
Release in „Produktion“ anlegen, Länder (Deutschland), gestaffelte Einführung möglich.
Sichtbarkeit: Für eine reine Gruppe ist ein **dauerhaft geschlossener Test** oft die bessere Endstufe
als die öffentliche Produktion.

## Häufige Fehler
- 12-Tester-Uhr startet neu, weil Tester sich austragen → mehr Tester einladen.
- Data-Safety-Angaben passen nicht zur App (z. B. KI-Weitergabe vergessen) → Ablehnung.
- Datenschutz-URL nicht erreichbar oder Platzhalter → Ablehnung.
- Demo-Zugang fehlt (bei Apps mit Login unter „App-Zugriff“ angeben).
- `versionCode` nicht erhöht → Upload abgelehnt (aktuell 4).
- Fremde Marken in Icon/Name → erledigt.

## Quellen
- Testanforderungen neue private Konten: support.google.com/googleplay/android-developer/answer/14151465
- Ziel-API-Level: support.google.com/googleplay/android-developer/answer/11926878
- Konto-Löschung: support.google.com/googleplay/android-developer/answer/13327111
