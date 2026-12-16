import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View, type GestureResponderEvent, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Stop, LinearGradient as SvgGradient } from 'react-native-svg';
import { motion, useTheme } from '../lib/theme';
import { tap, useReduceMotion } from './motion';

/*
 * Premium-Bausteine (Design-System 3.0).
 * 3D und Bewegung nur mit dem eingebauten Animated von React Native – keine zusätzlichen nativen
 * Bibliotheken, Transformationen laufen auf dem nativen Treiber (flüssig, akkuschonend).
 * Jede Animation entfällt, wenn am Gerät „Bewegung reduzieren“ eingeschaltet ist.
 */
const native = Platform.OS !== 'web';
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Karte, die sich beim Antippen räumlich zum Finger neigt (wie eine echte Karte, die man drückt).
 * Dezent: höchstens `tilt` Grad. Ohne onPress verhält sie sich wie eine normale Fläche.
 */
export function Tilt3D({
  children,
  onPress,
  style,
  tilt = 7,
  accessibilityLabel,
  accessibilityHint,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  tilt?: number;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}) {
  const reduce = useReduceMotion();
  const rx = useRef(new Animated.Value(0)).current;
  const ry = useRef(new Animated.Value(0)).current;
  const sc = useRef(new Animated.Value(1)).current;
  const size = useRef({ w: 1, h: 1 });
  const [focused, setFocused] = useState(false);
  const to = (v: Animated.Value, value: number) => Animated.spring(v, { toValue: value, useNativeDriver: native, ...motion.springSoft });

  const press = (e: GestureResponderEvent) => {
    if (reduce) return;
    const { locationX, locationY } = e.nativeEvent;
    const nx = Math.max(-1, Math.min(1, (locationX / size.current.w) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, (locationY / size.current.h) * 2 - 1));
    Animated.parallel([to(rx, -ny * tilt), to(ry, nx * tilt), to(sc, 0.98)]).start();
  };
  const release = () => Animated.parallel([to(rx, 0), to(ry, 0), to(sc, 1)]).start();

  const transform = [
    { perspective: 900 },
    { rotateX: rx.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) },
    { rotateY: ry.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) },
    { scale: sc },
  ];
  const body = (
    <Animated.View
      onLayout={(e: LayoutChangeEvent) => (size.current = { w: e.nativeEvent.layout.width || 1, h: e.nativeEvent.layout.height || 1 })}
      style={[style, { transform }, focused && !native ? ({ outlineStyle: 'solid', outlineWidth: 3, outlineColor: '#1D5AE0', outlineOffset: 2 } as unknown as ViewStyle) : null]}
    >
      {children}
    </Animated.View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPressIn={press}
      onPressOut={release}
      onPress={() => {
        tap();
        onPress();
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {body}
    </Pressable>
  );
}

/** Fortschrittsring, der sich beim Erscheinen von 0 auf den Wert füllt – mit Farbverlauf. */
export function AnimatedRing({
  value,
  size = 120,
  stroke = 12,
  from,
  to,
  track,
  children,
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  from?: string;
  to?: string;
  track?: string;
  children?: React.ReactNode;
  label?: string;
}) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const v = Math.max(0, Math.min(1, value || 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const anim = useRef(new Animated.Value(reduce ? v : 0)).current;
  const id = useRef(`ring${Math.random().toString(36).slice(2, 8)}`).current;
  useEffect(() => {
    if (reduce) {
      anim.setValue(v);
      return;
    }
    Animated.timing(anim, { toValue: v, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [v, reduce, anim]);
  const offset = anim.interpolate({ inputRange: [0, 1], outputRange: [c, 0] });
  return (
    <View
      accessible={!!label}
      accessibilityRole={label ? 'progressbar' : undefined}
      accessibilityLabel={label}
      accessibilityValue={label ? { min: 0, max: 100, now: Math.round(v * 100), text: `${Math.round(v * 100)} Prozent` } : undefined}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <SvgGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={from ?? t.cyan} />
            <Stop offset="1" stopColor={to ?? t.primary2} />
          </SvgGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? t.cardAlt} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={offset as unknown as number}
        />
      </Svg>
      {children}
    </View>
  );
}

/** Zahl, die beim Erscheinen hochzählt. */
export function CountUp({ value, suffix = '', style, decimals = 0 }: { value: number; suffix?: string; style?: object; decimals?: number }) {
  const reduce = useReduceMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    const a = new Animated.Value(0);
    const id = a.addListener(({ value: x }) => setShown(x));
    Animated.timing(a, { toValue: value, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => a.removeListener(id);
  }, [value, reduce]);
  return <Text style={style}>{shown.toFixed(decimals).replace('.', ',')}{suffix}</Text>;
}

/** Leuchtender Cyan-Schein als Lichtquelle hinter Inhalten (rein dekorativ). */
export function Glow({ size = 220, color, style }: { size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const c = color ?? t.cyan;
  const hidden = { 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
  if (!native) {
    // Web: echter weicher Lichtverlauf per CSS
    const rgb = c.replace('#', '').match(/../g)!.map((x) => parseInt(x, 16)).join(',');
    return (
      <View
        pointerEvents="none"
        {...hidden}
        style={[{ position: 'absolute', width: size, height: size, borderRadius: size, backgroundImage: `radial-gradient(circle, rgba(${rgb},0.42) 0%, rgba(${rgb},0.14) 42%, rgba(${rgb},0) 70%)` } as unknown as ViewStyle, style]}
      />
    );
  }
  // Nativ: viele sehr transparente Kreise ergeben einen weichen Übergang (ohne zusätzliche Bibliothek)
  const steps = [1, 0.86, 0.72, 0.6, 0.48, 0.36, 0.26];
  return (
    <View pointerEvents="none" {...hidden} style={[{ position: 'absolute', width: size, height: size }, style]}>
      {steps.map((k, i) => (
        <View key={i} style={{ position: 'absolute', left: (size * (1 - k)) / 2, top: (size * (1 - k)) / 2, width: size * k, height: size * k, borderRadius: size, backgroundColor: c, opacity: 0.05 }} />
      ))}
    </View>
  );
}

/** Einmaliger Lichtreflex, der quer über eine Fläche gleitet (wie Glanz auf Glas). */
export function Shine({ delay = 400 }: { delay?: number }) {
  const reduce = useReduceMotion();
  const x = useRef(new Animated.Value(-1)).current;
  const [w, setW] = useState(0);
  useEffect(() => {
    if (reduce || !w) return;
    Animated.timing(x, { toValue: 1, duration: 1400, delay, easing: Easing.inOut(Easing.quad), useNativeDriver: native }).start();
  }, [reduce, w, delay, x]);
  if (reduce) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' }} onLayout={(e) => setW(e.nativeEvent.layout.width)} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={{ position: 'absolute', top: -40, bottom: -40, width: 120, transform: [{ translateX: x.interpolate({ inputRange: [-1, 1], outputRange: [-160, w + 40] }) }, { rotate: '18deg' }] }}>
        <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.18)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}

/** Platzhalter, solange Daten laden (pulsiert sanft). */
export function Skeleton({ height = 16, width = '100%', radius = 8, style }: { height?: number; width?: number | `${number}%`; radius?: number; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const o = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 1, duration: 700, useNativeDriver: native }),
        Animated.timing(o, { toValue: 0.55, duration: 700, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, o]);
  return <Animated.View aria-hidden accessibilityElementsHidden style={[{ height, width, borderRadius: radius, backgroundColor: t.cardAlt, opacity: o }, style]} />;
}

/** Dezente Erfolgsanimation: Lichtpunkte, die aus der Mitte aufsteigen und verblassen. */
export function Celebration({ active }: { active: boolean }) {
  const reduce = useReduceMotion();
  const t = useTheme();
  const parts = useRef(
    Array.from({ length: 18 }, (_, i) => ({
      a: new Animated.Value(0),
      angle: (i / 18) * Math.PI * 2 + (i % 2 ? 0.15 : -0.1),
      dist: 90 + ((i * 37) % 70),
      size: 6 + (i % 3) * 3,
      color: [t.accent, t.cyan, '#6EA8FF'][i % 3],
    })),
  ).current;
  useEffect(() => {
    if (!active || reduce) return;
    Animated.stagger(
      18,
      parts.map((p) => Animated.timing(p.a, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: native })),
    ).start();
  }, [active, reduce, parts]);
  if (!active || reduce) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: '45%', left: '50%' }} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {parts.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: p.size,
            height: p.size,
            borderRadius: p.size,
            backgroundColor: p.color,
            opacity: p.a.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: p.a.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(p.angle) * p.dist] }) },
              { translateY: p.a.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(p.angle) * p.dist - 30] }) },
              { scale: p.a.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.2, 1.2, 0.6] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

