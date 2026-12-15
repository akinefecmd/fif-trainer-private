import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PopIn, PressableScale, Pulse, useReduceMotion } from '../components/motion';
import { BackHeader, Button, Card, Chip, Muted, Title } from '../components/ui';
import { QUESTION_BY_ID } from '../data';
import { useAccount } from '../lib/account';
import { askCoach, questionContext, useCoachStatus, type ChatMsg } from '../lib/coach';
import { useProgress } from '../lib/progress';
import { THEMEN, useTheme } from '../lib/theme';

const STORE = 'fif-coach-chat-v1';

/** Schwächstes Thema (mind. 5 Antworten), sonst ein noch kaum geübtes. */
function weakestTheme(q: Record<string, { r: number; w: number }>): string {
  const per: Record<string, { r: number; w: number }> = {};
  for (const [id, s] of Object.entries(q)) {
    const t = QUESTION_BY_ID[id]?.t;
    if (!t) continue;
    per[t] ??= { r: 0, w: 0 };
    per[t].r += s.r;
    per[t].w += s.w;
  }
  const scored = Object.keys(THEMEN).map((k) => {
    const s = per[k] ?? { r: 0, w: 0 };
    const n = s.r + s.w;
    return { k, score: n < 5 ? 0.5 : s.r / n };
  });
  scored.sort((a, b) => a.score - b.score);
  return scored[0].k;
}

