import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Muted, ProgressBar, Row, Title } from '../components/ui';
import { CARDS, type Card as KCard } from '../data';
import { useProgress } from '../lib/progress';
import { dueCards, shuffle } from '../lib/select';
import { FACH, THEMEN, examLabel, useTheme } from '../lib/theme';
import { AnimatedRing, Celebration, Glow } from '../components/premium';
import { useReduceMotion } from '../components/motion';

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
  // Wischen: x-Verschiebung der Karte (rechts = gewusst, links = nochmal)
  const drag = useRef(new Animated.Value(0)).current;
  const reduce = useReduceMotion();
  const { width } = useWindowDimensions();
  const busy = useRef(false);
  const native = Platform.OS !== 'web';

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const flip = () => {
    const toBack = !flipped;
    if (toBack) setRevealed(true);
    Animated.spring(anim, { toValue: toBack ? 1 : 0, useNativeDriver: Platform.OS !== 'web', friction: 8, tension: 60 }).start(({ finished }) => {
      if (finished && !toBack) setRevealed(false);
    });
    setFlipped(toBack);
  };

  const next = (k: boolean) => {
    rateCard(list[idx].id, k);
    if (k) setKnown((n) => n + 1);
    anim.setValue(0);
    drag.setValue(0);
    setFlipped(false);
    setRevealed(false);
    setIdx((i) => i + 1);
    busy.current = false;
  };
  /** Bewerten: Karte fliegt zur Seite (gewusst → rechts, nochmal → links), dann kommt die nächste. */
  const rate = (k: boolean) => {
    if (busy.current) return;
    busy.current = true;
    if (Platform.OS !== 'web') (k ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)).catch(() => {});
    if (reduce) return next(k);
    Animated.timing(drag, { toValue: (k ? 1 : -1) * (width + 80), duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: native }).start(() => next(k));
  };

  // Wischgesten erst nach dem Umdrehen – bewertet wird nur, wer die Lösung gesehen hat.
  const flippedRef = useRef(flipped);
  flippedRef.current = flipped;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => flippedRef.current && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_, g) => drag.setValue(g.dx),
      onPanResponderRelease: (_, g) => {
        const limit = Math.min(120, width * 0.28);
        if (g.dx > limit || g.vx > 0.8) rateRef.current(true);
        else if (g.dx < -limit || g.vx < -0.8) rateRef.current(false);
        else Animated.spring(drag, { toValue: 0, useNativeDriver: native, speed: 16, bounciness: 8 }).start();
      },
      onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: native }).start(),
    }),
  ).current;
  const rateRef = useRef(rate);
  rateRef.current = rate;

  // Tastatur (Web): Leertaste dreht um, Pfeil rechts = gewusst, Pfeil links = nochmal
  const flipRef = useRef(flip);
  flipRef.current = flip;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === ' ' && !(e.target as HTMLElement | null)?.closest?.('[role="button"]')) {
        e.preventDefault();
        flipRef.current();
      } else if (flippedRef.current && e.key === 'ArrowRight') rateRef.current(true);
      else if (flippedRef.current && e.key === 'ArrowLeft') rateRef.current(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (idx >= list.length) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 30, gap: 14 }}>
        <Celebration active={known / Math.max(1, list.length) >= 0.7} />
        <AnimatedRing value={known / Math.max(1, list.length)} size={132} stroke={12} label="Gewusste Karten">
          <Text style={{ color: t.text, fontSize: 30, fontWeight: '800' }}>{known}</Text>
          <Text style={{ color: t.muted, fontSize: 13 }}>von {list.length}</Text>
        </AnimatedRing>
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
      <View style={{ paddingHorizontal: 18, gap: 12, width: '100%', maxWidth: 676, alignSelf: 'center' }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Kartenrunde beenden" onPress={close} hitSlop={12} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={22} color={t.text} />
          </Pressable>
          <Text style={{ color: t.text, fontWeight: '700' }}>
            Karte {idx + 1} / {list.length}
          </Text>
          <View style={{ width: 40 }} />
        </Row>
        <ProgressBar value={idx / list.length} color="#7758F5" label="Fortschritt der Kartenrunde" />
      </View>

      <View style={{ flex: 1, marginVertical: 18, paddingHorizontal: 18, width: '100%', maxWidth: 676, alignSelf: 'center' }}>
      {/* Stapel: die nächste Karte liegt sichtbar dahinter */}
      {idx + 1 < list.length ? (
        <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 30, right: 30, top: 18, bottom: -10, borderRadius: 28, backgroundColor: t.cardAlt, borderWidth: 1, borderColor: t.border }} />
      ) : null}
      <Animated.View
        {...pan.panHandlers}
        style={{
          flex: 1,
          transform: [
            { translateX: drag },
            { rotate: drag.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-10deg', '0deg', '10deg'] }) },
          ],
        }}
      >
      <Pressable accessibilityRole="button" accessibilityHint={flipped ? 'Tippen, um die Frage wieder zu zeigen. Nach rechts wischen: gewusst, nach links: nochmal.' : 'Tippen, um die Lösung zu zeigen'} onPress={flip} style={{ flex: 1 }}>
        <Animated.View
          pointerEvents={flipped ? 'none' : 'auto'}
          accessibilityElementsHidden={flipped}
          importantForAccessibility={flipped ? 'no-hide-descendants' : 'auto'}
          aria-hidden={flipped}
          style={[face, { backgroundColor: t.card, borderWidth: 1, borderColor: t.border, ...(Platform.OS === 'web' ? ({ boxShadow: `0 2px 4px ${t.shadow}, 0 18px 40px ${t.shadowStrong}` } as object) : { shadowColor: '#0B1E46', shadowOpacity: t.dark ? 0.5 : 0.14, shadowRadius: 22, shadowOffset: { width: 0, height: 12 }, elevation: 6 }), opacity: frontOpacity, transform: [{ perspective: 1200 }, { rotateY: front }] }]}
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
          style={[face, { backgroundColor: t.primary, overflow: 'hidden', opacity: backOpacity, transform: [{ perspective: 1200 }, { rotateY: back }] }]}
        >
          <LinearGradient colors={t.heroGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <Glow size={260} style={{ top: -120, right: -100 }} />
          {revealed ? <Text style={{ color: '#E3EBFC', fontWeight: '700', fontSize: 13, textTransform: 'uppercase', letterSpacing: 1 }}>Lösung</Text> : null}
          <ScrollView style={{ flex: 1, marginTop: 12 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
            {!revealed ? null : (() => {
              const parts = splitAnswer(c.a);
              return parts.length > 1 ? (
                parts.map((part, i) => (
                  <Row key={i} style={{ alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
                    <Text style={{ color: t.accent, fontSize: 18, lineHeight: 24 }}>•</Text>
                    <Text style={{ color: '#fff', fontSize: 17, lineHeight: 24, flex: 1 }}>{part}</Text>
                  </Row>
                ))
              ) : (
                <Text style={{ color: '#fff', fontSize: 18, lineHeight: 26 }}>{c.a}</Text>
              );
            })()}
          </ScrollView>
        </Animated.View>
        {/* Wisch-Hinweise: werden beim Ziehen sichtbar */}
        <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 18, left: 18, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: t.success, opacity: drag.interpolate({ inputRange: [0, 90], outputRange: [0, 1], extrapolate: 'clamp' }) }}>
          <Text style={{ color: t.onColor, fontWeight: '800' }}>Gewusst</Text>
        </Animated.View>
        <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', top: 18, right: 18, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: t.error, opacity: drag.interpolate({ inputRange: [-90, 0], outputRange: [1, 0], extrapolate: 'clamp' }) }}>
          <Text style={{ color: t.onColor, fontWeight: '800' }}>Nochmal</Text>
        </Animated.View>
      </Pressable>
      </Animated.View>
      </View>

      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 18, width: '100%', maxWidth: 676, alignSelf: 'center' }}>
        {flipped ? (
          <>
            <Button title="Nochmal" icon="refresh" variant="secondary" hint="Karte kommt bald wieder" onPress={() => rate(false)} style={{ flex: 1 }} />
            <Button title="Gewusst" icon="checkmark" hint="Karte kommt erst in ein paar Tagen wieder" onPress={() => rate(true)} style={{ flex: 1 }} />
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
  if (text.includes('\n')) return text.split(/\n+/).map((x) => x.trim().replace(/^[•\-–*]\s*/, '')).filter(Boolean);
  const parts = text.replace(/\.$/, '').split(/;\s|,\s/);
  if (parts.length >= 3 && parts.every((p) => p.length <= 70)) return parts;
  return [text];
}
