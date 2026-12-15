import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

const native = Platform.OS !== 'web';
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** true, wenn am Gerät "Bewegung reduzieren" eingeschaltet ist – dann keine Animationen. */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setReduce(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

export function tap() {
  if (native) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/**
 * Knopf, der beim Drücken federnd eindrückt und beim Loslassen zurückspringt
 * (plus leichtes Vibrieren am Handy).
 */
/** Gut sichtbarer Tastatur-Fokus (WCAG 2.4.7 / 2.4.11) – nur im Browser, am Handy zeigt das System den Fokus. */
const FOCUS_RING: ViewStyle | null = native
  ? null
  : ({ outlineStyle: 'solid', outlineWidth: 3, outlineColor: '#1D5AE0', outlineOffset: 2 } as unknown as ViewStyle);

export function PressableScale({
  children,
  style,
  onPress,
  disabled,
  scaleTo = 0.95,
  haptic = true,
  accessibilityRole = 'button',
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  haptic?: boolean;
}) {
  const reduce = useReduceMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const [focused, setFocused] = useState(false);
  const to = (v: number, bouncy: boolean) =>
    Animated.spring(scale, { toValue: v, useNativeDriver: native, speed: bouncy ? 14 : 40, bounciness: bouncy ? 12 : 0 }).start();
  return (
    <AnimatedPressable
      {...rest}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled: !!disabled, ...rest.accessibilityState }}
      disabled={disabled}
      onFocus={(e) => {
        setFocused(true);
        rest.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        rest.onBlur?.(e);
      }}
      style={[style, { transform: [{ scale }] }, focused && FOCUS_RING]}
      onPressIn={(e) => {
        if (!reduce) to(scaleTo, false);
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduce) to(1, true);
        rest.onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) tap();
        onPress?.(e);
      }}
    >
      {children}
    </AnimatedPressable>
  );
}

/** Sanftes "Atmen" für wichtige Knöpfe: wächst langsam um ein paar Prozent und wieder zurück. */
export function Pulse({ children, active = true, amount = 0.03, style }: { children: React.ReactNode; active?: boolean; amount?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active || reduce) {
      v.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(v, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.delay(900),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, reduce, v]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + amount] });
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
}

/** Lässt Inhalt beim Erscheinen kurz hereinploppen (leicht versetzt mit delay). */
export function PopIn({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(v, { toValue: 1, delay: reduce ? 0 : delay, useNativeDriver: native, speed: 12, bounciness: 8 }).start();
  }, [v, delay, reduce]);
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 1 : 0.92, 1] });
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 0 : 10, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [{ scale }, { translateY }] }]}>{children}</Animated.View>;
}

/**
 * Reagiert auf eine Änderung von `trigger`: "shake" wackelt kurz (falsche Antwort),
 * "pop" springt kurz größer (richtige Antwort).
 */
export function Feedback({ trigger, kind, children, style }: { trigger: unknown; kind: 'shake' | 'pop' | null; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReduceMotion();
  const x = useRef(new Animated.Value(0)).current;
  const s = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduce || !kind) return;
    if (kind === 'shake') {
      Animated.sequence(
        [8, -8, 6, -6, 3, 0].map((toValue) => Animated.timing(x, { toValue, duration: 50, useNativeDriver: native })),
      ).start();
    } else {
      Animated.sequence([
        Animated.spring(s, { toValue: 1.04, useNativeDriver: native, speed: 40, bounciness: 0 }),
        Animated.spring(s, { toValue: 1, useNativeDriver: native, speed: 14, bounciness: 14 }),
      ]).start();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);
  return <Animated.View style={[style, { transform: [{ translateX: x }, { scale: s }] }]}>{children}</Animated.View>;
}
