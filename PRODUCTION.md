# Produktion

## Server starten
1. Firmendomäne und HTTPS-Zertifikat einrichten.
2. `.env.production.example` als Umgebungsvorgaben übernehmen und starke Passwörter setzen.
3. Caddy mit `Caddyfile` starten oder einen gleichwertigen Reverse Proxy verwenden.
4. `npm run server:production` starten.

## Umgebungsvariablen (Sicherheit, ab 2.0)
| Variable | Wirkung |
|---|---|
| `GROUP_CODE`, `AZUBI_PASSWORD`, `TEST_PASSWORD`, `TRAINER_PASSWORD` | Startwerte der Zugänge. In der App geänderte Passwörter werden in der Datenbank gespeichert und haben Vorrang. |
| `FORCE_ENV_PASSWORDS=1` | Notfall: in der App geänderte Passwörter verwerfen, wieder die Umgebungsvariablen verwenden. Danach wieder entfernen. |
| `ALLOW_LEGACY_GROUP_LOGIN=1` | Übergang: Azubis ohne persönliches Passwort dürfen sich mit dem Gruppen-Passwort anmelden, müssen dann aber sofort ein eigenes festlegen. Standard: aus. Sicherer ist das Einmal-Passwort im Dashboard. |
| `TRUST_PROXY=1` | Hinter einem eigenen Reverse Proxy (Caddy, nginx): echte Client-Adresse aus `X-Forwarded-For` für die Anmeldebremse. Auf Render automatisch. |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Dauerhafter Speicher (Render Free löscht lokale Dateien). Seit 2.0 liegt dort zusätzlich die Tabelle `progress` (Lernfortschritt). |

Anmeldungen: Token werden nur als SHA-256-Hash gespeichert (alte Klartext-Token werden beim ersten Start umgestellt),
je Gerät eine Sitzung, 30 Tage gleitend. Passwortänderung meldet alle anderen Geräte ab.

## Speicher
- SQLite: `server/data/fif-trainer.sqlite` (Tabellen `app_state` und `progress`)
- Konfiguration: `server/data/config.json`
- Audit-Protokoll: `server/data/audit.log`
- Backups: `server/data/backups/`

## Backup
`npm run backup` erstellt eine SQLite-Sicherung. Diese Datei zusätzlich verschlüsselt außerhalb des Geräts kopieren und monatlich eine Wiederherstellung testen.

## Datenschutz
Vor dem Livebetrieb Datenschutzerklärung, Löschkonzept, Einwilligungen, Betriebsrat und IHK-/Ausbildungsunterlagen prüfen.
