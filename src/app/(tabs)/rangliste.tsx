import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, Muted, PageTitle, ProgressBar, Ring, Row, SectionTitle, Title } from '../../components/ui';
import { FAECHER } from '../../data';
import { agoLabel, call, defaultServer, useAccount } from '../../lib/account';
import { saveText } from '../../lib/share';
import { useProgress } from '../../lib/progress';
import { computeReadiness, noteExact, pct, TIER_ORDER, TIERS, tierOf } from '../../lib/readiness';
import { TierBadge, TierList, type Entry } from '../../components/rank';
import { FACH, useTheme } from '../../lib/theme';


export default function Rangliste() {
  const { account, loaded } = useAccount();
  if (!loaded) return null;
  return account ? <Board /> : <JoinScreen />;
}

// ---------------------------------------------------------------- Beitreten
function JoinScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { join } = useAccount();
  const [server, setServer] = useState(defaultServer());
  const [name, setName] = useState('');
  const [groupCode, setGroupCode] = useState('');
  const [trainer, setTrainer] = useState(false);
  const [trainerCode, setTrainerCode] = useState('');
  const [lehrjahr, setLehrjahr] = useState(1);
  const [showName, setShowName] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await join({ server, name, groupCode, trainerCode: trainer ? trainerCode : undefined, lehrjahr, showName });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 18, paddingTop: insets.top + 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <PageTitle title="Rangliste" subtitle="Lernt zusammen als Gruppe – wer ist schon prüfungsreif?" />
      <Card style={{ gap: 6, backgroundColor: t.primarySoft, borderColor: t.primarySoft }}>
        <Row>
          <Text style={{ fontSize: 30 }}>🏆</Text>
          <View style={{ flex: 1 }}>
            <Title size={16}>Eurer Lerngruppe beitreten</Title>
            <Muted style={{ fontSize: 13 }}>Den Gruppencode bekommst du von deinem Ausbilder. Geteilt werden nur Prozentwerte und Lernzeiten – keine einzelnen Antworten.</Muted>
          </View>
        </Row>
      </Card>

      <Card style={{ gap: 14 }}>
        <Field label="Dein Name" value={name} onChange={setName} placeholder="z. B. Lena K." />
        <Field label="Gruppencode" value={groupCode} onChange={setGroupCode} placeholder="FIF-XXXXXX" caps />
        {!trainer ? (
          <View style={{ gap: 8 }}>
            <Label>Ausbildungsjahr</Label>
            <Row style={{ gap: 8 }}>
              {[1, 2, 3].map((j) => (
                <Chip key={j} label={`${j}. Lehrjahr`} active={lehrjahr === j} onPress={() => setLehrjahr(j)} />
              ))}
            </Row>
          </View>
        ) : null}
        {!trainer ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Title size={15}>Name in der Rangliste zeigen</Title>
              <Muted style={{ fontSize: 12 }}>Aus: Du erscheinst als „Anonym“. Ausbilder sehen deinen Namen.</Muted>
            </View>
            <Switch value={showName} onValueChange={setShowName} trackColor={{ true: t.primary2 }} />
          </Row>
        ) : null}
        <Pressable onPress={() => setTrainer(!trainer)}>
          <Row>
            <Ionicons name={trainer ? 'checkbox' : 'square-outline'} size={22} color={t.primary2} />
            <Text style={{ color: t.text, fontSize: 15, fontWeight: '600' }}>Ich bin Ausbilder/in</Text>
          </Row>
        </Pressable>
        {trainer ? <Field label="Ausbilder-Code" value={trainerCode} onChange={setTrainerCode} placeholder="AUSB-XXXXXX" caps /> : null}
        <Field label="Server-Adresse" value={server} onChange={setServer} placeholder="z. B. 192.168.178.20:8787" hint="Steht im Fenster, in dem der Server läuft." />
        {err ? <Text style={{ color: t.error, fontWeight: '600' }}>{err}</Text> : null}
        <Button title={busy ? 'Verbinde …' : 'Beitreten'} icon="log-in-outline" onPress={submit} disabled={busy || name.trim().length < 2 || !groupCode || !server} />
      </Card>
    </ScrollView>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <Text style={{ color: t.muted, fontSize: 13, fontWeight: '700' }}>{children}</Text>;
}

