'use strict';
// Abgleich des Lernfortschritts zwischen Geräten und Server.
//
// Wird von der App (src/lib/progress.tsx, account.tsx) UND vom Server (server/index.mjs)
// benutzt – deshalb CommonJS ohne Abhängigkeiten.
//
// Grundregel: merge(a, b) ist kommutativ, assoziativ und idempotent.
// Egal in welcher Reihenfolge oder wie oft Geräte synchronisieren – am Ende steht
// überall derselbe Stand, und nichts, was irgendwo gelernt wurde, geht verloren
// (außer bewusst per "Zurücksetzen").
//
//  q      (Fragen)       je Frage gewinnt der Eintrag mit dem neueren Zeitstempel ts
//  c      (Karteikarten) je Karte gewinnt der neuere Eintrag (ts, ersatzweise due)
//  days   (Lerntage)     je Tag das Maximum (doppelte Syncs zählen nicht doppelt)
//  hist   (Sitzungen)    Vereinigung, Duplikate über ts+mode+n entfernt, letzte 300
//  prefs  (Ziel, Name, Erinnerung, Prüfungstermin, Zeitlimit) – neuerer prefsTs gewinnt
//  resetTs               "Alles zurücksetzen": Einträge älter als resetTs fallen weg

const PREF_KEYS = ['goal', 'name', 'remind', 'examDate', 'examTime', 'examOrder'];
const HIST_MAX = 300;
const QID = /^([SW]\d{4}-(PuB|PuD|WiSo)-\d+|C-[a-f0-9]{8})$/;
const CID = /^[SW]\d{4}-(PuB|PuD|WiSo)-[\w.-]{1,30}$/;
const DAY = /^\d{4}-\d\d-\d\d$/;
const MODES = ['smart', 'custom', 'wrong', 'exam', 'test', 'duel', 'blitz'];

function num(v, min, max, def) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

function cardTs(c) {
  return c ? (c.ts ?? c.due ?? 0) : -1;
}

