import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BackHeader, Button, Card, Chip, Input, Muted, Page, Row, SectionTitle, Title } from '../components/ui';
import { correctOf, FAECHER, type Fach } from '../data';
import { agoLabel, useAccount } from '../lib/account';
import { useCustomQuestions, type CustomQuestion } from '../lib/custom';
import { useProgress } from '../lib/progress';
import { errText, useApi } from '../lib/remote';
import { FACH, THEMEN, useTheme } from '../lib/theme';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export default function Fragen() {
  const t = useTheme();
  const { account } = useAccount();
  const trainer = account?.role === 'ausbilder';
  const { questions, reload } = useCustomQuestions();
  const { state } = useProgress();
  const ids = questions.map((q) => q.id);
  const done = questions.filter((q) => state.q[q.id]?.last === 1).length;

  return (
    <Page>
      <BackHeader title="Eigene Fragen" subtitle={trainer ? 'Fragen aus eurem Betrieb – für alle Azubis' : 'Vom Ausbilder erstellt'} />
      {!account ? <Muted>Tritt zuerst unter „Rangliste“ deiner Lerngruppe bei.</Muted> : null}
      {trainer ? <Editor onSaved={reload} /> : null}
      {!trainer && questions.length ? (
        <Card style={{ backgroundColor: t.primary, borderColor: t.primary }} onPress={() => router.push({ pathname: '/quiz', params: { mode: 'ids', ids: ids.join(',') } })}>
          <Row>
            <Ionicons name="play-circle" size={34} color="#fff" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>Alle {questions.length} Fragen üben</Text>
              <Text style={{ color: '#ffffffcc', fontSize: 13 }}>{done} davon zuletzt richtig beantwortet</Text>
            </View>
          </Row>
        </Card>
      ) : null}
      <SectionTitle>{questions.length} {questions.length === 1 ? 'Frage' : 'Fragen'}</SectionTitle>
      {account && !questions.length ? <Muted>{trainer ? 'Noch keine eigenen Fragen. Leg oben die erste an.' : 'Dein Ausbilder hat noch keine eigenen Fragen erstellt.'}</Muted> : null}
      {[...questions].reverse().map((q) => (
        <QuestionCard key={q.id} q={q} trainer={trainer} onDeleted={reload} />
      ))}
      <Muted style={{ fontSize: 12 }}>
        Eigene Fragen zählen nicht zur IHK-Prüfungsreife, können aber geübt und in Tests verschickt werden. Bitte keine Fragen aus urheberrechtlich geschützten Prüfungen abtippen.
      </Muted>
    </Page>
  );
}

