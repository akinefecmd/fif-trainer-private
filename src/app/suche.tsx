import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Explanation } from '../components/explanation';
import { QuestionImage } from '../components/question-image';
import { BackHeader, Button, Card, Chip, Input, Muted, Page, Row } from '../components/ui';
import { EXTRA, QUESTIONS, type Question } from '../data';
import { useCustomQuestions } from '../lib/custom';
import { useProgress } from '../lib/progress';
import { examLabel, FACH, THEMEN, useTheme } from '../lib/theme';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
const MAX = 60;
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');

export default function Suche() {
  const t = useTheme();
  const { questions: extra } = useCustomQuestions();
  const { state } = useProgress();
  const [text, setText] = useState('');
  const [fach, setFach] = useState('');

  const index = useMemo(() => [...QUESTIONS, ...EXTRA].map((q) => ({ q, hay: norm(`${q.q} ${q.o.join(' ')} ${q.e ?? ''} ${THEMEN[q.t]?.name ?? ''}`) })), [extra]); // eslint-disable-line react-hooks/exhaustive-deps

  const hits = useMemo(() => {
    const words = norm(text).split(/\s+/).filter((w) => w.length >= 2);
    if (!words.length) return [];
    return index.filter((x) => (!fach || x.q.f === fach) && words.every((w) => x.hay.includes(w))).map((x) => x.q);
  }, [index, text, fach]);

  return (
    <Page>
      <BackHeader title="Suche" subtitle={`${QUESTIONS.length + EXTRA.length} Fragen durchsuchen`} />
      <Input value={text} onChange={setText} placeholder="z. B. Lenkzeit, Tarifzone, Kündigung …" />
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>
        <Chip label="Alle Fächer" active={!fach} onPress={() => setFach('')} />
        {Object.entries(FACH).map(([k, v]) => (
          <Chip key={k} label={v.short} color={v.color} active={fach === k} onPress={() => setFach(k)} />
        ))}
      </Row>
      {text.trim().length >= 2 ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Muted>
            {hits.length} {hits.length === 1 ? 'Treffer' : 'Treffer'}
            {hits.length > MAX ? ` – die ersten ${MAX} angezeigt` : ''}
          </Muted>
          {hits.length ? (
            <Button
              title={`${Math.min(hits.length, 30)} üben`}
              icon="play"
              variant="secondary"
              style={{ paddingVertical: 8 }}
              onPress={() => router.push({ pathname: '/quiz', params: { mode: 'ids', ids: hits.slice(0, 30).map((q) => q.id).join(',') } })}
            />
          ) : null}
        </Row>
      ) : (
        <Muted>Mindestens 2 Buchstaben eingeben. Gesucht wird in Frage, Antworten, Erklärung und Thema.</Muted>
      )}
      {hits.slice(0, MAX).map((q) => (
        <Hit key={q.id} q={q} known={state.q[q.id]?.last} />
      ))}
    </Page>
  );
}

function Hit({ q, known }: { q: Question; known?: 0 | 1 }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ padding: 14, gap: 6 }}>
      <Pressable onPress={() => setOpen(!open)}>
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 7, backgroundColor: known === 1 ? t.success : known === 0 ? t.error : t.cardAlt }} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.text, fontSize: 15 }} numberOfLines={open ? undefined : 3}>
              {q.q}
            </Text>
            <Muted style={{ fontSize: 12, marginTop: 4 }}>
              {FACH[q.f].short} · {THEMEN[q.t]?.name} · {examLabel(q.x)}
              {q.x !== 'EIGEN' ? ` Nr. ${q.n}` : ''}
            </Muted>
          </View>
        </Row>
      </Pressable>
      {open ? (
        <View style={{ gap: 4, paddingLeft: 20 }}>
          <QuestionImage id={q.id} maxHeight={180} />
          {q.o.map((o, i) => (
            <Text key={i} style={{ color: i === q.a ? t.success : t.muted, fontWeight: i === q.a ? '700' : '400' }}>
              {LETTERS[i]}) {o}
            </Text>
          ))}
          <Explanation q={q} compact />
          <Button title="Diese Frage üben" variant="ghost" icon="play-outline" onPress={() => router.push({ pathname: '/quiz', params: { mode: 'ids', ids: q.id } })} />
        </View>
      ) : null}
    </Card>
  );
}