function dayOf(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Bereinigt einen Fortschritts-Stand aus unsicherer Quelle (App → Server).
 * Unbekannte Felder fallen weg, Zahlen werden begrenzt.
 */
function sanitize(s) {
  s = s && typeof s === 'object' ? s : {};
  const q = {};
  for (const [id, v] of Object.entries(s.q ?? {})) {
    if (!QID.test(id) || !v || typeof v !== 'object') continue;
    q[id] = {
      r: num(v.r, 0, 1e6, 0),
      w: num(v.w, 0, 1e6, 0),
      last: v.last === 1 ? 1 : 0,
      streak: num(v.streak, 0, 1e6, 0),
      ts: num(v.ts, 0, 1e13, 0),
    };
  }
  const c = {};
  for (const [id, v] of Object.entries(s.c ?? {})) {
    if (!CID.test(id) || !v || typeof v !== 'object') continue;
    c[id] = { box: num(v.box, 0, 5, 0), due: num(v.due, 0, 1e13, 0), ...(v.ts !== undefined ? { ts: num(v.ts, 0, 1e13, 0) } : {}) };
  }
  const days = {};
  for (const [k, v] of Object.entries(s.days ?? {})) if (DAY.test(k)) days[k] = num(v, 0, 1e5, 0);
  const hist = (Array.isArray(s.hist) ? s.hist : [])
    .filter((h) => h && typeof h === 'object' && MODES.includes(h.mode))
    .slice(-HIST_MAX)
    .map((h) => ({
      ts: num(h.ts, 0, 1e13, 0),
      mode: h.mode,
      n: num(h.n, 0, 10000, 0),
      r: num(h.r, 0, 10000, 0),
      secs: num(h.secs, 0, 1e7, 0),
      ...(typeof h.x === 'string' ? { x: h.x.slice(0, 12) } : {}),
      ...(typeof h.f === 'string' ? { f: h.f.slice(0, 6) } : {}),
    }));
  const out = { q, c, days, hist, prefsTs: num(s.prefsTs, 0, 1e13, 0), resetTs: num(s.resetTs, 0, 1e13, 0) };
  if (s.goal !== undefined) out.goal = num(s.goal, 1, 1000, 20);
  if (typeof s.name === 'string') out.name = s.name.slice(0, 40);
  if (typeof s.remind === 'string' && /^(\d\d:\d\d)?$/.test(s.remind)) out.remind = s.remind;
  if (typeof s.examDate === 'string' && /^(\d{4}-\d\d-\d\d)?$/.test(s.examDate)) out.examDate = s.examDate;
  if (typeof s.examTime === 'string' && /^(off|auto|\d{1,3})$/.test(s.examTime)) out.examTime = s.examTime;
  if (s.examOrder === 'zufall' || s.examOrder === 'original') out.examOrder = s.examOrder;
  return out;
}

/** Führt zwei Stände zusammen. Beide Eingaben bleiben unverändert. */
function merge(a, b) {
  a = a ?? {};
  b = b ?? {};
  const resetTs = Math.max(a.resetTs ?? 0, b.resetTs ?? 0);
  const keep = (ts) => ts > resetTs;

  const q = {};
  for (const src of [a.q ?? {}, b.q ?? {}]) {
    for (const [id, v] of Object.entries(src)) {
      if (!keep(v.ts ?? 0)) continue;
      const cur = q[id];
      // Gleichstand beim Zeitstempel: deterministisch den Eintrag mit mehr Antworten nehmen.
      if (!cur || v.ts > cur.ts || (v.ts === cur.ts && v.r + v.w > cur.r + cur.w)) q[id] = v;
    }
  }

  const c = {};
  for (const src of [a.c ?? {}, b.c ?? {}]) {
    for (const [id, v] of Object.entries(src)) {
      if (resetTs && !keep(cardTs(v))) continue;
      const cur = c[id];
      if (!cur || cardTs(v) > cardTs(cur) || (cardTs(v) === cardTs(cur) && v.box > cur.box)) c[id] = v;
    }
  }

  const resetDay = resetTs ? dayOf(resetTs) : '';
  const days = {};
  for (const src of [a.days ?? {}, b.days ?? {}]) {
    for (const [k, v] of Object.entries(src)) {
      if (resetDay && k < resetDay) continue;
      days[k] = Math.max(days[k] ?? 0, v);
    }
  }

  const seen = new Set();
  const hist = [];
  for (const h of [...(a.hist ?? []), ...(b.hist ?? [])]) {
    if (!keep(h.ts ?? 0)) continue;
    const k = `${h.ts}|${h.mode}|${h.n}|${h.r}`;
    if (seen.has(k)) continue;
    seen.add(k);
    hist.push(h);
  }
  hist.sort((x, y) => x.ts - y.ts || String(x.mode).localeCompare(String(y.mode)) || x.n - y.n || x.r - y.r);

  // Einstellungen: der neuere Stand gewinnt als Ganzes. Bei Gleichstand bleibt a (ist dann ohnehin gleich).
  const aP = a.prefsTs ?? 0;
  const bP = b.prefsTs ?? 0;
  const prefSrc = bP > aP ? b : a;
  const other = prefSrc === a ? b : a;
  const out = { q, c, days, hist: hist.slice(-HIST_MAX), prefsTs: Math.max(aP, bP), resetTs };
  for (const k of PREF_KEYS) {
    const v = prefSrc[k] !== undefined ? prefSrc[k] : other[k];
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/** Nur die Teile, die synchronisiert werden (ohne lokale Laufzeit-Felder wie `loaded`). */
function syncable(state) {
  const out = { q: state.q ?? {}, c: state.c ?? {}, days: state.days ?? {}, hist: state.hist ?? [], prefsTs: state.prefsTs ?? 0, resetTs: state.resetTs ?? 0 };
  for (const k of PREF_KEYS) if (state[k] !== undefined) out[k] = state[k];
  return out;
}

/**
 * Nur die Einträge, die sich seit `since` (lokale Uhr, ms) geändert haben – für den sparsamen Upload.
 * Einstellungen und Rücksetz-Zeitpunkt gehen immer mit (sind klein). since = 0 → alles.
 */
function changedSince(state, since) {
  const all = syncable(state);
  if (!since) return all;
  const q = {};
  for (const [id, v] of Object.entries(all.q)) if ((v.ts ?? 0) > since) q[id] = v;
  const c = {};
  for (const [id, v] of Object.entries(all.c)) if (cardTs(v) > since) c[id] = v;
  const fromDay = dayOf(since);
  const days = {};
  for (const [k, v] of Object.entries(all.days)) if (k >= fromDay) days[k] = v;
  const hist = all.hist.filter((h) => (h.ts ?? 0) > since);
  const out = { q, c, days, hist, prefsTs: all.prefsTs, resetTs: all.resetTs };
  for (const k of PREF_KEYS) if (all[k] !== undefined) out[k] = all[k];
  return out;
}

/** Stabiler Vergleich zweier Stände (Schlüsselreihenfolge egal). */
function fingerprint(s) {
  const sortObj = (o) => Object.keys(o ?? {}).sort().map((k) => [k, o[k]]);
  const x = syncable(s);
  return JSON.stringify([
    sortObj(x.q).map(([k, v]) => [k, v.r, v.w, v.last, v.streak, v.ts]),
    sortObj(x.c).map(([k, v]) => [k, v.box, v.due, v.ts ?? null]),
    sortObj(x.days),
    x.hist.map((h) => [h.ts, h.mode, h.n, h.r]),
    x.prefsTs, x.resetTs,
    PREF_KEYS.map((k) => x[k] ?? null),
  ]);
}

module.exports = { merge, sanitize, syncable, fingerprint, changedSince, PREF_KEYS };
