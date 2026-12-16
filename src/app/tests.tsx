import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Input, Muted, ProgressBar, Row, SectionTitle, Title } from '../components/ui';
import { QUESTION_BY_ID } from '../data';
import { call, useAccount } from '../lib/account';
import { dueLabel, useTests, type TestInfo } from '../lib/tests';
import { FACH, ihkNote, THEMEN, useTheme } from '../lib/theme';

export default function Tests() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { account } = useAccount();
  const { tests, error, reload } = useTests();
  const trainer = account?.role === 'ausbilder';

  if (!account) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
        <Muted style={{ textAlign: 'center' }}>Tritt zuerst unter „Rangliste“ deiner Lerngruppe bei.</Muted>
        <Button title="Zur Rangliste" onPress={() => router.replace('/rangliste')} />
      </View>
    );
  }

  const open = (tests ?? []).filter((x) => !x.result);
  const done = (tests ?? []).filter((x) => x.result);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 18, paddingTop: insets.top + 14, gap: 14, paddingBottom: 48, maxWidth: 900, width: '100%', alignSelf: 'center' }}>
      <Row>
        <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={22} color={t.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.text, fontSize: 26, fontWeight: '800' }}>Tests</Text>
          <Muted>{trainer ? 'Tests an deine Azubis schicken und auswerten' : 'Vom Ausbilder für dich'}</Muted>
        </View>
      </Row>

      {trainer ? <Button title="Neuen Test erstellen" icon="add-circle" onPress={() => router.push('/test-neu')} /> : null}
      {error ? <Text style={{ color: t.error, fontWeight: '600' }}>{error}</Text> : null}
      {!tests && !error ? <ActivityIndicator color={t.primary2} style={{ marginTop: 30 }} /> : null}

      {tests && trainer ? (
        tests.length ? (
          tests.map((x) => <TrainerTest key={x.id} test={x} onDeleted={reload} />)
        ) : (
          <Muted style={{ textAlign: 'center', marginTop: 20 }}>Noch keine Tests verschickt.</Muted>
        )
      ) : null}

      {tests && !trainer ? (
        <>
          <SectionTitle>Offen ({open.length})</SectionTitle>
          {open.length ? open.map((x) => <AzubiTest key={x.id} test={x} />) : <Muted>Alles erledigt – kein offener Test. 🎉</Muted>}
          {done.length ? <SectionTitle>Erledigt</SectionTitle> : null}
          {done.map((x) => (
            <AzubiTest key={x.id} test={x} />
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

function metaLabel(x: TestInfo): string {
  const parts: string[] = [];
  if (x.meta.f) parts.push((FACH as Record<string, { short: string }>)[x.meta.f]?.short ?? x.meta.f);
  if (x.meta.t) parts.push(THEMEN[x.meta.t]?.name ?? x.meta.t);
  if (x.meta.lj) parts.push(`${x.meta.lj}. Lehrjahr`);
  return parts.length ? parts.join(' · ') : 'Gemischt';
}

function Grade({ r, n }: { r: number; n: number }) {
  const t = useTheme();
  const p = n ? Math.round((r / n) * 100) : 0;
  const note = ihkNote(p);
  const c = p >= 81 ? t.success : p >= 50 ? t.accentText : t.error;
  return (
    <View style={{ alignItems: 'center', minWidth: 64 }}>
      <Text style={{ color: c, fontSize: 22, fontWeight: '900' }}>{note.note}</Text>
      <Muted style={{ fontSize: 11 }}>{p} %</Muted>
    </View>
  );
}

function AzubiTest({ test: x }: { test: TestInfo }) {
  const t = useTheme();
  const due = dueLabel(x.due);
  const [prompt, setPrompt] = useState(false);
  const [testPassword, setTestPassword] = useState('');
  const start = () => {
    if (!testPassword) return;
    router.push({ pathname: '/quiz', params: { mode: 'test', testId: x.id, ids: x.qids.join(','), title: x.title, testPassword } });
  };
  return (
    <Card onPress={x.result ? undefined : () => setPrompt(true)} style={{ gap: 8 }}>
      <Row>
        <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: x.result ? t.successSoft : t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={x.result ? 'checkmark-done' : 'document-text'} size={24} color={x.result ? t.success : t.accentText} />
        </View>
        <View style={{ flex: 1 }}>
          <Title size={16}>{x.title}</Title>
          <Muted style={{ fontSize: 12 }}>
            {x.qids.length} Fragen · {metaLabel(x)} · von {x.by}
          </Muted>
          {due && !x.result ? <Text style={{ color: due.late ? t.error : t.muted, fontSize: 12, fontWeight: '700', marginTop: 2 }}>{due.text}</Text> : null}
        </View>
        {x.result ? <Grade r={x.result.r} n={x.result.n} /> : <Ionicons name="play-circle" size={34} color={t.primary2} />}
      </Row>
      {x.note ? <Muted style={{ fontSize: 13, fontStyle: 'italic' }}>„{x.note}“</Muted> : null}
      {prompt && !x.result ? (
        <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: t.border, paddingTop: 10 }}>
          <Muted style={{ fontSize: 13, fontWeight: '700' }}>Test-Passwort</Muted>
          <Input value={testPassword} onChange={setTestPassword} placeholder="Test-Passwort eingeben" secure />
          <Row style={{ gap: 8 }}>
            <View style={{ flex: 1 }}><Button title="Abbrechen" variant="secondary" onPress={() => { setPrompt(false); setTestPassword(''); }} /></View>
            <View style={{ flex: 1 }}><Button title="Test starten" icon="play" onPress={start} disabled={!testPassword} /></View>
          </Row>
        </View>
      ) : null}
    </Card>
  );
}

function TrainerTest({ test: x, onDeleted }: { test: TestInfo; onDeleted: () => void }) {
  const t = useTheme();
  const { account } = useAccount();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const people = x.assignees ?? [];
  const doneP = people.filter((p) => p.result);
  const avg = doneP.length ? doneP.reduce((s, p) => s + p.result!.r / p.result!.n, 0) / doneP.length : 0;
  const due = dueLabel(x.due);
  const target = x.target?.ids.length ? `${x.target.ids.length} ausgewählte Azubis` : x.target?.lehrjahr ? `${x.target.lehrjahr}. Lehrjahr` : 'alle Azubis';

  // Fragen, die am häufigsten falsch waren
  const wrongCount: Record<string, number> = {};
  for (const p of doneP) for (const id of p.result!.wrong ?? []) wrongCount[id] = (wrongCount[id] ?? 0) + 1;
  const hardest = Object.entries(wrongCount).sort((a, b) => b[1] - a[1]).slice(0, 3);

  const del = async () => {
    if (!confirm) return setConfirm(true);
    if (!account) return;
    await call(account.server, `/api/tests/${x.id}`, { token: account.token, method: 'DELETE' }).catch(() => {});
    onDeleted();
  };

  return (
    <Card onPress={() => setOpen(!open)} style={{ gap: 10 }}>
      <Row>
        <View style={{ flex: 1 }}>
          <Title size={16}>{x.title}</Title>
          <Muted style={{ fontSize: 12 }}>
            {x.qids.length} Fragen · {metaLabel(x)} · an {target}
          </Muted>
          {due ? <Text style={{ color: due.late ? t.error : t.muted, fontSize: 12, fontWeight: '600' }}>{due.text}</Text> : null}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: t.text, fontWeight: '800', fontSize: 16 }}>
            {doneP.length}/{people.length}
          </Text>
          <Muted style={{ fontSize: 11 }}>abgegeben</Muted>
        </View>
      </Row>
      <ProgressBar value={people.length ? doneP.length / people.length : 0} color={t.primary2} height={6} />
      {doneP.length ? (
        <Muted style={{ fontSize: 13 }}>
          Ø {Math.round(avg * 100)} % · Ø Note {ihkNote(Math.round(avg * 100)).note}
        </Muted>
      ) : null}

      {open ? (
        <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: t.border, paddingTop: 10 }}>
          {[...people]
            .sort((a, b) => (b.result ? b.result.r / b.result.n : -1) - (a.result ? a.result.r / a.result.n : -1))
            .map((p) => (
              <Row key={p.id} style={{ justifyContent: 'space-between' }}>
                <Text style={{ color: t.text, fontSize: 14, flex: 1 }}>
                  {p.name} <Text style={{ color: t.muted, fontSize: 12 }}>· {p.lehrjahr}. LJ</Text>
                </Text>
                {p.result ? (
                  <Text style={{ color: p.result.r / p.result.n >= 0.5 ? t.success : t.error, fontWeight: '700', fontSize: 14 }}>
                    {p.result.r}/{p.result.n} · Note {ihkNote(Math.round((p.result.r / p.result.n) * 100)).note}
                  </Text>
                ) : (
                  <Text style={{ color: due?.late ? t.error : t.muted, fontSize: 13 }}>offen</Text>
                )}
              </Row>
            ))}
          {hardest.length ? (
            <View style={{ gap: 4, marginTop: 6 }}>
              <Muted style={{ fontSize: 12, fontWeight: '700' }}>Am häufigsten falsch</Muted>
              {hardest.map(([id, c]) => (
                <Text key={id} style={{ color: t.text, fontSize: 13 }} numberOfLines={2}>
                  {c}× – {QUESTION_BY_ID[id]?.q ?? id}
                </Text>
              ))}
            </View>
          ) : null}
          {x.note ? <Muted style={{ fontSize: 12 }}>Hinweis: {x.note}</Muted> : null}
          <Button title={confirm ? 'Wirklich löschen? Nochmal tippen' : 'Test löschen'} icon="trash-outline" variant="ghost" onPress={del} />
        </View>
      ) : null}
    </Card>
  );
}
