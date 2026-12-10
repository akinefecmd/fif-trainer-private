import content from './content.json';

export type Fach = 'PuB' | 'PuD' | 'WiSo';

export interface Question {
  id: string;
  f: Fach;
  n: number;
  q: string;
  o: string[];
  /** Index der richtigen Antwort (0-basiert) */
  a: number;
  t: string;
  x: string;
  e?: string;
  /** 1 = Erklärung automatisch (KI) erstellt */
  k?: number;
  /** 1 = Frage hat eine Abbildung aus der Original-Prüfung (siehe images.ts) */
  img?: number;
}

export interface Card {
  id: string;
  f: Fach;
  x: string;
  u: string;
  t: string;
  q: string;
  a: string;
}

export const QUESTIONS = content.questions as Question[];
export const CARDS = content.cards as Card[];
export const EXAMS = content.exams as string[];
export const FAECHER: Fach[] = ['PuB', 'PuD', 'WiSo'];

export const QUESTION_BY_ID: Record<string, Question> = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));

/** Eigene Fragen der Ausbilder (vom Server). Zählen nicht zur IHK-Prüfungsreife. */
export const EXTRA: Question[] = [];

export function setExtraQuestions(qs: Question[]) {
  for (const q of EXTRA) delete QUESTION_BY_ID[q.id];
  EXTRA.splice(0, EXTRA.length, ...qs);
  for (const q of qs) QUESTION_BY_ID[q.id] = q;
}
