# Render deployment

1. Repository an Render verbinden und `render.yaml` auswählen (Gratis-Tarif).
2. Die generierten Zugangsdaten (GROUP_CODE, AZUBI_PASSWORD, TRAINER_PASSWORD, TEST_PASSWORD) in Render aufzeichnen.
3. Dauerhafte Daten: Der Gratis-Tarif hat keine Festplatte, `DATA_DIR` (/tmp) wird bei jedem Neustart gelöscht.
   Deshalb speichert der Server seinen Datenstand zusätzlich in einer kostenlosen Turso-Datenbank:
   - Auf https://app.turso.tech eine Datenbank anlegen (Region Frankfurt).
   - Datenbank-URL (`libsql://….turso.io`) als `TURSO_DATABASE_URL` in Render eintragen.
   - Ein Token der Datenbank (Lesen + Schreiben) als `TURSO_AUTH_TOKEN` in Render eintragen.
   Beim Start lädt der Server die Daten aus Turso; ist Turso nicht erreichbar, bricht er ab statt leer zu starten.
   Ohne diese beiden Variablen läuft er wie früher nur lokal.
4. KI-Lerncoach (optional): Auf https://console.anthropic.com einen API-Schlüssel erstellen (Guthaben aufladen)
   und als `ANTHROPIC_API_KEY` in Render eintragen. Ohne Schlüssel zeigt die App beim Coach nur einen Hinweis.
   Optional: `COACH_DAILY_LIMIT` (Nachrichten pro Azubi und Tag, Standard 40; Ausbilder unbegrenzt),
   `COACH_MODEL` (Standard `claude-opus-5-5`).
5. Die HTTPS-API-URL (`https://fif-trainer-api.onrender.com`) als `EXPO_PUBLIC_API_URL` in `eas.json` und Netlify setzen.
