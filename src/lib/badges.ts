import { FAECHER, QUESTIONS } from '../data';
import { isMastered, streakDays, type ProgressState } from './progress';
import { FACH } from './theme';

export interface Badge {
  id: string;
  emoji: string;
  title: string;
  desc: string;
  /** 0..1 */
  progress: number;
  done: boolean;
  /** z. B. „37/100“ */
  status: string;
}

function step(id: string, emoji: string, title: string, desc: string, value: number, goal: number): Badge {
  const v = Math.min(value, goal);
  return { id, emoji, title, desc, progress: goal ? v / goal : 0, done: value >= goal, status: `${Math.floor(v)}/${goal}` };
}

/** Erfolge werden nur aus dem lokalen Lernstand berechnet – kein Server nötig. */
export function computeBadges(s: ProgressState): Badge[] {
  const answered = Object.values(s.days).reduce((a, b) => a + b, 0);
  const mastered = QUESTIONS.filter((q) => isMastered(s.q[q.id])).length;
  const streak = streakDays(s.days);
  // längste Serie aller Zeiten
  const keys = Object.keys(s.days).filter((k) => s.days[k] > 0).sort();
  let best = 0;
  let run = 0;
  let prev = 0;
  for (const k of keys) {
    const t = Date.parse(k + 'T12:00:00');
    run = prev && Math.round((t - prev) / 86400000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  best = Math.max(best, streak);
  const goalDays = Object.values(s.days).filter((n) => n >= s.goal).length;
  const exams = s.hist.filter((h) => h.mode === 'exam');
  const passed = exams.filter((h) => h.n >= 10 && h.r / h.n >= 0.5).length;
  const bestExam = Math.max(0, ...exams.filter((h) => h.n >= 10).map((h) => (h.r / h.n) * 100));
  const tests = s.hist.filter((h) => h.mode === 'test').length;
  const cards = Object.values(s.c).filter((c) => c.box >= 3).length;
  const blitzBest = Math.max(0, ...s.hist.filter((h) => h.x === 'BLITZ').map((h) => h.r));
  const perfect = s.hist.some((h) => h.n >= 10 && h.r === h.n);
  const fachBest = Math.max(
    ...FAECHER.map((f) => {
      const qs = QUESTIONS.filter((q) => q.f === f);
      return qs.filter((q) => isMastered(s.q[q.id])).length / qs.length;
    }),
  );
  const fachBestName = FAECHER.map((f) => FACH[f].short).join(', ');

  return [
    step('start', '🚀', 'Losgelegt', 'Die ersten 10 Fragen beantwortet', answered, 10),
    step('q100', '💯', 'Hundert', '100 Fragen beantwortet', answered, 100),
    step('q500', '📚', 'Fleißig', '500 Fragen beantwortet', answered, 500),
    step('q2000', '🏋️', 'Ausdauer', '2000 Fragen beantwortet', answered, 2000),
    step('streak3', '🔥', 'Am Ball', '3 Tage in Folge gelernt', best, 3),
    step('streak7', '⚡', 'Wochenserie', '7 Tage in Folge gelernt', best, 7),
    step('streak30', '🌟', 'Unaufhaltsam', '30 Tage in Folge gelernt', best, 30),
    step('goal10', '🎯', 'Zielstrebig', 'An 10 Tagen das Tagesziel geschafft', goalDays, 10),
    step('m100', '🧠', 'Sitzt!', '100 Fragen sicher gelernt (2× richtig in Folge)', mastered, 100),
    step('m500', '🎓', 'Wissensspeicher', '500 Fragen sicher gelernt', mastered, 500),
    step('fach', '🏅', 'Fachprofi', `Ein Fach zu 80 % sicher (${fachBestName})`, Math.round(fachBest * 100), 80),
    step('exam1', '📝', 'Prüfungsluft', 'Eine Prüfungssimulation bestanden (≥ 50 %)', passed, 1),
    step('exam5', '🏆', 'Prüfungsroutine', '5 Prüfungssimulationen bestanden', passed, 5),
    step('note1', '🥇', 'Bestnote', 'In einer Prüfungssimulation Note 1 (≥ 92 %)', Math.round(bestExam), 92),
    step('perfect', '✨', 'Fehlerfrei', 'Eine Runde mit mind. 10 Fragen ohne Fehler', perfect ? 1 : 0, 1),
    step('cards', '🗂️', 'Kartenprofi', '50 Karteikarten im 3. Fach oder höher', cards, 50),
    step('blitz', '⚡', 'Blitzmerker', 'In einer Blitz-Runde 10 Fragen richtig', blitzBest, 10),
    step('test', '📬', 'Abgegeben', 'Einen Test vom Ausbilder abgegeben', tests, 1),
  ];
}
