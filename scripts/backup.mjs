// Plattformunabhängige SQLite-Sicherung (Windows, macOS, Linux): `npm run backup`
// - schreibt server/data/backups/backup-<Zeitstempel>.sqlite (bzw. $DATA_DIR/backups, wie der Server)
// - behält die neuesten 30 Sicherungen (BACKUP_KEEP überschreibt das)
// - kopiert die neue Sicherung zusätzlich nach BACKUP_COPY_DIR, sonst nach %OneDrive%/FiFTrainer-Backups, falls gesetzt
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const data = process.env.DATA_DIR ? normalize(process.env.DATA_DIR) : join(here, '..', 'server', 'data');
const dbFile = join(data, 'fif-trainer.sqlite');
const backupDir = join(data, 'backups');
const keep = Math.max(1, Number.parseInt(process.env.BACKUP_KEEP ?? '30', 10) || 30);

if (!existsSync(dbFile)) {
  console.error(`Keine Datenbank gefunden: ${dbFile}`);
  process.exit(1);
}
mkdirSync(backupDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const name = `backup-${stamp}.sqlite`;
const target = join(backupDir, name);
const source = new DatabaseSync(dbFile);
try {
  source.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
} finally {
  source.close();
}
console.log(`Backup erstellt: ${target}`);

// Zeitstempel im Namen sind ISO-sortierbar: neueste zuerst, Rest löschen.
const old = readdirSync(backupDir)
  .filter((f) => /^backup-.*\.sqlite$/.test(f))
  .sort()
  .reverse()
  .slice(keep);
for (const f of old) unlinkSync(join(backupDir, f));
if (old.length) console.log(`${old.length} alte Sicherung(en) entfernt, ${keep} behalten.`);

const copyRoot = process.env.BACKUP_COPY_DIR || (process.env.OneDrive && join(process.env.OneDrive, 'FiFTrainer-Backups'));
if (copyRoot) {
  mkdirSync(copyRoot, { recursive: true });
  copyFileSync(target, join(copyRoot, name));
  console.log(`Kopie abgelegt in: ${copyRoot}`);
}
