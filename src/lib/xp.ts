import type { ProgressState } from './progress';

/** Erfahrungspunkte: 10 pro richtiger, 2 pro falscher Antwort (Dranbleiben zählt auch). */
export function computeXp(s: Pick<ProgressState, 'q'>): number {
  let xp = 0;
  for (const st of Object.values(s.q)) xp += st.r * 10 + st.w * 2;
  return xp;
}

/** Level L braucht insgesamt 50·L·(L+1) XP – am Anfang geht es schnell, später langsamer. */
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  while (50 * level * (level + 1) <= xp) level++;
  const start = 50 * (level - 1) * level;
  const end = 50 * level * (level + 1);
  return { level, into: xp - start, need: end - start };
}

const TITLES = ['Fahrschüler', 'Neuling', 'Lernender', 'Pendler', 'Linienprofi', 'Disponent', 'Leitstellen-Ass', 'Betriebsprofi', 'Prüfungsheld'];
export function levelTitle(level: number): string {
  return TITLES[Math.min(TITLES.length - 1, Math.floor((level - 1) / 3))];
}