export default function Coach() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { qid } = useLocalSearchParams<{ qid?: string }>();
  const q = qid ? QUESTION_BY_ID[qid] : undefined;
  const context = useMemo(() => (q ? questionContext(q) : undefined), [q]);
  const { account } = useAccount();
  const { state } = useProgress();
  const { status, setStatus } = useCoachStatus();
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showThemes, setShowThemes] = useState(false);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Allgemeiner Chat bleibt gespeichert; Chats zu einer Frage starten frisch.
  useEffect(() => {
    if (q) return;
    AsyncStorage.getItem(STORE)
      .then((s) => s && setMsgs(JSON.parse(s)))
      .catch(() => {});
  }, [q]);
  useEffect(() => {
    if (!q) AsyncStorage.setItem(STORE, JSON.stringify(msgs.slice(-30))).catch(() => {});
  }, [msgs, q]);

  const send = async (textIn: string) => {
    const content = textIn.trim();
    if (!content || busy || !account) return;
    const next: ChatMsg[] = [...msgs, { role: 'user', content }];
    setMsgs(next);
    setInput('');
    setErr(null);
    setBusy(true);
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    try {
      const r = await askCoach(account.server, account.token, next, context);
      setMsgs([...next, { role: 'assistant', content: r.reply }]);
      if (status && typeof r.left === 'number') setStatus({ ...status, left: r.left });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setMsgs(msgs);
      setInput(content);
    } finally {
      setBusy(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  const weak = useMemo(() => weakestTheme(state.q), [state.q]);
  const starters = q
    ? ['Warum ist die richtige Antwort richtig?', 'Warum sind die anderen Antworten falsch?', 'Erklär es mir mit einem Beispiel aus dem Fahrdienst', 'Gib mir eine Eselsbrücke']
    : [
        `Quiz mich zu „${THEMEN[weak].name}“`,
        'Erklär mir die Lenk- und Ruhezeiten einfach',
        'Wie lerne ich am besten bis zur Prüfung?',
        'Was ist der Unterschied zwischen PBefG und BOKraft?',
      ];

  if (!account) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, padding: 18, paddingTop: insets.top + 14, gap: 14 }}>
        <BackHeader title="KI-Lerncoach" />
        <Card style={{ gap: 10 }}>
          <Text style={{ fontSize: 40 }}>🤖</Text>
          <Title>Erst der Lerngruppe beitreten</Title>
          <Muted>Der Lerncoach läuft über euren Gruppen-Server. Tritt im Tab „Rangliste“ eurer Lerngruppe bei, dann kannst du ihm Fragen stellen.</Muted>
          <Button title="Zur Rangliste" icon="trophy" onPress={() => router.replace('/rangliste')} />
        </Card>
      </View>
    );
  }

  const off = status && !status.enabled;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingHorizontal: 18, paddingTop: insets.top + 14, paddingBottom: 8 }}>
        <BackHeader
          title="KI-Lerncoach"
          subtitle={status?.enabled ? `Heute noch ${status.left} Fragen frei` : 'Frag alles rund um die Prüfung'}
          right={
            msgs.length && !q ? (
              <PressableScale onPress={() => setMsgs([])} hitSlop={8} accessibilityLabel="Neues Gespräch beginnen" style={{ padding: 10, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="refresh" size={22} color={t.muted} />
              </PressableScale>
            ) : undefined
          }
        />
      </View>

      <ScrollView
        ref={scroll}
        contentContainerStyle={{ padding: 18, gap: 10, paddingBottom: 24, maxWidth: 820, width: '100%', alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
      >
        {off ? (
          <Card style={{ gap: 8, borderColor: t.accentText, borderWidth: 1.5 }}>
            <Title size={16}>Der Coach ist noch nicht eingeschaltet</Title>
            <Muted>Euer Ausbilder bzw. Admin muss auf dem Server einmal einen KI-Schlüssel hinterlegen. Danach funktioniert der Chat hier sofort.</Muted>
          </Card>
        ) : null}

        {q ? (
          <Card style={{ padding: 14, gap: 4, backgroundColor: t.primarySoft, borderColor: 'transparent' }}>
            <Muted style={{ fontSize: 12, fontWeight: '700' }}>Es geht um diese Frage</Muted>
            <Text style={{ color: t.text, fontWeight: '600' }} numberOfLines={4}>
              {q.q}
            </Text>
          </Card>
        ) : null}

        {!msgs.length ? (
          <PopIn style={{ gap: 12 }}>
            <View style={{ alignItems: 'center', gap: 6, marginVertical: 8 }}>
              <Text style={{ fontSize: 46 }}>🤖</Text>
              <Title size={18}>Hi{account.name ? ` ${account.name}` : ''}! Wobei soll ich helfen?</Title>
              <Muted style={{ textAlign: 'center' }}>Stell eine Frage, lass dir ein Thema erklären oder dich abfragen.</Muted>
            </View>
            {starters.map((s, i) => (
              <PopIn key={s} delay={80 * i}>
                <PressableScale
                  onPress={() => send(s)}
                  disabled={!!off}
                  style={{ backgroundColor: t.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: t.border, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: off ? 0.5 : 1 }}
                >
                  <Ionicons name="sparkles" size={18} color={t.primary2} />
                  <Text style={{ color: t.text, fontWeight: '600', flex: 1 }}>{s}</Text>
                </PressableScale>
              </PopIn>
            ))}
            {!q ? (
              <>
                <PressableScale
                  onPress={() => setShowThemes(!showThemes)}
                  disabled={!!off}
                  style={{ backgroundColor: t.accentSoft, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: off ? 0.5 : 1 }}
                >
                  <Ionicons name="document-text" size={18} color={t.accentText} />
                  <Text style={{ color: t.text, fontWeight: '700', flex: 1 }}>Lernzettel zu einem Thema erstellen</Text>
                  <Ionicons name={showThemes ? 'chevron-up' : 'chevron-down'} size={18} color={t.muted} />
                </PressableScale>
                {showThemes ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {Object.entries(THEMEN).map(([k, th]) => (
                      <Chip
                        key={k}
                        label={`${th.icon} ${th.name}`}
                        onPress={() =>
                          send(`Erstelle mir einen kompakten Lernzettel zum Thema „${th.name}“ für die IHK-Abschlussprüfung Fachkraft im Fahrbetrieb: die wichtigsten Begriffe, Regeln und Zahlen in Stichpunkten, plus 3 typische Prüfungsfallen.`)
                        }
                      />
                    ))}
                  </View>
                ) : null}
              </>
            ) : null}
          </PopIn>
        ) : null}

        {msgs.map((m, i) => (
          <PopIn key={i}>
            <Bubble msg={m} />
          </PopIn>
        ))}
        {busy ? <Typing /> : null}
        {err ? <Text style={{ color: t.error, textAlign: 'center' }}>{err}</Text> : null}
        {msgs.length ? <Muted style={{ fontSize: 11, textAlign: 'center', marginTop: 6 }}>KI kann sich irren – wichtige Regeln und Zahlen beim Ausbilder prüfen.</Muted> : null}
      </ScrollView>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 10,
          padding: 12,
          paddingBottom: insets.bottom + 12,
          borderTopWidth: 1,
          borderTopColor: t.border,
          backgroundColor: t.bg,
        }}
      >
        <TextInput
          accessibilityLabel="Deine Frage an den KI-Coach"
          value={input}
          onChangeText={setInput}
          placeholder={off ? 'Coach ist noch nicht eingerichtet' : 'Frag den Coach …'}
          placeholderTextColor={t.muted}
          editable={!off}
          multiline
          onSubmitEditing={() => send(input)}
          style={{ flex: 1, maxHeight: 120, backgroundColor: t.card, color: t.text, borderRadius: 20, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontSize: 16, borderWidth: 1, borderColor: t.border }}
        />
        <Pulse active={!!input.trim() && !busy} amount={0.08}>
          <PressableScale
            onPress={() => send(input)}
            disabled={!input.trim() || busy || !!off}
            scaleTo={0.85}
            accessibilityLabel="Nachricht senden"
            style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: input.trim() && !busy ? t.accent : t.cardAlt, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="arrow-up" size={24} color={input.trim() && !busy ? '#2A1F00' : t.muted} />
          </PressableScale>
        </Pulse>
      </View>
    </KeyboardAvoidingView>
  );
}

