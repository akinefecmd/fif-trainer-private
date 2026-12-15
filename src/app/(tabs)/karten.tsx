import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { CatalogEmpty } from '../../components/catalog-empty';
import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Card, IconBubble, Muted, PageTitle, Row, Screen, SectionTitle, Title, type IconName } from '../../components/ui';
import { CARDS, FAECHER, QUESTIONS } from '../../data';
import { useProgress } from '../../lib/progress';
import { dueCards } from '../../lib/select';
import { FACH, useTheme } from '../../lib/theme';

const BOXES = ['Neu', 'Fach 1', 'Fach 2', 'Fach 3', 'Fach 4', 'Gelernt'];

export default function Karten() {
  const t = useTheme();
  const { state } = useProgress();
  const due = useMemo(() => dueCards(state.c).length, [state.c]);
  const boxes = useMemo(() => {
    const b = [0, 0, 0, 0, 0, 0];
    for (const c of CARDS) b[state.c[c.id]?.box ?? 0]++;
    return b;
  }, [state.c]);
  const max = Math.max(...boxes, 1);

  if (!QUESTIONS.length) {
    return (
      <Screen>
        <PageTitle title="Karteikarten" />
        <CatalogEmpty />
      </Screen>
    );
  }

  return (
    <Screen>
      <PageTitle title="Karteikarten" subtitle="Offene Prüfungsfragen zum Selbst-Abfragen – mit Wiederholung im richtigen Abstand." />

      <Card onPress={() => router.push({ pathname: '/karten-lernen', params: {} })} style={{ backgroundColor: '#7C3AED', borderColor: '#7C3AED' }}>
        <Row>
          <Ionicons name="albums" size={28} color="#fff" />
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>{due ? `${due} Karten fällig` : 'Alles wiederholt ✨'}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 }}>{due ? 'Jetzt eine Runde mit bis zu 20 Karten' : 'Trotzdem eine Runde üben'}</Text>
          </View>
          <Ionicons name="play-circle" size={32} color="#fff" />
        </Row>
      </Card>

      <SectionTitle>Lernstand</SectionTitle>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 120 }}>
          {boxes.map((n, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 13 }}>{n}</Text>
              <View style={{ width: '100%', height: Math.max(6, (n / max) * 80), borderRadius: 8, backgroundColor: i === 5 ? t.success : i === 0 ? t.border : '#8B5CF6', opacity: i === 0 || i === 5 ? 1 : 0.45 + i * 0.12 }} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          {BOXES.map((b) => (
            <Muted key={b} style={{ flex: 1, textAlign: 'center', fontSize: 10 }}>
              {b}
            </Muted>
          ))}
        </View>
      </Card>

      <SectionTitle>Nach Fach</SectionTitle>
      {FAECHER.map((f) => {
        const total = CARDS.filter((c) => c.f === f).length;
        if (!total) return null;
        const d = dueCards(state.c, { f }).length;
        return (
          <Card key={f} onPress={() => router.push({ pathname: '/karten-lernen', params: { f } })}>
            <Row>
              <IconBubble icon={FACH[f].icon as IconName} color={FACH[f].color} />
              <View style={{ flex: 1 }}>
                <Title size={16}>{FACH[f].short}</Title>
                <Muted style={{ fontSize: 13 }}>
                  {total} Karten · {d} fällig
                </Muted>
              </View>
              <Ionicons name="chevron-forward" size={20} color={t.muted} />
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}
