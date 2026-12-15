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

/** Richtige Antwort(en) einer Frage als sortierte Liste: 2 → [2], [3, 1] → [1, 3]. */
function solutionSet(sol) {
  const list = Array.isArray(sol) ? sol : [sol];
  return Array.from(new Set(list.map(Number).filter((x) => Number.isInteger(x) && x >= 0))).sort((a, b) => a - b);
}

/** Gewählte Antwort(en) normalisieren; null = nicht beantwortet. */
function chosenSet(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const list = (Array.isArray(raw) ? raw : [raw]).map(Number).filter((x) => Number.isInteger(x) && x >= 0);
  return list.length ? Array.from(new Set(list)).sort((a, b) => a - b) : null;
}

/**
 * Richtig, wenn genau die richtigen Antworten angekreuzt sind – bei Mehrfachauswahl alle und keine falsche.
 * (Wie in der Prüfung: Teilpunkte gibt es nicht.)
 */
function isCorrect(solution, raw) {
  const c = chosenSet(raw);
  const s = solutionSet(solution);
  return !!c && s.length > 0 && c.length === s.length && c.every((x, i) => x === s[i]);
}

/**
 * Wertet Antworten aus.
 * @param {string[]} ids             Fragen-IDs in Reihenfolge
 * @param {(id: string) => number | number[] | undefined} solution  richtige Antwort(en) (Index) je Frage
 * @param {Record<string, number|number[]|null|undefined>} answers  gewählte Antwort(en) (Original-Index) je Frage; fehlt/-1/null/[] = unbeantwortet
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
    if (!chosenSet(raw)) {
      unanswered.push(id);
      wrong.push(id);
    } else if (isCorrect(sol, raw)) r++;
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

module.exports = { ihkGrade, score, shuffleOrder, remaining, isCorrect, solutionSet, chosenSet };
