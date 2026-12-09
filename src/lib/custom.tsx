import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { setExtraQuestions, type Question } from '../data';
import { call, useAccount } from './account';

export interface CustomQuestion extends Question {
  by: string;
  ts: number;
}

const KEY = 'fif-trainer-custom-questions-v1';
interface Ctx {
  questions: CustomQuestion[];
  reload: () => Promise<void>;
}
const C = createContext<Ctx>({ questions: [], reload: async () => {} });

/** Hält die eigenen Fragen der Ausbilder aktuell – auch offline (zwischengespeichert). */
export function CustomQuestionsProvider({ children }: { children: React.ReactNode }) {
  const { account } = useAccount();
  const [questions, setQuestions] = useState<CustomQuestion[]>([]);

  const apply = useCallback((qs: CustomQuestion[]) => {
    setExtraQuestions(qs);
    setQuestions(qs);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => raw && apply(JSON.parse(raw)))
      .catch(() => {});
  }, [apply]);

  const reload = useCallback(async () => {
    if (!account) return;
    try {
      const r = await call<{ questions: CustomQuestion[] }>(account.server, '/api/questions', { token: account.token });
      apply(r.questions);
      AsyncStorage.setItem(KEY, JSON.stringify(r.questions)).catch(() => {});
    } catch {
      /* offline – Zwischenspeicher bleibt */
    }
  }, [account, apply]);

  useEffect(() => {
    reload();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && reload());
    return () => sub.remove();
  }, [reload]);

  const value = useMemo(() => ({ questions, reload }), [questions, reload]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export const useCustomQuestions = () => useContext(C);
