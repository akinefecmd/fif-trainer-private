import { QUESTIONS } from '../data';
import { isMastered, type ProgressState } from './progress';
import { questionScore } from './readiness';
import { THEMEN } from './theme';

export function daysUntil(date?: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? '');
  if (!m) return null;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export interface StudyPlan {
  /** Tage bis zur Prüfung (0 = heute) */
  days: number;
  /** Noch nicht sicher gelernte Fragen */
  open: number;
  /** Empfohlene Fragen pro Tag (inkl. Wiederholungen) */
  perDay: number;
  /** Schwächste Themen – Fokus für diese Woche */
  focus: { t: string; pct: number; open: number }[];
  phase: 'lernen' | 'festigen' | 'endspurt' | 'heute';
  tip: string;
}

/** Wochenplan bis zum Prüfungstermin – rein aus dem eigenen Lernstand berechnet. */
export function computePlan(state: ProgressState): StudyPlan | null {
  const days = daysUntil(state.examDate);
  if (days === null || days < 0) return null;
  const agg: Record<string, { sum: number; n: number; open: number }> = {};
  let open = 0;
  for (const q of QUESTIONS) {
    const st = state.q[q.id];
    const a = (agg[q.t] ??= { sum: 0, n: 0, open: 0 });
    a.sum += questionScore(st);
    a.n++;
    if (!isMastered(st)) {
      a.open++;
      open++;
    }
  }
  const focus = Object.entries(agg)
    .filter(([t]) => THEMEN[t])
    .map(([t, a]) => ({ t, pct: Math.round((a.sum / a.n) * 100), open: a.open }))
    .sort((x, y) => x.pct - y.pct || y.open - x.open)
    .slice(0, 3);
  // Die letzten 3 Tage bleiben für Wiederholung/Prüfungssimulation frei.
  const learnDays = Math.max(days - 3, 1);
  // Faktor 1,5: Jede Frage braucht im Schnitt mehrere Durchgänge, bis sie sicher sitzt.
  const perDay = Math.min(150, Math.max(10, Math.ceil(((open * 1.5) / learnDays) / 5) * 5));
  const phase = days === 0 ? 'heute' : days <= 7 ? 'endspurt' : days <= 28 ? 'festigen' : 'lernen';
  const tip = {
    lernen: 'Arbeite dich Thema für Thema durch. Starte mit deinen Fokus-Themen.',
    festigen: 'Schwächen schließen und einmal pro Woche eine komplette Prüfung simulieren.',
    endspurt: 'Jeden Tag eine Prüfung simulieren und danach die Fehler wiederholen.',
    heute: 'Viel Erfolg heute! Ruhig bleiben, Fragen genau lesen. 🍀',
  }[phase];
  return { days, open, perDay, focus, phase, tip };
}

/** "TT.MM.JJJJ" → "JJJJ-MM-TT" (oder null) */
export function parseGermanDate(v: string): string | null {
  const m = /^\s*(\d{1,2})\.(\d{1,2})\.(\d{2}|\d{4})\s*$/.exec(v);
  if (!m) return null;
  const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const d = new Date(y, Number(m[2]) - 1, Number(m[1]));
  if (d.getDate() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1) return null;
  return `${y}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatGermanDate(iso?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}
