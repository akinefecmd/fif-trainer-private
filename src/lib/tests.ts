import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { call, useAccount } from './account';

export interface TestResult {
  ts: number;
  r: number;
  n: number;
  secs: number;
  wrong?: string[];
}

export interface TestInfo {
  id: string;
  title: string;
  qids: string[];
  created: number;
  by: string;
  due: number | null;
  note: string;
  meta: { f: string; t: string; lj: number };
  /** nur für Azubis */
  result?: TestResult | null;
  /** nur für Ausbilder */
  target?: { lehrjahr: number; ids: string[] };
  assignees?: { id: string; name: string; lehrjahr: number; result: TestResult | null }[];
}

/** Lädt die Tests (für Azubis: die eigenen, für Ausbilder: alle) bei jedem Öffnen des Bildschirms neu. */
export function useTests() {
  const { account } = useAccount();
  const [tests, setTests] = useState<TestInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!account) return;
    try {
      const r = await call<{ tests: TestInfo[] }>(account.server, '/api/tests', { token: account.token });
      setTests(r.tests);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [account]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { tests, error, reload };
}

export function dueLabel(due: number | null, now = Date.now()): { text: string; late: boolean } | null {
  if (!due) return null;
  const days = Math.ceil((due - now) / 86400000);
  if (days < 0) return { text: `überfällig seit ${-days} ${days === -1 ? 'Tag' : 'Tagen'}`, late: true };
  if (days === 0) return { text: 'heute fällig', late: true };
  if (days === 1) return { text: 'bis morgen', late: false };
  return { text: `noch ${days} Tage`, late: false };
}