function Field({ label, value, onChange, placeholder, caps, hint }: { label: string; value: string; onChange: (s: string) => void; placeholder?: string; caps?: boolean; hint?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <TextInput
        value={value}
        onChangeText={(s) => onChange(caps ? s.toUpperCase() : s)}
        placeholder={placeholder}
        placeholderTextColor={t.muted}
        autoCapitalize={caps ? 'characters' : 'words'}
        autoCorrect={false}
        style={{ backgroundColor: t.cardAlt, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: t.text, borderWidth: 1, borderColor: t.border }}
      />
      {hint ? <Muted style={{ fontSize: 12 }}>{hint}</Muted> : null}
    </View>
  );
}

// ---------------------------------------------------------------- Rangliste
function Board() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { account, syncNow, lastSync, syncError, update, logout } = useAccount();
  const { state } = useProgress();
  const mine = useMemo(() => computeReadiness(state), [state]);
  const [list, setList] = useState<Entry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState<'tier' | 'week'>('tier');
  const [refreshing, setRefreshing] = useState(false);
  const [confirmOut, setConfirmOut] = useState(false);
  const isAzubi = account?.role === 'azubi';

  const load = useCallback(async () => {
    if (!account) return;
    await syncNow();
    try {
      const r = await call<{ list: Entry[] }>(account.server, '/api/leaderboard', { token: account.token });
      setList(r.list);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [account, syncNow]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (!account) return null;
  const tier = tierOf(mine.readiness);
  const sorted = [...(list ?? [])].sort((a, b) => b.readiness - a.readiness);
  const myRank = sorted.findIndex((e) => e.me) + 1;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ padding: 18, paddingTop: insets.top + 16, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <PageTitle title="Rangliste" subtitle={account.groupName} />

      {account.role === 'ausbilder' ? (
        <Card onPress={() => router.push('/ausbilder')} style={{ backgroundColor: t.primary, borderColor: t.primary }}>
          <Row>
            <Ionicons name="speedometer" size={30} color="#fff" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>Ausbilder-Dashboard öffnen</Text>
              <Text style={{ color: '#ffffffcc', fontSize: 13 }}>Lernstand, Aktivität und Schwachstellen aller Azubis</Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color="#fff" />
          </Row>
        </Card>
      ) : (
        <Card style={{ gap: 14 }}>
          <Row style={{ gap: 16 }}>
            <Ring value={mine.readiness / 100} size={96} stroke={10} color={TIERS[tier].color}>
              <Text style={{ color: t.text, fontSize: 22, fontWeight: '800' }}>{pct(mine.readiness)}</Text>
            </Ring>
            <View style={{ flex: 1, gap: 4 }}>
              <Muted style={{ fontSize: 12, fontWeight: '700' }}>WENN HEUTE PRÜFUNG WÄRE</Muted>
              <Row style={{ gap: 8 }}>
                <TierBadge tier={tier} size={30} />
                <Title size={18}>Note {noteExact(mine.readiness).toFixed(1).replace('.', ',')}</Title>
              </Row>
              <Muted style={{ fontSize: 13 }}>
                {myRank ? `Platz ${myRank} von ${sorted.length}` : 'Wird gleich übertragen …'}
                {tier !== '1' ? ` · noch ${Math.ceil(TIERS[TIER_ORDER[TIER_ORDER.indexOf(tier) - 1]].min - mine.readiness)} % bis Note ${TIER_ORDER[TIER_ORDER.indexOf(tier) - 1]}` : ' · Bestnote!'}
              </Muted>
            </View>
          </Row>
          {FAECHER.map((f) => (
            <View key={f} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ color: t.text, fontSize: 13, fontWeight: '600' }}>{FACH[f].short}</Text>
                <Muted style={{ fontSize: 12 }}>{pct(mine.perFach[f])}</Muted>
              </Row>
              <ProgressBar value={mine.perFach[f] / 100} color={FACH[f].color} height={6} />
            </View>
          ))}
          <Muted style={{ fontSize: 11 }}>Note nach IHK-Schlüssel: 1 ab 92 %, 2 ab 81 %, 3 ab 67 %, 4 ab 50 % (bestanden), 5 ab 30 %. Eine Frage zählt voll, wenn du sie 2× hintereinander richtig hattest.</Muted>
        </Card>
      )}

      <Row style={{ gap: 8 }}>
        <Chip label="🎓 Notenspiegel" active={view === 'tier'} onPress={() => setView('tier')} />
        <Chip label="🔥 Diese Woche" active={view === 'week'} onPress={() => setView('week')} />
      </Row>

      {err ? (
        <Card style={{ backgroundColor: t.errorSoft, borderColor: t.errorSoft }}>
          <Text style={{ color: t.error, fontWeight: '600' }}>{err}</Text>
          <Muted style={{ fontSize: 12, marginTop: 4 }}>Dein Lernfortschritt bleibt auf dem Handy gespeichert und wird später übertragen.</Muted>
        </Card>
      ) : null}
      {!list && !err ? <ActivityIndicator color={t.primary2} style={{ marginTop: 20 }} /> : null}
      {list && !list.length ? <Muted style={{ textAlign: 'center' }}>Noch niemand in der Gruppe hat gelernt.</Muted> : null}

      {list && list.length ? (view === 'tier' ? <TierList list={sorted} /> : <WeekList list={list} />) : null}

      <SectionTitle>Konto</SectionTitle>
      <Card style={{ gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Title size={15}>{account.name}</Title>
            <Muted style={{ fontSize: 12 }}>
              {account.role === 'ausbilder' ? 'Ausbilder/in' : `${account.lehrjahr}. Lehrjahr`} · {isAzubi ? `übertragen ${agoLabel(lastSync)}` : account.server}
            </Muted>
            {syncError && isAzubi ? <Text style={{ color: t.error, fontSize: 12 }}>{syncError}</Text> : null}
          </View>
        </Row>
        {isAzubi ? (
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ color: t.text, fontSize: 14, flex: 1 }}>Name in der Rangliste zeigen</Text>
            <Switch value={account.showName} onValueChange={(v) => update({ showName: v }).then(load).catch(() => {})} trackColor={{ true: t.primary2 }} />
          </Row>
        ) : null}
        <Button
          title="Meine gespeicherten Daten herunterladen"
          icon="download-outline"
          variant="ghost"
          onPress={() =>
            call<object>(account.server, '/api/me/export', { token: account.token })
              .then((d) => saveText('fif-meine-daten.json', JSON.stringify(d, null, 2), 'application/json'))
              .catch(() => {})
          }
        />
        <Button
          title={confirmOut ? 'Konto auf dem Server löschen? Nochmal tippen' : 'Gruppe verlassen'}
          icon="log-out-outline"
          variant="ghost"
          onPress={() => (confirmOut ? logout(true) : setConfirmOut(true))}
        />
      </Card>
    </ScrollView>
  );
}

