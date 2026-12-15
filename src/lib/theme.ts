import { useColorScheme } from 'react-native';
import type { Fach } from '../data';

// Markenfarben (Navy, Blau, Orange) bleiben erhalten. Für Text und Bedienelemente werden Töne
// verwendet, die den WCAG-2.2-AA-Kontrast erreichen (Text ≥ 4,5:1, Bedienelemente/Grafiken ≥ 3:1).
// Geprüft mit tests/contrast.test.mjs.
const brand = {
  primary: '#1F3562',
  accent: '#FF6900',
  /** Text/Symbole auf kräftigen Flächen (primary2, success, error) */
  onColor: '#FFFFFF',
};

export const light = {
  ...brand,
  primary2: '#0B6CA6',
  success: '#15803D',
  error: '#C4262E',
  link: '#0B6CA6',
  accentText: '#B34700',
  inputBorder: '#7D8BA0',
  dark: false,
  bg: '#F3F5F8',
  card: '#FFFFFF',
  cardAlt: '#EDF1F6',
  border: '#DFE5EE',
  text: '#13213D',
  muted: '#56657D',
  primarySoft: '#DFEAF4',
  successSoft: '#DCFCE7',
  errorSoft: '#FDE4E4',
  accentSoft: '#FFE9DA',
  heroGradient: ['#1F3562', '#0B6CA6'] as readonly [string, string],
  shadow: 'rgba(16,32,28,0.08)',
};

export const dark: typeof light = {
  ...brand,
  primary2: '#4FB3EA',
  success: '#4ADE80',
  error: '#F87171',
  link: '#4FB3EA',
  accentText: '#FF8A3D',
  inputBorder: '#6B83A8',
  onColor: '#0B1324',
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
  heroGradient: ['#1F3562', '#0B6CA6'] as const,
  shadow: 'rgba(0,0,0,0.4)',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const FACH: Record<Fach, { name: string; short: string; color: string; icon: string }> = {
  // Fachfarben: weiße Schrift darauf ≥ 4,5:1 und als Grafik im Dunkelmodus ≥ 3:1 sichtbar.
  PuB: { name: 'Personenverkehr & Beförderungsleistungen', short: 'Personenverkehr', color: '#5074B7', icon: 'people' },
  PuD: { name: 'Planung & Disposition des Fahrbetriebes', short: 'Planung & Disposition', color: '#127AB6', icon: 'git-network' },
  WiSo: { name: 'Wirtschafts- & Sozialkunde', short: 'WiSo', color: '#C45100', icon: 'briefcase' },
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
