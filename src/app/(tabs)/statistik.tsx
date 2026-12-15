import { CatalogEmpty } from '../../components/catalog-empty';
import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, Text, View } from 'react-native';
import { Button, Card, Input, Muted, PageTitle, ProgressBar, Row, Screen, SectionTitle, Title } from '../../components/ui';
import { FAECHER, QUESTIONS } from '../../data';
import { computeBadges, type Badge } from '../../lib/badges';
import { dayKey, isMastered, streakDays, useProgress } from '../../lib/progress';
import { enableReminders, remindersSupported } from '../../lib/reminder';
import { formatGermanDate, parseGermanDate } from '../../lib/studyplan';
import { FACH, THEMEN, examLabel, useTheme } from '../../lib/theme';
import { AnimatedRing, CountUp, GrowBar } from '../../components/premium';
import { computeReadiness, noteExact, pct, TIERS, tierOf } from '../../lib/readiness';

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const GOALS = [10, 20, 30, 50];
const TIMES = ['', '07:00', '12:00', '17:00', '19:00', '21:00'];

export default function Statistik() {
  const t = useTheme();
  const { state, setGoal, reset } = useProgress();
  const [confirm, setConfirm] = useState(false);

  const s = useMemo(() => {
    let seen = 0, ok = 0, ans = 0, right = 0, mast = 0;
    const th: Record<string, { n: number; ok: number }> = {};
    const fa: Record<string, { n: number; ok: number }> = {};
    for (const q of QUESTIONS) {
      const st = state.q[q.id];
      if (!st) continue;
      seen++;
      ans += st.r + st.w;
      right += st.r;
      if (st.last === 1) ok++;
      if (isMastered(st)) mast++;
      th[q.t] = th[q.t] ?? { n: 0, ok: 0 };
      th[q.t].n++;
      if (st.last === 1) th[q.t].ok++;
      fa[q.f] = fa[q.f] ?? { n: 0, ok: 0 };
      fa[q.f].n++;
      if (st.last === 1) fa[q.f].ok++;
    }
    return { seen, ok, ans, right, mast, th, fa };
  }, [state.q]);

  const week = useMemo(() => {
    const out: { label: string; n: number; today: boolean }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      out.push({ label: WD[d.getDay()], n: state.days[dayKey(d)] ?? 0, today: i === 0 });
    }
    return out;
  }, [state.days]);
  const maxW = Math.max(state.goal, ...week.map((w) => w.n));
  const quote = s.ans ? Math.round((s.right / s.ans) * 100) : 0;

  const ready = useMemo(() => (QUESTIONS.length ? computeReadiness(state) : null), [state.q, state.days]);
  const minutes = Math.round(state.hist.reduce((a, h) => a + (h.secs || 0), 0) / 60);
  const exams = state.hist.filter((h) => h.mode === 'exam' && h.n > 0).slice(-5).reverse();

  const weak = Object.entries(s.th)
    .filter(([, v]) => v.n >= 3)
    .sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n)
    .slice(0, 3);

  const doReset = () => {
    if (Platform.OS === 'web') {
      if (confirm) {
        reset();
        setConfirm(false);
      } else setConfirm(true);
      return;
    }
    Alert.alert('Fortschritt löschen?', 'Alle Antworten, Karteikarten und Lerntage werden zurückgesetzt.', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: reset },
    ]);
  };

  if (!QUESTIONS.length) {
    return (
      <Screen>
        <PageTitle title="Statistik" />
        <CatalogEmpty />
      </Screen>
    );
  }

  return (
    <Screen>
      <PageTitle title="Statistik" subtitle="So weit bist du schon gekommen." />

      {ready ? (
        <Card style={{ gap: 16 }}>
          <Row style={{ gap: 18 }}>
            <AnimatedRing value={ready.readiness / 100} size={128} stroke={12} label="Prüfungsreife">
              <Text style={{ color: t.text, fontSize: 26, fontWeight: '800' }}>{pct(ready.readiness)}</Text>
              <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600' }}>prüfungsreif</Text>
            </AnimatedRing>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: t.muted, fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' }}>Stand heute</Text>
              <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>
                Note {noteExact(ready.readiness).toFixed(1).replace('.', ',')}
              </Text>
              <Muted style={{ fontSize: 13 }}>
                {TIERS[tierOf(ready.readiness)].emoji} {TIERS[tierOf(ready.readiness)].label} · {ready.seen} von {ready.total} Fragen bearbeitet
              </Muted>
            </View>
          </Row>
          <Muted style={{ fontSize: 12 }}>Geschätzt aus deinen bisherigen Antworten (IHK-Notenschlüssel). Ungeübte Fragen zählen als nicht gekonnt.</Muted>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Kpi value={streakDays(state.days)} suffix="" label="Tage in Folge" icon="🔥" />
        <Kpi value={quote} suffix=" %" label="Trefferquote" icon="🎯" />
        <Kpi value={s.mast} suffix="" label="sicher gelernt" icon="✅" />
        <Kpi value={minutes >= 120 ? Math.round(minutes / 6) / 10 : minutes} decimals={minutes >= 120 ? 1 : 0} suffix={minutes >= 120 ? ' h' : ' min'} label="Lernzeit" icon="⏱️" />
      </View>

      <SectionTitle>Letzte 7 Tage</SectionTitle>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }} accessible accessibilityLabel={`Fragen der letzten 7 Tage: ${week.map((w) => `${w.label} ${w.n}`).join(', ')}`}>
          {week.map((w, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
              <Text style={{ color: t.muted, fontSize: 11, fontWeight: '600' }}>{w.n || ''}</Text>
              <GrowBar value={w.n} max={maxW} height={96} color={w.n >= state.goal ? '#E9A21F' : undefined} />
              <Text style={{ color: w.today ? t.text : t.muted, fontSize: 12, fontWeight: w.today ? '800' : '500' }}>{w.label}</Text>
            </View>
          ))}
        </View>
        <Muted style={{ fontSize: 12, marginTop: 10 }}>Goldener Balken = Tagesziel erreicht ({state.goal} Fragen)</Muted>
      </Card>

      <SectionTitle>Prüfungssimulationen</SectionTitle>
      <Card style={{ gap: 12 }}>
        {exams.length ? (
          exams.map((h, i) => {
            const p = Math.round((h.r / h.n) * 100);
            return (
              <Row key={h.ts + ':' + i} style={{ gap: 12 }}>
                <View style={{ width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: p >= 50 ? t.successSoft : t.errorSoft }}>
                  <Text style={{ color: p >= 50 ? t.success : t.error, fontWeight: '800' }}>{noteExact(p).toFixed(1).replace('.', ',')}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.text, fontWeight: '700' }}>{h.x && h.x !== 'mix' ? examLabel(h.x) : 'Zufallsprüfung'}</Text>
                  <Muted style={{ fontSize: 12 }}>
                    {new Date(h.ts).toLocaleDateString('de-DE')} · {h.r}/{h.n} richtig · {Math.round(h.secs / 60)} min
                  </Muted>
                </View>
                <Text style={{ color: t.text, fontWeight: '800' }}>{p} %</Text>
              </Row>
            );
          })
        ) : (
          <Muted>Noch keine Prüfung simuliert. Unter „Prüfung“ kannst du eine starten – mit Zeitlimit wie in der echten Prüfung.</Muted>
        )}
      </Card>

      <Erfolge />

      <SectionTitle>Fächer</SectionTitle>
      <Card style={{ gap: 16 }}>
        {FAECHER.map((f) => {
          const total = QUESTIONS.filter((q) => q.f === f).length;
          const v = s.fa[f];
          return (
            <View key={f} style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Title size={15}>{FACH[f].short}</Title>
                <Muted style={{ fontSize: 13 }}>
                  {v ? `${v.n}/${total} · ${Math.round((v.ok / v.n) * 100)} % richtig` : 'noch nicht geübt'}
                </Muted>
              </Row>
              <ProgressBar value={v ? v.n / total : 0} color={FACH[f].color} />
            </View>
          );
        })}
      </Card>

      {weak.length ? (
        <>
          <SectionTitle>Hier lohnt sich Üben</SectionTitle>
          {weak.map(([k, v]) => (
            <Card key={k} style={{ paddingVertical: 14 }}>
              <Row>
                <Text style={{ fontSize: 24 }}>{THEMEN[k].icon}</Text>
                <View style={{ flex: 1 }}>
                  <Title size={15}>{THEMEN[k].name}</Title>
                  <Muted style={{ fontSize: 13 }}>{Math.round((v.ok / v.n) * 100)} % richtig</Muted>
                </View>
              </Row>
            </Card>
          ))}
        </>
      ) : null}

      <SectionTitle>Themen</SectionTitle>
      <Card style={{ gap: 12 }}>
        {Object.keys(THEMEN).map((k) => {
          const v = s.th[k];
          return (
            <View key={k} style={{ gap: 5 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ color: t.text, fontSize: 14, flex: 1 }}>
                  {THEMEN[k].icon} {THEMEN[k].name}
                </Text>
                <Muted style={{ fontSize: 12 }}>{v ? `${Math.round((v.ok / v.n) * 100)} %` : '–'}</Muted>
              </Row>
              <ProgressBar value={v ? v.ok / v.n : 0} height={6} color={v && v.ok / v.n < 0.5 ? t.error : t.primary2} />
            </View>
          );
        })}
      </Card>

      <SectionTitle>Einstellungen</SectionTitle>
      <Card style={{ gap: 12 }}>
        <Title size={15}>Tagesziel (Fragen pro Tag)</Title>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {GOALS.map((g) => (
            <Pressable accessibilityRole="button"
              key={g}
              onPress={() => setGoal(g)}
              style={{ flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center', backgroundColor: state.goal === g ? t.primary : t.cardAlt }}
            >
              <Text style={{ color: state.goal === g ? '#fff' : t.text, fontWeight: '700' }}>{g}</Text>
            </Pressable>
          ))}
        </View>
        <Reminder />
        <ExamDate />
        <Button title={confirm ? 'Wirklich alles löschen? Nochmal tippen' : 'Fortschritt zurücksetzen'} icon="trash-outline" variant="ghost" onPress={doReset} style={{ marginTop: 4 }} />
      </Card>
      <Muted style={{ textAlign: 'center', fontSize: 12 }}>
        {QUESTIONS.length} Fragen aus IHK-Abschlussprüfungen · nur für den internen Gebrauch
      </Muted>
    </Screen>
  );
}

