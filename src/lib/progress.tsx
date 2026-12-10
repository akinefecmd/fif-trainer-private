import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';

export interface QStat {
  r: number; // richtig
  w: number; // falsch
  last: 0 | 1;
  streak: number; // richtige Antworten in Folge
  ts: number;
}

export interface CStat {
  box: number; // Leitner-Fach 0..5
  due: number; // Zeitstempel
}

export interface Session {
  ts: number;
  mode: 'smart' | 'custom' | 'wrong' | 'exam' | 'test' | 'duel';
  n: number;
  r: number;
  secs: number;
  x?: string;
  f?: string;
}

export interface ProgressState {
  q: Record<string, QStat>;
  c: Record<string, CStat>;
  days: Record<string, number>;
  hist: Session[];
  goal: number;
  name: string;
  /** Tägliche Erinnerung, z. B. "18:30"; leer = aus */
  remind?: string;
  /** Prüfungstermin "YYYY-MM-DD"; leer = nicht gesetzt */
  examDate?: string;
  loaded: boolean;
}

const KEY = 'fif-trainer-progress-v1';
const initial: ProgressState = { q: {}, c: {}, days: {}, hist: [], goal: 20, name: '', loaded: false };

const BOX_DAYS = [0, 1, 3, 7, 14, 30];
const DAY = 86400000;

export function dayKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dd}`;
}

type Action =
  | { type: 'load'; state: Partial<ProgressState> }
  | { type: 'answer'; id: string; ok: boolean }
  | { type: 'card'; id: string; known: boolean }
  | { type: 'session'; s: Session }
  | { type: 'goal'; goal: number }
  | { type: 'name'; name: string }
  | { type: 'prefs'; patch: Partial<Pick<ProgressState, 'remind' | 'examDate'>> }
  | { type: 'reset' };

function reducer(s: ProgressState, a: Action): ProgressState {
  switch (a.type) {
    case 'load':
      return { ...s, ...a.state, loaded: true };
    case 'answer': {
      const old = s.q[a.id] ?? { r: 0, w: 0, last: 0, streak: 0, ts: 0 };
      const st: QStat = {
        r: old.r + (a.ok ? 1 : 0),
        w: old.w + (a.ok ? 0 : 1),
        last: a.ok ? 1 : 0,
        streak: a.ok ? old.streak + 1 : 0,
        ts: Date.now(),
      };
      const k = dayKey();
      return { ...s, q: { ...s.q, [a.id]: st }, days: { ...s.days, [k]: (s.days[k] ?? 0) + 1 } };
    }
    case 'card': {
      const old = s.c[a.id] ?? { box: 0, due: 0 };
      const box = a.known ? Math.min(old.box + 1, 5) : 0;
      return { ...s, c: { ...s.c, [a.id]: { box, due: Date.now() + BOX_DAYS[box] * DAY } } };
    }
    case 'session':
      return { ...s, hist: [...s.hist, a.s].slice(-300) };
    case 'goal':
      return { ...s, goal: a.goal };
    case 'name':
      return { ...s, name: a.name };
    case 'prefs':
      return { ...s, ...a.patch };
    case 'reset':
      return { ...initial, loaded: true, goal: s.goal, name: s.name, remind: s.remind, examDate: s.examDate };
  }
}

interface Ctx {
  state: ProgressState;
  answer: (id: string, ok: boolean) => void;
  rateCard: (id: string, known: boolean) => void;
  addSession: (s: Session) => void;
  setGoal: (g: number) => void;
  setName: (n: string) => void;
  setPrefs: (p: Partial<Pick<ProgressState, 'remind' | 'examDate'>>) => void;
  reset: () => void;
}

const ProgressContext = createContext<Ctx | null>(null);

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => dispatch({ type: 'load', state: raw ? JSON.parse(raw) : {} }))
      .catch(() => dispatch({ type: 'load', state: {} }));
  }, []);

  useEffect(() => {
    if (!state.loaded) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const { loaded, ...rest } = state;
      AsyncStorage.setItem(KEY, JSON.stringify(rest)).catch(() => {});
    }, 400);
  }, [state]);

  const answer = useCallback((id: string, ok: boolean) => dispatch({ type: 'answer', id, ok }), []);
  const rateCard = useCallback((id: string, known: boolean) => dispatch({ type: 'card', id, known }), []);
  const addSession = useCallback((s: Session) => dispatch({ type: 'session', s }), []);
  const setGoal = useCallback((goal: number) => dispatch({ type: 'goal', goal }), []);
  const setName = useCallback((name: string) => dispatch({ type: 'name', name }), []);
  const setPrefs = useCallback((patch: Partial<Pick<ProgressState, 'remind' | 'examDate'>>) => dispatch({ type: 'prefs', patch }), []);
  const reset = useCallback(() => dispatch({ type: 'reset' }), []);

  const value = useMemo(
    () => ({ state, answer, rateCard, addSession, setGoal, setName, setPrefs, reset }),
    [state, answer, rateCard, addSession, setGoal, setName, setPrefs, reset],
  );
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): Ctx {
  const c = useContext(ProgressContext);
  if (!c) throw new Error('useProgress außerhalb von ProgressProvider');
  return c;
}

/** Aufeinanderfolgende Lerntage bis heute (oder gestern, falls heute noch nichts gelernt). */
export function streakDays(days: Record<string, number>): number {
  const d = new Date();
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days[dayKey(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function isMastered(s?: QStat): boolean {
  return !!s && s.streak >= 2;
}
