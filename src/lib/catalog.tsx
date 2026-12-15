import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { QUESTIONS, setCatalog, type Catalog } from '../data';
import { ApiError, call, useAccount } from './account';

/**
 * Fragenkatalog vom Gruppenserver.
 *
 * Interne Inhalte (Nutzungsrechte ungeklärt) stecken nicht im App-Paket. Nach der Anmeldung
 * lädt die App sie vom Server und speichert sie auf dem Gerät – so funktioniert Lernen offline.
 * Beim Abmelden wird der Zwischenspeicher gelöscht.
 *
 * Neue Katalogstände (z. B. vom Ausbilder deaktivierte Prüfungen) werden sofort übernommen, wenn bisher
 * nichts geladen war – sonst beim nächsten App-Start, damit eine laufende Prüfung nicht abbricht.
 */
const KEY = 'fif-trainer-catalog-v1';

type Status = 'laden' | 'bereit' | 'leer' | 'fehler';
interface Ctx {
  status: Status;
  count: number;
  error: string | null;
  refresh: () => Promise<void>;
}
const C = createContext<Ctx>({ status: 'leer', count: 0, error: null, refresh: async () => {} });

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const { account, loaded: accountLoaded } = useAccount();
  const [ready, setReady] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [status, setStatus] = useState<Status>('laden');
  const [error, setError] = useState<string | null>(null);
  const version = useRef<string | undefined>(undefined);

  const apply = useCallback((c: Catalog | null) => {
    const before = QUESTIONS.length;
    setCatalog(c);
    version.current = c?.version;
    // Bildschirme neu aufbauen, wenn sich die Menge grundlegend ändert (leer ↔ gefüllt).
    if ((before === 0) !== (QUESTIONS.length === 0)) setGeneration((g) => g + 1);
    setStatus(QUESTIONS.length ? 'bereit' : 'leer');
  }, []);

  // 1) Zwischengespeicherten Katalog laden (offline)
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) apply(JSON.parse(raw));
        else setStatus(QUESTIONS.length ? 'bereit' : 'leer');
      })
      .catch(() => setStatus(QUESTIONS.length ? 'bereit' : 'leer'))
      .finally(() => setReady(true));
  }, [apply]);

  // 2) Beim Abmelden: interne Inhalte vom Gerät entfernen
  useEffect(() => {
    if (!ready || !accountLoaded || account) return;
    if (version.current) {
      AsyncStorage.removeItem(KEY).catch(() => {});
      apply(null);
    }
  }, [account, accountLoaded, ready, apply]);

  // 3) Vom Server aktualisieren
  const refresh = useCallback(async () => {
    if (!account || account.mustChangePassword) return;
    try {
      const have = version.current ? `?have=${encodeURIComponent(version.current)}` : '';
      const r = await call<Catalog & { unchanged?: boolean }>(account.server, `/api/catalog${have}`, { token: account.token });
      setError(null);
      if (r.unchanged) return;
      await AsyncStorage.setItem(KEY, JSON.stringify(r)).catch(() => {});
      if (!QUESTIONS.length || !version.current) apply(r);
      // sonst: gilt ab dem nächsten Start (laufende Prüfung nicht stören)
    } catch (e) {
      // 403 = deaktiviert oder Passwort muss geändert werden: interne Inhalte nicht weiter anzeigen
      if (e instanceof ApiError && e.status === 403 && e.code !== 'PASSWORT_AENDERN') {
        await AsyncStorage.removeItem(KEY).catch(() => {});
        apply(null);
      }
      setError(e instanceof Error ? e.message : String(e));
      if (!QUESTIONS.length) setStatus('fehler');
    }
  }, [account, apply]);

  useEffect(() => {
    if (!ready) return;
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [ready, refresh]);

  const value = useMemo(() => ({ status, count: QUESTIONS.length, error, refresh }), [status, error, refresh, generation]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ready) return <View style={{ flex: 1 }} />;
  return (
    <C.Provider value={value}>
      <React.Fragment key={generation}>{children}</React.Fragment>
    </C.Provider>
  );
}

export const useCatalog = () => useContext(C);
