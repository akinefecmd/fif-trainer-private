import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Muted, ProgressBar, Row, Title } from '../components/ui';
import { CARDS, type Card as KCard } from '../data';
import { useProgress } from '../lib/progress';
import { dueCards, shuffle } from '../lib/select';
import { FACH, THEMEN, examLabel, useTheme } from '../lib/theme';

export default function KartenLernen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const p = useLocalSearchParams<{ f?: string; all?: string }>();
  const { state, rateCard } = useProgress();
  const [list] = useState<KCard[]>(() => {
    const flt = { f: p.f || undefined };
    const due = dueCards(state.c, flt);
    const pool = p.all || !due.length ? CARDS.filter((c) => !flt.f || c.f === flt.f) : due;
    return shuffle(pool).slice(0, 20);
  });
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  // Lösung steht erst nach dem Umdrehen auf der Seite (nicht nur unsichtbar): so lässt sie sich
  // im Browser weder durchscheinend sehen noch per Markieren/Kopieren aufdecken.
  const [revealed, setRevealed] = useState(false);
  const [known, setKnown] = useState(0);
  const anim = useRef(new Animated.Value(0)).current;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const flip = () => {
    const toBack = !flipped;
    if (toBack) setRevealed(true);
    Animated.spring(anim, { toValue: toBack ? 1 : 0, useNativeDriver: Platform.OS !== 'web', friction: 8, tension: 60 }).start(({ finished }) => {
      if (finished && !toBack) setRevealed(false);
    });
    setFlipped(toBack);
  };

  const rate = (k: boolean) => {
    rateCard(list[idx].id, k);
    if (k) setKnown(known + 1);
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    anim.setValue(0);
    setFlipped(false);
    setRevealed(false);
    setIdx(idx + 1);
  };

  if (idx >= list.length) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 14 }}>
        <Text style={{ fontSize: 56 }}>🧠</Text>
        <Title size={22}>Runde geschafft!</Title>
        <Muted style={{ textAlign: 'center' }}>
          {known} von {list.length} Karten gewusst. Nicht gewusste Karten kommen bald wieder – gewusste erst in ein paar Tagen.
        </Muted>
        <Button title="Fertig" onPress={close} style={{ alignSelf: 'stretch', marginTop: 10 }} />
      </View>
    );
  }

  const c = list[idx];
  const fach = FACH[c.f];
  const front = anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const back = anim.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });
  // Zusätzlich zur Drehung: genau in der Mitte der Drehung die Seite wechseln. backfaceVisibility allein
  // reicht im Browser nicht – Chrome blendet dabei den Hintergrund aus, aber nicht die Schrift.
  const frontOpacity = anim.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [1, 1, 0, 0] });
  const backOpacity = anim.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [0, 0, 1, 1] });
  const face = {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 28,
    padding: 24,
    backfaceVisibility: 'hidden' as const,
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }}>
      <View style={{ paddingHorizontal: 18, gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" onPress={close} hitSlop={12} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={22} color={t.text} />
          </Pressable>
          <Text style={{ color: t.text, fontWeight: '700' }}>
            Karte {idx + 1} / {list.length}
          </Text>
          <View style={{ width: 40 }} />
        </Row>
        <ProgressBar value={idx / list.length} color="#8457EA" />
      </View>

      <Pressable accessibilityRole="button" accessibilityHint={flipped ? 'Tippen, um die Frage wieder zu zeigen' : 'Tippen, um die Lösung zu zeigen'} onPress={flip} style={{ flex: 1, margin: 18 }}>
        <Animated.View
          pointerEvents={flipped ? 'none' : 'auto'}
          accessibilityElementsHidden={flipped}
          importantForAccessibility={flipped ? 'no-hide-descendants' : 'auto'}
          aria-hidden={flipped}
          style={[face, { backgroundColor: t.card, borderWidth: 1, borderColor: t.border, opacity: frontOpacity, transform: [{ perspective: 1200 }, { rotateY: front }] }]}
        >
          <Row style={{ gap: 8 }}>
            <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: fach.color + '22' }}>
              <Text style={{ color: t.text, fontWeight: '700', fontSize: 12 }}>{fach.short}</Text>
            </View>
            <Muted style={{ fontSize: 12 }}>
              {THEMEN[c.t]?.icon} {examLabel(c.x)}
            </Muted>
          </Row>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <Text style={{ color: t.text, fontSize: 22, fontWeight: '700', lineHeight: 30, textAlign: 'center' }}>{c.q}</Text>
          </View>
          <Row style={{ justifyContent: 'center', gap: 6 }}>
            <Ionicons name="sync" size={16} color={t.muted} />
            <Muted>Tippen zum Umdrehen</Muted>
          </Row>
        </Animated.View>

        <Animated.View
          pointerEvents={flipped ? 'auto' : 'none'}
          accessibilityElementsHidden={!flipped}
          importantForAccessibility={flipped ? 'auto' : 'no-hide-descendants'}
          aria-hidden={!flipped}
          style={[face, { backgroundColor: t.primary, opacity: backOpacity, transform: [{ perspective: 1200 }, { rotateY: back }] }]}
        >
          {revealed ? <Text style={{ color: '#E3EEF8', fontWeight: '700', fontSize: 13, textTransform: 'uppercase', letterSpacing: 1 }}>Lösung</Text> : null}
          <ScrollView style={{ flex: 1, marginTop: 12 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
            {!revealed ? null : (() => {
              const parts = splitAnswer(c.a);
              return parts.length > 1 ? (
                parts.map((part, i) => (
                  <Row key={i} style={{ alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
                    <Text style={{ color: t.accentText, fontSize: 18, lineHeight: 24 }}>•</Text>
                    <Text style={{ color: '#fff', fontSize: 17, lineHeight: 24, flex: 1 }}>{part}</Text>
                  </Row>
                ))
              ) : (
                <Text style={{ color: '#fff', fontSize: 18, lineHeight: 26 }}>{c.a}</Text>
              );
            })()}
          </ScrollView>
        </Animated.View>
      </Pressable>

      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 18 }}>
        {flipped ? (
          <>
            <Button title="Nochmal" icon="refresh" variant="secondary" onPress={() => rate(false)} style={{ flex: 1 }} />
            <Button title="Gewusst" icon="checkmark" onPress={() => rate(true)} style={{ flex: 1 }} />
          </>
        ) : (
          <Button title="Lösung zeigen" icon="eye" variant="accent" onPress={flip} style={{ flex: 1 }} />
        )}
      </View>
    </View>
  );
}

/** Zerlegt Aufzählungen in einzelne Punkte – nur wenn es eindeutig eine Liste ist. */
function splitAnswer(a: string): string[] {
  const text = a.trim();
  if (text.includes('\n')) return text.split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const parts = text.replace(/\.$/, '').split(/;\s|,\s/);
  if (parts.length >= 3 && parts.every((p) => p.length <= 70)) return parts;
  return [text];
}
