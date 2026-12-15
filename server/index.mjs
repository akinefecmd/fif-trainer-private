#!/usr/bin/env node
// FiF Trainer – interner Lerngruppen-Server (ohne Zusatzpakete, nur Node.js ≥ 18)
//
//   node server/index.mjs            → startet auf Port 8787
//   node server/index.mjs --demo     → legt zusätzlich Demo-Azubis an (zum Ausprobieren)
//
// Daten liegen in server/data/ (db.json + config.json). Wenn ../dist existiert
// (npx expo export --platform web), wird die Web-App gleich mit ausgeliefert.

import { createServer } from 'node:http';
import { pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { appendFileSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = process.env.DATA_DIR ? normalize(process.env.DATA_DIR) : join(HERE, 'data');
const DIST = join(HERE, '..', 'dist');
const PORT = Number(process.env.PORT || 8787);
console.log(`FiF Trainer Server startet … (Node ${process.version}, Port ${PORT}, Web-App ${existsSync(DIST) ? 'gebaut' : 'nicht gebaut'})`);
mkdirSync(DATA, { recursive: true });

// ---------- Konfiguration (Zugangscodes) ----------
const CFG_FILE = join(DATA, 'config.json');
function code(prefix) {
  return prefix + '-' + randomBytes(3).toString('hex').toUpperCase();
}
let cfg = existsSync(CFG_FILE) ? JSON.parse(readFileSync(CFG_FILE, 'utf8')) : null;
if (!cfg) {
  cfg = {
    groupName: 'FiF Lerngruppe',
    groupCode: code('FIF'),
    azubiPassword: code('AZU'),
    testPassword: code('TEST'),
    trainerCode: code('AUSB'),
    trainerPassword: code('AUSB'),
  };
  writeFileSync(CFG_FILE, JSON.stringify(cfg, null, 2));
}
if (process.env.GROUP_NAME) {
  const rawName = String(process.env.GROUP_NAME).trim();
  cfg.groupName = rawName === 'FiF LerngruppeFiF Lerngruppe'
    ? 'FiF Lerngruppe'
    : rawName.replace(/(.{2,})\1$/u, '$1');
}
if (process.env.GROUP_CODE) cfg.groupCode = process.env.GROUP_CODE;
if (process.env.TRAINER_CODE) cfg.trainerCode = process.env.TRAINER_CODE;
if (process.env.AZUBI_PASSWORD) cfg.azubiPassword = process.env.AZUBI_PASSWORD;
if (process.env.TEST_PASSWORD) cfg.testPassword = process.env.TEST_PASSWORD;
if (process.env.TRAINER_PASSWORD) cfg.trainerPassword = process.env.TRAINER_PASSWORD;
// Kompatibilität für bestehende Konfigurationen
cfg.azubiPassword ||= code('AZU');
cfg.testPassword ||= code('TEST');
cfg.trainerPassword ||= cfg.trainerCode || code('AUSB');

// ---------- Datenbank (SQLite) ----------
const DB_FILE = join(DATA, 'db.json');
const SQLITE_FILE = join(DATA, 'fif-trainer.sqlite');
const BACKUP_DIR = join(DATA, 'backups');
const AUDIT_FILE = join(DATA, 'audit.log');
mkdirSync(BACKUP_DIR, { recursive: true });
function audit(action, me, details = '') {
  appendFileSync(AUDIT_FILE, `${new Date().toISOString()}\t${me?.id ?? '-'}\t${me?.role ?? '-'}\t${action}\t${String(details).replace(/[\r\n\t]/g, ' ')}\n`);
}
const sqlite = new DatabaseSync(SQLITE_FILE);
sqlite.exec('CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, value TEXT NOT NULL)');

let migrated = sqlite.prepare('SELECT value FROM app_state WHERE id = ?').get('state');
let db;
if (migrated) {
  db = JSON.parse(migrated.value);
} else if (existsSync(DB_FILE)) {
  db = JSON.parse(readFileSync(DB_FILE, 'utf8'));
  sqlite.prepare('INSERT INTO app_state (id, value) VALUES (?, ?)').run('state', JSON.stringify(db));
  renameSync(DB_FILE, join(BACKUP_DIR, `db-before-sqlite-${new Date().toISOString().replace(/[:.]/g, '-')}.json`));
} else {
  db = { users: {} };
  sqlite.prepare('INSERT INTO app_state (id, value) VALUES (?, ?)').run('state', JSON.stringify(db));
}

// ---------- Externe Datenbank (Turso, optional) ----------
// Render (Gratis-Tarif) löscht beim Neustart alle lokalen Dateien. Wenn
// TURSO_DATABASE_URL + TURSO_AUTH_TOKEN gesetzt sind, wird der Datenstand
// zusätzlich in einer kostenlosen Turso-Datenbank gespeichert und beim Start
// von dort geladen. Ohne diese Variablen bleibt alles wie bisher (nur lokal).
const REMOTE_URL = (process.env.TURSO_DATABASE_URL ?? '').trim().replace(/^libsql:\/\//, 'https://').replace(/\/+$/, '');
const REMOTE_TOKEN = (process.env.TURSO_AUTH_TOKEN ?? '').trim();
const REMOTE = Boolean(REMOTE_URL && REMOTE_TOKEN);
async function remoteSql(sql, args = []) {
  const r = await fetch(`${REMOTE_URL}/v2/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REMOTE_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ requests: [{ type: 'execute', stmt: { sql, args: args.map((value) => ({ type: 'text', value })) } }, { type: 'close' }] }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`Turso HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const first = (await r.json()).results?.[0];
  if (first?.type !== 'ok') throw new Error(`Turso: ${JSON.stringify(first?.error ?? first).slice(0, 200)}`);
  return first.response.result;
}
if (REMOTE) {
  console.log('Lade Daten aus Turso …');
  // Beim Start den Stand aus Turso holen. Klappt das nicht, lieber abbrechen
  // (Render startet neu), statt mit leerer Datenbank die echten Daten zu überschreiben.
  let remoteState;
  for (let attempt = 1; ; attempt++) {
    try {
      await remoteSql('CREATE TABLE IF NOT EXISTS app_state (id TEXT PRIMARY KEY, value TEXT NOT NULL)');
      remoteState = (await remoteSql('SELECT value FROM app_state WHERE id = ?', ['state'])).rows?.[0]?.[0]?.value;
      break;
    } catch (e) {
      console.error(`Turso nicht erreichbar (Versuch ${attempt}/5): ${e.message ?? e}`);
      if (attempt >= 5) process.exit(1);
      await new Promise((r) => setTimeout(r, attempt * 2000));
    }
  }
  if (remoteState) {
    db = JSON.parse(remoteState);
    sqlite.prepare("INSERT INTO app_state (id, value) VALUES ('state', ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value").run(remoteState);
    console.log(`Daten aus Turso geladen (${Object.keys(db.users ?? {}).length} Konten).`);
  } else {
    await remoteSql("INSERT INTO app_state (id, value) VALUES ('state', ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value", [JSON.stringify(db)]);
    console.log('Turso war leer: aktueller Datenstand hochgeladen.');
  }
}
if (!REMOTE) {
  console.warn(process.env.RENDER
    ? 'ACHTUNG: Turso ist NICHT eingerichtet (TURSO_DATABASE_URL / TURSO_AUTH_TOKEN fehlen). Konten gehen beim nächsten Neustart verloren!'
    : 'Speicher: nur lokal (Turso nicht eingerichtet).');
}
let remoteBusy = false;
let remoteDirty = false;
async function pushRemote() {
  if (!REMOTE) return;
  if (remoteBusy) { remoteDirty = true; return; }
  remoteBusy = true;
  try {
    do {
      remoteDirty = false;
      try {
        await remoteSql("INSERT INTO app_state (id, value) VALUES ('state', ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value", [JSON.stringify(db)]);
      } catch (e) {
        console.error(`Speichern in Turso fehlgeschlagen, neuer Versuch in 5 s: ${e.message ?? e}`);
        await new Promise((r) => setTimeout(r, 5000));
        remoteDirty = true;
      }
    } while (remoteDirty);
  } finally {
    remoteBusy = false;
  }
}

db.users = db.users ?? {};
db.tests = db.tests ?? {};
db.news = db.news ?? [];
db.reports = db.reports ?? {}; // { [userId]: { [woche 'YYYY-Www']: Eintrag } }
db.questions = db.questions ?? {}; // eigene Fragen der Ausbilder
db.explanations = db.explanations ?? {}; // { [Frage-ID]: { e, by, ts } } – Erklärungen der Ausbilder
db.duels = db.duels ?? {}; // { [id]: { id, by, to, qids, created, results: { [userId]: { r, n, secs, ts } } } }
// In der App geänderte Gruppen-Passwörter. Liegen in der Datenbank (also auch in Turso), damit sie einen
// Neustart überleben – vorher hat Render sie bei jedem Aufwachen mit den Umgebungsvariablen überschrieben.
// Notfall-Reset: FORCE_ENV_PASSWORDS=1 setzen, dann gelten wieder die Umgebungsvariablen.
db.passwords = db.passwords ?? {};
if (process.env.FORCE_ENV_PASSWORDS === '1') db.passwords = {};
for (const k of ['azubiPassword', 'testPassword', 'trainerPassword']) if (db.passwords[k]) cfg[k] = db.passwords[k];

// Richtige Antworten der IHK-Fragen – damit der Server Test-Ergebnisse selbst auswertet,
// statt der Punktzahl aus der App zu vertrauen.
const ANSWER = (() => {
  try {
    const c = JSON.parse(readFileSync(join(HERE, '..', 'src', 'data', 'content.json'), 'utf8'));
    return Object.fromEntries(c.questions.map((q) => [q.id, q.a]));
  } catch (e) {
    console.warn('Fragenkatalog nicht gefunden – Tests werden nicht serverseitig ausgewertet:', e.message ?? e);
    return {};
  }
})();
const answerOf = (id) => (id in ANSWER ? ANSWER[id] : db.questions[id]?.a);
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    sqlite.prepare("INSERT INTO app_state (id, value) VALUES ('state', ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value").run(JSON.stringify(db));
    pushRemote();
  }, 300);
}
// Render beendet den Server beim Einschlafen mit SIGTERM: offene Änderungen noch sichern.
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, async () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
      sqlite.prepare("INSERT INTO app_state (id, value) VALUES ('state', ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value").run(JSON.stringify(db));
      pushRemote();
    }
    if (REMOTE) {
      const until = Date.now() + 8000;
      while ((remoteBusy || remoteDirty) && Date.now() < until) await new Promise((r) => setTimeout(r, 100));
    }
    process.exit(0);
  });
}
function createBackup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = join(BACKUP_DIR, `fif-trainer-${stamp}.sqlite`);
  sqlite.exec(`VACUUM INTO '${backup.replace(/'/g, "''")}'`);
  const retained = readdirSync(BACKUP_DIR).filter((x) => /^fif-trainer-.*\.sqlite$/.test(x)).sort().reverse();
  for (const old of retained.slice(30)) unlinkSync(join(BACKUP_DIR, old));
  return backup;
}
setInterval(createBackup, 24 * 60 * 60 * 1000).unref();

