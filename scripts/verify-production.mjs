import { existsSync, statSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const root = new URL('../', import.meta.url);
const sqlite = new URL('./server/data/fif-trainer.sqlite', root);
const config = new URL('./server/data/config.json', root);

if (!existsSync(sqlite)) throw new Error('SQLite-Datenbank fehlt');
if (!existsSync(config)) throw new Error('Konfiguration fehlt');

const db = new DatabaseSync(sqlite.pathname);
const state = db.prepare('SELECT value FROM app_state WHERE id = ?').get('state');
if (!state) throw new Error('SQLite-Anwendungsstatus fehlt');

const parsed = JSON.parse(state.value);
console.log(`Produktion geprüft: ${Object.keys(parsed.users ?? {}).length} Konten, SQLite ${Math.round(statSync(sqlite).size / 1024)} KB`);
db.close();
