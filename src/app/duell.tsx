import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackHeader, Button, Card, Muted, Row, SectionTitle, Title } from '../components/ui';
import { useAccount } from '../lib/account';
import { duelOutcome, duelQuestions, useDuels, type Duel } from '../lib/duels';
import { useApi } from '../lib/remote';
import { useTheme } from '../lib/theme';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function DuellScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { account } = useAccount();
  const azubi = account?.role === 'azubi';
  const { data, error, reload } = useDuels(azubi);
  const api = useApi();
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const play = (d: Pick<Duel, 'id' | 'qids'>, name: string) =>
    router.push({ pathname: '/quiz', params: { mode: 'duel', duelId: d.id, ids: d.qids.join(','), title: `Duell gegen ${name}` } });

  const challenge = async (id: string, name: string) => {
    setBusy(true);
    setErr(null);
    try {
      const qids = duelQuestions();
      const r = await api<{ id: string }>('/api/duels', { body: { to: id, qids } });
      setPicking(false);
      reload();
      play({ id: r.id, qids }, name);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const duels = data?.duels ?? [];
  const myTurn = duels.filter((d) => !d.mine);
  const waiting = duels.filter((d) => d.mine && !d.theirsDone);
  const finished = duels.filter((d) => d.mine && d.theirsDone);
  const wins = finished.filter((d) => duelOutcome(d) === 'win').length;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 18, paddingTop: insets.top + 14, gap: 12, paddingBottom: 48, maxWidth: 800, width: '100%', alignSelf: 'center' }}>
      <BackHeader title="Duell ⚔️" subtitle="Gleiche 10 Fragen – wer hat mehr richtig?" />
      {!azubi ? (
        <Card>
          <Muted>Duelle gibt es für Azubis in einer Lerngruppe. Tritt zuerst in der Rangliste einer Gruppe bei.</Muted>
        </Card>
      ) : !data && !error ? (
        <ActivityIndicator color={t.primary2} />
      ) : (
        <>
          {error ? <Muted style={{ color: t.error }}>{error}</Muted> : null}
          {finished.length ? (
            <Muted>
              Bilanz: {wins} Siege aus {finished.length} Duellen
            </Muted>
          ) : null}
          <Button title="Neues Duell starten" icon="flash" variant="accent" onPress={() => setPicking(!picking)} />
          {picking ? (
            <Card style={{ gap: 8 }}>
              <Title size={15}>Wen forderst du heraus?</Title>
              {(data?.opponents ?? []).map((o) => (
                <Pressable accessibilityRole="button" key={o.id} disabled={busy} onPress={() => challenge(o.id, o.name)}>
                  <Row style={{ paddingVertical: 8 }}>
                    <Ionicons name="person-circle" size={28} color={t.primary2} />
                    <Text style={{ flex: 1, color: t.text, fontWeight: '600' }}>{o.name}</Text>
                    <Muted style={{ fontSize: 12 }}>{o.lehrjahr}. LJ</Muted>
                  </Row>
                </Pressable>
              ))}
              {!data?.opponents.length ? <Muted>Noch niemand sonst in der Gruppe.</Muted> : null}
              {err ? <Muted style={{ color: t.error }}>{err}</Muted> : null}
              <Muted style={{ fontSize: 12 }}>Du spielst sofort, dein Gegner danach. Ergebnisse siehst du, wenn beide fertig sind.</Muted>
            </Card>
          ) : null}

          {myTurn.length ? <SectionTitle>Du bist dran</SectionTitle> : null}
          {myTurn.map((d) => (
            <Card key={d.id} onPress={() => play(d, d.opponent.name)} style={{ borderColor: t.accentText, borderWidth: 1.5 }}>
              <Row>
                <Text style={{ fontSize: 24 }}>⚔️</Text>
                <View style={{ flex: 1 }}>
                  <Title size={16}>{d.opponent.name} fordert dich heraus</Title>
                  <Muted style={{ fontSize: 13 }}>{d.qids.length} Fragen · jetzt spielen</Muted>
                </View>
                <Ionicons name="play-circle" size={30} color={t.accentText} />
              </Row>
            </Card>
          ))}

          {waiting.length ? <SectionTitle>Warten auf Gegner</SectionTitle> : null}
          {waiting.map((d) => (
            <Card key={d.id}>
              <Row>
                <Ionicons name="hourglass-outline" size={22} color={t.muted} />
                <View style={{ flex: 1 }}>
                  <Title size={15}>{d.opponent.name}</Title>
                  <Muted style={{ fontSize: 13 }}>
                    Du: {d.mine?.r}/{d.mine?.n} in {fmt(d.mine?.secs ?? 0)} – {d.opponent.name} hat noch nicht gespielt
                  </Muted>
                </View>
              </Row>
            </Card>
          ))}

          {finished.length ? <SectionTitle>Ergebnisse</SectionTitle> : null}
          {finished.map((d) => {
            const o = duelOutcome(d);
            return (
              <Card key={d.id}>
                <Row>
                  <Text style={{ fontSize: 24 }}>{o === 'win' ? '🏆' : o === 'loss' ? '😤' : '🤝'}</Text>
                  <View style={{ flex: 1 }}>
                    <Title size={15}>
                      {o === 'win' ? 'Gewonnen' : o === 'loss' ? 'Verloren' : 'Unentschieden'} gegen {d.opponent.name}
                    </Title>
                    <Muted style={{ fontSize: 13 }}>
                      Du {d.mine?.r}/{d.mine?.n} ({fmt(d.mine?.secs ?? 0)}) · {d.opponent.name} {d.theirs?.r}/{d.theirs?.n} ({fmt(d.theirs?.secs ?? 0)})
                    </Muted>
                  </View>
                  <Pressable accessibilityRole="button" onPress={() => challenge(d.opponent.id, d.opponent.name)} hitSlop={8} disabled={busy}>
                    <Text style={{ color: t.primary2, fontWeight: '700' }}>Revanche</Text>
                  </Pressable>
                </Row>
              </Card>
            );
          })}
          {!duels.length ? <Muted style={{ textAlign: 'center' }}>Noch keine Duelle. Fordere jemanden heraus! 💪</Muted> : null}
        </>
      )}
    </ScrollView>
  );
}
