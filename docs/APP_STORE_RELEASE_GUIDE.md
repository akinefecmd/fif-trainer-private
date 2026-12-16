# Apple App Store – Schritt für Schritt

Stand der Anforderungen: 16.12.2026 (Quellen am Ende). Keine Rechtsberatung.

> **Vorab, ehrlich:** Technisch ist die App vorbereitet. Öffentlich veröffentlichen solltest du sie
> **erst, wenn die Rechte an den Prüfungsinhalten geklärt sind** (siehe `docs/RECHTLICHE-FRAGEN.md`).
> Ohne Gruppenzugang zeigt die Store-Version keine Fragen – Apple prüft die App aber mit einem
> Demo-Zugang und sähe dann die IHK-Aufgaben. Außerdem lehnt Apple Apps ab, die ohne Anmeldung
> fast nichts können (Richtlinie 4.2). Für eine reine Azubi-Gruppe ist die **Web-App (PWA)** der
> schnellere und günstigere Weg (`docs/WEB_DEPLOYMENT_GUIDE.md`).

## Kosten und Konten

| Was | Kosten |
|---|---|
| Apple Developer Program (Einzelperson oder Organisation) | 99 USD bzw. 99 € **pro Jahr** |
| Expo/EAS (Builds in der Cloud) | Free-Tarif reicht für einzelne Builds (Warteschlange) |
| Mac | **nicht nötig** – EAS baut in der Cloud und kann auch hochladen |
| iPhone zum Testen | empfohlen (TestFlight) |

Konten: Apple-ID mit Zwei-Faktor-Authentifizierung, Apple Developer Program, App Store Connect
(kommt mit dem Programm), Expo-Konto `akinefes-team` (vorhanden).

## 1. Apple Developer Account erstellen
1. developer.apple.com/programs/enroll → „Start your enrollment“.
2. **Einzelperson:** dein Name erscheint als Anbieter im Store, du brauchst einen Ausweis.
   **Organisation** (z. B. die Stadtwerke): braucht eine D-U-N-S-Nummer und eine zeichnungsberechtigte Person.
   Für eine App „im Namen des Betriebs“ ist die Organisation der saubere Weg – das muss der Betrieb entscheiden.
3. Gebühr bezahlen, Freischaltung dauert meist 1–2 Tage.

## 2. Voraussetzungen prüfen
- Seit **28.04.2026** müssen Uploads mit **Xcode 26 / iOS-26-SDK** gebaut sein. EAS-Build nutzt für Expo SDK 58
  ein aktuelles Xcode-Image; falls App Store Connect beim Upload „SDK version issue (90725)“ meldet, in `eas.json`
  unter `build.production.ios` `"image": "latest"` setzen.
- Mindestens iOS 13 als Ziel (Expo SDK 58 liegt darüber).
- Konto-Löschung **in der App** (Richtlinie 5.1.1(v)): **erledigt** – Rangliste → Konto → „Konto löschen“.
- Datenschutzerklärung als **öffentliche URL**: Vorlage in der App (`/rechtliches`), muss ausgefüllt und
  unter einer festen Adresse erreichbar sein (z. B. `https://<deine-domain>/rechtliches`).

## 3. Bundle Identifier festlegen
Bereits gesetzt: `de.fif.trainer` (`app.json` → `ios.bundleIdentifier`). Er ist nach dem ersten Upload
nicht mehr änderbar. Falls die Stadtwerke Anbieter werden, vorher auf eine eigene Domain umstellen
(z. B. `de.stadtwerke-bielefeld.fiftrainer` – nur mit deren Zustimmung).

## 4. App-Version konfigurieren
`app.json`: `version` **3.0.0** (sichtbar im Store), `ios.buildNumber` **1** (bei jedem Upload erhöhen).

## 5. App-Icon
Fertig: `assets/icon.png` (1024 × 1024, ohne Transparenz, eigene Marke). Expo erzeugt alle Größen.

## 6. Splash Screen
Fertig: `assets/splash-icon.png` auf Navy `#0B1E46` (`app.json` → `splash`).
Hinweis: Expo empfiehlt ab neueren SDKs das Plugin `expo-splash-screen`. Es konnte hier nicht installiert
werden (Netzsperre). Auf deinem Rechner: `npx expo install expo-splash-screen` und in `app.json` unter `plugins`
`["expo-splash-screen", {"image": "./assets/splash-icon.png", "backgroundColor": "#0B1E46", "imageWidth": 200}]` eintragen.

## 7. Screenshots vorbereiten
Pflicht: iPhone 6,9" (1320 × 2868 oder 1290 × 2796); iPad 13", weil `supportsTablet: true`
(sonst `supportsTablet` auf `false` setzen). Konzept: `docs/RELEASE_CHECKLIST.md` → Store-Texte.
Erzeugen: `W=430 H=932 python tools/qa/screens.py store-iphone store` (liefert 860 × 1864; für exakte Größen
im iOS-Simulator oder auf dem Gerät aufnehmen). **Keine echten IHK-Aufgaben im Screenshot zeigen**, solange die Rechte offen sind –
eigene Beispielfragen verwenden.

