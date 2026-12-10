import { useColorScheme } from 'react-native';
import type { Fach } from '../data';

const brand = {
  primary: '#1F3562',
  primary2: '#1488CA',
  accent: '#FF6900',
  success: '#1488CA',
  error: '#E5484D',
};

export const light = {
  ...brand,
  dark: false,
  bg: '#F3F5F8',
  card: '#FFFFFF',
  cardAlt: '#EDF1F6',
  border: '#DFE5EE',
  text: '#13213D',
  muted: '#66758C',
  primarySoft: '#DFEAF4',
  successSoft: '#DCFCE7',
  errorSoft: '#FDE4E4',
  accentSoft: '#FFE9DA',
  heroGradient: ['#1F3562', '#1488CA'] as readonly [string, string],
  shadow: 'rgba(16,32,28,0.08)',
};

export const dark: typeof light = {
  ...brand,
  dark: true,
  bg: '#0B1324',
  card: '#14233D',
  cardAlt: '#1A2D4D',
  border: '#263C62',
  text: '#EDF3FA',
  muted: '#9DAFC7',
  primarySoft: '#18365D',
  successSoft: '#123522',
  errorSoft: '#3A1719',
  accentSoft: '#4A2A17',
  heroGradient: ['#1F3562', '#1488CA'] as const,
  shadow: 'rgba(0,0,0,0.4)',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const FACH: Record<Fach, { name: string; short: string; color: string; icon: string }> = {
  PuB: { name: 'Personenverkehr & Beförderungsleistungen', short: 'Personenverkehr', color: '#1F3562', icon: 'people' },
  PuD: { name: 'Planung & Disposition des Fahrbetriebes', short: 'Planung & Disposition', color: '#1488CA', icon: 'git-network' },
  WiSo: { name: 'Wirtschafts- & Sozialkunde', short: 'WiSo', color: '#FF6900', icon: 'briefcase' },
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
  if (x === 'DUELL') return 'Duell';
  if (x === 'MIX') return 'Zufallsprüfung';
  if (x === 'BLITZ') return 'Blitz-Runde';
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