const FAECHER = ['PuB', 'PuD', 'WiSo'];
const DAY = 86400000;

export function tierOf(p) {
  // IHK-Notenschlüssel
  if (p >= 92) return '1';
  if (p >= 81) return '2';
  if (p >= 67) return '3';
  if (p >= 50) return '4';
  if (p >= 30) return '5';
  return '6';
}

function num(v, min = 0, max = 1e9) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0;
}
function str(v, max = 60) {
  return String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);
}
/** Wie str, erlaubt aber Zeilenumbrüche (für längere Texte). */
function text(v, max = 4000) {
  return String(v ?? '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').trim().slice(0, max);
}
const QID = /^([SW]\d{4}-(PuB|PuD|WiSo)-\d+|C-[a-f0-9]{8})$/;
const WEEK = /^\d{4}-W\d{2}$/;
const azubis = () => Object.values(db.users).filter((u) => u.role === 'azubi');
/** Ziel-Logik für Tests und Nachrichten: einzelne Azubis, ein Lehrjahr oder alle (nur aktive Konten). */
function isTarget(target, u) {
  if (u.role !== 'azubi' || u.inactive) return false;
  return target.ids.length ? target.ids.includes(u.id) : !target.lehrjahr || target.lehrjahr === u.lehrjahr;
}
function cleanTarget(t) {
  const ids = (Array.isArray(t?.ids) ? t.ids : []).map((x) => str(x, 20)).filter((x) => db.users[x]?.role === 'azubi');
  return { lehrjahr: num(t?.lehrjahr, 0, 3), ids };
}
function removeUser(id) {
  delete db.users[id];
  delete db.reports[id];
  for (const tst of Object.values(db.tests)) delete tst.results[id];
  for (const d of Object.values(db.duels)) if (d.by === id || d.to === id) delete db.duels[d.id];
}
function reportSummary(id) {
  const r = Object.values(db.reports[id] ?? {});
  return {
    signed: r.filter((x) => x.status === 'abgezeichnet').length,
    pending: r.filter((x) => x.status === 'eingereicht').length,
    returned: r.filter((x) => x.status === 'zurueck').length,
    last: r.map((x) => x.week).sort().pop() ?? null,
  };
}
const csvCell = (v) => {
  const s = String(v ?? '');
  return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

/** Übernimmt nur bekannte Felder aus den gesendeten Statistiken. */
function cleanStats(s = {}) {
  const per = {};
  for (const f of FAECHER) per[f] = num(s.perFach?.[f], 0, 100);
  const days = {};
  for (const [k, v] of Object.entries(s.days ?? {}).slice(-60)) if (/^\d{4}-\d\d-\d\d$/.test(k)) days[k] = num(v, 0, 5000);
  const themes = {};
  for (const [k, v] of Object.entries(s.themes ?? {}).slice(0, 20)) if (/^[A-Z]$/.test(k)) themes[k] = { n: num(v?.n), ok: num(v?.ok) };
  const exams = (Array.isArray(s.exams) ? s.exams : []).slice(-20).map((e) => ({
    ts: num(e?.ts, 0, 1e13), x: str(e?.x, 8), f: str(e?.f, 6), n: num(e?.n, 0, 200), r: num(e?.r, 0, 200),
  }));
  return {
    readiness: num(s.readiness, 0, 100),
    perFach: per,
    seen: num(s.seen), total: num(s.total), mastered: num(s.mastered),
    answered: num(s.answered), correct: num(s.correct),
    week: num(s.week), streak: num(s.streak, 0, 10000),
    days, themes, exams,
    // IDs der zuletzt falsch beantworteten Fragen – für „Häufigste Fehlerfragen" im Ausbilder-Dashboard
    wrong: (Array.isArray(s.wrong) ? s.wrong : []).map((x) => str(x, 30)).filter((x) => QID.test(x)).slice(0, 300),
  };
}

function publicUser(u) {
  const s = u.stats ?? cleanStats();
  return {
    id: u.id, name: u.showName === false ? 'Anonym' : u.name, lehrjahr: u.lehrjahr,
    profilePicture: u.profilePicture ?? null,
    readiness: s.readiness, tier: tierOf(s.readiness), perFach: s.perFach,
    week: s.week, streak: s.streak, mastered: s.mastered, lastActive: u.lastSync ?? u.created,
  };
}

// ---------- KI-Lerncoach (optional) ----------
// Kostenlos mit GEMINI_API_KEY (Google AI Studio, Gratis-Kontingent) oder
// alternativ mit ANTHROPIC_API_KEY (Claude, kostenpflichtig). Ist beides gesetzt,
// wird zuerst Gemini benutzt und Claude nur, wenn Gemini nicht antwortet.
// Ohne Schlüssel meldet /api/coach "nicht eingerichtet" und die App zeigt einen Hinweis.
const GEMINI_KEY = (process.env.GEMINI_API_KEY ?? '').trim();
const ANTHROPIC_KEY = (process.env.ANTHROPIC_API_KEY ?? '').trim();
const COACH_KEY = GEMINI_KEY || ANTHROPIC_KEY;
const COACH_MODEL = (process.env.COACH_MODEL ?? '').trim() || 'claude-opus-5-5';
const COACH_LIMIT = Math.max(1, Number(process.env.COACH_DAILY_LIMIT) || 40); // Nachrichten pro Person und Tag
const COACH_SYSTEM = `Du bist der KI-Lerncoach im "FiF Trainer", einer internen Lern-App für Auszubildende "Fachkraft im Fahrbetrieb" (IHK-Abschlussprüfung, ÖPNV: Bus und Bahn).
Fächer: Personenverkehr & Beförderungsleistungen; Planung & Disposition des Fahrbetriebes; Wirtschafts- & Sozialkunde.
Themen u. a.: Kundenservice, Sicherheit & Unfall, Arbeits- und Ausbildungsrecht (BBiG, JArbSchG, ArbZG), Fahrzeugtechnik Bus/Bahn, PBefG, BOKraft, BOStrab, Tarif & Vertrieb, Lenk- und Ruhezeiten (VO (EG) 561/2006, Fahrpersonalrecht), Sozialversicherung & Steuern, Leitstelle, Fahrplan/Umlauf/Dienstplan, Kalkulation, Verträge.

So antwortest du:
- Immer auf Deutsch, freundlich, per Du, einfach und klar wie eine gute Nachhilfe. Kurze Absätze, Stichpunkte wo sinnvoll, gern ein Beispiel aus dem Fahrdienst.
- Halte dich kurz (meist unter 200 Wörtern), außer jemand bittet um einen Lernzettel oder eine ausführliche Erklärung.
- Bei Rechenaufgaben: Rechenweg Schritt für Schritt.
- Nenne Paragrafen und Zahlen nur, wenn du dir sicher bist. Wenn du unsicher bist, sag es ehrlich und empfiehl, beim Ausbilder oder im Gesetzestext nachzusehen. Regeln können sich ändern; weise bei konkreten Grenzwerten darauf hin.
- Wenn jemand "Quiz mich" sagt: stelle eine Frage mit Antworten A–D, warte auf die Antwort, dann auflösen und erklären.
- Bleib beim Thema Ausbildung, Prüfung und Lernen. Bei völlig fremden Themen freundlich zurück zum Lernen lenken.
- Formatierung: nur einfacher Text, Stichpunkte mit "•", **fett** sparsam. Keine Tabellen, keine Überschriften mit #.`;
let coachClient = null;
async function claude() {
  if (!ANTHROPIC_KEY) return null;
  if (!coachClient) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    coachClient = new Anthropic({ apiKey: ANTHROPIC_KEY, timeout: 90_000, maxRetries: 2 });
  }
  return coachClient;
}