function Reminder() {
  const t = useTheme();
  const { state, setPrefs } = useProgress();
  const [msg, setMsg] = useState('');
  if (!remindersSupported) return null;
  const pick = async (v: string) => {
    if (v && !(await enableReminders())) {
      setMsg('Benachrichtigungen sind für die App ausgeschaltet. Bitte in den Handy-Einstellungen erlauben.');
      return;
    }
    setMsg(v ? `Du wirst täglich um ${v} Uhr erinnert – aber nur, wenn dein Tagesziel noch offen ist.` : '');
    setPrefs({ remind: v });
  };
  return (
    <View style={{ gap: 10, marginTop: 6 }}>
      <Title size={15}>Tägliche Erinnerung</Title>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {TIMES.map((v) => {
          const on = (state.remind ?? '') === v;
          return (
            <Pressable accessibilityRole="button" key={v || 'aus'} onPress={() => pick(v)} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, backgroundColor: on ? t.primary : t.cardAlt }}>
              <Text style={{ color: on ? '#fff' : t.text, fontWeight: '700' }}>{v || 'Aus'}</Text>
            </Pressable>
          );
        })}
      </View>
      {msg ? <Muted style={{ fontSize: 13 }}>{msg}</Muted> : null}
    </View>
  );
}

function ExamDate() {
  const { state, setPrefs } = useProgress();
  const [v, setV] = useState(formatGermanDate(state.examDate));
  const [err, setErr] = useState('');
  const save = () => {
    if (!v.trim()) {
      setPrefs({ examDate: '' });
      setErr('');
      return;
    }
    const iso = parseGermanDate(v);
    if (!iso) return setErr('Bitte als TT.MM.JJJJ eingeben, z. B. 05.05.2027');
    setErr('');
    setPrefs({ examDate: iso });
  };
  return (
    <View style={{ gap: 10, marginTop: 6 }}>
      <Title size={15}>Mein Prüfungstermin</Title>
      <Row style={{ gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Input value={v} onChange={setV} placeholder="TT.MM.JJJJ" />
        </View>
        <Button title="Speichern" onPress={save} />
      </Row>
      {err ? <Muted style={{ fontSize: 13 }}>{err}</Muted> : state.examDate ? <Muted style={{ fontSize: 13 }}>Countdown und Wochenplan siehst du auf der Startseite.</Muted> : <Muted style={{ fontSize: 13 }}>Dann bekommst du einen Countdown und einen Wochenplan.</Muted>}
    </View>
  );
}

function Erfolge() {
  const t = useTheme();
  const { state } = useProgress();
  const [all, setAll] = useState(false);
  const badges = useMemo(() => computeBadges(state), [state]);
  const won = badges.filter((b) => b.done);
  // erreichte zuerst, danach die, die am nächsten dran sind
  const sorted = [...badges].sort((a, b) => Number(b.done) - Number(a.done) || b.progress - a.progress);
  const shown = all ? sorted : sorted.slice(0, 6);
  return (
    <>
      <SectionTitle
        right={
          <Pressable accessibilityRole="button" onPress={() => setAll(!all)}>
            <Text style={{ color: t.link, fontWeight: '700' }}>{all ? 'weniger' : `alle ${badges.length}`}</Text>
          </Pressable>
        }
      >
        Erfolge · {won.length}/{badges.length}
      </SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {shown.map((b) => (
          <BadgeTile key={b.id} b={b} />
        ))}
      </View>
    </>
  );
}

function BadgeTile({ b }: { b: Badge }) {
  const t = useTheme();
  return (
    <Card style={{ flexBasis: '30%', flexGrow: 1, padding: 12, gap: 4, alignItems: 'center', backgroundColor: b.done ? t.accentSoft : t.card, borderColor: b.done ? t.accentText : t.border }}>
      <Text style={{ fontSize: 30, opacity: b.done ? 1 : 0.35 }}>{b.emoji}</Text>
      <Text style={{ color: t.text, fontWeight: '800', fontSize: 13, textAlign: 'center' }}>{b.title}</Text>
      <Muted style={{ fontSize: 11, textAlign: 'center' }}>{b.desc}</Muted>
      {b.done ? (
        <Text style={{ color: t.primary2, fontSize: 11, fontWeight: '700' }}>✓ geschafft</Text>
      ) : (
        <View style={{ width: '100%', gap: 2, marginTop: 2 }}>
          <ProgressBar value={b.progress} height={5} color={t.accentText} />
          <Muted style={{ fontSize: 10, textAlign: 'center' }}>{b.status}</Muted>
        </View>
      )}
    </Card>
  );
}

function Kpi({ value, label, suffix, icon, decimals = 0 }: { value: number; label: string; suffix: string; icon: string; decimals?: number }) {
  const t = useTheme();
  return (
    <Card style={{ flexBasis: '45%', flexGrow: 1, padding: 14, gap: 2 }} accessibilityLabel={`${label}: ${String(value).replace('.', ',')}${suffix}`}>
      <Text style={{ fontSize: 18 }}>{icon}</Text>
      <CountUp value={value} suffix={suffix} decimals={decimals} style={{ color: t.text, fontSize: 24, fontWeight: '800', marginTop: 4 }} />
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
    </Card>
  );
}
