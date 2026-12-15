import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { merge, syncable, type SyncState } from '../../shared/progress-sync.cjs';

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
  ts?: number; // zuletzt bewertet (für den Abgleich zwischen Geräten)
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
  /** Zeitlimit für Prüfungen: "off", "auto" (1,5 min je Frage) oder Minuten, z. B. "90" */
  examTime?: string;
  /** Prüfungen: "zufall" (Standard) oder "original" (Reihenfolge wie im Prüfungsbogen) */
  examOrder?: string;
  /** Zeitpunkt der letzten Änderung an Einstellungen (Ziel, Name, Erinnerung, …) – für den Abgleich */
  prefsTs?: number;
  /** Zeitpunkt von "Alles zurücksetzen" – gilt auf allen Geräten */
  resetTs?: number;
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
  | { type: 'prefs'; patch: Partial<Pick<ProgressState, 'remind' | 'examDate' | 'examTime' | 'examOrder'>> }
  | { type: 'merge'; remote: SyncState }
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
      const now = Date.now();
      return { ...s, c: { ...s.c, [a.id]: { box, due: now + BOX_DAYS[box] * DAY, ts: now } } };
    }
    case 'session':
      return { ...s, hist: [...s.hist, a.s].slice(-300) };
    case 'goal':
      return { ...s, goal: a.goal, prefsTs: Date.now() };
    case 'name':
      return { ...s, name: a.name, prefsTs: Date.now() };
    case 'prefs':
      return { ...s, ...a.patch, prefsTs: Date.now() };
    case 'merge': {
      // Stand vom Server mit dem lokalen zusammenführen (nichts geht verloren, siehe shared/progress-sync.cjs)
      const m = merge(syncable(s as Partial<SyncState>), a.remote);
      return { ...s, ...m, goal: m.goal ?? s.goal, name: m.name ?? s.name, hist: m.hist as Session[], q: m.q as Record<string, QStat> };
    }
    case 'reset':
      return { ...initial, loaded: true, goal: s.goal, name: s.name, remind: s.remind, examDate: s.examDate, examTime: s.examTime, examOrder: s.examOrder, prefsTs: s.prefsTs, resetTs: Date.now() };
  }
}

interface Ctx {
  state: ProgressState;
  answer: (id: string, ok: boolean) => void;
  rateCard: (id: string, known: boolean) => void;
  addSession: (s: Session) => void;
  setGoal: (g: number) => void;
  setName: (n: string) => void;
  setPrefs: (p: Partial<Pick<ProgressState, 'remind' | 'examDate' | 'examTime' | 'examOrder'>>) => void;
  mergeRemote: (remote: SyncState) => void;
  reset: () => void;
}

const ProgressContext = createContext<Ctx | null>(null);

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        try {
          dispatch({ type: 'load', state: raw ? JSON.parse(raw) : {} });
        } catch {
          // Beschädigter Speicher: Rohdaten sichern, statt sie gleich mit einem leeren Stand zu überschreiben.
          AsyncStorage.setItem(`${KEY}-defekt-${Date.now()}`, raw ?? '').catch(() => {});
          dispatch({ type: 'load', state: {} });
        }
      })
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
  const setPrefs = useCallback((patch: Partial<Pick<ProgressState, 'remind' | 'examDate' | 'examTime' | 'examOrder'>>) => dispatch({ type: 'prefs', patch }), []);
  const mergeRemote = useCallback((remote: SyncState) => dispatch({ type: 'merge', remote }), []);
  const reset = useCallback(() => dispatch({ type: 'reset' }), []);

  const value = useMemo(
    () => ({ state, answer, rateCard, addSession, setGoal, setName, setPrefs, mergeRemote, reset }),
    [state, answer, rateCard, addSession, setGoal, setName, setPrefs, mergeRemote, reset],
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
