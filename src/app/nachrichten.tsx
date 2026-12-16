import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Switch, Text, View } from 'react-native';
import { BackHeader, Button, Card, Chip, Input, Muted, Page, Row, SectionTitle, Title } from '../components/ui';
import { useAccount } from '../lib/account';
import { useNews, type News } from '../lib/news';
import { agoLabel } from '../lib/account';
import { errText, targetLabel, useApi, useRemote } from '../lib/remote';
import { LEHRJAHRE, useTheme } from '../lib/theme';

interface Azubi {
  id: string;
  name: string;
  lehrjahr: number;
  inactive?: boolean;
}

export default function Nachrichten() {
  const { account } = useAccount();
  const trainer = account?.role === 'ausbilder';
  const { news, error, reload, markSeen, seen } = useNews();
  const [seenAtOpen] = useState(() => seen);

  // Beim Ansehen als gelesen markieren
  useEffect(() => {
    if (news) markSeen();
  }, [news, markSeen]);

  if (!account) {
    return (
      <Page>
        <BackHeader title="Nachrichten" />
        <Muted>Tritt zuerst unter „Rangliste“ deiner Lerngruppe bei.</Muted>
      </Page>
    );
  }

  return (
    <Page>
      <BackHeader title="Nachrichten" subtitle={trainer ? 'Ankündigungen an deine Azubis' : 'Vom Ausbilder'} />
      {trainer ? <Compose onSent={reload} /> : null}
      {error ? <Text style={{ color: '#E5484D', fontWeight: '600' }}>{error}</Text> : null}
      {!news && !error ? <ActivityIndicator style={{ marginTop: 20 }} /> : null}
      {news && !news.length ? <Muted style={{ textAlign: 'center', marginTop: 20 }}>Noch keine Nachrichten.</Muted> : null}
      {news?.length ? <SectionTitle>{trainer ? 'Verschickt' : 'Alle Nachrichten'}</SectionTitle> : null}
      {news?.map((n) => <NewsCard key={n.id} n={n} fresh={!trainer && n.ts > seenAtOpen} trainer={trainer} onDeleted={reload} />)}
    </Page>
  );
}

function NewsCard({ n, fresh, trainer, onDeleted }: { n: News; fresh: boolean; trainer: boolean; onDeleted: () => void }) {
  const t = useTheme();
  const api = useApi();
  const [confirm, setConfirm] = useState(false);
  const del = async () => {
    if (!confirm) return setConfirm(true);
    await api(`/api/news/${n.id}`, { method: 'DELETE' }).catch(() => {});
    onDeleted();
  };
  return (
    <Card style={{ gap: 8, borderColor: n.important ? t.accentText : fresh ? t.primary2 : t.border, borderWidth: n.important || fresh ? 1.5 : undefined }}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Ionicons name={n.important ? 'alert-circle' : 'megaphone-outline'} size={22} color={n.important ? t.accentText : t.primary2} />
        <View style={{ flex: 1 }}>
          <Title size={16}>
            {n.title} {fresh ? <Text style={{ color: t.primary2, fontSize: 12 }}>● neu</Text> : null}
          </Title>
          <Muted style={{ fontSize: 12 }}>
            {n.by} · {agoLabel(n.ts)}
            {trainer ? ` · ${targetLabel(n.target)}` : ''}
          </Muted>
        </View>
      </Row>
      {n.text ? <Text style={{ color: t.text, fontSize: 15, lineHeight: 21 }}>{n.text}</Text> : null}
      {trainer ? <Button title={confirm ? 'Wirklich löschen? Nochmal tippen' : 'Löschen'} icon="trash-outline" variant="ghost" onPress={del} /> : null}
    </Card>
  );
}

function Compose({ onSent }: { onSent: () => void }) {
  const t = useTheme();
  const api = useApi();
  const { data } = useRemote<{ azubis: Azubi[] }>('/api/dashboard');
  const azubis = useMemo(() => (data?.azubis ?? []).filter((a) => !a.inactive).sort((a, b) => a.name.localeCompare(b.name)), [data]);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [important, setImportant] = useState(false);
  const [to, setTo] = useState<string>('alle');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const receivers = to === 'einzeln' ? picked.length : azubis.filter((a) => to === 'alle' || String(a.lehrjahr) === to).length;

  const send = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await api('/api/news', {
        body: { title, text, important, target: { lehrjahr: to === 'alle' || to === 'einzeln' ? 0 : Number(to), ids: to === 'einzeln' ? picked : [] } },
      });
      setTitle('');
      setText('');
      setImportant(false);
      setPicked([]);
      setMsg({ ok: true, text: 'Nachricht verschickt.' });
      onSent();
    } catch (e) {
      setMsg({ ok: false, text: errText(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ gap: 10 }}>
      <Title size={16}>Neue Nachricht</Title>
      <Input value={title} onChange={setTitle} placeholder="Betreff, z. B. „Berufsschule fällt aus“" />
      <Input value={text} onChange={setText} placeholder="Text (optional)" multiline lines={4} />
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>
        <Chip label="Alle" active={to === 'alle'} onPress={() => setTo('alle')} />
        {LEHRJAHRE.map((j) => (
          <Chip key={j} label={`${j}. LJ`} active={to === String(j)} onPress={() => setTo(String(j))} />
        ))}
        <Chip label="Einzelne" active={to === 'einzeln'} onPress={() => setTo('einzeln')} />
      </Row>
      {to === 'einzeln' ? (
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
          {azubis.map((a) => (
            <Chip
              key={a.id}
              label={`${picked.includes(a.id) ? '✓ ' : ''}${a.name}`}
              active={picked.includes(a.id)}
              onPress={() => setPicked(picked.includes(a.id) ? picked.filter((x) => x !== a.id) : [...picked, a.id])}
            />
          ))}
        </Row>
      ) : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={{ color: t.text, flex: 1 }}>Als wichtig markieren</Text>
        <Switch value={important} onValueChange={setImportant} trackColor={{ true: t.accentText, false: t.inputBorder }} accessibilityLabel="Als wichtig markieren" />
      </Row>
      {msg ? <Text style={{ color: msg.ok ? t.success : t.error, fontWeight: '600' }}>{msg.text}</Text> : null}
      <Button
        title={busy ? 'Wird gesendet …' : `An ${receivers} ${receivers === 1 ? 'Azubi' : 'Azubis'} senden`}
        icon="send"
        onPress={send}
        disabled={busy || title.trim().length < 2 || (to === 'einzeln' && !picked.length)}
      />
    </Card>
  );
}
