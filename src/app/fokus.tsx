import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { Pulse } from '../components/motion';
import { BackHeader, Button, Card, Chip, Muted, Page, Ring, Row, Title } from '../components/ui';
import { dayKey } from '../lib/progress';
import { useTheme } from '../lib/theme';

const STORE = 'fif-fokus-v1';
const PRESETS = [
  { label: '25 / 5', work: 25, rest: 5 },
  { label: '45 / 10', work: 45, rest: 10 },
  { label: '15 / 3', work: 15, rest: 3 },
];

interface Log {
  day: string;
  today: number; // Minuten heute
  total: number; // Minuten insgesamt
  sessions: number;
}

/** Fokus-Timer (Pomodoro): konzentriert lernen, dann kurze Pause. */
export default function Fokus() {
  const t = useTheme();
  const [preset, setPreset] = useState(0);
  const [phase, setPhase] = useState<'work' | 'rest'>('work');
  const [running, setRunning] = useState(false);
  const [left, setLeft] = useState(PRESETS[0].work * 60);
  const [log, setLog] = useState<Log>({ day: dayKey(), today: 0, total: 0, sessions: 0 });
  const endAt = useRef(0);
  const p = PRESETS[preset];
  const full = (phase === 'work' ? p.work : p.rest) * 60;

  useEffect(() => {
    AsyncStorage.getItem(STORE)
      .then((s) => {
        if (!s) return;
        const l: Log = JSON.parse(s);
        setLog(l.day === dayKey() ? l : { ...l, day: dayKey(), today: 0 });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        setRunning(false);
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        if (phase === 'work') {
          const next = { day: dayKey(), today: (log.day === dayKey() ? log.today : 0) + p.work, total: log.total + p.work, sessions: log.sessions + 1 };
          setLog(next);
          AsyncStorage.setItem(STORE, JSON.stringify(next)).catch(() => {});
          setPhase('rest');
          setLeft(p.rest * 60);
        } else {
          setPhase('work');
          setLeft(p.work * 60);
        }
      }
    }, 250);
    return () => clearInterval(id);
  }, [running, phase, p, log]);

  const toggle = () => {
    if (running) {
      setRunning(false);
      return;
    }
    endAt.current = Date.now() + left * 1000;
    setRunning(true);
  };
  const reset = (i = preset) => {
    setRunning(false);
    setPhase('work');
    setLeft(PRESETS[i].work * 60);
  };

  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  const color = phase === 'work' ? t.primary2 : t.accentText;

  return (
    <Page>
      <BackHeader title="Fokus-Timer" subtitle="Konzentriert lernen, dann kurz Pause" />
      <Row style={{ gap: 8 }}>
        {PRESETS.map((x, i) => (
          <Chip
            key={x.label}
            label={x.label}
            active={preset === i}
            onPress={() => {
              setPreset(i);
              reset(i);
            }}
          />
        ))}
      </Row>
      <Card style={{ alignItems: 'center', gap: 14, paddingVertical: 26 }}>
        <Muted style={{ fontWeight: '800', color, textTransform: 'uppercase', letterSpacing: 1 }}>{phase === 'work' ? 'Lernzeit' : 'Pause'}</Muted>
        <Pulse active={running} amount={0.02}>
          <Ring value={left / full} size={220} stroke={14} color={color}>
            <Text style={{ color: t.text, fontSize: 52, fontWeight: '900', fontVariant: ['tabular-nums'] }}>
              {mm}:{ss}
            </Text>
          </Ring>
        </Pulse>
        <Muted style={{ textAlign: 'center' }}>
          {phase === 'work' ? 'Ablenkungen weg, nur noch Lernen – du schaffst das.' : 'Kurz aufstehen, trinken, durchatmen.'}
        </Muted>
        <Row style={{ gap: 10, alignSelf: 'stretch' }}>
          <Button title={running ? 'Pause' : left === full ? 'Starten' : 'Weiter'} icon={running ? 'pause' : 'play'} variant={running ? 'secondary' : 'accent'} onPress={toggle} style={{ flex: 1 }} />
          <Button title="" icon="refresh" variant="secondary" onPress={() => reset()} style={{ width: 56 }} />
        </Row>
        {phase === 'work' ? (
          <Button title="Nebenbei Fragen üben" icon="flash" variant="ghost" onPress={() => router.push({ pathname: '/quiz', params: { mode: 'smart', n: '10' } })} />
        ) : null}
      </Card>
      <Card>
        <Row style={{ justifyContent: 'space-around' }}>
          <View style={{ alignItems: 'center' }}>
            <Title size={22}>{log.day === dayKey() ? log.today : 0}</Title>
            <Muted style={{ fontSize: 12 }}>Minuten heute</Muted>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Title size={22}>{Math.round(log.total / 6) / 10}</Title>
            <Muted style={{ fontSize: 12 }}>Stunden gesamt</Muted>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Title size={22}>{log.sessions}</Title>
            <Muted style={{ fontSize: 12 }}>Fokus-Runden</Muted>
          </View>
        </Row>
      </Card>
      <Muted style={{ fontSize: 12, textAlign: 'center' }}>Der Timer läuft weiter, wenn du kurz die App wechselst. Am Ende vibriert das Handy, solange die App offen ist.</Muted>
    </Page>
  );
}
