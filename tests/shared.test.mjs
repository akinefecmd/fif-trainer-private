// Tests für die gemeinsame Logik (Fortschritts-Abgleich und Auswertung).
// Ausführen: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sync from '../shared/progress-sync.cjs';
import scoring from '../shared/scoring.cjs';

const { merge, sanitize, fingerprint, changedSince } = sync;
const { score, ihkGrade, shuffleOrder, remaining, isCorrect } = scoring;

const q = (ts, r = 1, w = 0, last = 1, streak = 1) => ({ r, w, last, streak, ts });

test('merge: neuerer Eintrag je Frage gewinnt', () => {
  const a = { q: { 'S2016-PuB-1': q(100, 1, 0) } };
  const b = { q: { 'S2016-PuB-1': q(200, 1, 1, 0, 0), 'S2016-PuB-2': q(50) } };
  const m = merge(a, b);
  assert.equal(m.q['S2016-PuB-1'].ts, 200);
  assert.equal(m.q['S2016-PuB-1'].last, 0);
  assert.ok(m.q['S2016-PuB-2']);
});

test('merge ist kommutativ, assoziativ und idempotent', () => {
  const a = { q: { 'S2016-PuB-1': q(100) }, days: { '2026-12-01': 5 }, hist: [{ ts: 1, mode: 'exam', n: 10, r: 5, secs: 60 }], prefsTs: 10, goal: 30 };
  const b = { q: { 'S2016-PuB-1': q(300, 2, 1) }, days: { '2026-12-01': 3, '2026-12-02': 7 }, hist: [{ ts: 2, mode: 'smart', n: 10, r: 9, secs: 60 }], prefsTs: 20, goal: 15 };
  const c = { c: { 'S2017-PuB-U1': { box: 2, due: 999, ts: 500 } }, hist: [{ ts: 1, mode: 'exam', n: 10, r: 5, secs: 60 }] };
  assert.equal(fingerprint(merge(a, b)), fingerprint(merge(b, a)));
  assert.equal(fingerprint(merge(merge(a, b), c)), fingerprint(merge(a, merge(b, c))));
  const ab = merge(a, b);
  assert.equal(fingerprint(merge(ab, ab)), fingerprint(ab));
  assert.equal(ab.days['2026-12-01'], 5, 'Tageswerte: Maximum, nicht Summe');
  assert.equal(merge(ab, c).hist.length, 2, 'doppelte Sitzung nur einmal');
  assert.equal(ab.goal, 15, 'neuere Einstellungen gewinnen');
});

test('merge: Zurücksetzen entfernt ältere Einträge auf allen Geräten', () => {
  const reset = Date.parse('2026-06-01T12:00:00');
  const server = { q: { 'S2016-PuB-1': q(reset - 1000) }, hist: [{ ts: reset - 1000, mode: 'exam', n: 1, r: 1, secs: 1 }], days: { '2020-01-01': 4 } };
  const device = { q: { 'S2016-PuB-2': q(reset + 1000) }, resetTs: reset };
  const m = merge(server, device);
  assert.equal(m.q['S2016-PuB-1'], undefined);
  assert.ok(m.q['S2016-PuB-2']);
  assert.equal(m.hist.length, 0);
  assert.equal(m.days['2020-01-01'], undefined);
});

test('merge: nichts geht verloren, wenn ein Gerät offline weitergelernt hat', () => {
  const handy = { q: { 'S2016-PuB-1': q(100), 'S2016-PuB-3': q(400) } };
  const laptop = { q: { 'S2016-PuB-2': q(300) } };
  const m = merge(handy, laptop);
  assert.deepEqual(Object.keys(m.q).sort(), ['S2016-PuB-1', 'S2016-PuB-2', 'S2016-PuB-3']);
});

test('sanitize: wirft unbekannte und unsinnige Daten raus', () => {
  const s = sanitize({ q: { 'S2016-PuB-1': { r: 'x', w: -5, last: 7, streak: 2, ts: 5 }, '<script>': q(1) }, days: { bad: 1, '2026-01-01': 1e9 }, hist: [{ mode: 'hack', ts: 1 }], goal: 99999, evil: true });
  assert.deepEqual(Object.keys(s.q), ['S2016-PuB-1']);
  assert.equal(s.q['S2016-PuB-1'].r, 0);
  assert.equal(s.q['S2016-PuB-1'].w, 0);
  assert.equal(s.q['S2016-PuB-1'].last, 0);
  assert.equal(s.days['2026-01-01'], 1e5);
  assert.equal(s.days.bad, undefined);
  assert.equal(s.hist.length, 0);
  assert.equal(s.goal, 1000);
  assert.equal(s.evil, undefined);
});

