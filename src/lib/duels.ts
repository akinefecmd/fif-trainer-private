import { QUESTIONS } from '../data';
import { shuffle } from './select';
import { useRemote } from './remote';

export interface DuelResult {
  ts: number;
  r: number;
  n: number;
  secs: number;
}

export interface Duel {
  id: string;
  qids: string[];
  created: number;
  challenger: boolean;
  opponent: { id: string; name: string };
  mine: DuelResult | null;
  /** erst sichtbar, wenn beide gespielt haben */
  theirs: DuelResult | null;
  theirsDone: boolean;
}

export interface Opponent {
  id: string;
  name: string;
  lehrjahr: number;
}

export function useDuels(enabled: boolean) {
  return useRemote<{ duels: Duel[]; opponents: Opponent[] }>(enabled ? '/api/duels' : null);
}

/** 10 zufällige Fragen, gemischt aus allen Fächern. */
export function duelQuestions(): string[] {
  return shuffle(QUESTIONS).slice(0, 10).map((q) => q.id);
}

/** Wer hat gewonnen? Mehr richtige gewinnt, bei Gleichstand die schnellere Zeit. */
export function duelOutcome(d: Duel): 'win' | 'loss' | 'draw' | null {
  if (!d.mine || !d.theirs) return null;
  if (d.mine.r !== d.theirs.r) return d.mine.r > d.theirs.r ? 'win' : 'loss';
  if (d.mine.secs !== d.theirs.secs) return d.mine.secs < d.theirs.secs ? 'win' : 'loss';
  return 'draw';
}