/** Zeigt **fett** als fett an, sonst einfachen Text. */
function RichText({ text, color }: { text: string; color: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text style={{ color, fontSize: 15, lineHeight: 22 }} selectable>
      {parts.map((p, i) =>
        p.startsWith('**') && p.endsWith('**') ? (
          <Text key={i} style={{ fontWeight: '800' }}>
            {p.slice(2, -2)}
          </Text>
        ) : (
          p
        ),
      )}
    </Text>
  );
}

function Bubble({ msg }: { msg: ChatMsg }) {
  const t = useTheme();
  const me = msg.role === 'user';
  return (
    <View style={{ flexDirection: 'row', justifyContent: me ? 'flex-end' : 'flex-start', gap: 8 }}>
      {!me ? <Text style={{ fontSize: 22, marginTop: 4 }}>🤖</Text> : null}
      <View
        style={{
          maxWidth: '85%',
          backgroundColor: me ? t.primary : t.card,
          borderRadius: 18,
          borderBottomRightRadius: me ? 6 : 18,
          borderBottomLeftRadius: me ? 18 : 6,
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderWidth: me ? 0 : 1,
          borderColor: t.border,
        }}
      >
        <RichText text={msg.content} color={me ? '#fff' : t.text} />
      </View>
    </View>
  );
}

/** Drei hüpfende Punkte, solange der Coach schreibt. */
function Typing() {
  const t = useTheme();
  const reduce = useReduceMotion();
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (reduce) return;
    const loops = dots.map((d, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(d, { toValue: 1, duration: 300, useNativeDriver: Platform.OS !== 'web' }),
          Animated.timing(d, { toValue: 0, duration: 300, useNativeDriver: Platform.OS !== 'web' }),
          Animated.delay((2 - i) * 150 + 200),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots, reduce]);
  return (
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
      <Text style={{ fontSize: 22 }}>🤖</Text>
      <View style={{ flexDirection: 'row', gap: 5, backgroundColor: t.card, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1, borderColor: t.border }}>
        {dots.map((d, i) => (
          <Animated.View
            key={i}
            style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.muted, transform: [{ translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) }] }}
          />
        ))}
      </View>
    </View>
  );
}
