# Produktion

## Server starten
1. Firmendomäne und HTTPS-Zertifikat einrichten.
2. `.env.production.example` als Umgebungsvorgaben übernehmen und starke Passwörter setzen.
3. Caddy mit `Caddyfile` starten oder einen gleichwertigen Reverse Proxy verwenden.
4. `npm run server:production` starten.

## Speicher
- SQLite: `server/data/fif-trainer.sqlite`
- Konfiguration: `server/data/config.json`
- Audit-Protokoll: `server/data/audit.log`
- Backups: `server/data/backups/`

## Backup
`npm run backup` erstellt eine SQLite-Sicherung (Windows, macOS und Linux; die neuesten 30 bleiben erhalten). Mit `BACKUP_COPY_DIR=<Ordner>` wird zusätzlich eine Kopie dorthin gelegt, unter Windows sonst automatisch nach OneDrive, falls vorhanden. Diese Datei zusätzlich verschlüsselt außerhalb des Geräts kopieren und monatlich eine Wiederherstellung testen.

## Datenschutz
Vor dem Livebetrieb Datenschutzerklärung, Löschkonzept, Einwilligungen, Betriebsrat und IHK-/Ausbildungsunterlagen prüfen.
