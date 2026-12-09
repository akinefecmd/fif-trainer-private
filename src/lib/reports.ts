/** Digitales Berichtsheft (Ausbildungsnachweis) – Hilfsfunktionen */

export type ReportStatus = 'entwurf' | 'eingereicht' | 'abgezeichnet' | 'zurueck';

export interface Report {
  week: string; // ISO-Woche, z. B. 2026-W49
  abteilung: string;
  betrieb: string;
  unterweisung: string;
  schule: string;
  stunden: number;
  status: ReportStatus;
  comment: string;
  updated: number;
  submitted: number | null;
  signedBy: string | null;
  signedTs: number | null;
}

export const STATUS: Record<ReportStatus, { label: string; color: string; icon: 'create-outline' | 'hourglass-outline' | 'checkmark-circle' | 'arrow-undo' }> = {
  entwurf: { label: 'Entwurf', color: '#64748B', icon: 'create-outline' },
  eingereicht: { label: 'Zur Prüfung', color: '#E8780C', icon: 'hourglass-outline' },
  abgezeichnet: { label: 'Abgezeichnet', color: '#13896F', icon: 'checkmark-circle' },
  zurueck: { label: 'Zurückgegeben', color: '#E5484D', icon: 'arrow-undo' },
};

/** ISO-8601-Kalenderwoche */
export function weekKey(d = new Date()): string {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  const w = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}

/** Montag der ISO-Woche */
export function weekStart(key: string): Date {
  const [y, w] = key.split('-W').map(Number);
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const mon = new Date(jan4);
  mon.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() || 7) - 1) + (w - 1) * 7);
  return new Date(mon.getUTCFullYear(), mon.getUTCMonth(), mon.getUTCDate());
}

export function shiftWeek(key: string, by: number): string {
  const d = weekStart(key);
  d.setDate(d.getDate() + by * 7 + 3);
  return weekKey(d);
}

export function weekLabel(key: string): string {
  const s = weekStart(key);
  const e = new Date(s);
  e.setDate(s.getDate() + 4);
  const f = (d: Date) => `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`;
  return `KW ${Number(key.split('-W')[1])} · ${f(s)}–${f(e)}${e.getFullYear()}`;
}
