import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, Input, Muted, Row, SectionTitle } from '../components/ui';
import { EXTRA, FAECHER, QUESTION_BY_ID } from '../data';
import { useCustomQuestions } from '../lib/custom';
import { call, useAccount } from '../lib/account';
import { filterQuestions, shuffle } from '../lib/select';
import { FACH, LEHRJAHRE, THEMEN, useTheme } from '../lib/theme';

const COUNTS = [10, 15, 20, 25, 30];
const DUE = [
  { label: 'ohne Frist', days: 0 },
  { label: '3 Tage', days: 3 },
  { label: '1 Woche', days: 7 },
  { label: '2 Wochen', days: 14 },
];

interface Azubi {
  id: string;
  name: string;
  lehrjahr: number;
}

export default function TestNeu() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { account } = useAccount();
  // Vorauswahl, z. B. „Häufigste Fehler der Gruppe" aus dem Dashboard
  const preset = useLocalSearchParams<{ ids?: string; title?: string; lj?: string }>();
  const presetQs = useMemo(() => (preset.ids ?? '').split(',').map((id) => QUESTION_BY_ID[id]).filter(Boolean), [preset.ids]);
  const [lj, setLj] = useState('');
  const [fach, setFach] = useState('');
  const [thema, setThema] = useState('');
  const [src, setSrc] = useState<'ihk' | 'eigen' | 'beide'>('ihk');
  const { questions: custom } = useCustomQuestions();
  const [count, setCount] = useState(20);
  const [title, setTitle] = useState(preset.title ?? '');
  const [note, setNote] = useState('');
  const [to, setTo] = useState<'alle' | '1' | '2' | '3' | 'einzeln'>(preset.lj === '1' || preset.lj === '2' || preset.lj === '3' ? preset.lj : 'alle');
  const [picked, setPicked] = useState<string[]>([]);
  const [due, setDue] = useState(7);
  const [azubis, setAzubis] = useState<Azubi[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!account) return;
    call<{ azubis: Azubi[] }>(account.server, '/api/dashboard', { token: account.token })
      .then((r) => setAzubis([...r.azubis].sort((a, b) => a.lehrjahr - b.lehrjahr || a.name.localeCompare(b.name))))
      .catch(() => {});
  }, [account]);

  // Themen, die zu Lehrjahr + Fach passen
  const themen = useMemo(
    () => Object.keys(THEMEN).filter((k) => (!lj || String(THEMEN[k].lj) === lj) && filterQuestions({ f: fach || undefined, t: k }).length > 0),
    [lj, fach],
  );
  useEffect(() => {
    if (thema && !themen.includes(thema)) setThema('');
  }, [themen, thema]);

  const pool = useMemo(() => {
    const ihk = src === 'eigen' ? [] : filterQuestions({ f: fach || undefined, t: thema || undefined, lj: lj || undefined });
    const own = src === 'ihk' ? [] : EXTRA.filter((q) => (!fach || q.f === fach) && (!thema || q.t === thema) && (!lj || String(THEMEN[q.t]?.lj) === lj));
    return [...ihk, ...own];
  }, [fach, thema, lj, src, custom]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = presetQs.length || Math.min(count, pool.length);

  const autoTitle = [thema ? THEMEN[thema].name : fach ? FACH[fach as keyof typeof FACH].short : 'Gemischter Test', lj ? `${lj}. LJ` : ''].filter(Boolean).join(' · ');
  const receivers = to === 'einzeln' ? azubis.filter((a) => picked.includes(a.id)) : azubis.filter((a) => to === 'alle' || String(a.lehrjahr) === to);

  const send = async () => {
    if (!account) return;
    setBusy(true);
    setErr(null);
    try {
      const qids = (presetQs.length ? shuffle(presetQs) : shuffle(pool).slice(0, n)).map((q) => q.id);
      await call(account.server, '/api/tests', {
        token: account.token,
        body: {
          title: title.trim() || autoTitle,
          qids,
          note: note.trim(),
          due: due ? Date.now() + due * 86400000 : null,
          meta: { f: fach, t: thema, lj: Number(lj) || 0 },
          target: { lehrjahr: to === 'alle' || to === 'einzeln' ? 0 : Number(to), ids: to === 'einzeln' ? picked : [] },
        },
      });
      router.back();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 18, paddingTop: insets.top + 14, gap: 12, paddingBottom: 48, maxWidth: 800, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
      <Row>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={22} color={t.text} />
        </Pressable>
        <Text style={{ color: t.text, fontSize: 24, fontWeight: '800', flex: 1 }}>Neuer Test</Text>
      </Row>

      <SectionTitle>1 · Fragen auswählen</SectionTitle>
      {presetQs.length ? (
        <Card style={{ gap: 8 }}>
          <Text style={{ color: t.primary2, fontWeight: '700' }}>{presetQs.length} Fragen sind schon ausgewählt (häufigste Fehler der Gruppe).</Text>
          {presetQs.map((q) => (
            <Muted key={q.id} style={{ fontSize: 13 }} >
              • {q.q.length > 90 ? q.q.slice(0, 90) + ' …' : q.q}
            </Muted>
          ))}
        </Card>
      ) : (
      <Card style={{ gap: 12 }}>
        {custom.length ? (
          <>
            <Muted style={{ fontSize: 13, fontWeight: '700' }}>Quelle</Muted>
            <Row style={{ gap: 8, flexWrap: 'wrap' }}>
              <Chip label="IHK-Prüfungen" active={src === 'ihk'} onPress={() => setSrc('ihk')} />
              <Chip label={`Eigene Fragen (${custom.length})`} active={src === 'eigen'} onPress={() => setSrc('eigen')} />
              <Chip label="Beides" active={src === 'beide'} onPress={() => setSrc('beide')} />
            </Row>
          </>
        ) : null}
        <Muted style={{ fontSize: 13, fontWeight: '700' }}>Lehrjahr</Muted>
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
          <Chip label="Alle" active={!lj} onPress={() => setLj('')} />
          {LEHRJAHRE.map((j) => (
            <Chip key={j} label={`${j}. Lehrjahr`} active={lj === String(j)} onPress={() => setLj(String(j))} />
          ))}
        </Row>
        <Muted style={{ fontSize: 13, fontWeight: '700' }}>Fach</Muted>
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
          <Chip label="Alle" active={!fach} onPress={() => setFach('')} />
          {FAECHER.map((f) => (
            <Chip key={f} label={FACH[f].short} color={FACH[f].color} active={fach === f} onPress={() => setFach(f)} />
          ))}
        </Row>
        <Muted style={{ fontSize: 13, fontWeight: '700' }}>Thema</Muted>
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
          <Chip label="Alle Themen" active={!thema} onPress={() => setThema('')} />
          {themen.map((k) => (
            <Chip key={k} label={`${THEMEN[k].icon} ${THEMEN[k].name}`} active={thema === k} onPress={() => setThema(k)} />
          ))}
        </Row>
        <Muted style={{ fontSize: 13, fontWeight: '700' }}>Anzahl Fragen</Muted>
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
          {COUNTS.map((c) => (
            <Chip key={c} label={String(c)} active={count === c} onPress={() => setCount(c)} />
          ))}
        </Row>
        <Text style={{ color: pool.length ? t.primary2 : t.error, fontWeight: '700' }}>
          {pool.length} passende Fragen – der Test bekommt {n} zufällig ausgewählte.
        </Text>
      </Card>
      )}

      <SectionTitle>2 · An wen?</SectionTitle>
      <Card style={{ gap: 12 }}>
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
          <Chip label="Alle Azubis" active={to === 'alle'} onPress={() => setTo('alle')} />
          {LEHRJAHRE.map((j) => (
            <Chip key={j} label={`${j}. Lehrjahr`} active={to === String(j)} onPress={() => setTo(String(j) as '1')} />
          ))}
          <Chip label="Einzelne auswählen" active={to === 'einzeln'} onPress={() => setTo('einzeln')} />
        </Row>
        {to === 'einzeln' ? (
          <Row style={{ gap: 8, flexWrap: 'wrap' }}>
            {azubis.map((a) => (
              <Chip
                key={a.id}
                label={`${picked.includes(a.id) ? '✓ ' : ''}${a.name} (${a.lehrjahr}.)`}
                active={picked.includes(a.id)}
                onPress={() => setPicked(picked.includes(a.id) ? picked.filter((x) => x !== a.id) : [...picked, a.id])}
              />
            ))}
          </Row>
        ) : null}
        <Muted style={{ fontSize: 13 }}>
          Geht an {receivers.length} {receivers.length === 1 ? 'Azubi' : 'Azubis'}
          {to !== 'einzeln' ? ' (auch an alle, die später beitreten)' : ''}.
        </Muted>
      </Card>

      <SectionTitle>3 · Details</SectionTitle>
      <Card style={{ gap: 12 }}>
        <Muted style={{ fontSize: 13, fontWeight: '700' }}>Titel</Muted>
        <Input value={title} onChange={setTitle} placeholder={autoTitle} />
        <Muted style={{ fontSize: 13, fontWeight: '700' }}>Abgabe bis</Muted>
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
          {DUE.map((d) => (
            <Chip key={d.days} label={d.label} active={due === d.days} onPress={() => setDue(d.days)} />
          ))}
        </Row>
        <Muted style={{ fontSize: 13, fontWeight: '700' }}>Hinweis an die Azubis (optional)</Muted>
        <Input value={note} onChange={setNote} placeholder="z. B. Vorbereitung auf die Zwischenprüfung" />
      </Card>

      {err ? <Text style={{ color: t.error, fontWeight: '600' }}>{err}</Text> : null}
      <Button
        title={busy ? 'Wird gesendet …' : `Test an ${receivers.length} ${receivers.length === 1 ? 'Azubi' : 'Azubis'} schicken`}
        icon="paper-plane"
        onPress={send}
        disabled={busy || !n || (to === 'einzeln' && !picked.length)}
      />
    </ScrollView>
  );
}
