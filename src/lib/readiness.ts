import { FAECHER, QUESTIONS, type Fach } from '../data';
import { dayKey, streakDays, type ProgressState } from './progress';

/**
 * Prüfungsreife wie in Fahrschul-Apps:
 * Jede Frage zählt – sicher gelernt (2× in Folge richtig) = 100 %,
 * zuletzt richtig = 60 %, falsch oder noch nie gesehen = 0 %.
 * Pro Fach wird der Durchschnitt gebildet, die Gesamtreife ist der Mittelwert der drei Fächer.
 */
export function questionScore(st?: { last: number; streak: number }): number {
  if (!st) return 0;
  if (st.streak >= 2) return 1;
  return st.last === 1 ? 0.6 : 0;
}

export interface Readiness {
  readiness: number;
  perFach: Record<Fach, number>;
  seen: number;
  total: number;
  mastered: number;
  answered: number;
  correct: number;
  week: number;
  streak: number;
}

export function computeReadiness(state: ProgressState): Readiness {
  const sum: Record<string, number> = {}, cnt: Record<string, number> = {};
  let seen = 0, mastered = 0, answered = 0, correct = 0;
  for (const q of QUESTIONS) {
    const st = state.q[q.id];
    cnt[q.f] = (cnt[q.f] ?? 0) + 1;
    sum[q.f] = (sum[q.f] ?? 0) + questionScore(st);
    if (!st) continue;
    seen++;
    if (st.streak >= 2) mastered++;
    answered += st.r + st.w;
    correct += st.r;
  }
  const perFach = {} as Record<Fach, number>;
  for (const f of FAECHER) perFach[f] = cnt[f] ? Math.round((sum[f] / cnt[f]) * 1000) / 10 : 0;
  const readiness = Math.round((FAECHER.reduce((a, f) => a + perFach[f], 0) / FAECHER.length) * 10) / 10;
  let week = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    week += state.days[dayKey(d)] ?? 0;
  }
  return { readiness, perFach, seen, total: QUESTIONS.length, mastered, answered, correct, week, streak: streakDays(state.days) };
}

/** Alles, was an den Gruppenserver geht (keine einzelnen Antworten). */
export function syncPayload(state: ProgressState) {
  const r = computeReadiness(state);
  const themes: Record<string, { n: number; ok: number }> = {};
  for (const q of QUESTIONS) {
    const st = state.q[q.id];
    if (!st) continue;
    themes[q.t] = themes[q.t] ?? { n: 0, ok: 0 };
    themes[q.t].n++;
    if (st.last === 1) themes[q.t].ok++;
  }
  const days: Record<string, number> = {};
  for (let i = 0; i < 30; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = dayKey(d);
    if (state.days[k]) days[k] = state.days[k];
  }
  const exams = state.hist.filter((h) => h.mode === 'exam').slice(-20).map((h) => ({ ts: h.ts, x: h.x ?? 'MIX', f: h.f ?? 'ALL', n: h.n, r: h.r }));
  return { ...r, themes, days, exams };
}

export type Tier = 'S' | 'A' | 'B' | 'C' | 'D' | 'E';

export const TIERS: Record<Tier, { min: number; label: string; color: string; emoji: string }> = {
  S: { min: 90, label: 'Prüfungsreif', color: '#F2A900', emoji: '🏆' },
  A: { min: 80, label: 'Fast bereit', color: '#13896F', emoji: '🚀' },
  B: { min: 65, label: 'Auf gutem Weg', color: '#2F6FED', emoji: '📈' },
  C: { min: 50, label: 'Grundlagen sitzen', color: '#8B5CF6', emoji: '🧩' },
  D: { min: 25, label: 'Am Lernen', color: '#E8780C', emoji: '📚' },
  E: { min: 0, label: 'Einsteiger', color: '#94A3B8', emoji: '🌱' },
};
export const TIER_ORDER: Tier[] = ['S', 'A', 'B', 'C', 'D', 'E'];

export function tierOf(p: number): Tier {
  return TIER_ORDER.find((t) => p >= TIERS[t].min) ?? 'E';
}

/** 0,4 % bei kleinen Werten, sonst ganze Prozent */
export function pct(p: number): string {
  return p > 0 && p < 10 ? `${p.toFixed(1).replace('.', ',')} %` : `${Math.round(p)} %`;
}
