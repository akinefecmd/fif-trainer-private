// Baut die Fragenkataloge aus allen Prüfungen in content/exams/*.json.
// Neue Prüfung hinzufügen: JSON nach content/exams/ legen, Status in content/freigaben.json eintragen,
// dann `npm run data`.
//
// Ergebnis (getrennt nach Nutzungsrechten, siehe content/freigaben.json):
//   src/data/content.json       → NUR Inhalte mit Status "oeffentlich". Wird in die App eingebaut
//                                 und ist damit für jeden lesbar (auch in der Web-Version).
//   server/catalog/catalog.json → ALLE Inhalte mit ihrem Status. Liegt nur auf dem Server.
//                                 Der Server liefert "intern" nur an angemeldete Mitglieder aus,
//                                 "deaktiviert" gar nicht.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = path.join(root, 'content', 'exams');
const THEMEN = 'RZFKTSBNULAVW';
const FAECHER = ['PuB', 'PuD', 'WiSo'];
const STUFEN = ['oeffentlich', 'intern', 'deaktiviert'];

const rights = JSON.parse(fs.readFileSync(path.join(root, 'content', 'freigaben.json'), 'utf8'));
if (!STUFEN.includes(rights.standard)) throw new Error(`freigaben.json: ungültiger Standard "${rights.standard}"`);
for (const [k, v] of [...Object.entries(rights.pruefungen ?? {}), ...Object.entries(rights.fragen ?? {})]) {
  if (!STUFEN.includes(v)) throw new Error(`freigaben.json: ungültiger Status "${v}" bei ${k}`);
}
/** Status einer Frage/Karte: Einzelfreigabe > Prüfung > Standard. */
const statusOf = (id, exam) => rights.fragen?.[id] ?? rights.pruefungen?.[exam] ?? rights.standard;

// Automatisch erstellte Erklärungen (KI) für Fragen ohne eigene Erklärung:
// content/erklaerungen/<Prüfung>.json = { "<Frage-ID>": "Erklärung" }
const exDir = path.join(root, 'content', 'erklaerungen');
const generated = {};
if (fs.existsSync(exDir)) {
  for (const file of fs.readdirSync(exDir).filter((f) => f.endsWith('.json'))) Object.assign(generated, JSON.parse(fs.readFileSync(path.join(exDir, file), 'utf8')));
}

const questions = [];
const cards = [];
const exams = [];
const seen = new Set();

for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  exams.push(path.basename(file, '.json'));
  for (const q of d.Q ?? []) {
    if (q.o.length < 2 || q.a < 1 || q.a > q.o.length) throw new Error(`Ungültige Antwort: ${file} ${q.f} ${q.n}`);
    if (!THEMEN.includes(q.t) || !FAECHER.includes(q.f)) throw new Error(`Ungültiges Fach/Thema: ${file} ${q.f} ${q.n}`);
    const id = `${q.x}-${q.f}-${q.n}`;
    if (seen.has(id)) throw new Error(`Doppelte Frage ${id}`);
    seen.add(id);
    questions.push({ id, f: q.f, n: q.n, q: q.q, o: q.o, a: q.a - 1, t: q.t, x: q.x, ...(q.e ? { e: q.e } : generated[id] ? { e: generated[id], k: 1 } : {}), s: statusOf(id, q.x) });
  }
  for (const c of d.C ?? []) {
    let id = `${c.x}-${c.f}-${c.u}`;
    let i = 2;
    while (seen.has(id)) id = `${c.x}-${c.f}-${c.u}-${i++}`;
    seen.add(id);
    cards.push({ id, f: c.f, x: c.x, u: c.u, t: c.t, q: c.q, a: c.a, s: statusOf(id, c.x) });
  }
}

// Sortierung: neueste Prüfung zuerst (Jahr absteigend, Winter vor Sommer)
const key = (x) => Number(x.slice(1)) * 10 + (x[0] === 'W' ? 5 : 0);
exams.sort((a, b) => key(b) - key(a));

const strip = ({ s, ...rest }) => rest;
const pub = (list) => list.filter((x) => x.s === 'oeffentlich').map(strip);
const pubQ = pub(questions);
const pubC = pub(cards);
const pubExams = exams.filter((x) => pubQ.some((q) => q.x === x));
fs.writeFileSync(path.join(root, 'src', 'data', 'content.json'), JSON.stringify({ exams: pubExams, questions: pubQ, cards: pubC }));

const full = { exams, questions, cards };
const version = createHash('sha256').update(JSON.stringify(full)).digest('hex').slice(0, 16);
fs.mkdirSync(path.join(root, 'server', 'catalog'), { recursive: true });
fs.writeFileSync(path.join(root, 'server', 'catalog', 'catalog.json'), JSON.stringify({ version, ...full }));

const count = (s) => questions.filter((q) => q.s === s).length;
console.log(`${exams.length} Prüfungen, ${questions.length} Fragen (${questions.filter((q) => q.e).length} mit Erklärung), ${cards.length} Karteikarten`);
console.log(`Freigabe: ${count('oeffentlich')} öffentlich (im App-Paket), ${count('intern')} intern (nur nach Anmeldung), ${count('deaktiviert')} deaktiviert`);
