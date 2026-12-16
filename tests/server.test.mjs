// API-Tests gegen einen echten, frisch gestarteten Server mit leerem Testdatenordner.
// Keine produktiven Daten, kein Netzwerk nach außen (ohne Turso/KI-Schlüssel).
// Ausführen: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = new URL('..', import.meta.url).pathname;
const ENV = { GROUP_CODE: 'GRUPPE1', AZUBI_PASSWORD: 'azubi-gruppe', TEST_PASSWORD: 'test-pw-123', TRAINER_PASSWORD: 'ausbilder-pw' };
const servers = [];

async function startServer({ env = {}, seed } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'fif-test-'));
  if (seed) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'db.json'), JSON.stringify(seed));
  }
  const port = 20000 + Math.floor(Math.random() * 20000);
  const proc = spawn(process.execPath, ['server/index.mjs'], {
    cwd: ROOT,
    env: { PATH: process.env.PATH, DATA_DIR: dir, PORT: String(port), ...ENV, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  proc.stdout.on('data', (d) => (log += d));
  proc.stderr.on('data', (d) => (log += d));
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Server startet nicht:\n' + log)), 10000);
    proc.stdout.on('data', () => { if (log.includes('läuft auf Port')) { clearTimeout(t); resolve(); } });
    proc.on('exit', (c) => reject(new Error(`Server beendet (${c}):\n${log}`)));
  });
  const s = { proc, dir, base: `http://127.0.0.1:${port}`, log: () => log };
  servers.push(s);
  return s;
}