## 8. Datenschutzangaben („App Privacy“) in App Store Connect
| Datenart | Erhoben? | Verknüpft mit Person | Tracking |
|---|---|---|---|
| Name (Kontaktinfo) | ja, bei Gruppenbeitritt | ja | nein |
| Fotos (Profilbild, freiwillig) | ja | ja | nein |
| Nutzerinhalte (Berichtsheft, Nachrichten, Coach-Fragen) | ja | ja | nein |
| Nutzungsdaten (Lernfortschritt) | ja | ja | nein |
| Kennungen (Anmeldesitzung) | ja | ja | nein |
| Standort, Kontakte, Werbung, Analyse-Tools | nein | – | – |
Zweck jeweils: „App-Funktionalität“. Kein Tracking → kein App-Tracking-Transparency-Dialog nötig.

## 9. App Store Connect einrichten
appstoreconnect.apple.com → Meine Apps → „+“ → Neue App: Plattform iOS, Name „FiF Trainer – Prüfungstraining“
(Name muss im Store frei sein), Sprache Deutsch, Bundle ID `de.fif.trainer`, SKU `fif-trainer`.
Dann: Kategorie **Bildung**, Altersfreigabe-Fragebogen (neues System seit 2026, voraussichtlich 4+ bzw. 9+ wegen Chat/KI),
Datenschutz-URL, Support-URL, Preis „kostenlos“.
**Vertrieb:** Wenn die App nur für eure Gruppe gedacht ist, unter „Verfügbarkeit“ die Option
„Unlisted App“ beantragen (per Link installierbar, nicht in der Suche) oder – nur als Organisation –
„Custom App“ über Apple Business Manager.

## 10. iOS-Build erstellen
```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform ios --profile production
```
EAS fragt nach deinem Apple-Konto und legt Zertifikate und Provisioning-Profile automatisch an.

## 11. TestFlight konfigurieren
```bash
npx eas-cli@latest submit --platform ios --latest
```
Nach der Verarbeitung (10–30 Min.) in App Store Connect → TestFlight: interne Tester (bis 100 Personen mit
Rolle im Team) sofort; externe Tester erst nach einer kurzen Beta-Prüfung durch Apple.

## 12. App testen
Checkliste: Beitritt, Anmeldung, Prüfung mit Zeitlimit, Karteikarten (Wischen), Statistik, Profilbild,
Erinnerungen, Konto löschen, Dunkelmodus, „Bewegung reduzieren“ (Einstellungen → Bedienungshilfen → Bewegung),
VoiceOver, großer Text. Server muss erreichbar sein (Render schläft im Gratis-Tarif – vor der Prüfung aufwecken).

## 13. Zur Prüfung einreichen
Unter „App Review Information“ **Demo-Zugang** angeben (Gruppencode + Name + Passwort eines Testkontos)
und erklären: „Geschlossene Lerngruppe für Auszubildende; Inhalte nur nach Anmeldung.“
Achtung: Damit zeigt ihr Apple die Inhalte – nur tun, wenn die Rechte geklärt sind
oder der Demo-Gruppe ausschließlich eigene Fragen freigegeben sind.

## 14. Veröffentlichung
Nach der Freigabe (meist 1–3 Tage): „Manuell veröffentlichen“ wählen und erst nach deiner Zustimmung
auf „Veröffentlichen“ drücken.

## Typische Ablehnungsgründe – und wie es hier aussieht
| Grund | Richtlinie | Stand FiF Trainer |
|---|---|---|
| Ohne Login kaum Funktion / „nur für eine Firma“ | 4.2, 3.2 | **Risiko** – Lösung: Unlisted/Custom App oder öffentliche eigene Fragen |
| Inhalte Dritter ohne Rechte | 5.2.1 | **Risiko** – IHK-Aufgaben, siehe RECHTLICHE-FRAGEN.md |
| Keine Konto-Löschung in der App | 5.1.1(v) | erledigt |
| Fehlende/leere Datenschutzerklärung | 5.1.1(i) | Vorlage da, **Angaben fehlen** |
| Demo-Zugang fehlt oder Server schläft | 2.1 | Testkonto anlegen, Server vorher aufwecken |
| Abstürze, Platzhaltertexte | 2.1, 2.3 | „BITTE_EINTRAGEN“ vor Einreichung ersetzen |
| Fremde Marken/Logos | 5.2 | erledigt (eigene Marke) |
| KI ohne Hinweis/Meldemöglichkeit | 1.2 | Hinweis vorhanden; Moderation der Coach-Antworten prüfen |

## Quellen
- Apple Developer Program, Kosten: developer.apple.com/support/compare-memberships
- SDK-Mindestanforderungen: developer.apple.com/news/upcoming-requirements
- Konto-Löschung: developer.apple.com/support/offering-account-deletion-in-your-app
- Expo zu Xcode 26: expo.dev/blog/app-store-connect-minimum-sdk-26
