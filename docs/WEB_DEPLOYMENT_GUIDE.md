# Web-App veröffentlichen

Stand: 16.12.2026. Die Web-App ist der schnellste Weg zu allen Azubis – iPhone (über „Zum Home-Bildschirm“),
Android und PC, ohne Store-Gebühren.

## Was schon vorbereitet ist

| Baustein | Datei | Stand |
|---|---|---|
| Produktions-Build | `npm run build:web` → `dist/` | getestet, 6,3 MB inkl. Icons, größte JS-Datei 1,1 MB (gzip ca. 300 KB) |
| Einzelseiten-Routing | `public/_redirects` (Netlify), Server `serveStatic` | fertig |
| Sicherheits-Header (CSP u. a.) | `public/_headers`, `server/lib/http.mjs` | fertig |
| PWA (Home-Bildschirm, Vollbild, Icon) | `public/index.html`, `public/manifest.webmanifest`, Icons | fertig, neues Icon |
| HTTPS | Render und Netlify automatisch | – |
| Datenschutz/Impressum | `/rechtliches` | Vorlage, **Angaben fehlen** |
| Keine IHK-Aufgaben im öffentlichen Paket | `scripts/build-data.mjs`, Test | geprüft |

Browser: aktuelle Versionen von Safari (iOS 16+), Chrome, Edge, Firefox, Samsung Internet.

## Weg A (empfohlen): Web-App direkt vom eigenen Server (Render)

Der Render-Dienst baut die Web-App beim Deployment mit (`render.yaml` → `npm run build:render`) und liefert sie
unter derselben Adresse wie die API aus. Vorteil: eine Adresse, kein CORS, Inhalte nur nach Anmeldung.

1. Branch nach Freigabe in `main` mergen → Render baut automatisch neu (kein Schritt von mir ohne deine Zustimmung).
2. Adresse: `https://fif-trainer-api.onrender.com` an die Gruppe schicken.
3. iPhone: Safari → Teilen → „Zum Home-Bildschirm“. Android: Chrome → „App installieren“.

Einschränkung Gratis-Tarif: Der Server schläft nach ca. 15 Minuten; der erste Aufruf dauert bis zu einer Minute
(die App zeigt dann das neue Lade-Skelett).

## Weg B: Netlify (nur die Oberfläche)

```bash
EXPO_PUBLIC_API_URL=https://fif-trainer-api.onrender.com npm run build:web
npx netlify-cli deploy --prod --dir=dist
```
Wichtig: `EXPO_PUBLIC_API_URL` muss beim Build gesetzt sein, sonst sucht die App den Server unter der Netlify-Adresse.
Die alte Netlify-Version (vor 2.0) enthält noch alle IHK-Aufgaben im JavaScript – **ersetzen oder löschen**.

## Eigene Domain

1. Domain kaufen (z. B. `fif-trainer.de`, ca. 5–15 €/Jahr) – kein Markenname eines Verkehrsunternehmens.
2. Render: Settings → Custom Domains → Domain eintragen → beim Domain-Anbieter den angezeigten CNAME setzen.
   HTTPS-Zertifikat kommt automatisch.
3. Danach `EXPO_PUBLIC_API_URL` in `eas.json` auf die neue Domain umstellen und neue App-Builds erzeugen.
4. Datenschutz-URL für die Stores: `https://<domain>/rechtliches`.

## Datenschutz im Web
- Keine Cookies, kein Tracking, keine Analyse – daher **kein Cookie-Banner nötig** (die Anmeldung wird im
  lokalen Speicher des Browsers gehalten, das ist technisch notwendig).
- Keine externen Schriften oder CDNs (CSP `default-src 'self'`), damit keine IP-Adressen an Dritte gehen.
- Serverstandort in `src/data/legal.ts` eintragen. Render bietet die Region Frankfurt (EU) – bei Neuanlage wählen.

## Prüfen nach dem Deployment
```bash
BASE=https://<adresse> python tools/qa/iphone.py     # PWA-Metadaten, Icon, Manifest
BASE=https://<adresse> python tools/qa/axe.py light  # Barrierefreiheit (benötigt Testgruppe)
```
