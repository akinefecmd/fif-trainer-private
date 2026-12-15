import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { changedSince, fingerprint, syncable, type SyncState } from '../../shared/progress-sync.cjs';
import { QUESTIONS } from '../data';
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
  /** Nach einem Einmal-Passwort: erst eigenes Passwort setzen, vorher sperrt der Server alles andere. */
  mustChangePassword?: boolean;
}

/** Fehler vom Server mit HTTP-Status und optionalem Code (z. B. PASSWORT_AENDERN). */
export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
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

/**
 * Kaltstart-Anzeige: Der kostenlose Server schläft nach ~15 min ohne Nutzung ein
 * und braucht dann bis zu einer Minute zum Aufwachen. Dauert eine Anfrage länger
 * als ein paar Sekunden, zeigt die App "Server wacht auf …" statt eines Fehlers.
 */
let pendingSlow = 0;
const wakeListeners = new Set<(waking: boolean) => void>();
function setSlow(delta: number) {
  const before = pendingSlow > 0;
  pendingSlow = Math.max(0, pendingSlow + delta);
  const after = pendingSlow > 0;
  if (before !== after) wakeListeners.forEach((l) => l(after));
}

/** true, solange eine Server-Anfrage auffällig lange dauert (Server wacht vermutlich auf). */
export function useServerWaking(): boolean {
  const [waking, setWaking] = useState(pendingSlow > 0);
  useEffect(() => {
    wakeListeners.add(setWaking);
    return () => {
      wakeListeners.delete(setWaking);
    };
  }, []);
  return waking;
}

const SLOW_AFTER_MS = 5000;
const TIMEOUT_MS = 75_000;

export async function call<T>(server: string, path: string, opts: { method?: string; token?: string; body?: unknown } = {}): Promise<T> {
  const method = opts.method ?? (opts.body ? 'POST' : 'GET');
  // GET-Anfragen dürfen nach einem Netzwerkfehler einmal wiederholt werden (z. B. während der Server neu startet).
  const attempts = method === 'GET' ? 2 : 1;
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await callOnce<T>(server, path, method, opts);
    } catch (e) {
      lastErr = e;
      if (!(e instanceof NetError) || i === attempts - 1) break;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  if (lastErr instanceof NetError) {
    throw new Error(
      lastErr.timeout
        ? 'Der Server antwortet gerade nicht. Bitte in einer Minute nochmal versuchen.'
        : 'Server nicht erreichbar. Internetverbindung prüfen und gleich nochmal versuchen.',
    );
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

class NetError extends Error {
  constructor(public timeout: boolean) {
    super(timeout ? 'timeout' : 'network');
  }
}

async function callOnce<T>(server: string, path: string, method: string, opts: { token?: string; body?: unknown }): Promise<T> {
  const ctl = new AbortController();
  let slow = false;
  const slowTimer = setTimeout(() => {
    slow = true;
    setSlow(1);
  }, SLOW_AFTER_MS);
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(server + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: ctl.signal,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e);
    throw new NetError(/abort/i.test(msg));
  } finally {
    clearTimeout(slowTimer);
    clearTimeout(timer);
    if (slow) setSlow(-1);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Render liefert beim Aufwachen/Neustart manchmal kurz 502/503 ohne JSON.
    if ((res.status === 502 || res.status === 503) && !data.error) throw new NetError(false);
    if (res.status === 401) throw new ApiError('Deine Anmeldung ist abgelaufen. Bitte unter „Rangliste“ abmelden und neu anmelden.', 401, 'SITZUNG');
    throw new ApiError(data.error ?? `Fehler ${res.status} – bitte später nochmal versuchen.`, res.status, data.code);
  }
  return data as T;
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
  /** Nach erfolgreicher Passwortänderung (Einmal-Passwort erledigt) */
  passwordChanged: () => void;
}

const AccountContext = createContext<Ctx | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const { state, mergeRemote } = useProgress();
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

  const syncing = useRef(false);
  // Sparsamer Abgleich: Beim ersten Mal je App-Start alles, danach nur Änderungen seit dem letzten Upload.
  // known = Server-Stand, den diese App komplett kennt; dann schickt der Server nur bei fremden Änderungen Daten.
  const syncMeta = useRef<{ key: string; pushed: number; known: number | null }>({ key: '', pushed: 0, known: null });
  const syncNow = useCallback(async () => {
    if (!account || account.mustChangePassword || !stateRef.current.loaded || syncing.current) return;
    syncing.current = true;
    try {
      // 1) Lernfortschritt sichern und mit anderen Geräten abgleichen.
      //    Der Server führt zusammen statt zu überschreiben – offline Gelerntes geht nicht verloren.
      const key = `${account.server}|${account.id}`;
      if (syncMeta.current.key !== key) syncMeta.current = { key, pushed: 0, known: null };
      const snapshotAt = Date.now();
      const local = syncable(stateRef.current as Partial<SyncState>);
      const delta = changedSince(local, syncMeta.current.pushed);
      const r = await call<{ state?: SyncState; updated: number; upToDate?: boolean }>(account.server, '/api/progress', {
        token: account.token,
        body: { state: delta, known: syncMeta.current.known },
      });
      syncMeta.current = { key, pushed: snapshotAt - 1, known: r.updated };
      if (r.state && fingerprint(r.state) !== fingerprint(local)) mergeRemote(r.state);
      // 2) Kennzahlen für Rangliste/Dashboard – nur mit geladenem Fragenkatalog, sonst stünde dort 0 %.
      if (account.role === 'azubi' && QUESTIONS.length) {
        await call(account.server, '/api/sync', { token: account.token, body: { stats: syncPayload(stateRef.current) } });
      }
      setLastSync(Date.now());
      setSyncError(null);
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : String(e));
    } finally {
      syncing.current = false;
    }
  }, [account, mergeRemote]);

  // Nach dem Lernen (Fortschritt geändert) gebündelt synchronisieren
  useEffect(() => {
    if (!account || !state.loaded) return;
    const t = setTimeout(syncNow, 4000);
    return () => clearTimeout(t);
  }, [state.q, state.c, state.hist, state.days, state.prefsTs, state.resetTs, account, state.loaded, syncNow]);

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
      else if (account) {
        // Vorher noch einmal sichern, dann nur diese Sitzung beenden (andere Geräte bleiben angemeldet).
        await syncNow().catch(() => {});
        await call(account.server, '/api/logout', { token: account.token, method: 'POST' }).catch(() => {});
      }
      persist(null);
    },
    [account, persist, syncNow],
  );

  const passwordChanged = useCallback(() => {
    if (account) persist({ ...account, mustChangePassword: false });
  }, [account, persist]);

  const value = useMemo(
    () => ({ account, loaded, lastSync, syncError, join, login, update, logout, syncNow, passwordChanged }),
    [account, loaded, lastSync, syncError, join, login, update, logout, syncNow, passwordChanged],
  );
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
