import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { dayKey, streakDays, useProgress } from './progress';
import { daysUntil } from './studyplan';

/**
 * Tägliche Lern-Erinnerung (nur Android/iOS, lokal auf dem Gerät).
 * Statt einer starren täglichen Benachrichtigung planen wir die nächsten 14 Tage einzeln (bei jedem App-Start neu):
 * Ist das Tagesziel heute schon erreicht, fällt die heutige Erinnerung weg.
 */
const CHANNEL = 'lernen';
const DAYS_AHEAD = 14;

export const remindersSupported = Platform.OS === 'android' || Platform.OS === 'ios';

if (remindersSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

/** Fragt die Berechtigung an. true = erlaubt. */
export async function enableReminders(): Promise<boolean> {
  if (!remindersSupported) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Lern-Erinnerung', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const req = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } });
  return req.granted;
}

function parseTime(v?: string): { h: number; m: number } | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v ?? '');
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? { h, m: min } : null;
}

async function reschedule(time: { h: number; m: number } | null, goal: number, doneToday: boolean, streak: number, examDays: number | null) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!time) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  const now = Date.now();
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    d.setHours(time.h, time.m, 0, 0);
    if (d.getTime() <= now || (i === 0 && doneToday)) continue;
    // Ab morgen ist die Serie nur noch sicher, wenn heute gelernt wurde – sonst vorsichtig formulieren.
    const left = examDays !== null ? examDays - i : null;
    const body =
      left !== null && left > 0 && left <= 30
        ? `Noch ${left} Tage bis zur Prüfung. ${goal} Fragen heute bringen dich weiter! 💪`
        : streak > 1 && i === 0
          ? `🔥 ${streak} Tage Serie – nicht abreißen lassen! Dein Ziel: ${goal} Fragen.`
          : `Dein Tagesziel wartet: ${goal} Fragen. Schon 5 Minuten helfen! 📚`;
    await Notifications.scheduleNotificationAsync({
      content: { title: 'FiF Trainer', body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: d, channelId: CHANNEL },
    });
  }
}

/** Hält die geplanten Erinnerungen aktuell. Einmal im Root-Layout einbinden. */
export function ReminderSync() {
  const { state } = useProgress();
  const time = state.loaded ? parseTime(state.remind) : null;
  const doneToday = (state.days[dayKey()] ?? 0) >= state.goal;
  const streak = streakDays(state.days);
  const examDays = daysUntil(state.examDate);
  const key = `${time?.h}:${time?.m}|${state.goal}|${doneToday}|${streak}|${examDays}|${dayKey()}`;
  useEffect(() => {
    if (!remindersSupported || !state.loaded) return;
    reschedule(time, state.goal, doneToday, streak, examDays).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, state.loaded]);
  return null;
}
