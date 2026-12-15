import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { CatalogEmpty } from '../../components/catalog-empty';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Chip, IconBubble, Muted, PageTitle, ProgressBar, Row, Screen, SectionTitle, Title, type IconName } from '../../components/ui';
import { EXAMS, FAECHER, type Fach, QUESTIONS } from '../../data';
import { useCustomQuestions } from '../../lib/custom';
import { useProgress, type QStat } from '../../lib/progress';
import { filterQuestions, type Filter } from '../../lib/select';
import { FACH, LEHRJAHRE, THEMEN, examLabel, useTheme } from '../../lib/theme';

const COUNTS = ['10', '20', '30', 'alle'];
type SortBy = 'thema' | 'fach' | 'lehrjahr';

const LJ_INFO: Record<number, { title: string; sub: string; icon: string }> = {
  1: { title: '1. Lehrjahr', sub: 'Kunden, Sicherheit, Ausbildungsrecht, Fahrzeugtechnik', icon: '🌱' },
  2: { title: '2. Lehrjahr', sub: 'Recht, Tarife, Lenk- & Ruhezeiten, Leitstelle', icon: '🚦' },
  3: { title: '3. Lehrjahr', sub: 'Fahr- & Dienstplanung, Kalkulation, Wirtschaft', icon: '🎓' },
};

function stats(flt: Filter, q: Record<string, QStat>) {
  const qs = filterQuestions(flt);
  let seen = 0,
    ok = 0;
  for (const x of qs) {
    const s = q[x.id];
    if (s) {
      seen++;
      if (s.last === 1) ok++;
    }
  }
  return { total: qs.length, seen, ok };
}

