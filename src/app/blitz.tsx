import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feedback, PopIn, PressableScale, Pulse } from '../components/motion';
import { QuestionImage } from '../components/question-image';
import { BackHeader, Button, Card, Muted, ProgressBar, Row, Title } from '../components/ui';
import type { Question } from '../data';
import { useProgress } from '../lib/progress';
import { pickSmart } from '../lib/select';
import { FACH, useTheme } from '../lib/theme';

const BEST = 'fif-blitz-best-v1';
const SECONDS = 60;
const L = ['A', 'B', 'C', 'D', 'E', 'F'];

type Phase = 'start' | 'count' | 'play' | 'done';

function haptic(ok: boolean) {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
}

/** Blitz-Runde: so viele Fragen wie möglich in 60 Sekunden. Serie = Bonuspunkte. */
export default function Blitz() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { state, answer, addSession } = useProgress();
  const [phase, setPhase] = useState<Phase>('start');
  const [count, setCount] = useState(3);
  const [list, setList] = useState<Question[]>([]);
  const [idx, setIdx] = useState(0);
  const [left, setLeft] = useState(SECONDS);
  const [score, setScore] = useState(0);
  const [right, setRight] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const endAt = useRef(0);

  useEffect(() => {
    AsyncStorage.getItem(BEST)
      .then((v) => setBest(Number(v) || 0))
      .catch(() => {});
  }, []);

  // 3-2-1-Countdown
  useEffect(() => {
    if (phase !== 'count') return;
    if (count === 0) {
      endAt.current = Date.now() + SECONDS * 1000;
      setPhase('play');
      return;
    }
    const id = setTimeout(() => setCount(count - 1), 700);
    return () => clearTimeout(id);
  }, [phase, count]);

  // Spielzeit
  useEffect(() => {
    if (phase !== 'play') return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) setPhase('done');
    }, 200);
    return () => clearInterval(id);
  }, [phase]);

  // Ergebnis speichern
  useEffect(() => {
    if (phase !== 'done') return;
    if (right + wrong > 0) addSession({ ts: Date.now(), mode: 'custom', n: right + wrong, r: right, secs: SECONDS, x: 'BLITZ' });
    if (score > best) {
      setBest(score);
      setNewBest(true);
      AsyncStorage.setItem(BEST, String(score)).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const begin = () => {
    setList(pickSmart(state.q, 80));
    setIdx(0);
    setScore(0);
    setRight(0);
    setWrong(0);
    setCombo(0);
    setMaxCombo(0);
    setPicked(null);
    setLeft(SECONDS);
    setNewBest(false);
    setCount(3);
    setPhase('count');
  };

  const choose = (i: number) => {
    if (picked !== null || phase !== 'play') return;
    const q = list[idx];
    const ok = i === q.a;
    setPicked(i);
    answer(q.id, ok);
    haptic(ok);
    if (ok) {
      const c = combo + 1;
      setCombo(c);
      setMaxCombo(Math.max(maxCombo, c));
      setRight(right + 1);
      setScore(score + 10 + Math.min(c - 1, 5) * 2);
    } else {
      setCombo(0);
      setWrong(wrong + 1);
    }
    setTimeout(
      () => {
        setPicked(null);
        setIdx((x) => (x + 1) % list.length);
      },
      ok ? 350 : 900,
    );
  };

  if (phase === 'start' || phase === 'done') {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 18, paddingTop: insets.top + 14, gap: 14, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
        <BackHeader title="Blitz-Runde" subtitle="60 Sekunden · so viele wie möglich" />
        {phase === 'done' ? (
          <PopIn>
            <Card style={{ alignItems: 'center', gap: 6 }}>
              <Text style={{ fontSize: 54 }}>{newBest ? '🏆' : right >= 8 ? '⚡' : '💪'}</Text>
              <Title size={22}>{newBest ? 'Neuer Rekord!' : 'Zeit ist um!'}</Title>
              <Text style={{ color: t.accent, fontSize: 44, fontWeight: '900' }}>{score}</Text>
              <Muted>Punkte</Muted>
              <Row style={{ gap: 18, marginTop: 8 }}>
                <Stat label="richtig" value={right} color={t.success} />
                <Stat label="falsch" value={wrong} color={t.error} />
                <Stat label="beste Serie" value={maxCombo} color={t.accent} />
              </Row>
            </Card>
          </PopIn>
        ) : (
          <Card style={{ gap: 10 }}>
            <Text style={{ fontSize: 46 }}>⚡</Text>
            <Title size={18}>So geht's</Title>
            <Muted>• Antippen, was richtig ist – die nächste Frage kommt sofort.</Muted>
            <Muted>• Jede richtige Antwort gibt 10 Punkte, eine Serie bringt Bonus.</Muted>
            <Muted>• Die Fragen sind passend für dich ausgewählt und zählen für deinen Fortschritt.</Muted>
          </Card>
        )}
        <Card>
          <Row>
            <Ionicons name="trophy" size={24} color="#F2A900" />
            <Title size={16} style={{ flex: 1 }}>
              Dein Rekord
            </Title>
            <Text style={{ color: t.text, fontWeight: '900', fontSize: 20 }}>{best}</Text>
          </Row>
        </Card>
        <Pulse>
          <Button title={phase === 'done' ? 'Nochmal!' : 'Los geht’s'} icon="flash" variant="accent" onPress={begin} />
        </Pulse>
        {phase === 'done' ? <Button title="Fertig" variant="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : null}
      </ScrollView>
    );
  }

  if (phase === 'count') {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
        <PopIn key={count}>
          <Text style={{ fontSize: 120, fontWeight: '900', color: t.accent }}>{count || 'Los!'}</Text>
        </PopIn>
      </View>
    );
  }

  const q = list[idx];
  const fach = FACH[q.f];
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 10 }}>
      <View style={{ paddingHorizontal: 18, gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row style={{ gap: 6 }}>
            <Ionicons name="timer" size={22} color={left <= 10 ? t.error : t.text} />
            <Text style={{ color: left <= 10 ? t.error : t.text, fontWeight: '900', fontSize: 22, fontVariant: ['tabular-nums'] }}>{left}s</Text>
          </Row>
          {combo >= 2 ? (
            <PopIn key={combo}>
              <Text style={{ color: t.accent, fontWeight: '900', fontSize: 16 }}>🔥 {combo}er-Serie</Text>
            </PopIn>
          ) : null}
          <Text style={{ color: t.text, fontWeight: '900', fontSize: 22 }}>{score}</Text>
        </Row>
        <ProgressBar value={left / SECONDS} color={left <= 10 ? t.error : t.accent} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 12, maxWidth: 820, width: '100%', alignSelf: 'center' }}>
        <PopIn key={idx} style={{ gap: 12 }}>
          <Muted style={{ color: fach.color, fontWeight: '700' }}>{fach.short}</Muted>
          <Text style={{ color: t.text, fontSize: 19, fontWeight: '700', lineHeight: 26 }}>{q.q}</Text>
          <QuestionImage id={q.id} maxHeight={200} />
          {q.o.map((o, i) => {
            const show = picked !== null;
            const isRight = show && i === q.a;
            const isWrong = show && i === picked && i !== q.a;
            return (
              <Feedback key={i} trigger={picked} kind={isWrong ? 'shake' : isRight && picked === q.a ? 'pop' : null}>
                <PressableScale
                  onPress={() => choose(i)}
                  haptic={false}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    padding: 14,
                    borderRadius: 16,
                    borderWidth: 2,
                    borderColor: isRight ? t.success : isWrong ? t.error : t.border,
                    backgroundColor: isRight ? t.successSoft : isWrong ? t.errorSoft : t.card,
                  }}
                >
                  <Text style={{ color: t.text, fontWeight: '800', width: 18 }}>{L[i]}</Text>
                  <Text style={{ color: t.text, fontSize: 15, flex: 1 }}>{o}</Text>
                </PressableScale>
              </Feedback>
            );
          })}
        </PopIn>
      </ScrollView>
    </View>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ color, fontSize: 22, fontWeight: '900' }}>{value}</Text>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
    </View>
  );
}
