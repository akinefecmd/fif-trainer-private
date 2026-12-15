import { correctOf, FAECHER, QUESTIONS, type Fach } from '../data';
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

/**
 * Manche Fragen kommen in mehreren Prüfungen wortgleich vor (gleicher Text, gleiche richtige Antwort).
 * Für die Prüfungsreife zählen sie nur einmal – sonst würde, wer sie kann, überbewertet.
 * Gezählt wird der beste Stand innerhalb der Gruppe.
 */
const norm = (s: string) => s.toLowerCase().replace(/[^a-zäöüß0-9]+/g, ' ').trim();
let groupCache: { n: number; first?: string; groups: { f: Fach; ids: string[] }[] } | null = null;
export function questionGroups(): { f: Fach; ids: string[] }[] {
  if (groupCache && groupCache.n === QUESTIONS.length && groupCache.first === QUESTIONS[0]?.id) return groupCache.groups;
  const map = new Map<string, { f: Fach; ids: string[] }>();
  for (const q of QUESTIONS) {
    const k = `${q.f}|${norm(q.q)}|${correctOf(q).map((i) => norm(q.o[i] ?? '')).join('+')}`;
    const g = map.get(k);
    if (g) g.ids.push(q.id);
    else map.set(k, { f: q.f, ids: [q.id] });
  }
  groupCache = { n: QUESTIONS.length, first: QUESTIONS[0]?.id, groups: [...map.values()] };
  return groupCache.groups;
}

export function computeReadiness(state: ProgressState): Readiness {
  const sum: Record<string, number> = {}, cnt: Record<string, number> = {};
  let seen = 0, mastered = 0, answered = 0, correct = 0;
  for (const g of questionGroups()) {
    cnt[g.f] = (cnt[g.f] ?? 0) + 1;
    let best = 0;
    let any = false;
    let ok2 = false;
    for (const id of g.ids) {
      const st = state.q[id];
      if (!st) continue;
      any = true;
      best = Math.max(best, questionScore(st));
      if (st.streak >= 2) ok2 = true;
      answered += st.r + st.w;
      correct += st.r;
    }
    sum[g.f] = (sum[g.f] ?? 0) + best;
    if (any) seen++;
    if (ok2) mastered++;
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
  return { readiness, perFach, seen, total: questionGroups().length, mastered, answered, correct, week, streak: streakDays(state.days) };
}

/** Alles, was an den Gruppenserver geht (keine einzelnen Antworten; offene Fehlerfragen nur als ID-Liste, der Ausbilder sieht sie nur zusammengezählt). */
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
  // Nur IDs der zuletzt falsch beantworteten Fragen (für die Gruppen-Schwachstellen beim Ausbilder)
  const wrong = QUESTIONS.filter((q) => state.q[q.id]?.last === 0).slice(0, 300).map((q) => q.id);
  return { ...r, themes, days, exams, wrong };
}

/** Ranking nach IHK-Notenschlüssel (100-Punkte-Schlüssel) */
export type Tier = '1' | '2' | '3' | '4' | '5' | '6';

export const TIERS: Record<Tier, { min: number; label: string; color: string; emoji: string }> = {
  '1': { min: 92, label: 'sehr gut', color: '#9B6C00', emoji: '🏆' },
  '2': { min: 81, label: 'gut', color: '#12846B', emoji: '🚀' },
  '3': { min: 67, label: 'befriedigend', color: '#2F6EEB', emoji: '📈' },
  '4': { min: 50, label: 'ausreichend', color: '#8457EA', emoji: '🧩' },
  '5': { min: 30, label: 'mangelhaft', color: '#B35C09', emoji: '📚' },
  '6': { min: 0, label: 'ungenügend', color: '#6B7584', emoji: '🌱' },
};
export const TIER_ORDER: Tier[] = ['1', '2', '3', '4', '5', '6'];

export function tierOf(p: number): Tier {
  return TIER_ORDER.find((t) => p >= TIERS[t].min) ?? '6';
}

/** Note als Kommazahl (z. B. 2,4) – stufenlos zwischen den Notengrenzen */
export function noteExact(p: number): number {
  const bounds = [100, 92, 81, 67, 50, 30, 0];
  for (let i = 1; i < bounds.length; i++) {
    if (p >= bounds[i]) {
      const frac = (bounds[i - 1] - p) / (bounds[i - 1] - bounds[i]);
      return Math.min(6, Math.round((i - 0.5 + frac) * 10) / 10);
    }
  }
  return 6;
}

/** 0,4 % bei kleinen Werten, sonst ganze Prozent */
export function pct(p: number): string {
  return p > 0 && p < 10 ? `${p.toFixed(1).replace('.', ',')} %` : `${Math.round(p)} %`;
}