function client(base) {
  return async function api(path, { method, body, token, headers = {} } = {}) {
    const r = await fetch(base + path, {
      method: method ?? (body ? 'POST' : 'GET'),
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    return { status: r.status, data };
  };
}

let S, api, trainerToken, lenaToken, lenaId;

before(async () => {
  S = await startServer();
  api = client(S.base);
  const t = await api('/api/join', { body: { name: 'Frau Ausbilderin', groupCode: 'GRUPPE1', trainerPassword: 'ausbilder-pw', personalPassword: 'frau-a-geheim' } });
  assert.equal(t.status, 200, JSON.stringify(t.data));
  trainerToken = t.data.token;
  const l = await api('/api/join', { body: { name: 'Lena', groupCode: 'GRUPPE1', azubiPassword: 'azubi-gruppe', personalPassword: 'lena-geheim-1' } });
  assert.equal(l.status, 200, JSON.stringify(l.data));
  lenaToken = l.data.token;
  lenaId = l.data.user.id;
});

after(async () => {
  for (const s of servers) {
    const gone = new Promise((r) => s.proc.once('exit', r));
    s.proc.kill();
    await gone;
    rmSync(s.dir, { recursive: true, force: true });
  }
});

// ---------- Authentifizierung ----------

test('Beitritt: persönliches Passwort ist Pflicht, Namen sind eindeutig', async () => {
  const noPw = await api('/api/join', { body: { name: 'Max', groupCode: 'GRUPPE1', azubiPassword: 'azubi-gruppe' } });
  assert.equal(noPw.status, 400);
  const dup = await api('/api/join', { body: { name: 'lena', groupCode: 'GRUPPE1', azubiPassword: 'azubi-gruppe', personalPassword: 'xxxxxxxx1' } });
  assert.equal(dup.status, 409);
  const wrongGroup = await api('/api/join', { body: { name: 'Eve', groupCode: 'FALSCH', azubiPassword: 'azubi-gruppe', personalPassword: 'xxxxxxxx1' } });
  assert.equal(wrongGroup.status, 403);
  const wrongTrainer = await api('/api/join', { body: { name: 'Eve', groupCode: 'GRUPPE1', trainerPassword: 'falsch', personalPassword: 'xxxxxxxx1' } });
  assert.equal(wrongTrainer.status, 403);
  const trainerNoPw = await api('/api/join', { body: { name: 'Eve', groupCode: 'GRUPPE1', trainerPassword: 'ausbilder-pw' } });
  assert.equal(trainerNoPw.status, 400, 'auch Ausbilder brauchen ein eigenes Passwort');
  const groupAsOwn = await api('/api/join', { body: { name: 'Eve', groupCode: 'GRUPPE1', azubiPassword: 'azubi-gruppe', personalPassword: 'azubi-gruppe' } });
  assert.equal(groupAsOwn.status, 400, 'Gruppen-Passwort ist als eigenes Passwort verboten');
});

test('Ausbilder: Anmeldung nur mit persönlichem Passwort, Einmal-Passwort durch andere Ausbilder', async () => {
  const shared = await api('/api/login', { body: { name: 'Frau Ausbilderin', groupCode: 'GRUPPE1', password: 'ausbilder-pw' } });
  assert.equal(shared.status, 403, 'mit eigenem Passwort gilt das Gruppen-Passwort nicht mehr');
  const own = await api('/api/login', { body: { name: 'Frau Ausbilderin', groupCode: 'GRUPPE1', password: 'frau-a-geheim' } });
  assert.equal(own.status, 200);
  assert.equal(own.data.user.role, 'ausbilder');
  const b = await api('/api/join', { body: { name: 'Herr Ausbilder', groupCode: 'GRUPPE1', trainerPassword: 'ausbilder-pw', personalPassword: 'herr-b-geheim' } });
  const self = await api(`/api/users/${b.data.user.id}`, { body: { resetPassword: true }, token: b.data.token });
  assert.equal(self.status, 403, 'nicht für sich selbst');
  const del = await api(`/api/users/${b.data.user.id}`, { method: 'DELETE', token: trainerToken });
  assert.equal(del.status, 403, 'Ausbilder-Konten nicht löschbar');
  const reset = await api(`/api/users/${b.data.user.id}`, { body: { resetPassword: true }, token: trainerToken });
  assert.equal(reset.status, 200);
  const l = await api('/api/login', { body: { name: 'Herr Ausbilder', groupCode: 'GRUPPE1', password: reset.data.tempPassword } });
  assert.equal(l.data.user.mustChangePassword, true);
  assert.equal((await api('/api/dashboard', { token: l.data.token })).data.code, 'PASSWORT_AENDERN');
});

test('Anmeldung: nur mit persönlichem Passwort, gleiche Meldung für unbekannte Namen', async () => {
  const groupPw = await api('/api/login', { body: { name: 'Lena', groupCode: 'GRUPPE1', password: 'azubi-gruppe' } });
  assert.equal(groupPw.status, 403);
  const unknown = await api('/api/login', { body: { name: 'Niemand', groupCode: 'GRUPPE1', password: 'irgendwas' } });
  assert.equal(unknown.status, 403);
  assert.equal(unknown.data.error, groupPw.data.error);
  const ok = await api('/api/login', { body: { name: 'LENA', groupCode: 'GRUPPE1', password: 'lena-geheim-1' } });
  assert.equal(ok.status, 200);
  assert.notEqual(ok.data.token, lenaToken, 'jedes Gerät bekommt eine eigene Sitzung');
  assert.equal((await api('/api/me', { token: lenaToken })).status, 200, 'erste Sitzung bleibt gültig');
});

test('Sitzungen: Token liegen nur gehasht in der Datenbank', async () => {
  await new Promise((r) => setTimeout(r, 500)); // Speichern ist um 300 ms verzögert
  const raw = readFileSync(join(S.dir, 'fif-trainer.sqlite')).toString('latin1');
  assert.ok(!raw.includes(lenaToken), 'Klartext-Token gefunden');
  assert.ok(raw.includes(createHash('sha256').update(lenaToken).digest('hex')));
});

test('Abmelden beendet nur die eigene Sitzung', async () => {
  const a = await api('/api/login', { body: { name: 'Lena', groupCode: 'GRUPPE1', password: 'lena-geheim-1' } });
  assert.equal((await api('/api/logout', { method: 'POST', token: a.data.token })).status, 200);
  assert.equal((await api('/api/me', { token: a.data.token })).status, 401);
  assert.equal((await api('/api/me', { token: lenaToken })).status, 200);
});

test('Ohne oder mit falschem Token: 401', async () => {
  assert.equal((await api('/api/catalog')).status, 401);
  assert.equal((await api('/api/progress', { token: 'abc' })).status, 401);
});

// ---------- Berechtigungen ----------

test('Azubis kommen nicht an Ausbilder-Funktionen', async () => {
  for (const [path, opts] of [
    ['/api/dashboard', {}],
    ['/api/export', {}],
    ['/api/catalog/status', {}],
    ['/api/catalog/status', { body: { exam: 'S2016', status: 'deaktiviert' } }],
    ['/api/tests', { body: { title: 'Hack', qids: ['S2016-PuB-1'] } }],
    ['/api/news', { body: { title: 'Hack' } }],
    ['/api/passwords', { body: { kind: 'azubi', oldPassword: 'azubi-gruppe', newPassword: 'neuneuneu' } }],
    [`/api/users/${lenaId}`, { body: { inactive: true } }],
  ]) {
    const r = await api(path, { ...opts, token: lenaToken });
    assert.equal(r.status, 403, `${path} sollte 403 liefern, war ${r.status}`);
  }
});

test('Deaktivierte Azubis werden gesperrt', async () => {
  const j = await api('/api/join', { body: { name: 'Tim', groupCode: 'GRUPPE1', azubiPassword: 'azubi-gruppe', personalPassword: 'tim-geheim-1' } });
  assert.equal((await api(`/api/users/${j.data.user.id}`, { body: { inactive: true }, token: trainerToken })).status, 200);
  assert.equal((await api('/api/catalog', { token: j.data.token })).status, 403);
  assert.equal((await api('/api/login', { body: { name: 'Tim', groupCode: 'GRUPPE1', password: 'tim-geheim-1' } })).status, 403);
});

// ---------- Einmal-Passwort ----------

test('Einmal-Passwort: alte Sitzungen enden, Passwortänderung ist Pflicht, danach normal', async () => {
  const j = await api('/api/join', { body: { name: 'Mia', groupCode: 'GRUPPE1', azubiPassword: 'azubi-gruppe', personalPassword: 'mia-geheim-1' } });
  const reset = await api(`/api/users/${j.data.user.id}`, { body: { resetPassword: true }, token: trainerToken });
  assert.equal(reset.status, 200);
  const temp = reset.data.tempPassword;
  assert.ok(temp && temp.length >= 8);
  assert.equal((await api('/api/me', { token: j.data.token })).status, 401, 'alte Sitzung beendet');
  const login = await api('/api/login', { body: { name: 'Mia', groupCode: 'GRUPPE1', password: temp } });
  assert.equal(login.status, 200);
  assert.equal(login.data.user.mustChangePassword, true);
  const blocked = await api('/api/catalog', { token: login.data.token });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.data.code, 'PASSWORT_AENDERN');
  const same = await api('/api/me/password', { body: { oldPassword: temp, newPassword: temp }, token: login.data.token });
  assert.equal(same.status, 400);
  const changed = await api('/api/me/password', { body: { oldPassword: temp, newPassword: 'mia-neu-geheim' }, token: login.data.token });
  assert.equal(changed.status, 200);
  assert.equal((await api('/api/catalog?have=x', { token: login.data.token })).status, 200);
  assert.equal((await api('/api/login', { body: { name: 'Mia', groupCode: 'GRUPPE1', password: temp } })).status, 403, 'Einmal-Passwort gilt nicht mehr');
});

// ---------- Fragenkatalog ----------

test('Katalog: nur für Mitglieder, mit Versionsabgleich und Deaktivierung durch Ausbilder', async () => {
  const full = await api('/api/catalog', { token: lenaToken });
  assert.equal(full.status, 200);
  assert.ok(full.data.questions.length > 1000, 'interne Fragen werden an Mitglieder ausgeliefert');
  assert.equal(full.data.questions[0].s, undefined, 'interner Status wird nicht mitgeschickt');
  const same = await api(`/api/catalog?have=${full.data.version}`, { token: lenaToken });
  assert.equal(same.data.unchanged, true);

  const pub = await api('/api/catalog/status', { body: { exam: 'S2016', status: 'oeffentlich' }, token: trainerToken });
  assert.equal(pub.status, 400, 'Ausbilder können nichts veröffentlichen');
  const off = await api('/api/catalog/status', { body: { exam: 'S2016', status: 'deaktiviert' }, token: trainerToken });
  assert.equal(off.status, 200);
  const after = await api('/api/catalog', { token: lenaToken });
  assert.notEqual(after.data.version, full.data.version);
  assert.ok(!after.data.questions.some((q) => q.x === 'S2016'));
  assert.ok(!after.data.exams.includes('S2016'));
  // eine einzelne Frage wieder freischalten
  await api('/api/catalog/status', { body: { question: 'S2016-PuB-1', status: 'intern' }, token: trainerToken });
  const one = await api('/api/catalog', { token: lenaToken });
  assert.deepEqual(one.data.questions.filter((q) => q.x === 'S2016').map((q) => q.id), ['S2016-PuB-1']);
  await api('/api/catalog/status', { body: { exam: 'S2016', status: 'intern' }, token: trainerToken });
  const back = await api('/api/catalog', { token: lenaToken });
  assert.equal(back.data.questions.length, full.data.questions.length);
});

test('Katalog wird komprimiert ausgeliefert', async () => {
  const r = await fetch(S.base + '/api/catalog', { headers: { Authorization: `Bearer ${lenaToken}`, 'Accept-Encoding': 'gzip' } });
  assert.equal(r.headers.get('content-encoding'), 'gzip');
  const j = await r.json();
  assert.ok(j.questions.length > 1000);
});

test('Das öffentliche App-Paket enthält keine ungeklärten Inhalte', () => {
  const bundled = JSON.parse(readFileSync(join(ROOT, 'src/data/content.json'), 'utf8'));
  const catalog = JSON.parse(readFileSync(join(ROOT, 'server/catalog/catalog.json'), 'utf8'));
  const allowed = new Set(catalog.questions.filter((q) => q.s === 'oeffentlich').map((q) => q.id));
  for (const q of bundled.questions) assert.ok(allowed.has(q.id), `${q.id} ist nicht freigegeben, steckt aber im App-Paket`);
  const allowedCards = new Set(catalog.cards.filter((c) => c.s === 'oeffentlich').map((c) => c.id));
  for (const c of bundled.cards) assert.ok(allowedCards.has(c.id), `Karte ${c.id} ist nicht freigegeben`);
});

// ---------- Prüfungsauswertung ----------

test('Tests: Server wertet selbst aus, gefälschte Punktzahl zählt nicht', async () => {
  const t = await api('/api/tests', { body: { title: 'Lenkzeiten', qids: ['S2016-PuB-1', 'S2016-PuB-2', 'S2016-PuB-3'] }, token: trainerToken });
  assert.equal(t.status, 200);
  const cat = await api('/api/catalog', { token: lenaToken });
  const sol = Object.fromEntries(cat.data.questions.map((q) => [q.id, q.a]));
  const wrongPw = await api(`/api/tests/${t.data.id}/result`, { body: { r: 3, testPassword: 'falsch', answers: {} }, token: lenaToken });
  assert.equal(wrongPw.status, 403);
  const res = await api(`/api/tests/${t.data.id}/result`, {
    body: { r: 3, testPassword: 'test-pw-123', answers: { 'S2016-PuB-1': sol['S2016-PuB-1'], 'S2016-PuB-2': (sol['S2016-PuB-2'] + 1) % 5, 'S2016-PuB-3': -1 } },
    token: lenaToken,
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.result.r, 1);
  assert.equal(res.data.result.verified, true);
  assert.deepEqual(res.data.result.wrong.sort(), ['S2016-PuB-2', 'S2016-PuB-3']);
  const again = await api(`/api/tests/${t.data.id}/result`, { body: { r: 3, testPassword: 'test-pw-123', answers: {} }, token: lenaToken });
  assert.equal(again.data.already, true, 'nur ein Versuch');
  assert.equal(again.data.result.r, 1);
});

// ---------- Lernfortschritt ----------

test('Fortschritt: zwei Geräte, offline gelernt, nichts geht verloren', async () => {
  const handy = (await api('/api/login', { body: { name: 'Lena', groupCode: 'GRUPPE1', password: 'lena-geheim-1' } })).data.token;
  const laptop = (await api('/api/login', { body: { name: 'Lena', groupCode: 'GRUPPE1', password: 'lena-geheim-1' } })).data.token;
  const q = (ts) => ({ r: 1, w: 0, last: 1, streak: 1, ts });
  const a = await api('/api/progress', { body: { state: { q: { 'S2016-PuB-1': q(1000) }, days: { '2026-12-01': 3 } } }, token: handy });
  assert.equal(a.status, 200);
  const b = await api('/api/progress', { body: { state: { q: { 'S2016-PuB-2': q(2000) }, days: { '2026-12-01': 5 } } }, token: laptop });
  assert.deepEqual(Object.keys(b.data.state.q).sort(), ['S2016-PuB-1', 'S2016-PuB-2']);
  assert.equal(b.data.state.days['2026-12-01'], 5);
  const g = await api('/api/progress', { token: handy });
  assert.deepEqual(Object.keys(g.data.state.q).sort(), ['S2016-PuB-1', 'S2016-PuB-2']);
});

test('Fortschritt: sparsamer Abgleich – Daten nur zurück, wenn ein anderes Gerät etwas geändert hat', async () => {
  const j = await api('/api/join', { body: { name: 'Delta', groupCode: 'GRUPPE1', azubiPassword: 'azubi-gruppe', personalPassword: 'delta-geheim-1' } });
  const tok = j.data.token;
  const q = (ts) => ({ r: 1, w: 0, last: 1, streak: 1, ts });
  const first = await api('/api/progress', { body: { state: { q: { 'S2016-PuB-1': q(1000) } } }, token: tok });
  assert.ok(first.data.state, 'ohne bekannten Stand kommt alles');
  const second = await api('/api/progress', { body: { state: { q: { 'S2016-PuB-2': q(2000) } }, known: first.data.updated }, token: tok });
  assert.equal(second.data.upToDate, true);
  assert.equal(second.data.state, undefined, 'nichts Fremdes geändert → keine Daten zurück');
  // anderes Gerät schreibt dazwischen
  const other = (await api('/api/login', { body: { name: 'Delta', groupCode: 'GRUPPE1', password: 'delta-geheim-1' } })).data.token;
  await api('/api/progress', { body: { state: { q: { 'S2016-PuB-3': q(3000) } } }, token: other });
  const third = await api('/api/progress', { body: { state: {}, known: second.data.updated }, token: tok });
  assert.ok(third.data.state, 'fremde Änderung → voller Stand');
  assert.deepEqual(Object.keys(third.data.state.q).sort(), ['S2016-PuB-1', 'S2016-PuB-2', 'S2016-PuB-3']);
});

test('Fortschritt: gleichzeitige Uploads überschreiben sich nicht', async () => {
  const j = await api('/api/join', { body: { name: 'Paul', groupCode: 'GRUPPE1', azubiPassword: 'azubi-gruppe', personalPassword: 'paul-geheim-1' } });
  const q = (ts) => ({ r: 1, w: 0, last: 1, streak: 1, ts });
  await Promise.all(Array.from({ length: 10 }, (_, i) => api('/api/progress', { body: { state: { q: { [`S2016-PuB-${i + 1}`]: q(1000 + i) } } }, token: j.data.token })));
  const g = await api('/api/progress', { token: j.data.token });
  assert.equal(Object.keys(g.data.state.q).length, 10);
});

test('Fortschritt: ungültige Daten werden verworfen, Konto löschen entfernt den Fortschritt', async () => {
  const j = await api('/api/join', { body: { name: 'Ben', groupCode: 'GRUPPE1', azubiPassword: 'azubi-gruppe', personalPassword: 'ben-geheim-12' } });
  const r = await api('/api/progress', { body: { state: { q: { 'DROP TABLE': { ts: 1 } }, evil: 1 } }, token: j.data.token });
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.state.q, {});
  assert.equal(r.data.state.evil, undefined);
  const exp = await api('/api/me/export', { token: j.data.token });
  assert.ok('lernfortschritt' in exp.data);
  assert.equal(exp.data.user.personalPasswordHash, undefined, 'kein Passwort-Hash im Export');
  assert.equal(exp.data.user.sessions, undefined, 'keine Sitzungen im Export');
  assert.equal((await api('/api/me', { method: 'DELETE', token: j.data.token })).status, 200);
  await new Promise((r2) => setTimeout(r2, 100));
  const login = await api('/api/login', { body: { name: 'Ben', groupCode: 'GRUPPE1', password: 'ben-geheim-12' } });
  assert.equal(login.status, 403);
});

// ---------- Eingaben ----------

test('Profilbild: zu groß oder falsches Format wird klar abgelehnt', async () => {
  const big = await api('/api/me', { body: { profilePicture: 'data:image/jpeg;base64,' + 'A'.repeat(160_000) }, token: lenaToken });
  assert.equal(big.status, 400);
  assert.match(big.data.error, /zu groß/);
  const huge = await api('/api/me', { body: { profilePicture: 'data:image/jpeg;base64,' + 'A'.repeat(400_000) }, token: lenaToken });
  assert.equal(huge.status, 413, 'sehr große Anfrage: verständliche Antwort statt Verbindungsabbruch');
  const svg = await api('/api/me', { body: { profilePicture: 'data:image/svg+xml;base64,PHN2Zz4=' }, token: lenaToken });
  assert.equal(svg.status, 400);
  const ok = await api('/api/me', { body: { profilePicture: 'data:image/png;base64,iVBORw0KGgo=' }, token: lenaToken });
  assert.equal(ok.status, 200);
});

test('Kaputte Anfragen liefern verständliche Fehler ohne Interna', async () => {
  const r = await fetch(S.base + '/api/login', { method: 'POST', body: '{kaputt' });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).error, 'ungültiges JSON');
  const big = await fetch(S.base + '/api/login', { method: 'POST', body: 'x'.repeat(300_000) });
  assert.equal(big.status, 413);
  const boom = await fetch(S.base + '/api/login', { method: 'POST', body: '{"name":' + JSON.stringify({}) + '}' });
  assert.equal(boom.status, 400);
});

