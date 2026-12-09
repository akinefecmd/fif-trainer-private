import { CARDS, QUESTIONS, type Card, type Question } from '../data';
import type { CStat, QStat } from './progress';
import { THEMEN } from './theme';

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface Filter {
  f?: string;
  t?: string;
  x?: string;
  /** Lehrjahr '1' | '2' | '3' */
  lj?: string;
}

export function filterQuestions(flt: Filter): Question[] {
  return QUESTIONS.filter(
    (q) =>
      (!flt.f || q.f === flt.f) &&
      (!flt.t || q.t === flt.t) &&
      (!flt.x || q.x === flt.x) &&
      (!flt.lj || String(THEMEN[q.t]?.lj) === flt.lj),
  );
}

/** Priorität: zuletzt falsch > neu > noch nicht sicher > sicher (älteste zuerst). */
function priority(s: QStat | undefined): number {
  if (!s) return 1;
  if (s.last === 0) return 0;
  if (s.streak < 2) return 2;
  return 3 + s.streak;
}

export function pickSmart(stats: Record<string, QStat>, n: number, flt: Filter = {}): Question[] {
  const pool = shuffle(filterQuestions(flt));
  pool.sort((a, b) => priority(stats[a.id]) - priority(stats[b.id]) || (stats[a.id]?.ts ?? 0) - (stats[b.id]?.ts ?? 0));
  return shuffle(pool.slice(0, n));
}

export function wrongQuestions(stats: Record<string, QStat>): Question[] {
  return QUESTIONS.filter((q) => stats[q.id]?.last === 0);
}

export function dueCards(cs: Record<string, CStat>, flt: Filter = {}): Card[] {
  const now = Date.now();
  return CARDS.filter(
    (c) => (!flt.f || c.f === flt.f) && (!flt.t || c.t === flt.t) && (cs[c.id]?.due ?? 0) <= now,
  );
}
