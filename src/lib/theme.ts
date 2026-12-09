import { useColorScheme } from 'react-native';
import type { Fach } from '../data';

const brand = {
  primary: '#0B5E4F',
  primary2: '#13896F',
  accent: '#F2A900',
  success: '#16A34A',
  error: '#E5484D',
};

export const light = {
  ...brand,
  dark: false,
  bg: '#F3F5F2',
  card: '#FFFFFF',
  cardAlt: '#EEF2EF',
  border: '#E3E8E4',
  text: '#10201C',
  muted: '#63736E',
  primarySoft: '#DDF0EA',
  successSoft: '#DCFCE7',
  errorSoft: '#FDE4E4',
  accentSoft: '#FFF2CC',
  heroGradient: ['#0B5E4F', '#13896F'] as readonly [string, string],
  shadow: 'rgba(16,32,28,0.08)',
};

export const dark: typeof light = {
  ...brand,
  dark: true,
  bg: '#0B1311',
  card: '#14201D',
  cardAlt: '#1B2A26',
  border: '#22332E',
  text: '#E9F1EE',
  muted: '#8FA39D',
  primarySoft: '#173A31',
  successSoft: '#123522',
  errorSoft: '#3A1719',
  accentSoft: '#3A2E0A',
  heroGradient: ['#0A4A3F', '#11735E'] as const,
  shadow: 'rgba(0,0,0,0.4)',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const FACH: Record<Fach, { name: string; short: string; color: string; icon: string }> = {
  PuB: { name: 'Personenverkehr & Beförderungsleistungen', short: 'Personenverkehr', color: '#0E9F7E', icon: 'people' },
  PuD: { name: 'Planung & Disposition des Fahrbetriebes', short: 'Planung & Disposition', color: '#2F6FED', icon: 'git-network' },
  WiSo: { name: 'Wirtschafts- & Sozialkunde', short: 'WiSo', color: '#E89B0C', icon: 'briefcase' },
};

/**
 * lj = Ausbildungsjahr, in dem das Thema laut Ausbildungsrahmenplan hauptsächlich dran ist
 * (Orientierung – bei Bedarf hier anpassen, die App übernimmt es überall).
 */
export const THEMEN: Record<string, { name: string; icon: string; lj: 1 | 2 | 3 }> = {
  S: { name: 'Kundenservice & Kommunikation', icon: '💬', lj: 1 },
  U: { name: 'Sicherheit, Unfall & Gesundheit', icon: '🚑', lj: 1 },
  A: { name: 'Arbeits- & Ausbildungsrecht', icon: '📄', lj: 1 },
  B: { name: 'Technik Bus', icon: '🚌', lj: 1 },
  N: { name: 'Technik Bahn', icon: '🚊', lj: 1 },
  R: { name: 'Recht & Vorschriften', icon: '⚖️', lj: 2 },
  T: { name: 'Tarif & Vertrieb', icon: '🎫', lj: 2 },
  Z: { name: 'Lenk-, Ruhe- & Arbeitszeiten', icon: '⏱️', lj: 2 },
  V: { name: 'Sozialversicherung & Steuern', icon: '🏛️', lj: 2 },
  L: { name: 'Betrieb & Leitstelle', icon: '📡', lj: 2 },
  F: { name: 'Fahrplan, Umlauf & Dienstplan', icon: '🗓️', lj: 3 },
  K: { name: 'Rechnen & Kalkulation', icon: '🧮', lj: 3 },
  W: { name: 'Wirtschaft & Verträge', icon: '💶', lj: 3 },
};

export const LEHRJAHRE = [1, 2, 3] as const;

export function examLabel(x: string): string {
  if (x === 'EIGEN') return 'Eigene Frage';
  if (x === 'TEST') return 'Test';
  if (x === 'MIX') return 'Zufallsprüfung';
  const y = Number(x.slice(1));
  return x[0] === 'S' ? `Sommer ${y}` : `Winter ${y}/${String(y + 1).slice(2)}`;
}

/** IHK-Notenschlüssel (100-Punkte-Schlüssel) */
export function ihkNote(p: number): { note: number; label: string } {
  if (p >= 92) return { note: 1, label: 'sehr gut' };
  if (p >= 81) return { note: 2, label: 'gut' };
  if (p >= 67) return { note: 3, label: 'befriedigend' };
  if (p >= 50) return { note: 4, label: 'ausreichend' };
  if (p >= 30) return { note: 5, label: 'mangelhaft' };
  return { note: 6, label: 'ungenügend' };
}