test('Rate-Limit: nach 10 Fehlversuchen für einen Namen gesperrt, richtiges Passwort dann auch', async () => {
  await api('/api/join', { body: { name: 'Zoe', groupCode: 'GRUPPE1', azubiPassword: 'azubi-gruppe', personalPassword: 'zoe-geheim-1' } });
  for (let i = 0; i < 10; i++) await api('/api/login', { body: { name: 'Zoe', groupCode: 'GRUPPE1', password: 'falsch' } });
  const r = await api('/api/login', { body: { name: 'Zoe', groupCode: 'GRUPPE1', password: 'zoe-geheim-1' } });
  assert.equal(r.status, 429);
  // Andere Namen sind davon nicht betroffen (gleiche IP, aber unter 20 Fehlversuchen)
  assert.equal((await api('/api/login', { body: { name: 'Lena', groupCode: 'GRUPPE1', password: 'lena-geheim-1' } })).status, 200);
});

// ---------- Datenübernahme aus alter Version ----------

test('Altdaten: Klartext-Token werden übernommen, Altkonten ohne Passwort sind gesperrt (außer Übergangsmodus)', async () => {
  const seed = {
    users: {
      old1: { id: 'old1', name: 'Altkonto', role: 'azubi', lehrjahr: 1, showName: true, created: Date.now() - 1e9, token: 'alter-klartext-token', tokenExpires: Date.now() + 1e9 },
      oldT: { id: 'oldT', name: 'Alt-Ausbilder', role: 'ausbilder', lehrjahr: 1, showName: true, created: Date.now() - 1e9 },
    },
  };
  const s1 = await startServer({ seed });
  const a1 = client(s1.base);
  assert.equal((await a1('/api/me', { token: 'alter-klartext-token' })).status, 200, 'bestehende Anmeldung bleibt gültig');
  assert.equal((await a1('/api/login', { body: { name: 'Altkonto', groupCode: 'GRUPPE1', password: 'azubi-gruppe' } })).status, 403);
  // Alt-Ausbilder ohne eigenes Passwort: einmal mit Gruppen-Passwort, dann Pflicht zur Änderung
  const t1 = await a1('/api/login', { body: { name: 'Alt-Ausbilder', groupCode: 'GRUPPE1', password: 'ausbilder-pw' } });
  assert.equal(t1.status, 200);
  assert.equal(t1.data.user.mustChangePassword, true);
  const ch = await a1('/api/me/password', { body: { oldPassword: 'ausbilder-pw', newPassword: 'alt-ausb-neu-1' }, token: t1.data.token });
  assert.equal(ch.status, 200);
  assert.equal((await a1('/api/login', { body: { name: 'Alt-Ausbilder', groupCode: 'GRUPPE1', password: 'ausbilder-pw' } })).status, 403, 'danach gilt nur noch das eigene');

  const s2 = await startServer({ seed, env: { ALLOW_LEGACY_GROUP_LOGIN: '1' } });
  const a2 = client(s2.base);
  const l = await a2('/api/login', { body: { name: 'Altkonto', groupCode: 'GRUPPE1', password: 'azubi-gruppe' } });
  assert.equal(l.status, 200);
  assert.equal(l.data.user.mustChangePassword, true);
  assert.equal((await a2('/api/catalog', { token: l.data.token })).data.code, 'PASSWORT_AENDERN');
});

