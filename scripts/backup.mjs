import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const data = join(here, '..', 'server', 'data');
const backupDir = join(data, 'backups');
mkdirSync(backupDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const source = new DatabaseSync(join(data, 'fif-trainer.sqlite'));
source.exec(`VACUUM INTO '${join(backupDir, `backup-${stamp}.sqlite`).replace(/'/g, "''")}'`);
source.close();
console.log(`Backup erstellt: backup-${stamp}.sqlite`);
