// Eingaben prüfen und begrenzen, IHK-Notenschlüssel, Statistik-Bereinigung.
// Reine Funktionen ohne Zugriff auf Datenbank oder Netzwerk.

export const FAECHER = ['PuB', 'PuD', 'WiSo'];
export const DAY = 86400000;

export function tierOf(p) {
  // IHK-Notenschlüssel
  if (p >= 92) return '1';
  if (p >= 81) return '2';
  if (p >= 67) return '3';
  if (p >= 50) return '4';
  if (p >= 30) return '5';
  return '6';
}

export function num(v, min = 0, max = 1e9) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0;
}
export function str(v, max = 60) {
  return String(v ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);
}
/** Wie str, erlaubt aber Zeilenumbrüche (für längere Texte). */
export function text(v, max = 4000) {
  return String(v ?? '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').trim().slice(0, max);
}
export const QID = /^([SW]\d{4}-(PuB|PuD|WiSo)-\d+|C-[a-f0-9]{8})$/;
export const WEEK = /^\d{4}-W\d{2}$/;

export const csvCell = (v) => {
  const s = String(v ?? '');
  return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};


/** Übernimmt nur bekannte Felder aus den gesendeten Statistiken. */
export function cleanStats(s = {}) {
  const per = {};
  for (const f of FAECHER) per[f] = num(s.perFach?.[f], 0, 100);
  const days = {};
  for (const [k, v] of Object.entries(s.days ?? {}).slice(-60)) if (/^\d{4}-\d\d-\d\d$/.test(k)) days[k] = num(v, 0, 5000);
  const themes = {};
  for (const [k, v] of Object.entries(s.themes ?? {}).slice(0, 20)) if (/^[A-Z]$/.test(k)) themes[k] = { n: num(v?.n), ok: num(v?.ok) };
  const exams = (Array.isArray(s.exams) ? s.exams : []).slice(-20).map((e) => ({
    ts: num(e?.ts, 0, 1e13), x: str(e?.x, 8), f: str(e?.f, 6), n: num(e?.n, 0, 200), r: num(e?.r, 0, 200),
  }));
  return {
    readiness: num(s.readiness, 0, 100),
    perFach: per,
    seen: num(s.seen), total: num(s.total), mastered: num(s.mastered),
    answered: num(s.answered), correct: num(s.correct),
    week: num(s.week), streak: num(s.streak, 0, 10000),
    days, themes, exams,
    // IDs der zuletzt falsch beantworteten Fragen – für „Häufigste Fehlerfragen" im Ausbilder-Dashboard
    wrong: (Array.isArray(s.wrong) ? s.wrong : []).map((x) => str(x, 30)).filter((x) => QID.test(x)).slice(0, 300),
  };
}
