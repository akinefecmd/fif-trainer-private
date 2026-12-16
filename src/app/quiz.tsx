import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Explanation } from '../components/explanation';
import { Feedback, PopIn, PressableScale } from '../components/motion';
import { AnimatedRing, Celebration, CountUp, Glow, Shine, Tilt3D } from '../components/premium';
import { Button, Card, Muted, ProgressBar, Row, Title, WRAP } from '../components/ui';
import { isCorrect, remaining, score, shuffleOrder } from '../../shared/scoring.cjs';
import { correctOf, isMulti, QUESTIONS, QUESTION_BY_ID, type Question } from '../data';
import { call, useAccount } from '../lib/account';
import { useProgress, type Session } from '../lib/progress';
import { computeXp, levelOf, levelTitle } from '../lib/xp';
import { filterQuestions, pickSmart, shuffle, wrongQuestions } from '../lib/select';
import { FACH, THEMEN, examLabel, ihkNote, useTheme } from '../lib/theme';

type Params = { mode?: string; f?: string; t?: string; x?: string; n?: string; ordered?: string; ids?: string; lj?: string; testId?: string; title?: string; testPassword?: string; duelId?: string; /** Zeitlimit in Sekunden */ limit?: string };
type SendState = 'idle' | 'sending' | 'sent' | 'error';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function haptic(ok: boolean) {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
}

function buildList(p: Params, stats: ReturnType<typeof useProgress>['state']['q']): Question[] {
  const n = Number(p.n ?? 10) || 10;
  const flt = { f: p.f || undefined, t: p.t || undefined, x: p.x && p.x !== 'mix' ? p.x : undefined, lj: p.lj || undefined };
  const byNumber = (a: Question, b: Question) => a.f.localeCompare(b.f) || a.n - b.n;
  switch (p.mode) {
    case 'smart':
      return pickSmart(stats, n, flt);
    case 'wrong':
      return shuffle(wrongQuestions(stats)).slice(0, p.n ? n : 9999);
    case 'ids':
    case 'test':
    case 'duel':
      // Auch bei Tests und Duellen eigene Reihenfolge je Person – erschwert Abschreiben und Auswendiglernen.
      return shuffle((p.ids ?? '').split(',').map((id) => QUESTION_BY_ID[id]).filter(Boolean));
    case 'exam':
      if (p.x === 'mix') return shuffle(QUESTIONS).slice(0, n);
      // Standard: zufällige Reihenfolge. "Original" nur, wenn ausdrücklich gewählt (echte Prüfungssimulation).
      return (p.ordered ? filterQuestions(flt).sort(byNumber) : shuffle(filterQuestions(flt))).slice(0, n);
    default: {
      const qs = filterQuestions(flt);
      return (p.ordered ? qs.sort(byNumber) : shuffle(qs)).slice(0, n);
    }
  }
}

