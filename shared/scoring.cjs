'use strict';
// Auswertung von Prüfungen, Tests und Duellen – identisch in App und Server.

/** IHK-Notenschlüssel (100-Punkte-Skala). */
function ihkGrade(percent) {
  const p = Number(percent) || 0;
  if (p >= 92) return 1;
  if (p >= 81) return 2;
  if (p >= 67) return 3;
  if (p >= 50) return 4;
  if (p >= 30) return 5;
  return 6;
}

/**
 * Wertet Antworten aus.
 * @param {string[]} ids             Fragen-IDs in Reihenfolge
 * @param {(id: string) => number | undefined} solution  richtige Antwort (Index) je Frage
 * @param {Record<string, number|null|undefined>} answers  gewählte Antwort (Original-Index) je Frage; fehlt/-1/null = unbeantwortet
 * @returns {{ n: number, r: number, wrong: string[], unanswered: string[], percent: number, grade: number, passed: boolean, complete: boolean }}
 *   complete = false, wenn für mindestens eine Frage keine Lösung bekannt ist (dann wird sie nicht gewertet).
 */
function score(ids, solution, answers) {
  const list = Array.from(new Set(ids));
  const wrong = [];
  const unanswered = [];
  let r = 0;
  let known = 0;
  for (const id of list) {
    const sol = solution(id);
    if (sol === undefined || sol === null) continue;
    known++;
    const raw = answers ? answers[id] : undefined;
    const a = raw === null || raw === undefined || raw === '' ? -1 : Number(raw);
    if (!Number.isInteger(a) || a < 0) {
      unanswered.push(id);
      wrong.push(id);
    } else if (a === sol) r++;
    else wrong.push(id);
  }
  const n = known;
  const percent = n ? Math.round((r / n) * 1000) / 10 : 0;
  return { n, r, wrong, unanswered, percent, grade: ihkGrade(percent), passed: percent >= 50, complete: known === list.length };
}

/** Deterministische Mischung der Antwortreihenfolge (Fisher-Yates mit Seed) – liefert die Anzeige-Reihenfolge als Original-Indizes. */
function shuffleOrder(length, seed) {
  let s = (Number(seed) >>> 0) || 1;
  const rnd = () => {
    // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length }, (_, i) => i);
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Restzeit in Sekunden (nie negativ). limitSecs <= 0 = kein Zeitlimit → Infinity. */
function remaining(limitSecs, startedAt, now) {
  if (!limitSecs || limitSecs <= 0) return Infinity;
  return Math.max(0, Math.ceil(limitSecs - (now - startedAt) / 1000));
}

module.exports = { ihkGrade, score, shuffleOrder, remaining };
