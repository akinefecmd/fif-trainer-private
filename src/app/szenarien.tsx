import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Muted, ProgressBar, Row, Title } from '../components/ui';
import { SZENARIEN, type Szenario } from '../data/szenarien';
import { useProgress } from '../lib/progress';
import { shuffle } from '../lib/select';
import { THEMEN, useTheme } from '../lib/theme';

/** Mündliche Prüfung üben: Situation lesen, laut antworten, dann mit den Stichpunkten selbst prüfen. */
export default function Szenarien() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { state, rateCard } = useProgress();
  const [list] = useState<Szenario[]>(() => {
    const now = Date.now();
    const due = SZENARIEN.filter((s) => (state.c[s.id]?.due ?? 0) <= now);
    return shuffle(due.length ? due : SZENARIEN).slice(0, 8);
  });
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState(false);
  const [ticked, setTicked] = useState<number[]>([]);
  const [good, setGood] = useState(0);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const done = idx >= list.length;
  const s = list[idx];

  const rate = (ok: boolean) => {
    rateCard(s.id, ok);
    if (ok) setGood(good + 1);
    setIdx(idx + 1);
    setShown(false);
    setTicked([]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 8 }}>
      <View style={{ paddingHorizontal: 18, gap: 12, paddingBottom: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" onPress={close} hitSlop={12} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={22} color={t.text} />
          </Pressable>
          <Text style={{ color: t.text, fontWeight: '700', fontSize: 15 }}>{done ? 'Fertig' : `Szenario ${idx + 1} / ${list.length}`}</Text>
          <View style={{ width: 40 }} />
        </Row>
        <ProgressBar value={Math.min(idx, list.length) / list.length} color="#0EA5E9" />
      </View>

      {done ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 14 }}>
          <Text style={{ fontSize: 48 }}>🎤</Text>
          <Title size={20}>
            {good} von {list.length} gut gekonnt
          </Title>
          <Muted style={{ textAlign: 'center' }}>Szenarien, die noch nicht saßen, kommen bald wieder. Tipp: Übe zu zweit – einer spielt den Fahrgast oder Prüfer.</Muted>
          <Button title="Fertig" onPress={close} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 140, gap: 14 }}>
          <Text style={{ color: t.muted, fontWeight: '700' }}>
            {THEMEN[s.t]?.icon} {THEMEN[s.t]?.name}
          </Text>
          <Title size={22}>{s.title}</Title>
          <Card style={{ gap: 8 }}>
            <Muted style={{ fontSize: 12, fontWeight: '700' }}>SITUATION</Muted>
            <Text style={{ color: t.text, fontSize: 16, lineHeight: 23 }}>{s.situation}</Text>
          </Card>
          <Card style={{ gap: 8, backgroundColor: t.primarySoft, borderColor: 'transparent' }}>
            <Muted style={{ fontSize: 12, fontWeight: '700' }}>DEINE AUFGABE</Muted>
            <Text style={{ color: t.text, fontSize: 16, lineHeight: 23, fontWeight: '600' }}>{s.task}</Text>
          </Card>
          {!shown ? (
            <Muted style={{ textAlign: 'center' }}>Antworte laut (oder schreib dir Stichpunkte auf). Dann vergleiche.</Muted>
          ) : (
            <Card style={{ gap: 10 }}>
              <Title size={16}>Hast du das genannt?</Title>
              <Muted style={{ fontSize: 13 }}>Tippe alles an, was du (sinngemäß) gesagt hast.</Muted>
              {s.points.map((p, i) => {
                const on = ticked.includes(i);
                return (
                  <Pressable accessibilityRole="button" key={i} onPress={() => setTicked(on ? ticked.filter((x) => x !== i) : [...ticked, i])}>
                    <Row style={{ alignItems: 'flex-start', gap: 10 }}>
                      <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? t.success : t.muted} />
                      <Text style={{ flex: 1, color: t.text, fontSize: 15, lineHeight: 21 }}>{p}</Text>
                    </Row>
                  </Pressable>
                );
              })}
              {s.tip ? <Muted style={{ fontSize: 13, marginTop: 4 }}>💡 {s.tip}</Muted> : null}
              <Text style={{ color: t.primary2, fontWeight: '700', marginTop: 4 }}>
                {ticked.length} von {s.points.length} Punkten
              </Text>
            </Card>
          )}
        </ScrollView>
      )}

      {!done ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 18, paddingBottom: insets.bottom + 14, backgroundColor: t.bg, borderTopWidth: 1, borderTopColor: t.border, flexDirection: 'row', gap: 10 }}>
          {!shown ? (
            <Button title="Lösungspunkte zeigen" icon="eye" onPress={() => setShown(true)} style={{ flex: 1 }} />
          ) : (
            <>
              <Button title="Nochmal üben" variant="secondary" onPress={() => rate(false)} style={{ flex: 1 }} />
              <Button title="Gut gekonnt" icon="checkmark" variant={ticked.length >= s.points.length * 0.7 ? 'primary' : 'secondary'} onPress={() => rate(true)} style={{ flex: 1 }} />
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}
