import { useCallback, useEffect, useState } from 'react';
import { correctOf, isMulti, type Question } from '../data';
import { useAccount } from './account';
import { THEMEN, examLabel } from './theme';

export interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}

export interface CoachStatus {
  enabled: boolean;
  left: number;
  limit: number;
}

/** Ob der KI-Coach auf dem Server eingerichtet ist und wie viele Nachrichten heute noch gehen. */
export function useCoachStatus() {
  const { account } = useAccount();
  const [status, setStatus] = useState<CoachStatus | null>(null);
  const reload = useCallback(async () => {
    if (!account) return setStatus(null);
    try {
      const r = await fetch(account.server + '/api/coach', { headers: { Authorization: `Bearer ${account.token}` } });
      if (r.ok) setStatus(await r.json());
      else setStatus(null);
    } catch {
      setStatus(null);
    }
  }, [account]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { status, setStatus, reload };
}

/** Schickt den Verlauf an den Server und liefert die Antwort des Coaches (wartet bis 90 s). */
export async function askCoach(server: string, token: string, messages: ChatMsg[], context?: string): Promise<{ reply: string; left?: number }> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 90_000);
  try {
    const res = await fetch(server + '/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ messages, context }),
      signal: ctl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? `Fehler ${res.status}`);
    return data;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/abort/i.test(msg)) throw new Error('Das hat zu lange gedauert. Bitte nochmal versuchen.');
    if (/network|fetch|Failed/i.test(msg)) throw new Error('Server nicht erreichbar. Internet prüfen.');
    throw e instanceof Error ? e : new Error(msg);
  } finally {
    clearTimeout(timer);
  }
}

/** Beschreibt eine Prüfungsfrage als Text, damit der Coach weiß, worum es geht. */
export function questionContext(q: Question): string {
  const L = 'ABCDEF';
  return [
    `Thema: ${THEMEN[q.t]?.name ?? q.t} (${examLabel(q.x)}, Nr. ${q.n})`,
    `Frage: ${q.q}`,
    ...q.o.map((o, i) => `${L[i]}) ${o}`),
    `Richtige Antwort${isMulti(q) ? 'en' : ''}: ${correctOf(q).map((i) => L[i]).join(', ')}`,
    q.e ? `Erklärung in der App: ${q.e}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
