// Baut src/data/content.json aus allen Prüfungen in content/exams/*.json.
// Neue Prüfung hinzufügen: JSON nach content/exams/ legen, dann `npm run data`.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = path.join(root, 'content', 'exams');
const THEMEN = 'RZFKTSBNULAVW';
const FAECHER = ['PuB', 'PuD', 'WiSo'];

// Automatisch erstellte Erklärungen (KI) für Fragen ohne eigene Erklärung:
// content/erklaerungen/<Prüfung>.json = { "<Frage-ID>": "Erklärung" }
const exDir = path.join(root, 'content', 'erklaerungen');
const generated = {};
if (fs.existsSync(exDir)) {
  for (const file of fs.readdirSync(exDir).filter((f) => f.endsWith('.json'))) Object.assign(generated, JSON.parse(fs.readFileSync(path.join(exDir, file), 'utf8')));
}

// Abbildungen aus den Original-Prüfungen: content/bilder/<Frage-ID>.webp|png|jpg
// (z. B. S2023-PuB-16.webp). Werden in src/data/images.ts als require() eingetragen.
const imgDir = path.join(root, 'content', 'bilder');
const images = {};
if (fs.existsSync(imgDir)) {
  for (const file of fs.readdirSync(imgDir).sort()) {
    const m = file.match(/^(.+)\.(webp|png|jpe?g)$/i);
    if (m) images[m[1]] = file;
  }
}

// Bildgröße aus dem Dateikopf lesen (PNG, JPEG, WebP), damit die App das Seitenverhältnis kennt.
function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (kind === 'VP8L') {
      const v = b.readUInt32LE(21);
      return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)];
    }
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  }
  for (let i = 2; i < b.length; ) {
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error(`Unbekanntes Bildformat: ${file}`);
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
    questions.push({ id, f: q.f, n: q.n, q: q.q, o: q.o, a: q.a - 1, t: q.t, x: q.x, ...(images[id] ? { img: 1 } : {}), ...(q.e ? { e: q.e } : generated[id] ? { e: generated[id], k: 1 } : {}) });
  }
  for (const c of d.C ?? []) {
    let id = `${c.x}-${c.f}-${c.u}`;
    let i = 2;
    while (seen.has(id)) id = `${c.x}-${c.f}-${c.u}-${i++}`;
    seen.add(id);
    cards.push({ id, f: c.f, x: c.x, u: c.u, t: c.t, q: c.q, a: c.a });
  }
}

// Sortierung: neueste Prüfung zuerst (Jahr absteigend, Winter vor Sommer)
const key = (x) => Number(x.slice(1)) * 10 + (x[0] === 'W' ? 5 : 0);
exams.sort((a, b) => key(b) - key(a));

for (const id of Object.keys(images)) if (!seen.has(id)) throw new Error(`Bild ohne passende Frage: content/bilder/${images[id]}`);
const imgLines = Object.entries(images).map(([id, file]) => {
  const [w, h] = imageSize(path.join(imgDir, file));
  return `  '${id}': { src: require('../../content/bilder/${file}'), w: ${w}, h: ${h} },`;
});
fs.writeFileSync(
  path.join(root, 'src', 'data', 'images.ts'),
  `// Automatisch erzeugt von scripts/build-data.mjs – nicht von Hand ändern.\n// Abbildungen aus den IHK-Prüfungen (nur intern verwenden).\nexport const QUESTION_IMAGES: Record<string, { src: number; w: number; h: number }> = {\n${imgLines.join('\n')}${imgLines.length ? '\n' : ''}};\n`,
);

fs.writeFileSync(path.join(root, 'src', 'data', 'content.json'), JSON.stringify({ exams, questions, cards }));
console.log(`${exams.length} Prüfungen, ${questions.length} Fragen (${questions.filter((q) => q.e).length} mit Erklärung), ${cards.length} Karteikarten, ${Object.keys(images).length} Abbildungen`);