export default function Quiz() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<Params>();
  const { state, answer, addSession } = useProgress();
  // Level beim Start merken – für die Level-up-Karte im Ergebnis
  const startLevel = useRef(levelOf(computeXp(state)).level).current;
  const { account } = useAccount();
  const isTest = params.mode === 'test' && !!params.testId;
  const isDuel = params.mode === 'duel' && !!params.duelId;
  // Test und Duell laufen wie eine Prüfung: Lösung erst am Ende.
  const exam = params.mode === 'exam' || isTest || isDuel;
  const [sendState, setSendState] = useState<SendState>('idle');

  const [base] = useState(() => buildList(params, state.q));
  // Falsch beantwortete Fragen kommen am Ende nochmal dran (max. 2 Wiederholungen je Frage).
  const [list, setList] = useState<Question[]>(base);
  const [retry, setRetry] = useState<number[]>(() => base.map(() => 0));
  // Anzeige-Reihenfolge der Antworten (Original-Indizes). Immer neu gemischt – in jedem Modus –,
  // damit man Inhalte lernt statt Positionen („die richtige ist meistens C“). Ausgewertet wird über den
  // Original-Index, deshalb ändert das Mischen nichts an der Auswertung (App und Server).
  // Ausnahme: echte Prüfungssimulation mit „Original-Reihenfolge“.
  const [orders, setOrders] = useState<number[][]>(() => base.map((q) => orderFor(q, params.mode === 'exam' && !!params.ordered)));
  const [idx, setIdx] = useState(0);
  // Angekreuzte Antworten je Frage (Original-Indizes), null = nichts angekreuzt.
  const [answers, setAnswers] = useState<(number[] | null)[]>(() => base.map(() => null));
  // Üben: erst „Antwort prüfen“ deckt auf – Ankreuzen allein verrät noch nichts (kein Raten durch Antippen).
  const [checked, setChecked] = useState<boolean[]>(() => base.map(() => false));
  const [flagged, setFlagged] = useState<boolean[]>(() => base.map(() => false));
  const [overview, setOverview] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [done, setDone] = useState(false);
  const [timeUp, setTimeUp] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const start = useRef(Date.now());
  const warned = useRef<{ five: boolean; one: boolean }>({ five: false, one: false });
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Zeitlimit in Sekunden (nur Prüfung/Test). 0 = ohne Limit.
  const limit = exam && !isDuel ? Math.max(0, Number(params.limit) || 0) : 0;
  const secs = Math.floor((now - start.current) / 1000);
  const left = remaining(limit, start.current, now);

  useEffect(() => {
    if (done) return;
    // Wanduhr statt Zähler: stimmt auch, wenn die App zwischendurch im Hintergrund war.
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, [done]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const firstList = list.slice(0, base.length);
  const firstAnswers = answers.slice(0, base.length);
  const retries = list.length - base.length;
  const fixed = list.filter((qq, i) => i >= base.length && isCorrect(qq.a, answers[i])).length;
  const answeredCount = (exam ? answers : firstAnswers).filter((a) => a !== null).length;

  const finish = (auto = false) => {
    if (done) return;
    const finalSecs = Math.floor((Date.now() - start.current) / 1000);
    // Eine Auswertung für App und Server (shared/scoring.cjs)
    const chosen = Object.fromEntries(firstList.map((qq, i) => [qq.id, firstAnswers[i] ?? -1]));
    const result = score(firstList.map((qq) => qq.id), (id) => QUESTION_BY_ID[id]?.a, chosen);
    const r = result.r;
    if (exam) list.forEach((qq, i) => answer(qq.id, isCorrect(qq.a, answers[i])));
    const mode: Session['mode'] = isDuel ? 'duel' : isTest ? 'test' : exam ? 'exam' : params.mode === 'smart' ? 'smart' : params.mode === 'wrong' ? 'wrong' : 'custom';
    addSession({ ts: Date.now(), mode, n: firstList.length, r, secs: finalSecs, x: isTest ? 'TEST' : isDuel ? 'DUELL' : params.x, f: params.f });
    if (isDuel && account) {
      setSendState('sending');
      call(account.server, `/api/duels/${params.duelId}/result`, { token: account.token, body: { r, secs: finalSecs, answers: chosen } })
        .then(() => setSendState('sent'))
        .catch(() => setSendState('error'));
    }
    if (isTest && account) {
      setSendState('sending');
      call(account.server, `/api/tests/${params.testId}/result`, {
        token: account.token,
        // Gewählte Antworten – der Server wertet den Test damit selbst aus (-1 = nicht beantwortet).
        body: { r, secs: finalSecs, testPassword: params.testPassword, wrong: result.wrong, answers: chosen },
      })
        .then(() => setSendState('sent'))
        .catch(() => setSendState('error'));
    }
    setTimeUp(auto);
    setNow(Date.now());
    setDone(true);
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // Restzeit-Warnungen und automatische Abgabe
  useEffect(() => {
    if (!limit || done) return;
    const warn = (msg: string) => {
      AccessibilityInfo.announceForAccessibility(msg);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    };
    if (left <= 0) {
      finishRef.current(true);
    } else if (left <= 60 && !warned.current.one) {
      warned.current = { five: true, one: true };
      warn('Noch eine Minute. Danach wird automatisch abgegeben.');
    } else if (left <= 300 && !warned.current.five && limit > 300) {
      warned.current.five = true;
      warn('Noch fünf Minuten.');
    }
  }, [left, limit, done]);

  // Tastatur im Browser: 1–6 oder A–F wählt eine Antwort, Enter/Pfeil rechts = weiter, Pfeil links = zurück
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  if (!list.length) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 16 }}>
        <Text style={{ fontSize: 48 }} accessibilityElementsHidden importantForAccessibility="no">🎉</Text>
        <Title size={20} accessibilityRole="header">Keine Fragen offen</Title>
        <Muted style={{ textAlign: 'center' }}>Hier gibt es gerade nichts zu wiederholen. Super!</Muted>
        <Button title="Zurück" onPress={close} />
      </View>
    );
  }

  if (done) return <Result list={firstList} answers={firstAnswers} retries={retries} fixed={fixed} secs={Math.min(secs, limit || secs)} exam={exam && !isDuel} params={params} onClose={close} sendState={isTest || isDuel ? sendState : undefined} timeUp={timeUp} startLevel={startLevel} />;

  const q = list[idx];
  const order = orders[idx] ?? q.o.map((_, i) => i);
  const chosen = answers[idx];
  const multi = isMulti(q);
  const right = correctOf(q);
  const revealed = !exam && !!checked[idx];
  const letterOf = (orig: number) => LETTERS[order.indexOf(orig)] ?? '?';
  const rightLetters = right.map(letterOf).sort().join(', ');
  const ok = isCorrect(q.a, chosen);

  /** Ankreuzen: bei einer richtigen Antwort ersetzt ein neues Kreuz das alte, bei Mehrfachauswahl wird umgeschaltet. */
  const choose = (orig: number) => {
    if (revealed) return;
    const cur = chosen ?? [];
    const sel = multi ? (cur.includes(orig) ? cur.filter((x) => x !== orig) : [...cur, orig]) : cur[0] === orig && exam ? [] : [orig];
    const next = answers.slice();
    next[idx] = sel.length ? sel : null;
    setAnswers(next);
    setConfirmSubmit(false);
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
  };

  /** Üben: „Antwort prüfen“ – jetzt erst richtig/falsch zeigen und werten. */
  const check = () => {
    if (exam || revealed || !chosen) return;
    answer(q.id, ok);
    haptic(ok);
    AccessibilityInfo.announceForAccessibility(
      ok ? 'Richtig.' : `Falsch. Richtig ${right.length > 1 ? 'sind' : 'ist'} ${rightLetters}: ${right.map((i) => q.o[i]).join('; ')}`,
    );
    const nextChecked = checked.slice();
    nextChecked[idx] = true;
    if (!ok && retry[idx] < 2) {
      setList([...list, q]);
      setRetry([...retry, retry[idx] + 1]);
      setAnswers([...answers, null]);
      setOrders([...orders, orderFor(q, false)]);
      setFlagged([...flagged, false]);
      setChecked([...nextChecked, false]);
    } else setChecked(nextChecked);
  };

  const goTo = (i: number) => {
    setIdx(Math.max(0, Math.min(list.length - 1, i)));
    setOverview(false);
    setConfirmSubmit(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const unanswered = exam ? answers.filter((a) => a === null).length : 0;
  const submit = () => {
    if (unanswered > 0 && !confirmSubmit) {
      setConfirmSubmit(true);
      setOverview(true);
      AccessibilityInfo.announceForAccessibility(`${unanswered} Fragen sind noch unbeantwortet. Zum Abgeben nochmal tippen.`);
      return;
    }
    finish(false);
  };
  const next = () => {
    if (idx < list.length - 1) goTo(idx + 1);
    else if (exam) submit();
    else finish(false);
  };

  keyRef.current = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && /input|textarea/i.test(target.tagName)) return;
    const k = e.key.toUpperCase();
    const pos = /^[1-6]$/.test(k) ? Number(k) - 1 : LETTERS.indexOf(k);
    if (pos >= 0 && pos < order.length) {
      e.preventDefault();
      choose(order[pos]);
    } else if (e.key === 'Enter' && !exam && !revealed && chosen) {
      e.preventDefault();
      check();
    } else if ((e.key === 'Enter' || e.key === 'ArrowRight') && (exam || revealed)) {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowLeft' && exam && idx > 0) {
      e.preventDefault();
      goTo(idx - 1);
    }
  };

  const fach = FACH[q.f];
  const timeColor = limit && left <= 60 ? t.error : limit && left <= 300 ? t.accentText : t.muted;
  const shownSecs = limit ? left : secs;
  const clock = `${Math.floor(shownSecs / 60)}:${String(shownSecs % 60).padStart(2, '0')}`;
  const clockLabel = limit
    ? `Restzeit ${Math.floor(left / 60)} Minuten ${left % 60} Sekunden`
    : `Bisher ${Math.floor(secs / 60)} Minuten ${secs % 60} Sekunden`;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 8 }}>
      {/* Kopf */}
      <View style={{ paddingHorizontal: 18, gap: 12, paddingBottom: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <PressableScale
            onPress={() => (exam && answeredCount > 0 && !confirmClose ? setConfirmClose(true) : close())}
            accessibilityLabel={confirmClose ? 'Wirklich beenden? Antworten gehen verloren. Zum Beenden nochmal tippen.' : exam ? 'Prüfung abbrechen' : 'Üben beenden'}
            hitSlop={12}
            style={{ minWidth: 44, height: 44, paddingHorizontal: confirmClose ? 12 : 0, borderRadius: 22, backgroundColor: confirmClose ? t.errorSoft : t.card, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
          >
            <Ionicons name="close" size={22} color={confirmClose ? t.error : t.text} />
            {confirmClose ? <Text style={{ color: t.error, fontWeight: '700' }}>Abbrechen?</Text> : null}
          </PressableScale>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }} accessibilityLabel={`Frage ${idx + 1} von ${list.length}`}>
            {idx + 1} / {list.length}
          </Text>
          <View
            accessible
            accessibilityLabel={clockLabel}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: limit && left <= 300 ? (left <= 60 ? t.errorSoft : t.accentSoft) : t.card, paddingHorizontal: 12, height: 44, borderRadius: 22 }}
          >
            <Ionicons name={limit ? 'hourglass-outline' : 'time-outline'} size={16} color={timeColor} />
            <Text style={{ color: timeColor, fontVariant: ['tabular-nums'], fontWeight: '700' }}>{clock}</Text>
          </View>
        </Row>
        <ProgressBar
          value={(exam ? answeredCount : idx + (revealed ? 1 : 0)) / list.length}
          color={fach.color}
          label={exam ? `${answeredCount} von ${list.length} beantwortet` : 'Fortschritt'}
        />
        {limit && left <= 300 ? (
          <Text accessibilityLiveRegion="polite" style={{ color: left <= 60 ? t.error : t.accentText, fontWeight: '700', fontSize: 13, textAlign: 'center' }}>
            {left <= 60 ? 'Weniger als 1 Minute – danach wird automatisch abgegeben.' : `Noch ${Math.ceil(left / 60)} Minuten.`}
          </Text>
        ) : null}
      </View>

      {exam && overview ? (
        <Overview
          list={list}
          answers={answers}
          flagged={flagged}
          current={idx}
          unanswered={unanswered}
          confirm={confirmSubmit}
          onPick={goTo}
          onSubmit={submit}
          onClose={() => {
            setOverview(false);
            setConfirmSubmit(false);
          }}
        />
      ) : (
        <ScrollView ref={scroll} contentContainerStyle={{ padding: 18, paddingBottom: 150, gap: 14, maxWidth: 820, width: '100%', alignSelf: 'center' }} showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Tag label={fach.short} color={fach.color} />
            <Tag label={`${THEMEN[q.t]?.icon ?? ''} ${THEMEN[q.t]?.name ?? ''}`} color={t.muted} />
            <Tag label={`${examLabel(q.x)} · Nr. ${q.n}`} color={t.muted} />
            {retry[idx] ? <Tag label="🔁 Wiederholung" color={t.accentText} /> : null}
            {flagged[idx] ? <Tag label="🚩 Markiert" color={t.accentText} /> : null}
          </View>

          <Text accessibilityRole="header" style={[{ color: t.text, fontSize: 20, fontWeight: '700', lineHeight: 28 }, WRAP]}>
            {q.q}
          </Text>

          <Muted style={{ fontSize: 13, fontWeight: '700', color: multi ? t.accentText : t.muted }}>
            {multi ? `Mehrere Antworten sind richtig – kreuze alle richtigen an (${right.length}).` : 'Kreuze eine Antwort an.'}
          </Muted>

          <View
            style={{ gap: 10, marginTop: 2 }}
            accessibilityRole={multi ? undefined : 'radiogroup'}
            accessibilityLabel={multi ? 'Antworten, Mehrfachauswahl' : 'Antworten'}
          >
            {order.map((orig, pos) => {
              const opt = q.o[orig];
              const isRight = right.includes(orig);
              const isChosen = !!chosen?.includes(orig);
              let bg = t.card;
              let border = t.border;
              let badgeBg = t.cardAlt;
              let badgeFg = t.text;
              let icon: React.ComponentProps<typeof Ionicons>['name'] | null = null;
              let state = isChosen ? ', angekreuzt' : '';
              if (revealed && isRight) {
                bg = t.successSoft;
                border = t.success;
                badgeBg = t.success;
                badgeFg = t.onColor;
                icon = 'checkmark-circle';
                state = isChosen ? ', angekreuzt, richtig' : ', richtig – hättest du ankreuzen müssen';
              } else if (revealed && isChosen) {
                bg = t.errorSoft;
                border = t.error;
                badgeBg = t.error;
                badgeFg = t.onColor;
                icon = 'close-circle';
                state = ', angekreuzt, falsch';
              } else if (isChosen) {
                bg = t.primarySoft;
                border = t.primary2;
              }
              const fb = revealed && isChosen ? (isRight ? 'pop' : 'shake') : revealed && isRight ? 'pop' : null;
              return (
                <Feedback key={`${idx}-${orig}`} trigger={exam ? chosen : checked[idx]} kind={fb}>
                  <PressableScale
                    onPress={() => choose(orig)}
                    haptic={false}
                    scaleTo={revealed ? 1 : 0.97}
                    accessibilityRole={multi ? 'checkbox' : 'radio'}
                    accessibilityState={{ checked: isChosen, disabled: revealed }}
                    aria-checked={isChosen}
                    accessibilityLabel={`Antwort ${LETTERS[pos]}: ${opt}${state}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      padding: 14,
                      minHeight: 56,
                      borderRadius: 18,
                      borderWidth: 2,
                      borderColor: border,
                      backgroundColor: bg,
                    }}
                  >
                    <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: badgeBg, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: badgeFg, fontWeight: '800' }}>{LETTERS[pos]}</Text>
                    </View>
                    <Text style={[{ flex: 1, color: revealed && !isRight && !isChosen ? t.muted : t.text, fontSize: 16, lineHeight: 22 }, WRAP]}>{opt}</Text>
                    {icon ? (
                      <Ionicons name={icon} size={26} color={isRight ? t.success : t.error} />
                    ) : (
                      // Kästchen zum Ankreuzen (wie auf dem Prüfungsbogen)
                      <View
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: multi ? 6 : 14,
                          borderWidth: 2,
                          borderColor: isChosen ? t.primary2 : t.inputBorder,
                          backgroundColor: isChosen ? t.primary2 : 'transparent',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {isChosen ? <Ionicons name="close" size={22} color={t.onColor} /> : null}
                      </View>
                    )}
                  </PressableScale>
                </Feedback>
              );
            })}
          </View>

          {revealed ? (
            <Card style={{ backgroundColor: ok ? t.successSoft : t.errorSoft, borderColor: 'transparent' }}>
              <Row style={{ alignItems: 'flex-start' }}>
                <Text style={{ fontSize: 26 }} accessibilityElementsHidden importantForAccessibility="no">{ok ? '✅' : '💡'}</Text>
                <View style={{ flex: 1 }}>
                  <Title size={16} accessibilityLiveRegion="polite">{ok ? 'Richtig!' : `Richtig ${right.length > 1 ? 'sind' : 'ist'} ${rightLetters}`}</Title>
                  {!ok ? (
                    <View style={{ marginTop: 4, gap: 2 }}>
                      {right.map((i) => (
                        <Muted key={i} style={{ color: t.text }}>
                          {right.length > 1 ? `${letterOf(i)}) ` : ''}
                          {q.o[i]}
                        </Muted>
                      ))}
                    </View>
                  ) : null}
                  <Explanation q={q} />
                  {account ? (
                    <PressableScale
                      onPress={() => router.push({ pathname: '/coach', params: { qid: q.id } })}
                      accessibilityLabel="KI-Coach fragen (zu dieser Frage)"
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, alignSelf: 'flex-start', backgroundColor: t.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44 }}
                    >
                      <Text style={{ fontSize: 15 }} accessibilityElementsHidden importantForAccessibility="no">🤖</Text>
                      <Text style={{ color: t.link, fontWeight: '800', fontSize: 14 }}>KI-Coach fragen</Text>
                    </PressableScale>
                  ) : null}
                </View>
              </Row>
            </Card>
          ) : null}
          {Platform.OS === 'web' ? (
            <Muted style={{ fontSize: 12, textAlign: 'center' }}>
              Tastatur: 1–{order.length} oder A–{LETTERS[order.length - 1]} kreuzt an · Enter = {exam ? 'weiter · ← zurück' : 'prüfen / weiter'}
            </Muted>
          ) : null}
        </ScrollView>
      )}

      {/* Fußleiste */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 14, paddingBottom: insets.bottom + 12, backgroundColor: t.bg, borderTopWidth: 1, borderTopColor: t.border, flexDirection: 'row', gap: 8 }}>
        {exam ? (
          <>
            <Button title="" label="Vorherige Frage" icon="chevron-back" variant="secondary" disabled={idx === 0} onPress={() => goTo(idx - 1)} style={{ width: 52, paddingHorizontal: 0 }} />
            <Button
              title=""
              label={overview ? 'Übersicht schließen' : `Übersicht aller Fragen, ${unanswered} unbeantwortet`}
              icon={overview ? 'close' : 'grid-outline'}
              variant="secondary"
              onPress={() => {
                setOverview(!overview);
                setConfirmSubmit(false);
              }}
              style={{ width: 52, paddingHorizontal: 0 }}
            />
            <Button
              title=""
              label={flagged[idx] ? 'Markierung entfernen' : 'Frage markieren, um sie später nochmal anzusehen'}
              icon={flagged[idx] ? 'flag' : 'flag-outline'}
              variant="secondary"
              onPress={() => setFlagged(flagged.map((f, i) => (i === idx ? !f : f)))}
              style={{ width: 52, paddingHorizontal: 0 }}
            />
            <Button
              title={idx === list.length - 1 ? `Abgeben (${answeredCount}/${list.length})` : 'Weiter'}
              icon={idx === list.length - 1 ? 'flag' : 'chevron-forward'}
              variant={idx === list.length - 1 ? 'accent' : 'primary'}
              onPress={next}
              style={{ flex: 1 }}
            />
          </>
        ) : (
          revealed ? (
            <Button title={idx === list.length - 1 ? 'Auswertung' : 'Weiter'} icon={idx === list.length - 1 ? 'trophy' : 'arrow-forward'} onPress={next} style={{ flex: 1 }} />
          ) : (
            <Button title="Antwort prüfen" icon="checkmark-done" variant="accent" disabled={!chosen} onPress={check} style={{ flex: 1 }} />
          )
        )}
      </View>
    </View>
  );
}

function orderFor(q: Question, keep: boolean): number[] {
  const ident = q.o.map((_, i) => i);
  return keep ? ident : shuffleOrder(q.o.length, Math.floor(Math.random() * 2 ** 31));
}

/** Prüfungsübersicht: alle Fragen auf einen Blick, Sprung zu jeder Frage, Abgabe. */
function Overview({
  list,
  answers,
  flagged,
  current,
  unanswered,
  confirm,
  onPick,
  onSubmit,
  onClose,
}: {
  list: Question[];
  answers: (number[] | null)[];
  flagged: boolean[];
  current: number;
  unanswered: number;
  confirm: boolean;
  onPick: (i: number) => void;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const nextOpen = answers.findIndex((a) => a === null);
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 150, gap: 14, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
      <Title size={18} accessibilityRole="header">Übersicht</Title>
      <Muted>
        {list.length - unanswered} von {list.length} beantwortet{flagged.some(Boolean) ? ` · ${flagged.filter(Boolean).length} markiert` : ''}
      </Muted>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {list.map((q, i) => {
          const done = answers[i] !== null;
          const label = `Frage ${i + 1}, ${done ? 'beantwortet' : 'offen'}${flagged[i] ? ', markiert' : ''}${i === current ? ', aktuelle Frage' : ''}`;
          return (
            <PressableScale
              key={`${q.id}-${i}`}
              onPress={() => onPick(i)}
              accessibilityLabel={label}
              scaleTo={0.92}
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: done ? t.primarySoft : t.card,
                borderWidth: i === current ? 3 : 1,
                borderColor: i === current ? t.primary2 : flagged[i] ? t.accentText : t.inputBorder,
              }}
            >
              <Text style={{ color: t.text, fontWeight: '800' }}>{i + 1}</Text>
              {flagged[i] ? <Text style={{ position: 'absolute', top: 1, right: 3, fontSize: 10 }}>🚩</Text> : null}
            </PressableScale>
          );
        })}
      </View>
      <Muted style={{ fontSize: 12 }}>Hell = offen · Blau hinterlegt = beantwortet · 🚩 = markiert · Rahmen = aktuelle Frage</Muted>
      {confirm ? (
        <Card style={{ backgroundColor: t.accentSoft, borderColor: t.accentText, borderWidth: 1, gap: 8 }}>
          <Title size={16} accessibilityLiveRegion="polite">
            {unanswered} {unanswered === 1 ? 'Frage ist' : 'Fragen sind'} noch offen
          </Title>
          <Muted style={{ color: t.text }}>Offene Fragen zählen als falsch. Trotzdem abgeben?</Muted>
        </Card>
      ) : null}
      {nextOpen >= 0 ? <Button title={`Zur ersten offenen Frage (${nextOpen + 1})`} icon="arrow-forward" variant="secondary" onPress={() => onPick(nextOpen)} /> : null}
      <Button title={confirm ? 'Ja, jetzt abgeben' : 'Prüfung abgeben'} icon="flag" variant="accent" onPress={onSubmit} />
      <Button title="Zurück zur Frage" variant="ghost" onPress={onClose} />
    </ScrollView>
  );
}

function Tag({ label, color }: { label: string; color: string }) {
  const t = useTheme();
  // Text immer in Textfarbe (Kontrast), die Fachfarbe nur als Punkt und Hintergrund-Tönung.
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: color + '1F' }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Text style={{ color: t.text, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

function Result({
  list,
  answers,
  secs,
  exam,
  params,
  onClose,
  sendState,
  retries = 0,
  fixed = 0,
  timeUp = false,
  startLevel,
}: {
  startLevel?: number;
  timeUp?: boolean;
  retries?: number;
  fixed?: number;
  list: Question[];
  answers: (number[] | null)[];
  secs: number;
  exam: boolean;
  params: Params;
  onClose: () => void;
  sendState?: SendState;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const wrong = useMemo(() => list.map((q, i) => ({ q, a: answers[i] })).filter((x) => !isCorrect(x.q.a, x.a)), [list, answers]);
  const r = list.length - wrong.length;
  const p = list.length ? Math.round((r / list.length) * 100) : 0;
  const note = ihkNote(p);
  const color = p >= 81 ? t.success : p >= 50 ? t.accentText : t.error;
  const msg = p >= 92 ? 'Hervorragend! 🏆' : p >= 81 ? 'Sehr stark! 💪' : p >= 67 ? 'Gut gemacht! 👍' : p >= 50 ? 'Bestanden – weiter so! 🙂' : 'Dranbleiben – das wird! 📚';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 18, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 30, gap: 14 }}>
      {timeUp ? (
        <Card style={{ backgroundColor: t.accentSoft, borderColor: t.accentText, borderWidth: 1 }}>
          <Row>
            <Ionicons name="hourglass" size={24} color={t.accentText} />
            <Title size={15} style={{ flex: 1 }} accessibilityLiveRegion="assertive">
              Zeit abgelaufen – deine Antworten wurden automatisch abgegeben.
            </Title>
          </Row>
        </Card>
      ) : null}
      <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }} accessibilityLabel={`Ergebnis: ${p} Prozent, ${r} von ${list.length} richtig${exam ? `, IHK-Note ${note.note}, ${p >= 50 ? 'bestanden' : 'nicht bestanden'}` : ''}`}>
        <Celebration active={exam ? p >= 50 : p >= 81} />
        <AnimatedRing value={p / 100} size={150} stroke={14} from={p >= 81 ? '#4ADE80' : p >= 50 ? '#F2C14E' : '#F87171'} to={color}>
          <CountUp value={p} suffix="%" style={{ fontSize: 38, fontWeight: '800', color: t.text }} />
          <Muted style={{ fontSize: 13 }}>
            {r} von {list.length}
          </Muted>
        </AnimatedRing>
        <Title size={22} style={{ marginTop: 8 }}>
          {msg}
        </Title>
        <Row style={{ gap: 18, marginTop: 4 }}>
          {exam ? <Stat label="IHK-Note" value={`${note.note} (${note.label})`} /> : null}
          <Stat label="Zeit" value={`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')} min`} />
        </Row>
        {exam ? (
          <View style={{ backgroundColor: p >= 50 ? t.successSoft : t.errorSoft, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, marginTop: 6 }}>
            <Text style={{ color: p >= 50 ? t.success : t.error, fontWeight: '800' }}>{p >= 50 ? 'BESTANDEN' : 'NICHT BESTANDEN'}</Text>
          </View>
        ) : null}
      </Card>

      {startLevel ? <LevelUp from={startLevel} /> : null}

      {retries ? (
        <Card style={{ backgroundColor: t.accentSoft, borderColor: 'transparent' }}>
          <Row>
            <Text style={{ fontSize: 24 }}>🔁</Text>
            <View style={{ flex: 1 }}>
              <Title size={15}>Fehler direkt wiederholt</Title>
              <Muted style={{ fontSize: 13 }}>
                Beim Wiederholen hast du {fixed} von {wrong.length} Fehlern richtig gelöst. Gezählt wird für die Statistik nur der erste Versuch.
              </Muted>
            </View>
          </Row>
        </Card>
      ) : null}

      {sendState ? (
        <Card style={{ backgroundColor: sendState === 'error' ? t.errorSoft : t.primarySoft, borderColor: 'transparent' }}>
          <Row>
            <Ionicons
              name={sendState === 'sent' ? 'checkmark-circle' : sendState === 'error' ? 'alert-circle' : 'cloud-upload'}
              size={24}
              color={sendState === 'error' ? t.error : t.primary2}
            />
            <View style={{ flex: 1 }}>
              <Title size={15}>{params.title ?? 'Test'}</Title>
              <Muted style={{ fontSize: 13 }}>
                {sendState === 'sent'
                  ? params.mode === 'duel'
                    ? 'Ergebnis gespeichert. Sobald dein Gegner gespielt hat, siehst du unter „Duell", wer gewonnen hat.'
                    : 'Ergebnis wurde an deinen Ausbilder gesendet.'
                  : sendState === 'error'
                    ? 'Senden fehlgeschlagen – Server nicht erreichbar. Bitte später nochmal öffnen.'
                    : 'Ergebnis wird gesendet …'}
              </Muted>
            </View>
          </Row>
        </Card>
      ) : null}

      {wrong.length ? (
        <Button
          title={`${wrong.length} Fehler nochmal üben`}
          icon="refresh"
          variant="accent"
          onPress={() => router.replace({ pathname: '/quiz', params: { mode: 'ids', ids: wrong.map((w) => w.q.id).join(',') } })}
        />
      ) : null}
      {params.mode === 'smart' ? (
        <Button title="Nächste 10 Fragen" icon="flash" onPress={() => router.replace({ pathname: '/quiz', params: { ...params, k: String(Date.now()) } })} />
      ) : null}
      <Button title="Fertig" variant="secondary" onPress={onClose} />

      {wrong.length ? <Title style={{ marginTop: 10 }}>Das solltest du dir nochmal ansehen</Title> : null}
      {wrong.map(({ q, a }) => (
        <Card key={q.id}>
          <Muted style={{ fontSize: 12, marginBottom: 6 }}>
            {FACH[q.f].short} · {examLabel(q.x)} · Nr. {q.n}
          </Muted>
          <Title size={15} style={{ lineHeight: 21 }}>
            {q.q}
          </Title>
          {a?.length ? (
            a.map((i) => (
              <Row key={`c${i}`} style={{ marginTop: 8, alignItems: 'flex-start', gap: 8 }}>
                <Ionicons name={correctOf(q).includes(i) ? 'checkmark-circle' : 'close-circle'} size={18} color={correctOf(q).includes(i) ? t.success : t.error} />
                <Muted style={{ flex: 1 }}>Angekreuzt: {q.o[i]}</Muted>
              </Row>
            ))
          ) : (
            <Muted style={{ marginTop: 10 }}>Nicht beantwortet</Muted>
          )}
          {correctOf(q).map((i) => (
            <Row key={`r${i}`} style={{ marginTop: 6, alignItems: 'flex-start', gap: 8 }}>
              <Ionicons name="checkmark-circle" size={18} color={t.success} />
              <Text style={{ flex: 1, color: t.text, fontWeight: '600' }}>{q.o[i]}</Text>
            </Row>
          ))}
          <Explanation q={q} compact />
        </Card>
      ))}
    </ScrollView>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center' }}>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
      <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }}>{value}</Text>
    </View>
  );
}

/** Level-up: räumliche Karte, die sich aus der Tiefe nach vorn dreht – nur wenn wirklich ein Level erreicht wurde. */
function LevelUp({ from }: { from: number }) {
  const { state } = useProgress();
  const lvl = levelOf(computeXp(state));
  if (lvl.level <= from) return null;
  return (
    <PopIn>
      <Tilt3D style={{ borderRadius: 24 }} tilt={8}>
        <View accessible accessibilityRole="summary" accessibilityLabel={`Level-up! Du bist jetzt Level ${lvl.level}: ${levelTitle(lvl.level)}`} style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: '#0B1E46', padding: 20 }}>
          <Glow size={240} style={{ top: -110, right: -80 }} />
          <Shine delay={300} />
          <Row style={{ gap: 16 }}>
            <AnimatedRing value={lvl.into / lvl.need} size={72} stroke={8} track="rgba(255,255,255,0.16)" from="#22D3EE" to="#F2B640">
              <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>{lvl.level}</Text>
            </AnimatedRing>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#F2B640', fontSize: 12, fontWeight: '800', letterSpacing: 1.2 }}>LEVEL-UP</Text>
              <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800', marginTop: 2 }}>{levelTitle(lvl.level)}</Text>
              <Text style={{ color: '#E3EBFC', fontSize: 13, marginTop: 2 }}>
                Noch {lvl.need - lvl.into} XP bis Level {lvl.level + 1}
              </Text>
            </View>
          </Row>
        </View>
      </Tilt3D>
    </PopIn>
  );
}
