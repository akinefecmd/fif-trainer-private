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

/**
 * Wiederholungsabstände für sicher gelernte Fragen (Spaced Repetition, wie bei den Karteikarten):
 * nach 2× richtig in Folge 1 Tag, dann 3, 7, 14, 30 Tage.
 */
export const REVIEW_DAYS = [1, 3, 7, 14, 30];
const DAY = 86400000;

/** Zeitpunkt, ab dem eine sicher gelernte Frage wieder dran ist (null = noch nicht sicher). */
export function reviewDue(s: QStat | undefined): number | null {
  if (!s || s.last === 0 || s.streak < 2) return null;
  return s.ts + REVIEW_DAYS[Math.min(s.streak - 2, REVIEW_DAYS.length - 1)] * DAY;
}

/**
 * Priorität (kleiner = zuerst):
 * zuletzt falsch > zur Wiederholung fällig > neu > noch nicht sicher > sicher und nicht fällig.
 */
export function priority(s: QStat | undefined, now = Date.now()): number {
  if (!s) return 2;
  if (s.last === 0) return 0;
  if (s.streak < 2) return 3;
  const due = reviewDue(s)!;
  return due <= now ? 1 : 4 + s.streak;
}

export function pickSmart(stats: Record<string, QStat>, n: number, flt: Filter = {}): Question[] {
  const now = Date.now();
  const pool = shuffle(filterQuestions(flt));
  pool.sort((a, b) => priority(stats[a.id], now) - priority(stats[b.id], now) || (stats[a.id]?.ts ?? 0) - (stats[b.id]?.ts ?? 0));
  return shuffle(pool.slice(0, n));
}

/** Anzahl der sicher gelernten Fragen, die heute zur Wiederholung fällig sind. */
export function dueReviews(stats: Record<string, QStat>, now = Date.now()): number {
  let n = 0;
  for (const q of QUESTIONS) {
    const d = reviewDue(stats[q.id]);
    if (d !== null && d <= now) n++;
  }
  return n;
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