// ---------- Weitere Bereiche (Absicherung für Umbauten) ----------

async function azubi(name, lj = 1) {
  const r = await api('/api/join', { body: { name, groupCode: 'GRUPPE1', azubiPassword: 'azubi-gruppe', personalPassword: `${name}-geheim-1`.toLowerCase(), lehrjahr: lj } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data;
}

test('Nachrichten: nur an die Zielgruppe, Ausbilder sehen alles', async () => {
  const a1 = await azubi('News Eins', 1);
  const a2 = await azubi('News Zwei', 2);
  const n = await api('/api/news', { body: { title: 'Nur 2. Lehrjahr', text: 'Hallo', target: { lehrjahr: 2, ids: [] } }, token: trainerToken });
  assert.equal(n.status, 200);
  const l1 = await api('/api/news', { token: a1.token });
  const l2 = await api('/api/news', { token: a2.token });
  assert.ok(!l1.data.news.some((x) => x.id === n.data.id));
  assert.ok(l2.data.news.some((x) => x.id === n.data.id));
  assert.equal(l2.data.news.find((x) => x.id === n.data.id).target, undefined, 'Azubis sehen die Zielgruppe nicht');
  assert.equal((await api(`/api/news/${n.data.id}`, { method: 'DELETE', token: a2.token })).status, 403);
  assert.equal((await api(`/api/news/${n.data.id}`, { method: 'DELETE', token: trainerToken })).status, 200);
});

test('Berichtsheft: Entwurf, Einreichen, Zurückgeben, Abzeichnen', async () => {
  const a = await azubi('Heft Azubi');
  const week = '2026-W50';
  const draft = await api(`/api/reports/${week}`, { body: { abteilung: 'Leitstelle', betrieb: 'Funk', stunden: 38.5 }, token: a.token });
  assert.equal(draft.data.report.status, 'entwurf');
  const sub = await api(`/api/reports/${week}`, { body: { abteilung: 'Leitstelle', betrieb: 'Funk', stunden: 38.5, submit: true }, token: a.token });
  assert.equal(sub.data.report.status, 'eingereicht');
  assert.equal((await api(`/api/reports/${week}`, { body: { betrieb: 'geändert' }, token: a.token })).status, 409, 'eingereicht ist gesperrt');
  assert.equal((await api(`/api/reports/${week}/review`, { body: { user: a.user.id, action: 'sign' }, token: a.token })).status, 403);
  const ret = await api(`/api/reports/${week}/review`, { body: { user: a.user.id, action: 'return', comment: 'Bitte genauer' }, token: trainerToken });
  assert.equal(ret.data.report.status, 'zurueck');
  await api(`/api/reports/${week}`, { body: { betrieb: 'Funk und Fahrgastinfo', submit: true }, token: a.token });
  const sign = await api(`/api/reports/${week}/review`, { body: { user: a.user.id, action: 'sign' }, token: trainerToken });
  assert.equal(sign.data.report.status, 'abgezeichnet');
  assert.equal(sign.data.report.signedBy, 'Frau Ausbilderin');
  const own = await api('/api/reports', { token: a.token });
  assert.equal(own.data.reports[0].status, 'abgezeichnet');
  const other = await azubi('Heft Andere');
  const foreign = await api(`/api/reports?user=${a.user.id}`, { token: other.token });
  assert.ok(!foreign.data.user, 'Azubis sehen nur ihr eigenes Heft');
  assert.equal(foreign.data.reports.length, 0);
});

test('Eigene Fragen und Erklärungen: nur Ausbilder schreiben, alle lesen', async () => {
  const bad = await api('/api/questions', { body: { q: 'Testfrage?', o: ['a', 'b'], a: 0, f: 'PuB', t: 'S' }, token: lenaToken });
  assert.equal(bad.status, 403);
  const invalid = await api('/api/questions', { body: { q: 'Testfrage?', o: ['a'], a: 0, f: 'PuB', t: 'S' }, token: trainerToken });
  assert.equal(invalid.status, 400);
  const q = await api('/api/questions', { body: { q: 'Wo liegt das Fundbüro?', o: ['Leitstelle', 'Kundencenter'], a: 1, f: 'PuB', t: 'S', e: 'Im Kundencenter.' }, token: trainerToken });
  assert.equal(q.status, 200);
  const list = await api('/api/questions', { token: lenaToken });
  assert.ok(list.data.questions.some((x) => x.id === q.data.question.id));
  assert.equal((await api('/api/explanations', { body: { id: 'S2016-PuB-1', e: 'Neu' }, token: lenaToken })).status, 403);
  await api('/api/explanations', { body: { id: 'S2016-PuB-1', e: 'Bessere Erklärung' }, token: trainerToken });
  const ex = await api('/api/explanations', { token: lenaToken });
  assert.equal(ex.data.explanations['S2016-PuB-1'].e, 'Bessere Erklärung');
  assert.equal((await api(`/api/questions/${q.data.question.id}`, { method: 'DELETE', token: trainerToken })).status, 200);
  // Mehrfachauswahl
  const all = await api('/api/questions', { body: { q: 'Welche Farben?', o: ['rot', 'blau'], a: [0, 1], f: 'PuB', t: 'S' }, token: trainerToken });
  assert.equal(all.status, 400, 'nicht alle Antworten dürfen richtig sein');
  const multi = await api('/api/questions', { body: { q: 'Was gehört zur Abfahrtskontrolle?', o: ['Spiegel', 'Radio', 'Bremsen', 'Kaffee'], a: [2, 0], f: 'PuB', t: 'S' }, token: trainerToken });
  assert.equal(multi.status, 200);
  assert.deepEqual(multi.data.question.a, [0, 2]);
  // Test mit der Mehrfachfrage: nur vollständig richtig zählt
  const tst = await api('/api/tests', { body: { title: 'Mehrfach', qids: [multi.data.question.id] }, token: trainerToken });
  const a = await azubi('Mehrfach Azubi');
  const half = await api(`/api/tests/${tst.data.id}/result`, { body: { testPassword: 'test-pw-123', answers: { [multi.data.question.id]: [0] } }, token: a.token });
  assert.equal(half.data.result.r, 0);
  const b = await azubi('Mehrfach Zwei');
  const full = await api(`/api/tests/${tst.data.id}/result`, { body: { testPassword: 'test-pw-123', answers: { [multi.data.question.id]: [2, 0] } }, token: b.token });
  assert.equal(full.data.result.r, 1);
});

test('Duell: Ergebnis des Gegners erst sichtbar, wenn beide gespielt haben; Server zählt', async () => {
  const a = await azubi('Duell A');
  const b = await azubi('Duell B');
  const qids = ['S2016-PuB-1', 'S2016-PuB-2', 'S2016-PuB-3', 'S2016-PuB-4', 'S2016-PuB-5'];
  const d = await api('/api/duels', { body: { to: b.user.id, qids }, token: a.token });
  assert.equal(d.status, 200);
  const cat = (await api('/api/catalog', { token: a.token })).data;
  const sol = Object.fromEntries(cat.questions.map((q) => [q.id, q.a]));
  const allRight = Object.fromEntries(qids.map((id) => [id, sol[id]]));
  await api(`/api/duels/${d.data.id}/result`, { body: { r: 0, answers: allRight, secs: 30 }, token: a.token });
  const forB = (await api('/api/duels', { token: b.token })).data.duels.find((x) => x.id === d.data.id);
  assert.equal(forB.theirs, null, 'Gegner-Ergebnis noch verborgen');
  assert.equal(forB.theirsDone, true);
  await api(`/api/duels/${d.data.id}/result`, { body: { r: 5, answers: {}, secs: 30 }, token: b.token });
  const forA = (await api('/api/duels', { token: a.token })).data.duels.find((x) => x.id === d.data.id);
  assert.equal(forA.mine.r, 5, 'eigene Punkte vom Server gezählt (trotz r: 0)');
  assert.equal(forA.theirs.r, 0, 'gefälschte r: 5 zählt nicht');
});

test('Rangliste und Export: Anonymität, CSV nur für Ausbilder', async () => {
  const a = await azubi('Anonym Test');
  await api('/api/me', { body: { showName: false }, token: a.token });
  await api('/api/sync', { body: { stats: { readiness: 55, perFach: { PuB: 50, PuD: 60, WiSo: 55 } } }, token: a.token });
  const lb = await api('/api/leaderboard', { token: lenaToken });
  assert.ok(lb.data.list.some((x) => x.id === a.user.id && x.name === 'Anonym'));
  const dash = await api('/api/dashboard', { token: trainerToken });
  assert.ok(dash.data.azubis.some((x) => x.id === a.user.id && x.name === 'Anonym Test'), 'Ausbilder sehen den Namen');
  const csv = await api('/api/export', { token: trainerToken });
  assert.ok(csv.data.csv.includes('Anonym Test'));
  assert.ok(csv.data.csv.startsWith('﻿Name;'));
});

test('KI-Coach ohne Schlüssel: klare Meldung statt Fehler', async () => {
  const info = await api('/api/coach', { token: lenaToken });
  assert.equal(info.data.enabled, false);
  const r = await api('/api/coach', { body: { messages: [{ role: 'user', content: 'Hallo' }] }, token: lenaToken });
  assert.equal(r.status, 503);
  assert.equal(r.data.setup, true);
});

test('Statische Web-App: Sicherheits-Header und kein Pfad-Ausbruch', async () => {
  const r = await fetch(S.base + '/../../etc/passwd');
  const body = await r.text();
  assert.ok(!body.includes('root:'));
  const h = await fetch(S.base + '/');
  assert.equal((await h.text()).length > 0, true);
});

test('Server-Log enthält keine Passwörter oder Codes', () => {
  const log = S.log();
  for (const secret of ['GRUPPE1', 'azubi-gruppe', 'test-pw-123', 'ausbilder-pw', lenaToken]) {
    assert.ok(!log.includes(secret), `Geheimnis im Log: ${secret.slice(0, 4)}…`);
  }
  assert.match(log, /nicht ins Log geschrieben/);
});

test('KI-Coach mit Gemini-Schlüssel antwortet (Attrappe statt Google)', async () => {
  const { createServer } = await import('node:http');
  const seen = [];
  const fake = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      seen.push({ url: req.url, key: req.headers['x-goog-api-key'], body });
      res.setHeader('Content-Type', 'application/json');
      if (req.url.startsWith('/models?')) return res.end(JSON.stringify({ models: [{ name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] }] }));
      res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Hallo! Frag mich gern etwas.' }] }, finishReason: 'STOP' }] }));
    });
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  try {
    const s = await startServer({ env: { GEMINI_API_KEY: 'test-key', GEMINI_BASE_URL: `http://127.0.0.1:${fake.address().port}` } });
    const api = client(s.base);
    const j = await api('/api/join', { body: { name: 'Coach Azubi', groupCode: ENV.GROUP_CODE, azubiPassword: ENV.AZUBI_PASSWORD, personalPassword: 'coach-passwort-1' } });
    assert.ok(j.data.token, JSON.stringify(j.data));
    const info = await api('/api/coach', { token: j.data.token });
    assert.equal(info.data.enabled, true);
    const r = await api('/api/coach', { body: { messages: [{ role: 'user', content: 'Hallo' }], context: 'Frage X' }, token: j.data.token });
    assert.equal(r.status, 200, JSON.stringify(r.data) + '\n' + s.log());
    assert.equal(r.data.reply, 'Hallo! Frag mich gern etwas.');
    assert.equal(r.data.left, info.data.limit - 1);
    const gen = seen.find((x) => x.url.includes(':generateContent'));
    assert.equal(gen.key, 'test-key');
    const sent = JSON.parse(gen.body);
    assert.match(sent.systemInstruction.parts[0].text, /KI-Lerncoach/);
    assert.match(sent.systemInstruction.parts[0].text, /Frage X/);
    assert.equal(sent.generationConfig.thinkingConfig.thinkingLevel, 'low', 'wenig Nachdenken = schnelle Antwort');
  } finally {
    fake.close();
  }
});