/** Balken, der beim Erscheinen von unten wächst (für Diagramme). */
export function GrowBar({ value, max, height = 96, color, label }: { value: number; max: number; height?: number; color?: string; label?: string }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const target = max > 0 ? Math.max(value > 0 ? 6 : 3, (value / max) * height) : 3;
  const h = useRef(new Animated.Value(reduce ? target : 3)).current;
  useEffect(() => {
    if (reduce) {
      h.setValue(target);
      return;
    }
    Animated.timing(h, { toValue: target, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [target, reduce, h]);
  return (
    <View accessible={!!label} accessibilityLabel={label} style={{ height, justifyContent: 'flex-end', alignItems: 'center', width: '100%' }}>
      <Animated.View style={{ width: '100%', height: h, borderRadius: 8, overflow: 'hidden', backgroundColor: value > 0 ? undefined : t.cardAlt }}>
        {value > 0 ? <LinearGradient colors={[color ?? t.primary2, t.cyan]} start={{ x: 0, y: 1 }} end={{ x: 0, y: 0 }} style={{ flex: 1 }} /> : null}
      </Animated.View>
    </View>
  );
}

/**
 * Eigene Wort-Bild-Marke des FiF Trainers (ersetzt das Fremdlogo).
 * Symbol: stilisierte Haltestelle – Kreis mit Fahrspur –, Verlauf Electric Blue → Cyan.
 */
export function BrandMark({ size = 36, label = true, light = true }: { size?: number; label?: boolean; light?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessible accessibilityRole="image" accessibilityLabel="FiF Trainer">
      <LinearGradient colors={['#22D3EE', '#1D5AE0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: size, height: size, borderRadius: size * 0.3, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24">
          <Circle cx="12" cy="12" r="9" stroke="#FFFFFF" strokeWidth="2.4" fill="none" />
          <Circle cx="12" cy="12" r="3.2" fill="#F2B640" />
        </Svg>
      </LinearGradient>
      {label ? (
        <Text style={{ color: light ? '#FFFFFF' : t.text, fontSize: size * 0.47, fontWeight: '800', letterSpacing: -0.3 }}>
          FiF <Text style={{ fontWeight: '500', color: light ? '#E3EBFC' : t.muted }}>Trainer</Text>
        </Text>
      ) : null}
    </View>
  );
}