class CoachError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Gemini: Google benennt die Gratis-Modelle oft um. Darum fragt der Server beim
// ersten Mal ab, welche Modelle der Schlüssel nutzen darf, und nimmt das erste
// passende aus dieser Liste (oder GEMINI_MODEL, falls gesetzt).
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const GEMINI_PREFER = [
  'gemini-flash-latest',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
];
let geminiModels = null; // Reihenfolge der Kandidaten
async function geminiCandidates() {
  if (geminiModels) return geminiModels;
  const pinned = (process.env.GEMINI_MODEL ?? '').trim();
  let available = [];
  try {
    const r = await fetch(`${GEMINI_BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': GEMINI_KEY }, signal: AbortSignal.timeout(15000) });
    if (r.status === 400 || r.status === 401 || r.status === 403) throw new CoachError(401, 'Der Gemini-Schlüssel ist ungültig.');
    const j = await r.json();
    available = (j.models ?? [])
      .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
      .map((m) => String(m.name).replace(/^models\//, ''));
  } catch (e) {
    if (e instanceof CoachError) throw e;
    console.error('Gemini-Modellliste nicht abrufbar:', e.message ?? e);
  }
  const ok = GEMINI_PREFER.filter((m) => !available.length || available.includes(m));
  if (!ok.length && available.length) {
    // Unbekannte neue Namen: irgendein Flash-Modell ohne Bild/Audio nehmen.
    ok.push(...available.filter((m) => /flash/.test(m) && !/image|tts|audio|live|embed/.test(m)).sort().reverse().slice(0, 3));
  }
  geminiModels = pinned ? [pinned, ...ok.filter((m) => m !== pinned)] : ok;
  console.log('KI-Coach (Gemini) Modelle:', geminiModels.join(', ') || '–');
  return geminiModels;
}
async function geminiReply(system, msgs) {
  const models = await geminiCandidates();
  let last = new CoachError(502, 'Der KI-Coach antwortet gerade nicht. Bitte später nochmal versuchen.');
  for (const model of models) {
    let r;
    try {
      r = await fetch(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'x-goog-api-key': GEMINI_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: msgs.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          generationConfig: { maxOutputTokens: 4000 },
        }),
        signal: AbortSignal.timeout(60000),
      });
    } catch (e) {
      console.error(`Gemini ${model}:`, e.message ?? e);
      continue;
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = j?.error?.message ?? '';
      console.error(`Gemini ${model} HTTP ${r.status}: ${String(msg).slice(0, 200)}`);
      if (r.status === 400 && /api key/i.test(msg)) throw new CoachError(401, 'Der Gemini-Schlüssel ist ungültig.');
      if (r.status === 401 || r.status === 403) throw new CoachError(401, 'Der Gemini-Schlüssel ist ungültig.');
      if (r.status === 429) last = new CoachError(429, 'Das kostenlose Kontingent des KI-Coaches ist gerade aufgebraucht. Bitte in ein paar Minuten nochmal versuchen.');
      continue; // nächstes Modell probieren (z. B. nicht im Gratis-Tarif oder umbenannt)
    }
    const cand = j.candidates?.[0];
    let reply = (cand?.content?.parts ?? []).filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
    if (!reply && (cand?.finishReason === 'SAFETY' || j.promptFeedback?.blockReason)) return { reply: '', refused: true };
    if (cand?.finishReason === 'MAX_TOKENS' && reply) reply += '\n\n… (Antwort gekürzt – frag gern nach „weiter“)';
    if (reply) {
      // Funktionierendes Modell nach vorne, damit die nächste Anfrage gleich klappt.
      geminiModels = [model, ...models.filter((m) => m !== model)];
      return { reply };
    }
  }
  throw last;
}
async function claudeReply(system, msgs) {
  const client = await claude();
  try {
    const r = await client.beta.messages.create({
      model: COACH_MODEL,
      max_tokens: 4000,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages: msgs,
    });
    if (r.stop_reason === 'refusal') return { reply: '', refused: true };
    let reply = r.content.filter((x) => x.type === 'text').map((x) => x.text).join('\n').trim();
    if (r.stop_reason === 'max_tokens') reply += '\n\n… (Antwort gekürzt – frag gern nach „weiter“)';
    return { reply };
  } catch (e) {
    console.error('KI-Coach (Claude) Fehler:', e?.status ?? '', e?.message ?? e);
    const status = e?.status;
    throw new CoachError(
      status === 401 ? 401 : status === 429 ? 429 : 502,
      status === 401 ? 'Der API-Schlüssel für den KI-Coach ist ungültig.'
        : status === 429 ? 'Der KI-Coach ist gerade ausgelastet. Bitte gleich nochmal versuchen.'
        : status === 400 && /credit|billing/i.test(String(e?.message)) ? 'Das Guthaben für den KI-Coach ist aufgebraucht.'
        : 'Der KI-Coach antwortet gerade nicht. Bitte später nochmal versuchen.',
    );
  }
}
/** Gemini zuerst (kostenlos), Claude als Ersatz, falls eingerichtet. */
async function coachReply(system, msgs) {
  if (GEMINI_KEY) {
    try {
      return await geminiReply(system, msgs);
    } catch (e) {
      if (!ANTHROPIC_KEY) throw e;
      console.error('Gemini fehlgeschlagen, nehme Claude:', e.message);
    }
  }
  return claudeReply(system, msgs);
}
const coachUse = new Map(); // userId -> { day, n }
function coachLeft(id) {
  const day = new Date().toISOString().slice(0, 10);
  const u = coachUse.get(id);
  return !u || u.day !== day ? COACH_LIMIT : Math.max(0, COACH_LIMIT - u.n);
}
function coachCount(id) {
  const day = new Date().toISOString().slice(0, 10);
  const u = coachUse.get(id);
  coachUse.set(id, !u || u.day !== day ? { day, n: 1 } : { day, n: u.n + 1 });
}

// ---------- HTTP ----------
function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  });
  res.end(JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => {
      raw += c;
      if (raw.length > 200_000) { reject(new Error('zu groß')); req.destroy(); }
    });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('ungültiges JSON')); } });
  });
}
function eq(a, b) {
  const x = Buffer.from(String(a).toUpperCase()), y = Buffer.from(String(b).toUpperCase());
  return x.length === y.length && timingSafeEqual(x, y);
}
function passwordHash(password, salt) {
  return pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
}
function verifyPersonalPassword(password, u) {
  if (!u.personalPasswordSalt || !u.personalPasswordHash) return false;
  const actual = Buffer.from(passwordHash(password, u.personalPasswordSalt), 'hex');
  const expected = Buffer.from(u.personalPasswordHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
function auth(req) {
  const tok = (req.headers.authorization ?? '').replace(/^Bearer /, '');
  if (!tok) return null;
  const u = Object.values(db.users).find((x) => x.token === tok) ?? null;
  if (!u) return null;
  if (u.tokenExpires && u.tokenExpires < Date.now()) return null;
  // Wer die App nutzt, bleibt angemeldet: Ablauf gleitend auf 30 Tage verlängern (höchstens einmal täglich speichern).
  if (!u.tokenExpires || u.tokenExpires < Date.now() + 29 * DAY) {
    u.tokenExpires = Date.now() + 30 * DAY;
    save();
  }
  return u;
}

// Bremse gegen Durchprobieren der Codes.
// Gezählt werden nur FEHLGESCHLAGENE Versuche – sonst sperrt sich eine ganze Klasse im selben WLAN
// gegenseitig aus. Hinter Render/Caddy ist remoteAddress die Proxy-Adresse; dann zählt der letzte
// Eintrag in X-Forwarded-For (den hängt der Proxy selbst an, er ist nicht fälschbar).
const TRUST_PROXY = !!process.env.RENDER || process.env.TRUST_PROXY === '1';
const tries = new Map();
const WINDOW = 10 * 60000;
function clientIp(req) {
  if (TRUST_PROXY) {
    const xff = String(req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    if (xff.length) return xff[xff.length - 1];
  }
  return req.socket.remoteAddress ?? '-';
}
function recent(key) {
  const now = Date.now();
  const t = (tries.get(key) ?? []).filter((x) => now - x < WINDOW);
  if (t.length) tries.set(key, t); else tries.delete(key);
  return t;
}
/** true, wenn für diese Adresse oder diesen Namen schon zu viele Fehlversuche vorliegen. */
function limited(req, name = '') {
  return recent('ip:' + clientIp(req)).length >= 20 || (!!name && recent('name:' + name.toLowerCase()).length >= 10);
}
function failed(req, name = '') {
  for (const key of ['ip:' + clientIp(req), ...(name ? ['name:' + name.toLowerCase()] : [])]) tries.set(key, [...recent(key), Date.now()]);
}
setInterval(() => { for (const k of [...tries.keys()]) recent(k); }, WINDOW).unref();
const nameTaken = (name, exceptId = null) => Object.values(db.users).some((u) => u.id !== exceptId && u.name.toLowerCase() === name.toLowerCase());

async function api(req, res, path, query) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Cache-Control': 'no-store',
    });
    return res.end();
  }

  if ((path === '/api/info' || path === '/health') && req.method === 'GET') {
    return send(res, 200, { ok: true, groupName: cfg.groupName, members: azubis().length, coach: !!COACH_KEY, speicher: REMOTE ? 'turso' : 'nur-lokal' });
  }

  if (path === '/api/login' && req.method === 'POST') {
    const b = await readBody(req);
    const name = str(b.name, 40);
    const password = str(b.password, 100);
    if (limited(req, name)) return send(res, 429, { error: 'Zu viele Versuche. Bitte in 10 Minuten nochmal.' });
    if (!name || !password) return send(res, 400, { error: 'Name und Passwort eingeben.' });
    if (!eq(b.groupCode ?? '', cfg.groupCode)) { failed(req); return send(res, 403, { error: 'Gruppencode stimmt nicht.' }); }
    const u = Object.values(db.users).find((x) => x.name.toLowerCase() === name.toLowerCase());
    // Gleiche Meldung für "Konto gibt es nicht" und "Passwort falsch": sonst lässt sich abfragen, wer Mitglied ist.
    if (!u) { failed(req, name); return send(res, 403, { error: 'Name oder Passwort stimmt nicht.' }); }
    if (u.role === 'azubi' && !u.personalPasswordHash) {
      // Früher reichte hier das gemeinsame Azubi-Passwort – damit konnte sich jeder aus der Gruppe
      // mit dem Namen eines anderen anmelden. Ohne persönliches Passwort geht es jetzt nur über den Ausbilder.
      failed(req, name);
      return send(res, 403, { error: 'Für dieses Konto ist noch kein persönliches Passwort gesetzt. Bitte den Ausbilder, im Dashboard ein Einmal-Passwort zu erstellen.' });
    }
    const valid = u.role === 'ausbilder'
      ? !!cfg.trainerPassword && eq(password, cfg.trainerPassword)
      : verifyPersonalPassword(password, u);
    if (!valid) { failed(req, name); return send(res, 403, { error: 'Name oder Passwort stimmt nicht.' }); }
    if (u.inactive) return send(res, 403, { error: 'Dieses Konto wurde vom Ausbilder deaktiviert.' });
    // Gültigen Token behalten, damit andere Geräte (Handy + Browser) angemeldet bleiben.
    if (!u.token || (u.tokenExpires && u.tokenExpires < Date.now())) u.token = randomBytes(24).toString('hex');
    u.tokenExpires = Date.now() + 30 * 24 * 60 * 60 * 1000;
    u.lastSync = u.lastSync ?? null;
    save();
    return send(res, 200, { token: u.token, user: { id: u.id, name: u.name, role: u.role, lehrjahr: u.lehrjahr, showName: u.showName }, groupName: cfg.groupName });
  }

  if (path === '/api/join' && req.method === 'POST') {
    if (limited(req)) return send(res, 429, { error: 'Zu viele Versuche. Bitte in 10 Minuten nochmal.' });
    const b = await readBody(req);
    const name = str(b.name, 40);
    if (name.length < 2) return send(res, 400, { error: 'Bitte einen Namen eingeben.' });
    if (!eq(b.groupCode ?? '', cfg.groupCode)) { failed(req); return send(res, 403, { error: 'Gruppencode stimmt nicht.' }); }
    const trainer = !!str(b.trainerPassword) || !!str(b.trainerCode);
    if (trainer) {
      const passwordOk = !!cfg.trainerPassword && eq(str(b.trainerPassword), cfg.trainerPassword);
      const legacyCodeOk = !!cfg.trainerCode && !!str(b.trainerCode) && eq(str(b.trainerCode), cfg.trainerCode);
      if (!passwordOk && !legacyCodeOk) { failed(req); return send(res, 403, { error: 'Ausbilder-Passwort stimmt nicht.' }); }
    } else {
      if (!cfg.azubiPassword || !eq(str(b.azubiPassword), cfg.azubiPassword)) { failed(req); return send(res, 403, { error: 'Azubi-Passwort stimmt nicht.' }); }
      // Die App verlangt das schon immer; ältere Versionen oder direkte Aufrufe konnten es aber weglassen.
      if (str(b.personalPassword, 100).length < 8) return send(res, 400, { error: 'Bitte ein eigenes Passwort mit mindestens 8 Zeichen festlegen.' });
    }
    // Namen müssen eindeutig sein, weil die Anmeldung über den Namen läuft.
    if (nameTaken(name)) return send(res, 409, { error: 'Diesen Namen gibt es in der Gruppe schon. Bitte z. B. den Nachnamen-Anfangsbuchstaben ergänzen – oder „Mit Konto anmelden“ wählen.' });
    const id = randomBytes(6).toString('hex');
    const u = {
      id, token: randomBytes(24).toString('hex'), name, role: trainer ? 'ausbilder' : 'azubi',
      lehrjahr: num(b.lehrjahr, 1, 3) || 1, showName: b.showName !== false, created: Date.now(), lastSync: null, stats: null,
      tokenExpires: Date.now() + 30 * 24 * 60 * 60 * 1000,
    };
    if (!trainer && str(b.personalPassword, 100).length >= 8) {
      u.personalPasswordSalt = randomBytes(16).toString('hex');
      u.personalPasswordHash = passwordHash(str(b.personalPassword, 100), u.personalPasswordSalt);
    }
    db.users[id] = u;
    save();
    return send(res, 200, { token: u.token, user: { id, name: u.name, role: u.role, lehrjahr: u.lehrjahr, showName: u.showName }, groupName: cfg.groupName });
  }

  const me = auth(req);
  if (!me) {
    if (path !== '/api/join' && path !== '/api/login') audit('zugriff_abgelehnt', null, path);
    return send(res, 401, { error: 'Nicht angemeldet oder Sitzung abgelaufen.' });
}
  const trainer = me.role === 'ausbilder';
  const onlyTrainer = () => send(res, 403, { error: 'Nur für Ausbilder.' });

  // Auskunft nach Art. 15 DSGVO: alle eigenen Daten als JSON
  if (path === '/api/me/export' && req.method === 'GET') {
    const { token, ...user } = me;
    return send(res, 200, {
      exportiert: new Date().toISOString(),
      user,
      testErgebnisse: Object.values(db.tests).filter((t) => t.results[me.id]).map((t) => ({ test: t.title, ...t.results[me.id] })),
      berichtsheft: Object.values(db.reports[me.id] ?? {}),
    });
  }

  if (path === '/api/me' && req.method === 'POST') {
    const b = await readBody(req);
    if (b.name !== undefined && str(b.name, 40).length >= 2) {
      if (nameTaken(str(b.name, 40), me.id)) return send(res, 409, { error: 'Diesen Namen gibt es in der Gruppe schon.' });
      me.name = str(b.name, 40);
    }
    if (b.lehrjahr !== undefined) me.lehrjahr = num(b.lehrjahr, 1, 3) || me.lehrjahr;
    if (b.showName !== undefined) me.showName = !!b.showName;
    if (b.profilePicture !== undefined) {
      const picture = String(b.profilePicture ?? '');
      me.profilePicture = /^data:image\/\w+;base64,[A-Za-z0-9+/=]+$/.test(picture) && picture.length <= 300000 ? picture : undefined;
    }
    save();
    return send(res, 200, { user: { id: me.id, name: me.name, role: me.role, lehrjahr: me.lehrjahr, showName: me.showName } });
  }
  if (path === '/api/me' && req.method === 'DELETE') {
    removeUser(me.id);
    audit('konto_geloescht', me);
    save();
    return send(res, 200, { ok: true });
  }

  if (path === '/api/me/password' && req.method === 'POST') {
    if (me.role !== 'azubi') return send(res, 403, { error: 'Nur für Azubis.' });
    const b = await readBody(req);
    const oldPassword = str(b.oldPassword, 100);
    const newPassword = str(b.newPassword, 100);
    if (!oldPassword || !newPassword) return send(res, 400, { error: 'Aktuelles und neues Passwort eingeben.' });
    if (newPassword.length < 8) return send(res, 400, { error: 'Das neue Passwort braucht mindestens 8 Zeichen.' });
    const valid = me.personalPasswordHash
      ? verifyPersonalPassword(oldPassword, me)
      : !!cfg.azubiPassword && eq(oldPassword, cfg.azubiPassword);
    if (!valid) return send(res, 403, { error: 'Das aktuelle Passwort stimmt nicht.' });
    const salt = randomBytes(16).toString('hex');
    me.personalPasswordSalt = salt;
    me.personalPasswordHash = passwordHash(newPassword, salt);
    save();
    return send(res, 200, { ok: true });
  }

  if (path === '/api/passwords' && req.method === 'POST') {
    if (!trainer) return onlyTrainer();
    const b = await readBody(req);
    const kind = str(b.kind, 20);
    const fields = {
      azubi: 'azubiPassword',
      test: 'testPassword',
      ausbilder: 'trainerPassword',
    };
    const field = fields[kind];
    if (!field) return send(res, 400, { error: 'Unbekannter Passworttyp.' });
    const oldPassword = str(b.oldPassword, 100);
    const newPassword = str(b.newPassword, 100);
    if (!oldPassword || !newPassword) return send(res, 400, { error: 'Altes und neues Passwort eingeben.' });
    if (newPassword.length < 8) return send(res, 400, { error: 'Das neue Passwort braucht mindestens 8 Zeichen.' });
    if (!eq(oldPassword, cfg[field])) {
      return send(res, 403, { error: 'Das alte Passwort stimmt nicht.' });
    }
    cfg[field] = newPassword;
    db.passwords[field] = newPassword;
    writeFileSync(CFG_FILE, JSON.stringify(cfg, null, 2));
    save();
    audit('passwort_geaendert', me, kind);
    return send(res, 200, { ok: true, kind });
  }

  if (me.inactive) return send(res, 403, { error: 'Dein Konto wurde vom Ausbilder deaktiviert.' });

  if (path === '/api/sync' && req.method === 'POST') {
    const b = await readBody(req);
    if (me.role === 'azubi') {
      me.stats = cleanStats(b.stats);
      me.lastSync = Date.now();
      save();
    }
    return send(res, 200, { ok: true });
  }

  // ---------- Tests vom Ausbilder ----------
  const assigned = (tst, u) => isTarget(tst.target, u);

  if (path === '/api/tests' && req.method === 'POST') {
    if (me.role !== 'ausbilder') return send(res, 403, { error: 'Nur für Ausbilder.' });
    const b = await readBody(req);
    const title = str(b.title, 80);
    const qids = (Array.isArray(b.qids) ? b.qids : []).map((x) => str(x, 30)).filter((x) => QID.test(x)).slice(0, 100);
    if (title.length < 2) return send(res, 400, { error: 'Bitte einen Titel eingeben.' });
    if (!qids.length) return send(res, 400, { error: 'Der Test enthält keine Fragen.' });
    const id = randomBytes(5).toString('hex');
    db.tests[id] = {
      id, title, qids, created: Date.now(), by: me.name,
      due: b.due ? num(b.due, Date.now() - DAY, Date.now() + 365 * DAY) : null,
      note: str(b.note, 300),
      meta: { f: str(b.meta?.f, 6), t: str(b.meta?.t, 2), lj: num(b.meta?.lj, 0, 3) },
      target: cleanTarget(b.target),
      results: {},
    };
    save();
    return send(res, 200, { ok: true, id });
  }

  if (path === '/api/tests' && req.method === 'GET') {
    const list = Object.values(db.tests).sort((a, b) => b.created - a.created);
    if (me.role === 'ausbilder') {
      return send(res, 200, {
        tests: list.map((tst) => ({
          ...tst,
          assignees: azubis().filter((u) => assigned(tst, u)).map((u) => ({ id: u.id, name: u.name, lehrjahr: u.lehrjahr, result: tst.results[u.id] ?? null })),
        })),
      });
    }
    return send(res, 200, {
      tests: list.filter((tst) => assigned(tst, me)).map(({ results, target, ...tst }) => ({ ...tst, result: results[me.id] ?? null })),
    });
  }

  // ---------- Duelle: zwei Azubis beantworten dieselben 10 Fragen ----------
  if (path === '/api/duels' && req.method === 'GET') {
    const now = Date.now();
    // Alte Duelle (älter als 30 Tage) aufräumen
    for (const d of Object.values(db.duels)) if (now - d.created > 30 * DAY) delete db.duels[d.id];
    const name = (id) => (!db.users[id] ? 'Gelöscht' : db.users[id].showName === false ? 'Anonym' : db.users[id].name);
    const mine = Object.values(db.duels).filter((d) => d.by === me.id || d.to === me.id).sort((a, b) => b.created - a.created).slice(0, 30);
    return send(res, 200, {
      duels: mine.map((d) => {
        const other = d.by === me.id ? d.to : d.by;
        const both = !!d.results[me.id] && !!d.results[other];
        return {
          id: d.id, qids: d.qids, created: d.created, challenger: d.by === me.id,
          opponent: { id: other, name: name(other) },
          mine: d.results[me.id] ?? null,
          // Ergebnis des Gegners erst zeigen, wenn beide fertig sind
          theirs: both ? d.results[other] : null,
          theirsDone: !!d.results[other],
        };
      }),
      opponents: azubis().filter((u) => u.id !== me.id && !u.inactive && u.showName !== false).map((u) => ({ id: u.id, name: u.name, lehrjahr: u.lehrjahr })).sort((a, b) => a.name.localeCompare(b.name)),
    });
  }
  if (path === '/api/duels' && req.method === 'POST') {
    if (me.role !== 'azubi') return send(res, 403, { error: 'Duelle gibt es nur für Azubis.' });
    const b = await readBody(req);
    const to = str(b.to, 20);
    const other = db.users[to];
    if (!other || other.role !== 'azubi' || other.inactive || to === me.id) return send(res, 400, { error: 'Gegner nicht gefunden.' });
    const qids = [...new Set((Array.isArray(b.qids) ? b.qids : []).map((x) => str(x, 30)).filter((x) => QID.test(x)))].slice(0, 10);
    if (qids.length < 5) return send(res, 400, { error: 'Zu wenige Fragen.' });
    const open = Object.values(db.duels).filter((d) => d.by === me.id && !d.results[d.to]).length;
    if (open >= 10) return send(res, 429, { error: 'Du hast schon 10 offene Duelle. Warte, bis deine Gegner gespielt haben.' });
    const id = randomBytes(5).toString('hex');
    db.duels[id] = { id, by: me.id, to, qids, created: Date.now(), results: {} };
    save();
    return send(res, 200, { ok: true, id });
  }
  const dm = path.match(/^\/api\/duels\/([a-f0-9]+)\/result$/);
  if (dm && req.method === 'POST') {
    const d = db.duels[dm[1]];
    if (!d || (d.by !== me.id && d.to !== me.id)) return send(res, 404, { error: 'Duell nicht gefunden.' });
    if (d.results[me.id]) return send(res, 200, { ok: true, already: true });
    const b = await readBody(req);
    d.results[me.id] = { ts: Date.now(), r: num(b.r, 0, d.qids.length), n: d.qids.length, secs: num(b.secs, 0, 86400) };
    save();
    return send(res, 200, { ok: true });
  }

  const tm = path.match(/^\/api\/tests\/([a-f0-9]+)(\/result)?$/);
  if (tm) {
    const tst = db.tests[tm[1]];
    if (!tst) return send(res, 404, { error: 'Test nicht gefunden.' });
    if (tm[2] && req.method === 'POST') {
      if (!assigned(tst, me)) return send(res, 403, { error: 'Dieser Test ist nicht für dich.' });
      const b = await readBody(req);
      if (!cfg.testPassword || !eq(str(b.testPassword), cfg.testPassword)) return send(res, 403, { error: 'Test-Passwort stimmt nicht.' });
      if (tst.results[me.id]) return send(res, 200, { ok: true, already: true, result: tst.results[me.id] });
      const n = tst.qids.length;
      let r, wrong, verified = false;
      if (b.answers && typeof b.answers === 'object' && tst.qids.every((id) => answerOf(id) !== undefined)) {
        // Neue App-Versionen schicken die gewählten Antworten – der Server zählt selbst.
        wrong = tst.qids.filter((id) => Number(b.answers[id]) !== answerOf(id));
        r = n - wrong.length;
        verified = true;
      } else {
        // Ältere App-Versionen schicken nur die Punktzahl. Wird angenommen, aber als ungeprüft markiert.
        r = num(b.r, 0, n);
        wrong = (Array.isArray(b.wrong) ? b.wrong : []).map((x) => str(x, 30)).filter((x) => tst.qids.includes(x));
      }
      tst.results[me.id] = { ts: Date.now(), r, n, secs: num(b.secs, 0, 86400), wrong, verified };
      save();
      return send(res, 200, { ok: true, result: tst.results[me.id] });
    }
    if (!tm[2] && req.method === 'DELETE') {
      if (me.role !== 'ausbilder') return send(res, 403, { error: 'Nur für Ausbilder.' });
      delete db.tests[tm[1]];
      save();
      return send(res, 200, { ok: true });
    }
  }

  // ---------- Nachrichten / Ankündigungen ----------
  if (path === '/api/news' && req.method === 'GET') {
    const list = db.news.filter((n) => trainer || isTarget(n.target, me)).sort((a, b) => b.ts - a.ts).slice(0, 100);
    return send(res, 200, { news: trainer ? list : list.map(({ target, ...n }) => n) });
  }
  if (path === '/api/news' && req.method === 'POST') {
    if (!trainer) return onlyTrainer();
    const b = await readBody(req);
    const title = str(b.title, 100);
    if (title.length < 2) return send(res, 400, { error: 'Bitte einen Betreff eingeben.' });
    const n = { id: randomBytes(5).toString('hex'), ts: Date.now(), by: me.name, title, text: text(b.text, 3000), important: !!b.important, target: cleanTarget(b.target) };
    db.news.push(n);
    db.news = db.news.slice(-300);
    save();
    return send(res, 200, { ok: true, id: n.id });
  }
  const nm = path.match(/^\/api\/news\/([a-f0-9]+)$/);
  if (nm && req.method === 'DELETE') {
    if (!trainer) return onlyTrainer();
    db.news = db.news.filter((n) => n.id !== nm[1]);
    save();
    return send(res, 200, { ok: true });
  }

  // ---------- Eigene Fragen der Ausbilder ----------
  if (path === '/api/questions' && req.method === 'GET') {
    return send(res, 200, { questions: Object.values(db.questions).sort((a, b) => a.ts - b.ts) });
  }
  if (path === '/api/questions' && req.method === 'POST') {
    if (!trainer) return onlyTrainer();
    const b = await readBody(req);
    const q = text(b.q, 1000);
    const o = (Array.isArray(b.o) ? b.o : []).map((x) => text(x, 300)).filter(Boolean).slice(0, 6);
    const a = num(b.a, 0, 5);
    if (q.length < 5) return send(res, 400, { error: 'Bitte die Frage eingeben.' });
    if (o.length < 2) return send(res, 400, { error: 'Mindestens zwei Antworten eingeben.' });
    if (a >= o.length) return send(res, 400, { error: 'Bitte die richtige Antwort markieren.' });
    if (!FAECHER.includes(b.f)) return send(res, 400, { error: 'Bitte ein Fach wählen.' });
    if (!/^[A-Z]$/.test(String(b.t))) return send(res, 400, { error: 'Bitte ein Thema wählen.' });
    if (Object.keys(db.questions).length >= 3000) return send(res, 400, { error: 'Maximal 3000 eigene Fragen.' });
    const id = 'C-' + randomBytes(4).toString('hex');
    const n = Object.keys(db.questions).length + 1;
    db.questions[id] = { id, f: b.f, n, q, o, a, t: String(b.t), x: 'EIGEN', e: text(b.e, 1500) || undefined, by: me.name, ts: Date.now() };
    save();
    return send(res, 200, { ok: true, question: db.questions[id] });
  }
  const qm = path.match(/^\/api\/questions\/(C-[a-f0-9]{8})$/);
  if (qm && req.method === 'DELETE') {
    if (!trainer) return onlyTrainer();
    delete db.questions[qm[1]];
    save();
    return send(res, 200, { ok: true });
  }

  // ---------- KI-Lerncoach ----------
  if (path === '/api/coach' && req.method === 'GET') {
    return send(res, 200, { enabled: !!COACH_KEY, left: coachLeft(me.id), limit: COACH_LIMIT });
  }
  if (path === '/api/coach' && req.method === 'POST') {
    if (!COACH_KEY) return send(res, 503, { error: 'Der KI-Coach ist noch nicht eingerichtet.', setup: true });
    if (!trainer && coachLeft(me.id) <= 0) return send(res, 429, { error: `Tageslimit erreicht (${COACH_LIMIT} Nachrichten). Morgen geht's weiter!` });
    const b = await readBody(req);
    const msgs = (Array.isArray(b.messages) ? b.messages : [])
      .slice(-16)
      .map((m) => ({ role: m?.role === 'assistant' ? 'assistant' : 'user', content: text(m?.content, 3000) }))
      .filter((m) => m.content);
    while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return send(res, 400, { error: 'Bitte eine Frage eingeben.' });
    const ctx = text(b.context, 3000);
    const system = ctx
      ? `${COACH_SYSTEM}\n\nDie Person schaut gerade auf diese Prüfungsfrage aus der App:\n${ctx}`
      : COACH_SYSTEM;
    try {
      const r = await coachReply(system, msgs);
      coachCount(me.id);
      if (r.refused) return send(res, 200, { reply: 'Dazu kann ich leider nichts sagen. Frag mich gern etwas anderes zur Ausbildung!', left: coachLeft(me.id) });
      return send(res, 200, { reply: r.reply || 'Hm, dazu habe ich gerade keine Antwort. Versuch es anders formuliert.', left: coachLeft(me.id) });
    } catch (e) {
      if (!(e instanceof CoachError)) console.error('KI-Coach Fehler:', e?.message ?? e);
      return send(res, e instanceof CoachError && e.status === 429 ? 429 : 502, { error: e instanceof CoachError ? e.message : 'Der KI-Coach antwortet gerade nicht. Bitte später nochmal versuchen.' });
    }
  }

  // ---------- Erklärungen der Ausbilder (ersetzen die mitgelieferte Erklärung) ----------
  if (path === '/api/explanations' && req.method === 'GET') {
    return send(res, 200, { explanations: db.explanations });
  }
  if (path === '/api/explanations' && req.method === 'POST') {
    if (!trainer) return onlyTrainer();
    const b = await readBody(req);
    const id = str(b.id, 40);
    if (!QID.test(id)) return send(res, 400, { error: 'Unbekannte Frage.' });
    const e = text(b.e, 1500);
    if (e) db.explanations[id] = { e, by: me.name, ts: Date.now() };
    else delete db.explanations[id];
    audit('erklaerung_geaendert', me, id);
    save();
    return send(res, 200, { ok: true, explanation: db.explanations[id] ?? null });
  }

  // ---------- Digitales Berichtsheft ----------
  if (path === '/api/reports' && req.method === 'GET') {
    if (!trainer) return send(res, 200, { reports: Object.values(db.reports[me.id] ?? {}).sort((a, b) => b.week.localeCompare(a.week)) });
    const uid = str(query.get('user'), 20);
    if (uid) {
      const u = db.users[uid];
      if (!u || u.role !== 'azubi') return send(res, 404, { error: 'Azubi nicht gefunden.' });
      return send(res, 200, { user: { id: u.id, name: u.name, lehrjahr: u.lehrjahr }, reports: Object.values(db.reports[uid] ?? {}).sort((a, b) => b.week.localeCompare(a.week)) });
    }
    return send(res, 200, {
      azubis: azubis().map((u) => ({ id: u.id, name: u.name, lehrjahr: u.lehrjahr, inactive: !!u.inactive, ...reportSummary(u.id) })).sort((a, b) => b.pending - a.pending || a.name.localeCompare(b.name)),
    });
  }
  const rm = path.match(/^\/api\/reports\/(\d{4}-W\d{2})(\/review)?$/);
  if (rm && req.method === 'POST') {
    const week = rm[1];
    const b = await readBody(req);
    if (!rm[2]) {
      if (trainer) return send(res, 403, { error: 'Das Berichtsheft schreibt der Azubi.' });
      const mine = (db.reports[me.id] = db.reports[me.id] ?? {});
      const old = mine[week];
      if (old && (old.status === 'abgezeichnet' || old.status === 'eingereicht')) return send(res, 409, { error: old.status === 'abgezeichnet' ? 'Diese Woche ist schon abgezeichnet.' : 'Diese Woche liegt beim Ausbilder zur Prüfung.' });
      mine[week] = {
        week, abteilung: str(b.abteilung, 80), betrieb: text(b.betrieb), unterweisung: text(b.unterweisung), schule: text(b.schule),
        stunden: num(b.stunden, 0, 80), status: b.submit ? 'eingereicht' : 'entwurf', comment: old?.comment ?? '', updated: Date.now(),
        submitted: b.submit ? Date.now() : null, signedBy: null, signedTs: null,
      };
      save();
      return send(res, 200, { ok: true, report: mine[week] });
    }
    if (!trainer) return onlyTrainer();
    const uid = str(b.user, 20);
    const r = db.reports[uid]?.[week];
    if (!r) return send(res, 404, { error: 'Eintrag nicht gefunden.' });
    if (b.action === 'sign') Object.assign(r, { status: 'abgezeichnet', signedBy: me.name, signedTs: Date.now(), comment: text(b.comment, 1000) });
    else if (b.action === 'return') Object.assign(r, { status: 'zurueck', comment: text(b.comment, 1000) || 'Bitte überarbeiten.', signedBy: null, signedTs: null });
    else return send(res, 400, { error: 'Unbekannte Aktion.' });
    save();
    return send(res, 200, { ok: true, report: r });
  }

  // ---------- Azubis verwalten ----------
  const um = path.match(/^\/api\/users\/([a-z0-9]+)$/);
  if (um) {
    if (!trainer) return onlyTrainer();
    const u = db.users[um[1]];
    if (!u || u.role !== 'azubi') return send(res, 404, { error: 'Azubi nicht gefunden.' });
    if (req.method === 'POST') {
      const b = await readBody(req);
      if (b.lehrjahr !== undefined) u.lehrjahr = num(b.lehrjahr, 1, 3) || u.lehrjahr;
      if (b.inactive !== undefined) u.inactive = !!b.inactive;
      let tempPassword;
      if (b.resetPassword) {
        // Einmal-Passwort für Azubis, die ihr Passwort vergessen haben (oder noch keins hatten).
        // Alte Sitzungen werden dabei beendet. Der Azubi ändert es danach unter „Mein persönliches Passwort“.
        tempPassword = randomBytes(6).toString('base64url');
        u.personalPasswordSalt = randomBytes(16).toString('hex');
        u.personalPasswordHash = passwordHash(tempPassword, u.personalPasswordSalt);
        u.token = randomBytes(24).toString('hex');
        audit('passwort_zurueckgesetzt', me, u.id);
      }
      save();
      return send(res, 200, { ok: true, ...(tempPassword ? { tempPassword } : {}) });
    }
    if (req.method === 'DELETE') {
      removeUser(u.id);
      save();
      return send(res, 200, { ok: true });
    }
  }

  // ---------- Export (CSV für Excel) ----------
  if (path === '/api/export' && req.method === 'GET') {
    if (!trainer) return onlyTrainer();
    audit('csv_export', me);
    const tests = Object.values(db.tests).sort((a, b) => a.created - b.created);
    const head = ['Name', 'Lehrjahr', 'Status', 'Note (Prüfungsreife)', 'Prüfungsreife %', 'PuB %', 'PuD %', 'WiSo %', 'Fragen gesehen', 'Antworten gesamt', 'Trefferquote %', 'Fragen diese Woche', 'Lernserie (Tage)', 'Zuletzt aktiv', 'Berichtsheft abgezeichnet', 'Berichtsheft offen', ...tests.map((t) => 'Test: ' + t.title)];
    const rows = azubis().sort((a, b) => a.lehrjahr - b.lehrjahr || a.name.localeCompare(b.name)).map((u) => {
      const s = u.stats ?? cleanStats();
      const rep = reportSummary(u.id);
      return [
        u.name, u.lehrjahr, u.inactive ? 'deaktiviert' : 'aktiv', u.stats ? tierOf(s.readiness) : '', Math.round(s.readiness * 10) / 10,
        Math.round(s.perFach.PuB), Math.round(s.perFach.PuD), Math.round(s.perFach.WiSo), s.seen, s.answered,
        s.answered ? Math.round((s.correct / s.answered) * 100) : '', s.week, s.streak,
        u.lastSync ? new Date(u.lastSync).toLocaleDateString('de-DE') : 'nie', rep.signed, rep.pending,
        ...tests.map((t) => (t.results[u.id] ? `${t.results[u.id].r}/${t.results[u.id].n}` : isTarget(t.target, u) ? 'offen' : '')),
      ];
    });
    const csv = '\ufeff' + [head, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n');
    return send(res, 200, { filename: `fif-lernstand-${new Date().toISOString().slice(0, 10)}.csv`, csv });
  }

  if (path === '/api/leaderboard' && req.method === 'GET') {
    const list = azubis().filter((u) => u.stats && !u.inactive).map(publicUser);
    for (const p of list) if (p.id === me.id) p.me = true;
    return send(res, 200, { groupName: cfg.groupName, list });
  }

  if (path === '/api/dashboard' && req.method === 'GET') {
    if (me.role !== 'ausbilder') return send(res, 403, { error: 'Nur für Ausbilder.' });
    audit('dashboard_geoeffnet', me);
    const list = azubis().map((u) => {
      const s = u.stats ?? cleanStats();
      return { ...publicUser(u), name: u.name, created: u.created, inactive: !!u.inactive, synced: !!u.stats, seen: s.seen, total: s.total, answered: s.answered, correct: s.correct, days: s.days, themes: s.themes, exams: s.exams, reports: reportSummary(u.id) };
    });
    const themes = {};
    for (const a of list.filter((x) => !x.inactive)) for (const [k, v] of Object.entries(a.themes)) {
      themes[k] = themes[k] ?? { n: 0, ok: 0 };
      themes[k].n += v.n;
      themes[k].ok += v.ok;
    }
    // Häufigste Fehlerfragen – nur als Summe, ohne Namen, und erst ab 2 Azubis pro Frage.
    const hard = {};
    for (const lj of [0, 1, 2, 3]) {
      const cnt = {};
      for (const u of azubis()) {
        if (u.inactive || (lj && u.lehrjahr !== lj)) continue;
        for (const id of u.stats?.wrong ?? []) cnt[id] = (cnt[id] ?? 0) + 1;
      }
      hard[lj] = Object.entries(cnt).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 40);
    }
    return send(res, 200, { groupName: cfg.groupName, groupCode: cfg.groupCode, azubis: list, themes, hard, now: Date.now() });
  }

  return send(res, 404, { error: 'Unbekannt.' });
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
function serveStatic(req, res, path) {
  if (!existsSync(DIST)) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('FiF Trainer Server läuft. (Web-App nicht gebaut: npx expo export --platform web)');
  }
  let p = normalize(join(DIST, decodeURIComponent(path)));
  if (!p.startsWith(DIST) || !existsSync(p) || statSync(p).isDirectory()) p = join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[extname(p)] ?? 'application/octet-stream' });
  createReadStream(p).pipe(res);
}

