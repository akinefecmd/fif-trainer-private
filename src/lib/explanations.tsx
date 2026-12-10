import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import type { Question } from '../data';
import { call, useAccount } from './account';

export interface TrainerExplanation {
  e: string;
  by: string;
  ts: number;
}

export interface Explanation {
  text: string;
  /** ausbilder = vom eigenen Ausbilder, ki = automatisch erstellt, basis = mitgeliefert */
  source: 'ausbilder' | 'ki' | 'basis';
  by?: string;
}

const KEY = 'fif-trainer-explanations-v1';

interface Ctx {
  map: Record<string, TrainerExplanation>;
  reload: () => Promise<void>;
  save: (id: string, e: string) => Promise<void>;
}
const C = createContext<Ctx>({ map: {}, reload: async () => {}, save: async () => {} });

/** Hält die Erklärungen der Ausbilder aktuell – auch offline (zwischengespeichert). */
export function ExplanationsProvider({ children }: { children: React.ReactNode }) {
  const { account } = useAccount();
  const [map, setMap] = useState<Record<string, TrainerExplanation>>({});

  const apply = useCallback((m: Record<string, TrainerExplanation>) => {
    setMap(m);
    AsyncStorage.setItem(KEY, JSON.stringify(m)).catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => raw && setMap(JSON.parse(raw)))
      .catch(() => {});
  }, []);

  const reload = useCallback(async () => {
    if (!account) return;
    try {
      const r = await call<{ explanations: Record<string, TrainerExplanation> }>(account.server, '/api/explanations', { token: account.token });
      apply(r.explanations ?? {});
    } catch {
      /* offline – Zwischenspeicher bleibt */
    }
  }, [account, apply]);

  useEffect(() => {
    reload();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && reload());
    return () => sub.remove();
  }, [reload]);

  const save = useCallback(
    async (id: string, e: string) => {
      if (!account) throw new Error('Nicht angemeldet.');
      const r = await call<{ explanation: TrainerExplanation | null }>(account.server, '/api/explanations', { token: account.token, body: { id, e } });
      setMap((m) => {
        const next = { ...m };
        if (r.explanation) next[id] = r.explanation;
        else delete next[id];
        AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [account],
  );

  const value = useMemo(() => ({ map, reload, save }), [map, reload, save]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export const useExplanations = () => useContext(C);

/** Beste verfügbare Erklärung: Ausbilder vor mitgelieferter Erklärung. */
export function explanationFor(q: Question, map: Record<string, TrainerExplanation>): Explanation | null {
  const own = map[q.id];
  if (own) return { text: own.e, source: 'ausbilder', by: own.by };
  if (q.e) return { text: q.e, source: q.k ? 'ki' : 'basis' };
  return null;
}
