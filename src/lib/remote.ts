import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { call, useAccount } from './account';

/** Lädt Daten vom Gruppen-Server bei jedem Öffnen des Bildschirms (nur mit Konto). */
export function useRemote<T>(path: string | null) {
  const { account } = useAccount();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!account || !path) return;
    try {
      setData(await call<T>(account.server, path, { token: account.token }));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [account, path]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  return { data, error, reload };
}

/** Schreibender Aufruf mit dem eigenen Konto. */
export function useApi() {
  const { account } = useAccount();
  return useCallback(
    <T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}) => {
      if (!account) return Promise.reject(new Error('Nicht angemeldet.'));
      return call<T>(account.server, path, { ...opts, token: account.token });
    },
    [account],
  );
}

export function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export interface Target {
  lehrjahr: number;
  ids: string[];
}

export function targetLabel(t: Target | undefined, names?: Record<string, string>): string {
  if (!t) return '';
  if (t.ids.length) return t.ids.length === 1 && names?.[t.ids[0]] ? `an ${names[t.ids[0]]}` : `an ${t.ids.length} Azubis`;
  return t.lehrjahr ? `an ${t.lehrjahr}. Lehrjahr` : 'an alle Azubis';
}

export function dateLabel(ts: number): string {
  return new Date(ts).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
