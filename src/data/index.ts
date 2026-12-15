import content from './content.json';

export type Fach = 'PuB' | 'PuD' | 'WiSo';

export interface Question {
  id: string;
  f: Fach;
  n: number;
  q: string;
  o: string[];
  /**
   * Index der richtigen Antwort (0-basiert). Eine Liste bei Mehrfachauswahl –
   * kommt nur bei eigenen Fragen der Ausbilder vor; IHK-Fragen haben genau eine richtige Antwort.
   */
  a: number | number[];
  t: string;
  x: string;
  e?: string;
  /** 1 = Erklärung automatisch (KI) erstellt */
  k?: number;
}

/** Richtige Antwort(en) als Liste. */
export function correctOf(q: Question): number[] {
  return Array.isArray(q.a) ? q.a : [q.a];
}
/** true, wenn mehrere Antworten angekreuzt werden müssen. */
export function isMulti(q: Question): boolean {
  return Array.isArray(q.a) && q.a.length > 1;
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

export interface Catalog {
  version?: string;
  exams: string[];
  questions: Question[];
  cards: Card[];
}

// Fragenkatalog.
// Im App-Paket steckt nur, was in content/freigaben.json als "oeffentlich" freigegeben ist (derzeit nichts).
// Interne Inhalte (Nutzungsrechte ungeklärt) lädt die App nach der Anmeldung vom Gruppenserver
// und hält sie offline vor (src/lib/catalog.tsx). Die Arrays werden dabei an Ort und Stelle ersetzt,
// damit alle bestehenden Importe (QUESTIONS, CARDS, …) weiter funktionieren.
const BUNDLED = content as unknown as Catalog;

export const QUESTIONS: Question[] = [];
export const CARDS: Card[] = [];
export const EXAMS: string[] = [];
export const FAECHER: Fach[] = ['PuB', 'PuD', 'WiSo'];
export const QUESTION_BY_ID: Record<string, Question> = {};

/** Eigene Fragen der Ausbilder (vom Server). Zählen nicht zur IHK-Prüfungsreife. */
export const EXTRA: Question[] = [];

/** Ersetzt den Katalog. Öffentliche Inhalte aus dem App-Paket bleiben immer dabei. */
export function setCatalog(c: Catalog | null) {
  const qs = new Map<string, Question>();
  const cs = new Map<string, Card>();
  for (const q of [...BUNDLED.questions, ...(c?.questions ?? [])]) qs.set(q.id, q);
  for (const k of [...BUNDLED.cards, ...(c?.cards ?? [])]) cs.set(k.id, k);
  const exams = Array.from(new Set([...(c?.exams ?? []), ...BUNDLED.exams]));
  QUESTIONS.splice(0, QUESTIONS.length, ...qs.values());
  CARDS.splice(0, CARDS.length, ...cs.values());
  EXAMS.splice(0, EXAMS.length, ...exams);
  for (const k of Object.keys(QUESTION_BY_ID)) delete QUESTION_BY_ID[k];
  for (const q of QUESTIONS) QUESTION_BY_ID[q.id] = q;
  for (const q of EXTRA) QUESTION_BY_ID[q.id] = q;
}
setCatalog(null);

/** Anzahl der Fragen, die nur über den Gruppenserver kommen (nicht im App-Paket). */
export const BUNDLED_COUNT = BUNDLED.questions.length;

export function setExtraQuestions(qs: Question[]) {
  for (const q of EXTRA) delete QUESTION_BY_ID[q.id];
  EXTRA.splice(0, EXTRA.length, ...qs);
  for (const q of qs) QUESTION_BY_ID[q.id] = q;
}
