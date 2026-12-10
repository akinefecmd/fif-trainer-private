# Interne Veröffentlichung – Checkliste

Die App wird **nur intern** an die eigene Azubi-Gruppe gegeben (Urheberrecht IHK/PAL):
als **APK-Datei** für Android und als **Web-Version** im Browser. Nicht in App Store oder Play Store.

Live-Server: **https://fif-trainer-api.onrender.com**
(Der alte Dienst `fif-trainer-api-l2z1` wird nicht mehr gebraucht.)

## 1. Server bei Render prüfen (einmalig)
1. https://dashboard.render.com öffnen → Dienst **fif-trainer-api** anklicken.
2. Links **Environment** → prüfen, dass die Environment Group mit `TURSO_DATABASE_URL` und
   `TURSO_AUTH_TOKEN` **verknüpft** ist („Link Environment Group“), sonst gehen Daten bei jedem Neustart verloren.
3. Dort auch `GEMINI_API_KEY` eintragen (kostenlos von https://aistudio.google.com/apikey) – sonst ist der KI-Coach aus.
4. Den Dienst **fif-trainer-api-l2z1** öffnen → **Settings** → ganz unten **Suspend Service**.
   (Zwei Server auf derselben Turso-Datenbank würden sich gegenseitig überschreiben.)
5. Im Browser https://fif-trainer-api.onrender.com/api/info öffnen. Dort muss `"speicher":"turso"` stehen.
6. **Build Command** prüfen: Dienst → **Settings** → *Build Command* muss lauten:
   `npm ci && (npx expo export --platform web || echo "Web-Build übersprungen")`
   Dann **Manual Deploy → Deploy latest commit**. Danach öffnet https://fif-trainer-api.onrender.com
   direkt die Web-Version der App.

Hinweis: Der Gratis-Server schläft nach ~15 Minuten ohne Nutzung ein. Die erste Anfrage dauert dann bis zu
einer Minute – die App zeigt währenddessen „Server wacht auf …“ an.

## 2. Android-APK bauen
**Variante A – per Knopf auf GitHub (empfohlen):**
1. Einmalig: https://expo.dev → anmelden → oben rechts Profil → **Account settings** → **Access tokens**
   → **Create token** (Name z. B. „github“) → Token kopieren.
2. Einmalig: GitHub → dieses Repository → **Settings** → **Secrets and variables** → **Actions**
   → **New repository secret** → Name `EXPO_TOKEN`, Wert = Token → **Add secret**.
3. GitHub → **Actions** → links **Android-APK bauen** → rechts **Run workflow** → grüner Knopf **Run workflow**.
4. Nach 10–20 Minuten unter https://expo.dev/accounts/akinefes-team/projects/fif-trainer/builds
   den neuesten Build öffnen → **Download** (Datei `.apk`).

**Variante B – am eigenen PC:**
```bash
npm install
npx eas login
npm run build:android-internal
```

## 3. Verteilen
- APK-Datei in einen internen Ordner legen (z. B. Teams/SharePoint/OneDrive der Ausbildung) **oder**
  den Expo-Link aus Schritt 2 („Install“-Seite mit QR-Code) an die Gruppe schicken.
- Web-Version (iPhone, PC): https://fif-trainer-api.onrender.com
- Den Azubis das Blatt [docs/onboarding-azubis.md](docs/onboarding-azubis.md) geben und **Gruppencode + Azubi-Passwort
  separat** mitteilen (persönlich, nicht in öffentliche Chats). Die Werte stehen in Render → *Environment*
  (`GROUP_CODE`, `AZUBI_PASSWORD`).
- Ausbilder treten in der App unter *Rangliste* → *Ausbilder-Portal* mit `TRAINER_PASSWORD` bei.

## 4. Kurztest vor dem Verteilen
- APK auf einem Android-Handy installieren, unter *Rangliste* mit Testnamen beitreten, 10 Fragen üben.
- Im Ausbilder-Dashboard prüfen, ob der Testazubi auftaucht. Danach Testkonto entfernen.

## Neue Version herausgeben
1. In `app.json` `version` (z. B. 1.2.0) und `android.versionCode` (+1) erhöhen.
2. Schritt 2 wiederholen und die neue APK verteilen (wird über die alte installiert, Fortschritt bleibt).
Reine Server-Änderungen brauchen keine neue APK – Render übernimmt sie automatisch nach dem Merge.
