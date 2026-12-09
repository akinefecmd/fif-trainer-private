# Render deployment

1. Repository an Render verbinden.
2. `render.yaml` auswählen.
3. Persistent Disk `/var/data` bestätigen.
4. Die generierten Zugangsdaten in Render aufzeichnen.
5. Die HTTPS-API-URL als `EXPO_PUBLIC_API_URL` in `eas.json` und Netlify setzen.
6. SQLite-Backups zusätzlich aus dem Persistent Disk exportieren.