export default function Ueben() {
  const t = useTheme();
  const { state } = useProgress();
  const [fach, setFach] = useState<string>('');
  const [count, setCount] = useState('10');
  const [sortBy, setSortBy] = useState<SortBy>('thema');
  const { questions: custom } = useCustomQuestions();

  const start = (params: Record<string, string>, withFach = true) =>
    router.push({ pathname: '/quiz', params: { mode: 'custom', n: count === 'alle' ? '9999' : count, ...(withFach && fach ? { f: fach } : {}), ...params } });

  const color = fach ? FACH[fach as Fach].color : t.primary;
  const fachFilter = sortBy !== 'fach';

  if (!QUESTIONS.length) {
    return (
      <Screen>
        <PageTitle title="Üben" />
        <CatalogEmpty />
      </Screen>
    );
  }

  return (
    <Screen>
      <PageTitle title="Üben" subtitle="Aufgaben nach Thema, Fach oder Lehrjahr – mit Lösung und Erklärung." />

      <Pressable accessibilityRole="button"
        onPress={() => router.push('/suche')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.card, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: t.border }}
      >
        <Ionicons name="search" size={18} color={t.muted} />
        <Text style={{ color: t.muted, fontSize: 15 }}>Fragen durchsuchen …</Text>
      </Pressable>

      {custom.length ? (
        <Card onPress={() => router.push('/fragen')} style={{ padding: 14 }}>
          <Row>
            <IconBubble icon="create" color="#8B5CF6" />
            <View style={{ flex: 1 }}>
              <Title size={16}>Fragen vom Ausbilder</Title>
              <Muted style={{ fontSize: 13 }}>{custom.length} eigene Fragen aus eurem Betrieb</Muted>
            </View>
            <Ionicons name="chevron-forward" size={20} color={t.muted} />
          </Row>
        </Card>
      ) : null}

      <Card onPress={() => router.push('/szenarien')} style={{ padding: 14 }}>
        <Row>
          <IconBubble icon="mic" color="#0EA5E9" />
          <View style={{ flex: 1 }}>
            <Title size={16}>Mündliche Prüfung üben</Title>
            <Muted style={{ fontSize: 13 }}>Situationen aus dem Fahrdienst – laut antworten, dann selbst prüfen</Muted>
          </View>
          <Ionicons name="chevron-forward" size={20} color={t.muted} />
        </Row>
      </Card>

      <SectionTitle>Sortieren nach</SectionTitle>
      <View style={{ flexDirection: 'row', backgroundColor: t.cardAlt, borderRadius: 14, padding: 4 }}>
        {(['thema', 'fach', 'lehrjahr'] as SortBy[]).map((s) => (
          <Pressable accessibilityRole="button"
            key={s}
            onPress={() => setSortBy(s)}
            style={{ flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center', backgroundColor: sortBy === s ? t.card : 'transparent' }}
          >
            <Text style={{ color: sortBy === s ? t.text : t.muted, fontWeight: '800', fontSize: 14 }}>{{ thema: 'Thema', fach: 'Fach', lehrjahr: 'Lehrjahr' }[s]}</Text>
          </Pressable>
        ))}
      </View>

      {fachFilter ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip label="Alle Fächer" active={!fach} onPress={() => setFach('')} />
          {FAECHER.map((f) => (
            <Chip key={f} label={FACH[f].short} active={fach === f} color={FACH[f].color} onPress={() => setFach(f)} />
          ))}
        </View>
      ) : null}

      <Row style={{ gap: 8 }}>
        <Muted style={{ fontSize: 13, fontWeight: '700' }}>Fragen pro Runde</Muted>
        {COUNTS.map((c) => (
          <Chip key={c} label={c === 'alle' ? 'Alle' : c} active={count === c} color={color} onPress={() => setCount(c)} />
        ))}
      </Row>

      {sortBy === 'thema' ? (
        <>
          <Card onPress={() => start({})} style={{ backgroundColor: color, borderColor: color }}>
            <Row>
              <Ionicons name="shuffle" size={26} color="#fff" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>Gemischt üben</Text>
                <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, marginTop: 2 }}>{fach ? FACH[fach as Fach].short : 'Alle Fächer'} · alle Themen</Text>
              </View>
              <Ionicons name="play-circle" size={32} color="#fff" />
            </Row>
          </Card>
          <SectionTitle>Themen</SectionTitle>
          <ThemeGrid keys={Object.keys(THEMEN)} flt={{ f: fach || undefined }} color={color} onStart={(k) => start({ t: k })} />
        </>
      ) : null}

      {sortBy === 'fach'
        ? FAECHER.map((f) => {
            const s = stats({ f }, state.q);
            const keys = Object.keys(THEMEN).filter((k) => filterQuestions({ f, t: k }).length);
            return (
              <View key={f} style={{ gap: 10 }}>
                <Card onPress={() => start({ f }, false)} style={{ backgroundColor: FACH[f].color, borderColor: FACH[f].color }}>
                  <Row>
                    <IconBubble icon={FACH[f].icon as IconName} color="#ffffff" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>{FACH[f].short}</Text>
                      <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>
                        {s.total} Fragen · {s.seen} bearbeitet · gemischt üben
                      </Text>
                    </View>
                    <Ionicons name="play-circle" size={32} color="#fff" />
                  </Row>
                </Card>
                <Card style={{ padding: 6 }}>
                  {keys.map((k, i) => (
                    <ThemeRow key={k} k={k} flt={{ f, t: k }} color={FACH[f].color} first={i === 0} onPress={() => start({ f, t: k }, false)} />
                  ))}
                </Card>
              </View>
            );
          })
        : null}

      {sortBy === 'lehrjahr'
        ? LEHRJAHRE.map((j) => {
            const s = stats({ f: fach || undefined, lj: String(j) }, state.q);
            const keys = Object.keys(THEMEN).filter((k) => THEMEN[k].lj === j);
            return (
              <View key={j} style={{ gap: 10 }}>
                <Card onPress={() => start({ lj: String(j) })}>
                  <Row>
                    <Text style={{ fontSize: 30 }}>{LJ_INFO[j].icon}</Text>
                    <View style={{ flex: 1 }}>
                      <Title size={17}>{LJ_INFO[j].title}</Title>
                      <Muted style={{ fontSize: 12 }}>{LJ_INFO[j].sub}</Muted>
                      <Muted style={{ fontSize: 12, marginTop: 2 }}>
                        {s.total} Fragen · {s.seen ? `${Math.round((s.ok / s.seen) * 100)} % richtig` : 'noch nicht geübt'}
                      </Muted>
                    </View>
                    <Ionicons name="play-circle" size={32} color={color} />
                  </Row>
                  <View style={{ marginTop: 12 }}>
                    <ProgressBar value={s.total ? s.seen / s.total : 0} color={color} height={6} />
                  </View>
                </Card>
                <ThemeGrid keys={keys} flt={{ f: fach || undefined }} color={color} onStart={(k) => start({ t: k })} />
              </View>
            );
          })
        : null}

      {sortBy === 'lehrjahr' ? (
        <Muted style={{ fontSize: 11 }}>Die Zuordnung der Themen zu den Lehrjahren ist eine Orientierung am Ausbildungsrahmenplan.</Muted>
      ) : null}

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

      <SectionTitle>Nach Prüfung</SectionTitle>
      <Card style={{ padding: 6 }}>
        {EXAMS.map((x, i) => {
          const qs = filterQuestions({ x, f: fach || undefined });
          const seen = qs.filter((q) => state.q[q.id]).length;
          return (
            <View key={x}>
              {i > 0 && <View style={{ height: 1, backgroundColor: t.border, marginHorizontal: 12 }} />}
              <Pressable accessibilityRole="button"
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

function ThemeGrid({ keys, flt, color, onStart }: { keys: string[]; flt: Filter; color: string; onStart: (k: string) => void }) {
  const { state } = useProgress();
  const items = useMemo(() => keys.map((k) => ({ k, ...stats({ ...flt, t: k }, state.q) })).filter((x) => x.total > 0), [keys, flt.f, state.q]);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {items.map(({ k, total, seen, ok }) => (
        <Card key={k} onPress={() => onStart(k)} style={{ width: '47.8%', padding: 14 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 28 }}>{THEMEN[k].icon}</Text>
            <Muted style={{ fontSize: 11, fontWeight: '700' }}>{THEMEN[k].lj}. LJ</Muted>
          </Row>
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
  );
}

function ThemeRow({ k, flt, color, first, onPress }: { k: string; flt: Filter; color: string; first: boolean; onPress: () => void }) {
  const t = useTheme();
  const { state } = useProgress();
  const s = stats(flt, state.q);
  return (
    <View>
      {!first && <View style={{ height: 1, backgroundColor: t.border, marginHorizontal: 12 }} />}
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ padding: 12, borderRadius: 16, backgroundColor: pressed ? t.cardAlt : 'transparent', gap: 6 })}>
        <Row>
          <Text style={{ fontSize: 20 }}>{THEMEN[k].icon}</Text>
          <View style={{ flex: 1 }}>
            <Title size={14}>{THEMEN[k].name}</Title>
            <Muted style={{ fontSize: 12 }}>
              {s.total} Fragen · {THEMEN[k].lj}. Lehrjahr{s.seen ? ` · ${Math.round((s.ok / s.seen) * 100)} % richtig` : ''}
            </Muted>
          </View>
          <Ionicons name="chevron-forward" size={18} color={t.muted} />
        </Row>
        <ProgressBar value={s.total ? s.seen / s.total : 0} color={color} height={4} />
      </Pressable>
    </View>
  );
}
