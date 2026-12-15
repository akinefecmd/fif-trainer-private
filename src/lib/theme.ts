import { useColorScheme } from 'react-native';
import type { Fach } from '../data';

// ─────────────────────────────────────────────────────────────────────────────
// FiF Trainer – Design-System (Version 3.0, siehe docs/PREMIUM_DESIGN_SYSTEM.md)
//
// Eigenständige Marke: Deep Navy · Electric Blue · Premium Cyan · Soft White · Gold-Akzent.
// Alle Text- und Bedienfarben erfüllen WCAG 2.2 AA (Text ≥ 4,5:1, Bedienelemente/Grafiken ≥ 3:1),
// geprüft in tests/contrast.test.mjs. Cyan und Gold sind reine Akzentfarben für Flächen und Grafik
// auf dunklem Grund – nie für Text auf hellem Grund.
// ─────────────────────────────────────────────────────────────────────────────
const brand = {
  /** Deep Navy – Markenfläche, Hauptknöpfe (weiße Schrift 16:1) */
  primary: '#0B1E46',
  /** Gold – Akzentfläche für die wichtigste Aktion (dunkle Schrift darauf, 8,9:1) */
  accent: '#F2B640',
  /** Premium Cyan – Leuchtakzente auf dunklem Grund (Verläufe, Glanz, Grafiken) */
  cyan: '#22D3EE',
  /** Text/Symbole auf kräftigen Flächen (primary2, success, error) */
  onColor: '#FFFFFF',
  /** Text auf der Gold-Fläche */
  onAccent: '#2A1F00',
};

export const light = {
  ...brand,
  /** Electric Blue – Links, aktive Elemente, Fortschritt */
  primary2: '#1D5AE0',
  success: '#15803D',
  error: '#C4262E',
  link: '#1D5AE0',
  accentText: '#8A5A00',
  inputBorder: '#7B89A3',
  dark: false,
  bg: '#F4F7FC',
  card: '#FFFFFF',
  cardAlt: '#EEF3FA',
  border: '#DDE5F0',
  text: '#0B1530',
  muted: '#55627A',
  primarySoft: '#E3ECFD',
  successSoft: '#DCFCE7',
  errorSoft: '#FDE4E4',
  accentSoft: '#FFF4D6',
  /** Hero-Verlauf: Navy → Electric Blue (mit Cyan-Glanz als eigener Ebene) */
  heroGradient: ['#0B1E46', '#163A8C', '#1D5AE0'] as readonly [string, string, ...string[]],
  shadow: 'rgba(11,30,70,0.10)',
  /** Tiefe Schatten für schwebende Elemente */
  shadowStrong: 'rgba(11,30,70,0.22)',
};

export const dark: typeof light = {
  ...brand,
  /** Im Dunkelmodus heller, damit ausgewählte Chips und Hauptknöpfe sich vom Kartengrund abheben (≥ 3:1) */
  primary: '#3A66DD',
  primary2: '#6EA8FF',
  success: '#4ADE80',
  error: '#F87171',
  link: '#6EA8FF',
  accentText: '#F2C14E',
  inputBorder: '#5D74A0',
  onColor: '#070D1F',
  dark: true,
  bg: '#070D1F',
  card: '#0E1830',
  cardAlt: '#14213F',
  border: '#22325A',
  text: '#EEF3FF',
  muted: '#9DB0D0',
  primarySoft: '#16284D',
  successSoft: '#123522',
  errorSoft: '#3A1719',
  accentSoft: '#3A2C0A',
  heroGradient: ['#0B1E46', '#12306F', '#1A4FC4'] as const,
  shadow: 'rgba(0,0,0,0.45)',
  shadowStrong: 'rgba(0,0,0,0.6)',
};

/** Abstände (4er-Raster) */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;
/** Rundungen */
export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 } as const;
/** Schriftstufen: Größe, Zeilenhöhe, Stärke */
export const type = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: '800' as const, letterSpacing: -0.8 },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: '800' as const, letterSpacing: -0.5 },
  h2: { fontSize: 22, lineHeight: 28, fontWeight: '700' as const, letterSpacing: -0.3 },
  h3: { fontSize: 17, lineHeight: 23, fontWeight: '700' as const },
  body: { fontSize: 16, lineHeight: 23, fontWeight: '400' as const },
  small: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '600' as const },
  overline: { fontSize: 12, lineHeight: 16, fontWeight: '700' as const, letterSpacing: 1.2, textTransform: 'uppercase' as const },
} as const;
/** Bewegung: Dauer (ms) und Federn – bei „Bewegung reduzieren“ entfallen Animationen */
export const motion = {
  fast: 150,
  base: 250,
  slow: 450,
  spring: { speed: 14, bounciness: 8 },
  springSoft: { speed: 10, bounciness: 4 },
} as const;

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const FACH: Record<Fach, { name: string; short: string; color: string; icon: string }> = {
  // Fachfarben: weiße Schrift darauf ≥ 4,5:1 und als Grafik im Dunkelmodus ≥ 3:1 sichtbar.
  PuB: { name: 'Personenverkehr & Beförderungsleistungen', short: 'Personenverkehr', color: '#466DE3', icon: 'people' },
  PuD: { name: 'Planung & Disposition des Fahrbetriebes', short: 'Planung & Disposition', color: '#0B7F98', icon: 'git-network' },
  WiSo: { name: 'Wirtschafts- & Sozialkunde', short: 'WiSo', color: '#946E14', icon: 'briefcase' },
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