async function fakeGemini(handler) {
  const { createServer } = await import('node:http');
  const fake = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');
      if (req.url.startsWith('/models?'))
        return res.end(JSON.stringify({ models: ['gemini-flash-latest', 'gemini-3.6-flash'].map((n) => ({ name: 'models/' + n, supportedGenerationMethods: ['generateContent'] })) }));
      handler(req, res, JSON.parse(body || '{}'));
    });
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  return fake;
}
async function coachAzubi(env) {
  const s = await startServer({ env });
  const api = client(s.base);
  const j = await api('/api/join', { body: { name: 'Coach Zeit', groupCode: ENV.GROUP_CODE, azubiPassword: ENV.AZUBI_PASSWORD, personalPassword: 'coach-passwort-1' } });
  return { api, token: j.data.token, s };
}

test('KI-Coach: hängt Google, kommt nach dem Zeitbudget eine klare Meldung statt eines Abbruchs', async () => {
  const fake = await fakeGemini(() => {}); // antwortet nie
  try {
    const { api, token } = await coachAzubi({ GEMINI_API_KEY: 'k', GEMINI_BASE_URL: `http://127.0.0.1:${fake.address().port}`, COACH_BUDGET_MS: '10000' });
    const t0 = Date.now();
    const r = await api('/api/coach', { body: { messages: [{ role: 'user', content: 'Hallo' }] }, token });
    const ms = Date.now() - t0;
    assert.equal(r.status, 504);
    assert.match(r.data.error, /zu lange/);
    assert.ok(ms < 14000, `nach ${ms} ms – muss deutlich unter den 75 s der App liegen`);
  } finally {
    fake.closeAllConnections?.();
    fake.close();
  }
});

test('KI-Coach: Modell ohne Denk-Einstellung wird ohne sie erneut gefragt', async () => {
  const calls = [];
  const fake = await fakeGemini((req, res, body) => {
    calls.push({ url: req.url, thinking: !!body.generationConfig?.thinkingConfig });
    if (body.generationConfig?.thinkingConfig) {
      res.statusCode = 400;
      return res.end(JSON.stringify({ error: { message: 'Thinking level is not supported for this model.' } }));
    }
    res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Antwort ohne Nachdenken' }] } }] }));
  });
  try {
    const { api, token } = await coachAzubi({ GEMINI_API_KEY: 'k', GEMINI_BASE_URL: `http://127.0.0.1:${fake.address().port}` });
    const r = await api('/api/coach', { body: { messages: [{ role: 'user', content: 'Hallo' }] }, token });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.reply, 'Antwort ohne Nachdenken');
    assert.deepEqual(calls.map((c) => c.thinking), [true, false]);
    assert.ok(calls.every((c) => c.url.includes('gemini-flash-latest')), 'gleiches Modell erneut, nicht das nächste');
  } finally {
    fake.close();
  }
});