test('IHK-Notenschlüssel an den Grenzen', () => {
  assert.equal(ihkGrade(92), 1);
  assert.equal(ihkGrade(91.9), 2);
  assert.equal(ihkGrade(81), 2);
  assert.equal(ihkGrade(67), 3);
  assert.equal(ihkGrade(50), 4);
  assert.equal(ihkGrade(49.9), 5);
  assert.equal(ihkGrade(30), 5);
  assert.equal(ihkGrade(29), 6);
});

test('score: zählt richtig, unbeantwortet ist falsch, unbekannte Fragen werden nicht gewertet', () => {
  const sol = { a: 0, b: 1, c: 2, d: 3 };
  const res = score(['a', 'b', 'c', 'd', 'x'], (id) => sol[id], { a: 0, b: 0, c: null, d: 3 });
  assert.equal(res.n, 4);
  assert.equal(res.r, 2);
  assert.deepEqual(res.wrong, ['b', 'c']);
  assert.deepEqual(res.unanswered, ['c']);
  assert.equal(res.percent, 50);
  assert.equal(res.passed, true);
  assert.equal(res.complete, false);
});

test('score: null wird nicht als Antwort 0 gewertet', () => {
  const res = score(['a'], () => 0, { a: null });
  assert.equal(res.r, 0);
});

test('shuffleOrder: ist eine Permutation und deterministisch', () => {
  const o = shuffleOrder(5, 42);
  assert.deepEqual([...o].sort(), [0, 1, 2, 3, 4]);
  assert.deepEqual(shuffleOrder(5, 42), o);
  // über viele Seeds landet die richtige Antwort (Index 0) gleichmäßig verteilt
  const pos = [0, 0, 0, 0, 0];
  for (let s = 1; s <= 5000; s++) pos[shuffleOrder(5, s).indexOf(0)]++;
  for (const p of pos) assert.ok(p > 850 && p < 1150, `Verteilung ungleichmäßig: ${pos}`);
});

test('remaining: Countdown mit Wanduhr, nie negativ', () => {
  assert.equal(remaining(0, 0, 999999), Infinity);
  assert.equal(remaining(60, 0, 30_000), 30);
  assert.equal(remaining(60, 0, 61_000), 0);
  assert.equal(remaining(60, 0, 59_500), 1);
});

test('changedSince: nur neue Einträge, Einstellungen immer; Delta + Server ergibt den vollen Stand', () => {
  const t0 = Date.parse('2026-12-01T10:00:00');
  const state = {
    q: { 'S2016-PuB-1': q(t0 - 1000), 'S2016-PuB-2': q(t0 + 1000) },
    c: { 'S2017-PuB-U1': { box: 1, due: 1, ts: t0 + 5 } },
    days: { '2026-11-30': 3, '2026-12-01': 4 },
    hist: [{ ts: t0 - 5, mode: 'exam', n: 1, r: 1, secs: 1 }, { ts: t0 + 5, mode: 'smart', n: 2, r: 2, secs: 2 }],
    prefsTs: 7, goal: 25,
  };
  const d = changedSince(state, t0);
  assert.deepEqual(Object.keys(d.q), ['S2016-PuB-2']);
  assert.deepEqual(Object.keys(d.c), ['S2017-PuB-U1']);
  assert.deepEqual(Object.keys(d.days), ['2026-12-01']);
  assert.equal(d.hist.length, 1);
  assert.equal(d.goal, 25);
  const server = merge({}, changedSince(state, 0)); // früherer Voll-Upload
  assert.equal(fingerprint(merge(server, d)), fingerprint(merge({}, state)));
});

test('Mehrfachauswahl: nur genau die richtigen Kreuze zählen', () => {
  assert.equal(isCorrect([1, 3], [3, 1]), true, 'Reihenfolge egal');
  assert.equal(isCorrect([1, 3], [1]), false, 'eins fehlt');
  assert.equal(isCorrect([1, 3], [1, 2, 3]), false, 'eins zu viel');
  assert.equal(isCorrect([1, 3], []), false);
  assert.equal(isCorrect(2, 2), true, 'Einfachauswahl wie bisher');
  assert.equal(isCorrect(2, [2]), true);
  assert.equal(isCorrect(0, null), false);
  const res = score(['m', 's'], (id) => ({ m: [0, 2], s: 1 })[id], { m: [2, 0], s: [] });
  assert.equal(res.r, 1);
  assert.deepEqual(res.unanswered, ['s']);
});
