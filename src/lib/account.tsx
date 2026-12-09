import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useProgress } from './progress';
import { syncPayload } from './readiness';

export interface Account {
  server: string;
  token: string;
  id: string;
  name: string;
  role: 'azubi' | 'ausbilder';
  lehrjahr: number;
  showName: boolean;
  profilePicture?: string;
  groupName: string;
}

const KEY = 'fif-trainer-account-v1';

/** Voreinstellung: EXPO_PUBLIC_API_URL, im Browser der eigene Server, sonst leer. */
export function defaultServer(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) return env;
  if (Platform.OS === 'web' && typeof location !== 'undefined') {
    return location.port === '8081' ? `${location.protocol}//${location.hostname}:8787` : location.origin;
  }
  return '';
}

export function normServer(s: string): string {
  let v = s.trim().replace(/\/+$/, '');
  if (v && !/^https?:\/\//.test(v)) v = 'http://' + v;
  if (v && !/:\d+$/.test(v) && v.startsWith('http://') && !v.includes('/', 7)) v += ':8787';
  return v;
}

export async function call<T>(server: string, path: string, opts: { method?: string; token?: string; body?: unknown } = {}): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetch(server + path, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: { 'Content-Type': 'application/json', ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: ctl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? `Fehler ${res.status}`);
    return data as T;
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/abort|network|fetch|Failed/i.test(msg)) throw new Error('Server nicht erreichbar. Adresse prüfen und gleiches WLAN nutzen.');
    throw e instanceof Error ? e : new Error(msg);
  } finally {
    clearTimeout(timer);
  }
}

interface Ctx {
  account: Account | null;
  loaded: boolean;
  lastSync: number | null;
  syncError: string | null;
  join: (p: { server: string; name: string; groupCode: string; azubiPassword?: string; personalPassword?: string; testPassword?: string; trainerPassword?: string; trainerCode?: string; lehrjahr: number; showName: boolean }) => Promise<void>;
  login: (p: { server: string; name: string; groupCode: string; password: string }) => Promise<void>;
  update: (p: Partial<Pick<Account, 'name' | 'lehrjahr' | 'showName' | 'profilePicture'>>) => Promise<void>;
  logout: (deleteOnServer: boolean) => Promise<void>;
  syncNow: () => Promise<void>;
}

const AccountContext = createContext<Ctx | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const { state } = useProgress();
  const [account, setAccount] = useState<Account | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => setAccount(raw ? JSON.parse(raw) : null))
      .finally(() => setLoaded(true));
  }, []);

  const persist = useCallback((a: Account | null) => {
    setAccount(a);
    if (a) AsyncStorage.setItem(KEY, JSON.stringify(a)).catch(() => {});
    else AsyncStorage.removeItem(KEY).catch(() => {});
  }, []);

  const syncNow = useCallback(async () => {
    if (!account || account.role !== 'azubi' || !stateRef.current.loaded) return;
    try {
      await call(account.server, '/api/sync', { token: account.token, body: { stats: syncPayload(stateRef.current) } });
      setLastSync(Date.now());
      setSyncError(null);
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : String(e));
    }
  }, [account]);

  // Nach dem Lernen (Fortschritt geändert) gebündelt synchronisieren
  useEffect(() => {
    if (!account || !state.loaded) return;
    const t = setTimeout(syncNow, 4000);
    return () => clearTimeout(t);
  }, [state.q, state.hist, account, state.loaded, syncNow]);

  // Beim Öffnen der App synchronisieren
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && syncNow());
    return () => sub.remove();
  }, [syncNow]);

  const join: Ctx['join'] = useCallback(
    async (p) => {
      const server = normServer(p.server);
      const r = await call<{ token: string; user: Omit<Account, 'server' | 'token' | 'groupName'>; groupName: string }>(server, '/api/join', {
        body: { name: p.name, groupCode: p.groupCode, azubiPassword: p.azubiPassword, personalPassword: p.personalPassword, trainerPassword: p.trainerPassword, trainerCode: p.trainerCode, lehrjahr: p.lehrjahr, showName: p.showName },
      });
      persist({ server, token: r.token, groupName: r.groupName, ...r.user });
    },
    [persist],
  );

  const login: Ctx['login'] = useCallback(
    async (p) => {
      const server = normServer(p.server);
      const r = await call<{ token: string; user: Omit<Account, 'server' | 'token' | 'groupName'>; groupName: string }>(server, '/api/login', {
        body: { name: p.name, groupCode: p.groupCode, password: p.password },
      });
      persist({ server, token: r.token, groupName: r.groupName, ...r.user });
    },
    [persist],
  );

  const update: Ctx['update'] = useCallback(
    async (p) => {
      if (!account) return;
      await call(account.server, '/api/me', { token: account.token, body: p });
      persist({ ...account, ...p });
    },
    [account, persist],
  );

  const logout: Ctx['logout'] = useCallback(
    async (deleteOnServer) => {
      if (account && deleteOnServer) await call(account.server, '/api/me', { token: account.token, method: 'DELETE' }).catch(() => {});
      persist(null);
    },
    [account, persist],
  );

  const value = useMemo(() => ({ account, loaded, lastSync, syncError, join, login, update, logout, syncNow }), [account, loaded, lastSync, syncError, join, login, update, logout, syncNow]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): Ctx {
  const c = useContext(AccountContext);
  if (!c) throw new Error('useAccount außerhalb von AccountProvider');
  return c;
}

export function agoLabel(ts: number | null | undefined, now = Date.now()): string {
  if (!ts) return 'nie';
  const m = Math.round((now - ts) / 60000);
  if (m < 2) return 'gerade eben';
  if (m < 60) return `vor ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `vor ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'gestern' : `vor ${d} Tagen`;
}
