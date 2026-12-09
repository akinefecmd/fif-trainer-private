import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Chip, Muted, PageTitle, ProgressBar, Row, Screen, SectionTitle, Title } from '../../components/ui';
import { EXAMS, FAECHER } from '../../data';
import { useProgress } from '../../lib/progress';
import { filterQuestions } from '../../lib/select';
import { FACH, THEMEN, examLabel, useTheme } from '../../lib/theme';

const COUNTS = ['10', '20', '30', 'alle'];

export default function Ueben() {
  const t = useTheme();
  const { state } = useProgress();
  const [fach, setFach] = useState<string>('');
  const [count, setCount] = useState('10');

  const themen = useMemo(
    () =>
      Object.keys(THEMEN)
        .map((k) => {
          const qs = filterQuestions({ f: fach || undefined, t: k });
          let r = 0,
            n = 0;
          for (const q of qs) {
            const s = state.q[q.id];
            if (s) {
              n++;
              if (s.last === 1) r++;
            }
          }
          return { k, total: qs.length, seen: n, ok: r };
        })
        .filter((x) => x.total > 0),
    [fach, state.q],
  );

  const start = (params: Record<string, string>) =>
    router.push({ pathname: '/quiz', params: { mode: 'custom', n: count === 'alle' ? '9999' : count, ...(fach ? { f: fach } : {}), ...params } });

  const color = fach ? FACH[fach as keyof typeof FACH].color : t.primary;

  return (
    <Screen>
      <PageTitle title="Üben" subtitle="Wähle Fach und Thema – du bekommst sofort Feedback mit Lösung." />

      <SectionTitle>Fach</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip label="Alle Fächer" active={!fach} onPress={() => setFach('')} />
        {FAECHER.map((f) => (
          <Chip key={f} label={FACH[f].short} active={fach === f} color={FACH[f].color} onPress={() => setFach(f)} />
        ))}
      </View>

      <SectionTitle>Anzahl Fragen</SectionTitle>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {COUNTS.map((c) => (
          <Chip key={c} label={c === 'alle' ? 'Alle' : c} active={count === c} color={color} onPress={() => setCount(c)} />
        ))}
      </View>

      <Card onPress={() => start({})} style={{ backgroundColor: color, borderColor: color }}>
        <Row>
          <Ionicons name="shuffle" size={26} color="#fff" />
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>Gemischt üben</Text>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 }}>
              {fach ? FACH[fach as keyof typeof FACH].short : 'Alle Fächer'} · alle Themen
            </Text>
          </View>
          <Ionicons name="play-circle" size={32} color="#fff" />
        </Row>
      </Card>

      <Card onPress={() => router.push('/karten')}>
        <Row>
          <Ionicons name="albums" size={26} color={t.primary2} />
          <View style={{ flex: 1 }}>
            <Title size={16}>Karteikarten</Title>
            <Muted style={{ fontSize: 13 }}>Offene Aufgaben mit Lernkartei (Leitner-System)</Muted>
          </View>
          <Ionicons name="chevron-forward" size={20} color={t.muted} />
        </Row>
      </Card>

      <SectionTitle>Nach Thema</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {themen.map(({ k, total, seen, ok }) => (
          <Card key={k} onPress={() => start({ t: k })} style={{ width: '47.8%', padding: 14 }}>
            <Text style={{ fontSize: 28 }}>{THEMEN[k].icon}</Text>
            <Title size={14} style={{ marginTop: 8, minHeight: 36 }}>
              {THEMEN[k].name}
            </Title>
            <Muted style={{ fontSize: 12, marginTop: 4, marginBottom: 8 }}>
              {total} Fragen{seen ? ` · ${Math.round((ok / seen) * 100)} % richtig` : ''}
            </Muted>
            <ProgressBar value={seen / total} color={color} height={6} />
          </Card>
        ))}
      </View>

      <SectionTitle>Nach Prüfung</SectionTitle>
      <Card style={{ padding: 6 }}>
        {EXAMS.map((x, i) => {
          const qs = filterQuestions({ x, f: fach || undefined });
          const seen = qs.filter((q) => state.q[q.id]).length;
          return (
            <View key={x}>
              {i > 0 && <View style={{ height: 1, backgroundColor: t.border, marginHorizontal: 12 }} />}
              <Pressable
                onPress={() => router.push({ pathname: '/quiz', params: { mode: 'custom', x, n: '9999', ordered: '1', ...(fach ? { f: fach } : {}) } })}
                style={({ pressed }) => ({ padding: 12, borderRadius: 16, backgroundColor: pressed ? t.cardAlt : 'transparent' })}
              >
                <Row>
                  <Text style={{ fontSize: 20 }}>{x[0] === 'S' ? '☀️' : '❄️'}</Text>
                  <View style={{ flex: 1 }}>
                    <Title size={15}>{examLabel(x)}</Title>
                    <Muted style={{ fontSize: 12 }}>
                      {seen}/{qs.length} bearbeitet
                    </Muted>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={t.muted} />
                </Row>
              </Pressable>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}