function QuestionCard({ q, trainer, onDeleted }: { q: CustomQuestion; trainer: boolean; onDeleted: () => void }) {
  const t = useTheme();
  const api = useApi();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const del = async () => {
    if (!confirm) return setConfirm(true);
    await api(`/api/questions/${q.id}`, { method: 'DELETE' }).catch(() => {});
    onDeleted();
  };
  return (
    <Card style={{ gap: 8, padding: 14 }}>
      <Pressable accessibilityRole="button" onPress={() => setOpen(!open)}>
        <Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>{q.q}</Text>
        <Muted style={{ fontSize: 12, marginTop: 4 }}>
          {FACH[q.f].short} · {THEMEN[q.t]?.icon} {THEMEN[q.t]?.name} · {q.by} · {agoLabel(q.ts)}
        </Muted>
      </Pressable>
      {open ? (
        <View style={{ gap: 4 }}>
          {q.o.map((o, i) => (
            <Text key={i} style={{ color: correctOf(q).includes(i) ? t.success : t.text, fontWeight: correctOf(q).includes(i) ? '700' : '400' }}>
              {LETTERS[i]}) {o} {correctOf(q).includes(i) ? '✓' : ''}
            </Text>
          ))}
          {q.e ? <Muted style={{ marginTop: 4 }}>💡 {q.e}</Muted> : null}
          {trainer ? <Button title={confirm ? 'Wirklich löschen? Nochmal tippen' : 'Frage löschen'} icon="trash-outline" variant="ghost" onPress={del} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

function Editor({ onSaved }: { onSaved: () => void }) {
  const t = useTheme();
  const api = useApi();
  const [f, setF] = useState<Fach>('PuB');
  const [th, setTh] = useState('');
  const [q, setQ] = useState('');
  const [o, setO] = useState(['', '', '', '']);
  // Richtige Antworten (Indizes). Eine = Einfachauswahl, mehrere = Mehrfachauswahl (Azubis kreuzen alle an).
  const [a, setA] = useState<number[]>([0]);
  const [e, setE] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      // leere Antworten entfernen, richtige Antwort mitverschieben
      const filled = o.map((x, i) => ({ x: x.trim(), i })).filter((x) => x.x);
      const na = filled.map((x, j) => (a.includes(x.i) ? j : -1)).filter((j) => j >= 0);
      await api('/api/questions', { body: { f, t: th, q, o: filled.map((x) => x.x), a: na.length === 1 ? na[0] : na, e } });
      setQ('');
      setO(['', '', '', '']);
      setA([0]);
      setE('');
      setMsg({ ok: true, text: 'Frage gespeichert – sie ist jetzt bei allen Azubis verfügbar.' });
      onSaved();
    } catch (err) {
      setMsg({ ok: false, text: errText(err) });
    } finally {
      setBusy(false);
    }
  };

  const filledCount = o.filter((x) => x.trim()).length;
  const ok = q.trim().length >= 5 && th && filledCount >= 2 && a.length >= 1 && a.every((i) => o[i]?.trim()) && a.length < filledCount;
  const toggle = (i: number) => setA(a.includes(i) ? a.filter((x) => x !== i) : [...a, i].sort((x, y) => x - y));

  return (
    <Card style={{ gap: 10 }}>
      <Title size={16}>Neue Frage</Title>
      <Muted style={{ fontSize: 13, fontWeight: '700' }}>Fach</Muted>
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>
        {FAECHER.map((x) => (
          <Chip key={x} label={FACH[x].short} color={FACH[x].color} active={f === x} onPress={() => setF(x)} />
        ))}
      </Row>
      <Muted style={{ fontSize: 13, fontWeight: '700' }}>Thema</Muted>
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>
        {Object.keys(THEMEN).map((k) => (
          <Chip key={k} label={`${THEMEN[k].icon} ${THEMEN[k].name}`} active={th === k} onPress={() => setTh(k)} />
        ))}
      </Row>
      <Muted style={{ fontSize: 13, fontWeight: '700' }}>Frage</Muted>
      <Input value={q} onChange={setQ} placeholder="Frage eingeben" multiline lines={2} />
      <Muted style={{ fontSize: 13, fontWeight: '700' }}>Antworten – richtige antippen (mehrere möglich = Mehrfachauswahl)</Muted>
      {o.map((x, i) => (
        <Row key={i} style={{ gap: 8 }}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: a.includes(i) }}
            aria-checked={a.includes(i)}
            accessibilityLabel={`Antwort ${LETTERS[i]} ist richtig`}
            onPress={() => toggle(i)}
            style={{ width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: a.includes(i) ? t.success : t.cardAlt, borderWidth: 1, borderColor: a.includes(i) ? t.success : t.inputBorder }}
          >
            <Text style={{ color: a.includes(i) ? t.onColor : t.text, fontWeight: '800' }}>{a.includes(i) ? '✓' : LETTERS[i]}</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Input value={x} onChange={(v) => setO(o.map((y, j) => (j === i ? v : y)))} placeholder={`Antwort ${LETTERS[i]}${i >= 2 ? ' (optional)' : ''}`} />
          </View>
        </Row>
      ))}
      {o.length < 6 ? <Button title="Weitere Antwort" icon="add" variant="ghost" onPress={() => setO([...o, ''])} /> : null}
      <Muted style={{ fontSize: 13, fontWeight: '700' }}>Erklärung (optional)</Muted>
      <Input value={e} onChange={setE} placeholder="Warum ist das richtig?" multiline lines={2} />
      {a.length > 1 ? <Muted style={{ fontSize: 12 }}>Mehrfachauswahl: {a.length} richtige Antworten. Azubis müssen genau diese ankreuzen.</Muted> : null}
      {a.length >= filledCount && filledCount >= 2 ? <Muted style={{ fontSize: 12, color: t.error }}>Mindestens eine Antwort muss falsch sein.</Muted> : null}
      {msg ? <Text accessibilityLiveRegion="polite" style={{ color: msg.ok ? t.success : t.error, fontWeight: '600' }}>{msg.text}</Text> : null}
      <Button title={busy ? 'Speichert …' : 'Frage speichern'} icon="save-outline" onPress={save} disabled={busy || !ok} />
    </Card>
  );
}
