import { randomBytes } from 'node:crypto';
import { cleanStats, DAY, FAECHER } from './validate.mjs';

// Demo-Daten zum Ausprobieren: node server/index.mjs --demo
export function seedDemo(db, save) {
  if (Object.values(db.users).some((u) => u.demo)) return;
  const names = ['Lena K.', 'Murat Y.', 'Sophie B.', 'Jonas W.', 'Aylin D.', 'Tim R.', 'Mia S.', 'Kevin L.', 'Elif A.', 'Paul H.', 'Nina F.', 'Ben T.'];
  const themesK = ['R', 'Z', 'F', 'K', 'T', 'S', 'B', 'N', 'U', 'L', 'A', 'V', 'W'];
  names.forEach((name, i) => {
    const base = [94, 86, 81, 77, 69, 63, 55, 48, 40, 31, 22, 12][i];
    const perFach = { PuB: Math.min(100, base + 4 - (i % 3) * 3), PuD: Math.max(0, base - 6 + (i % 2) * 5), WiSo: Math.min(100, base + 3) };
    const readiness = Math.round((perFach.PuB + perFach.PuD + perFach.WiSo) / 3);
    const days = {};
    for (let d = 0; d < 14; d++) {
      if ((d + i) % (i > 8 ? 5 : 2) === 0 && !(i === 11 && d < 10)) {
        const dt = new Date(Date.now() - d * DAY);
        days[dt.toISOString().slice(0, 10)] = 10 + ((i * 7 + d * 13) % 45);
      }
    }
    const week = Object.entries(days).filter(([k]) => Date.now() - Date.parse(k) < 7 * DAY).reduce((a, [, v]) => a + v, 0);
    const themes = {};
    themesK.forEach((k, j) => { const n = 20 + ((i + j) * 7) % 60; themes[k] = { n, ok: Math.round(n * Math.min(1, Math.max(0.1, base / 100 + (((j * 5 + i) % 7) - 3) / 12))) }; });
    const wrong = ['W2018-PuD-1', 'W2018-PuD-3', 'S2016-PuB-8', 'W2017-PuD-8', 'S2024-PuB-2', 'W2025-PuD-4', 'W2024-PuD-17', 'S2016-PuB-12'].filter((_, j) => (i + j) % 3 !== 0 && base < 90);
    const exams = [0, 1, 2].map((j) => ({ ts: Date.now() - (j * 3 + i) * DAY, x: ['W2025', 'S2025', 'W2024'][j], f: FAECHER[j], n: 25, r: Math.round(25 * Math.min(1, base / 100 + (j - 1) * 0.05)) }));
    const id = 'demo' + i;
    db.users[id] = {
      id, demo: true, sessions: [], name, role: 'azubi', lehrjahr: 1 + (i % 3), showName: true,
      created: Date.now() - 60 * DAY, lastSync: Date.now() - (i === 11 ? 11 : i % 4) * DAY,
      stats: cleanStats({ readiness, perFach, seen: Math.round(1476 * base / 100), total: 1476, mastered: Math.round(1476 * base / 130), answered: 300 + base * 25, correct: Math.round((300 + base * 25) * (0.45 + base / 250)), week, streak: i === 11 ? 0 : 1 + ((i * 3) % 12), days, themes, exams, wrong }),
    };
  });
  // Beispieltest mit Ergebnissen
  const qids = ['W2018-PuD-1', 'W2018-PuD-3', 'W2018-PuD-4', 'W2018-PuB-5', 'W2018-PuB-6', 'W2017-PuD-8', 'S2016-PuB-8', 'S2016-PuB-12', 'S2016-PuD-24', 'W2016-PuD-1'];
  const results = {};
  for (let i = 0; i < 9; i++) {
    const r = Math.max(2, 10 - Math.floor(i * 0.9));
    results['demo' + i] = { ts: Date.now() - i * 3600000, r, n: 10, secs: 400 + i * 30, wrong: qids.slice(0, 10 - r) };
  }
  db.tests.demo = {
    id: 'demo', title: 'Lenk-, Ruhe- & Arbeitszeiten', qids, created: Date.now() - 2 * DAY, by: 'Ausbildungsleitung', due: Date.now() + 3 * DAY,
    note: 'Wiederholung vor der Zwischenprüfung', meta: { f: '', t: 'Z', lj: 2 }, target: { lehrjahr: 0, ids: [] }, results,
  };
  db.news.push(
    { id: 'demo1', ts: Date.now() - 3 * DAY, by: 'Ausbildungsleitung', title: 'Willkommen im FiF Trainer 👋', text: 'Bitte lernt jeden Tag mindestens 20 Fragen. Die Rangliste aktualisiert sich automatisch.', important: false, target: { lehrjahr: 0, ids: [] } },
    { id: 'demo2', ts: Date.now() - 2 * 3600000, by: 'Ausbildungsleitung', title: 'Zwischenprüfung am 18. März', text: 'Anmeldung bis Ende Februar. Schaut euch besonders „Lenk-, Ruhe- & Arbeitszeiten“ an – dazu gibt es einen Test.', important: true, target: { lehrjahr: 2, ids: [] } },
  );
  const wk = (off) => {
    const d = new Date(Date.now() - off * 7 * DAY);
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y = t.getUTCFullYear();
    const w = Math.ceil(((t - Date.UTC(y, 0, 1)) / DAY + 1) / 7);
    return `${y}-W${String(w).padStart(2, '0')}`;
  };
  for (const [i, uid] of ['demo0', 'demo1', 'demo4'].entries()) {
    db.reports[uid] = {};
    for (let off = 1; off <= 3; off++) {
      const week = wk(off);
      const status = off === 1 ? (i === 2 ? 'zurueck' : 'eingereicht') : 'abgezeichnet';
      db.reports[uid][week] = {
        week, abteilung: ['Leitstelle', 'Kundencenter', 'Betriebshof'][off - 1], stunden: 38.5,
        betrieb: '- Fahrgastinformation bei Störungen unterstützt\n- Dienstpläne für die Woche geprüft\n- Fundsachen erfasst und weitergeleitet',
        unterweisung: off === 2 ? 'Unterweisung Arbeitssicherheit (Betriebshof)' : '',
        schule: 'LF 5: Fahrpläne erstellen · WiSo: Sozialversicherung',
        status, comment: status === 'zurueck' ? 'Bitte die Tätigkeiten am Mittwoch genauer beschreiben.' : '',
        updated: Date.now() - off * 7 * DAY, submitted: Date.now() - off * 7 * DAY,
        signedBy: status === 'abgezeichnet' ? 'Ausbildungsleitung' : null, signedTs: status === 'abgezeichnet' ? Date.now() - (off - 1) * 7 * DAY : null,
      };
    }
  }
  db.questions['C-00000001'] = { id: 'C-00000001', f: 'PuB', n: 1, t: 'S', x: 'EIGEN', ts: Date.now() - DAY, by: 'Ausbildungsleitung',
    q: 'Ein Fahrgast hat seinen Rucksack im Bus vergessen. Wohin wird er im Betrieb zuerst weitergeleitet?', o: ['Direkt zur Polizei', 'Ins betriebliche Fundbüro', 'Er bleibt beim Fahrer bis Dienstende', 'In die Leitstelle zur Vernichtung'], a: 1,
    e: 'Fundsachen werden bei uns zentral im Fundbüro erfasst. Erst nach Ablauf der Frist gehen sie an das städtische Fundamt.' };
  db.questions['C-00000002'] = { id: 'C-00000002', f: 'PuD', n: 2, t: 'Z', x: 'EIGEN', ts: Date.now() - DAY, by: 'Ausbildungsleitung',
    q: 'Wie lange muss die Fahrtunterbrechung nach 4,5 Stunden Lenkzeit mindestens sein (ohne Aufteilung)?', o: ['15 Minuten', '30 Minuten', '45 Minuten', '60 Minuten'], a: 2 };
  save();
}
