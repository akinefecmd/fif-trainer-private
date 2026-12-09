import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { useRemote, type Target } from './remote';

export interface News {
  id: string;
  ts: number;
  by: string;
  title: string;
  text: string;
  important: boolean;
  target?: Target;
}

const SEEN = 'fif-trainer-news-seen';

/** Nachrichten + „ungelesen“ (gemerkt wird der Zeitpunkt der zuletzt gesehenen Nachricht). */
export function useNews() {
  const { data, error, reload } = useRemote<{ news: News[] }>('/api/news');
  const [seen, setSeen] = useState<number>(0);
  useEffect(() => {
    AsyncStorage.getItem(SEEN).then((v) => setSeen(Number(v) || 0)).catch(() => {});
  }, []);
  const news = data?.news ?? null;
  const unread = (news ?? []).filter((n) => n.ts > seen);
  const markSeen = useCallback(() => {
    const top = Math.max(0, ...(news ?? []).map((n) => n.ts));
    if (top > seen) {
      setSeen(top);
      AsyncStorage.setItem(SEEN, String(top)).catch(() => {});
    }
  }, [news, seen]);
  return { news, unread, error, reload, markSeen, seen };
}