const MEDAL = ['🥇', '🥈', '🥉'];

function WeekList({ list }: { list: Entry[] }) {
  const t = useTheme();
  const sorted = [...list].sort((a, b) => b.week - a.week || b.streak - a.streak);
  const max = Math.max(1, ...sorted.map((e) => e.week));
  return (
    <Card style={{ gap: 12 }}>
      <Muted style={{ fontSize: 12 }}>Beantwortete Fragen in den letzten 7 Tagen</Muted>
      {sorted.map((e, i) => (
        <Row key={e.id} style={{ gap: 10 }}>
          <Text style={{ width: 30, textAlign: 'center', fontSize: i < 3 ? 22 : 15, fontWeight: '800', color: t.muted }}>{MEDAL[i] ?? i + 1}</Text>
          <View style={{ flex: 1, gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ color: t.text, fontSize: 15, fontWeight: e.me ? '800' : '600' }}>{e.me ? `${e.name} (du)` : e.name}</Text>
              <Text style={{ color: t.text, fontSize: 14, fontWeight: '700' }}>
                {e.week} <Text style={{ color: t.muted, fontWeight: '500' }}>{e.streak ? `· ${e.streak} 🔥` : ''}</Text>
              </Text>
            </Row>
            <ProgressBar value={e.week / max} color={e.me ? t.accent : t.primary2} height={6} />
          </View>
        </Row>
      ))}
    </Card>
  );
}