// ---------- Demo-Daten ----------
function seedDemo() {
  if (Object.values(db.users).some((u) => u.demo)) return;
  const names = ['Lena K.', 'Murat Y.', 'Sophie B.', 'Jonas W.', 'Aylin D.', 'Tim R.', 'Mia S.', 'Kevin L.', 'Elif A.', 'Paul H.', 'Nina F.', 'Ben T.'];
  const themesK = ['R', 'Z', 'F', 'K', 'T', 'S', 'B', 'N', 'U', 'L', 'A', 'V', 'W'];
  names.forEach((name, i) => {
    const base = [94, 86, 81, 77, 69, 63, 55, 48, 40, 31, 22, 12][i];
    const perFach = { PuB: Math.min(100, base + 4 - (i % 3) * 3), PuD: Math.max(0, base - 6 + (i % 2) * 5), WiSo: Math.min(100, base + 3) };
    const readiness = Math.round((perFach.PuB + perFach.PuD + perFach.WiSo) / 3);
    const days = {};
    for (let d = 0; d < 14; d++) {
      if ((d + i) % (i > 8 ? 5 : 2) === 0 && !(i === 11 && d < 10)) {
        const dt = new Date(Date.now() - d * DAY);
        days[dt.toISOString().slice(0, 10)] = 10 + ((i * 7 + d * 13) % 45);
      }
    }
    const week = Object.entries(days).filter(([k]) => Date.now() - Date.parse(k) < 7 * DAY).reduce((a, [, v]) => a + v, 0);
    const themes = {};
    themesK.forEach((k, j) => { const n = 20 + ((i + j) * 7) % 60; themes[k] = { n, ok: Math.round(n * Math.min(1, Math.max(0.1, base / 100 + (((j * 5 + i) % 7) - 3) / 12))) }; });
    const wrong = ['W2018-PuD-1', 'W2018-PuD-3', 'S2016-PuB-8', 'W2017-PuD-8', 'S2024-PuB-2', 'W2025-PuD-4', 'W2024-PuD-17', 'S2016-PuB-12'].filter((_, j) => (i + j) % 3 !== 0 && base < 90);
    const exams = [0, 1, 2].map((j) => ({ ts: Date.now() - (j * 3 + i) * DAY, x: ['W2025', 'S2025', 'W2024'][j], f: FAECHER[j], n: 25, r: Math.round(25 * Math.min(1, base / 100 + (j - 1) * 0.05)) }));
    const id = 'demo' + i;
    db.users[id] = {
      id, demo: true, token: randomBytes(24).toString('hex'), name, role: 'azubi', lehrjahr: 1 + (i % 3), showName: true,
      created: Date.now() - 60 * DAY, lastSync: Date.now() - (i === 11 ? 11 : i % 4) * DAY,
      stats: cleanStats({ readiness, perFach, seen: Math.round(1476 * base / 100), total: 1476, mastered: Math.round(1476 * base / 130), answered: 300 + base * 25, correct: Math.round((300 + base * 25) * (0.45 + base / 250)), week, streak: i === 11 ? 0 : 1 + ((i * 3) % 12), days, themes, exams, wrong }),
    };
  });
  // Beispieltest mit Ergebnissen
  const qids = ['W2018-PuD-1', 'W2018-PuD-3', 'W2018-PuD-4', 'W2018-PuB-5', 'W2018-PuB-6', 'W2017-PuD-8', 'S2016-PuB-8', 'S2016-PuB-12', 'S2016-PuD-24', 'W2016-PuD-1'];
  const results = {};
  for (let i = 0; i < 9; i++) {
    const r = Math.max(2, 10 - Math.floor(i * 0.9));
    results['demo' + i] = { ts: Date.now() - i * 3600000, r, n: 10, secs: 400 + i * 30, wrong: qids.slice(0, 10 - r) };
  }
  db.tests.demo = {
    id: 'demo', title: 'Lenk-, Ruhe- & Arbeitszeiten', qids, created: Date.now() - 2 * DAY, by: 'Ausbildungsleitung', due: Date.now() + 3 * DAY,
    note: 'Wiederholung vor der Zwischenprüfung', meta: { f: '', t: 'Z', lj: 2 }, target: { lehrjahr: 0, ids: [] }, results,
  };
  db.news.push(
    { id: 'demo1', ts: Date.now() - 3 * DAY, by: 'Ausbildungsleitung', title: 'Willkommen im FiF Trainer 👋', text: 'Bitte lernt jeden Tag mindestens 20 Fragen. Die Rangliste aktualisiert sich automatisch.', important: false, target: { lehrjahr: 0, ids: [] } },
    { id: 'demo2', ts: Date.now() - 2 * 3600000, by: 'Ausbildungsleitung', title: 'Zwischenprüfung am 18. März', text: 'Anmeldung bis Ende Februar. Schaut euch besonders „Lenk-, Ruhe- & Arbeitszeiten“ an – dazu gibt es einen Test.', important: true, target: { lehrjahr: 2, ids: [] } },
  );
  const wk = (off) => {
    const d = new Date(Date.now() - off * 7 * DAY);
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y = t.getUTCFullYear();
    const w = Math.ceil(((t - Date.UTC(y, 0, 1)) / DAY + 1) / 7);
    return `${y}-W${String(w).padStart(2, '0')}`;
  };
  for (const [i, uid] of ['demo0', 'demo1', 'demo4'].entries()) {
    db.reports[uid] = {};
    for (let off = 1; off <= 3; off++) {
      const week = wk(off);
      const status = off === 1 ? (i === 2 ? 'zurueck' : 'eingereicht') : 'abgezeichnet';
      db.reports[uid][week] = {
        week, abteilung: ['Leitstelle', 'Kundencenter', 'Betriebshof'][off - 1], stunden: 38.5,
        betrieb: '- Fahrgastinformation bei Störungen unterstützt\n- Dienstpläne für die Woche geprüft\n- Fundsachen erfasst und weitergeleitet',
        unterweisung: off === 2 ? 'Unterweisung Arbeitssicherheit (Betriebshof)' : '',
        schule: 'LF 5: Fahrpläne erstellen · WiSo: Sozialversicherung',
        status, comment: status === 'zurueck' ? 'Bitte die Tätigkeiten am Mittwoch genauer beschreiben.' : '',
        updated: Date.now() - off * 7 * DAY, submitted: Date.now() - off * 7 * DAY,
        signedBy: status === 'abgezeichnet' ? 'Ausbildungsleitung' : null, signedTs: status === 'abgezeichnet' ? Date.now() - (off - 1) * 7 * DAY : null,
      };
    }
  }
  db.questions['C-00000001'] = { id: 'C-00000001', f: 'PuB', n: 1, t: 'S', x: 'EIGEN', ts: Date.now() - DAY, by: 'Ausbildungsleitung',
    q: 'Ein Fahrgast hat seinen Rucksack im Bus vergessen. Wohin wird er im Betrieb zuerst weitergeleitet?', o: ['Direkt zur Polizei', 'Ins betriebliche Fundbüro', 'Er bleibt beim Fahrer bis Dienstende', 'In die Leitstelle zur Vernichtung'], a: 1,
    e: 'Fundsachen werden bei uns zentral im Fundbüro erfasst. Erst nach Ablauf der Frist gehen sie an das städtische Fundamt.' };
  db.questions['C-00000002'] = { id: 'C-00000002', f: 'PuD', n: 2, t: 'Z', x: 'EIGEN', ts: Date.now() - DAY, by: 'Ausbildungsleitung',
    q: 'Wie lange muss die Fahrtunterbrechung nach 4,5 Stunden Lenkzeit mindestens sein (ohne Aufteilung)?', o: ['15 Minuten', '30 Minuten', '45 Minuten', '60 Minuten'], a: 2 };
  save();
}
if (process.argv.includes('--demo')) seedDemo();

createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0];
  try {
    if (path === '/health') return send(res, 200, { ok: true });
    if (path.startsWith('/api/')) return await api(req, res, path, new URL(req.url ?? '/', 'http://x').searchParams);
    return serveStatic(req, res, path);
  } catch (e) {
    // Nur die eigenen, harmlosen Meldungen an die App geben – interne Fehlertexte bleiben im Server-Log.
    const known = e?.message === 'zu groß' || e?.message === 'ungültiges JSON';
    if (!known) console.error('Fehler bei', req.method, path, e);
    if (res.headersSent) return res.end();
    return send(res, known ? 400 : 500, { error: known ? e.message : 'Interner Fehler. Bitte später nochmal versuchen.' });
  }
}).listen(PORT, () => {
  const ips = Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n.address);
  console.log(`\n  FiF Trainer Server läuft auf Port ${PORT}`);
  for (const ip of ips) console.log(`  → im WLAN erreichbar unter:  http://${ip}:${PORT}`);
  console.log(`\n  Gruppencode (für Azubis):     ${cfg.groupCode}`);
  console.log(`  Azubi-Passwort:               ${cfg.azubiPassword}`);
  console.log(`  Test-Passwort:                ${cfg.testPassword}`);
  console.log(`  Ausbilder-Passwort:           ${cfg.trainerPassword}`);
  console.log(`  (Zugänge ändern: server/data/config.json)\n`);
});
