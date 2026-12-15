import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { router } from 'expo-router';
import { Platform, ScrollView, StyleSheet, Text, TextInput, View, type AccessibilityRole, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../lib/theme';
import { PressableScale } from './motion';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * Lange deutsche Wörter (z. B. „Gemeindeverkehrsfinanzierungsgesetz“) dürfen umbrechen,
 * damit auf schmalen Displays nichts über den Rand läuft (WCAG 1.4.10 Reflow).
 */
export const WRAP: TextStyle = (Platform.OS === 'web' ? { wordBreak: 'break-word', hyphens: 'auto' } : {}) as TextStyle;

export function Screen({ children, header }: { children: React.ReactNode; header?: React.ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ paddingBottom: 32 + insets.bottom }}
      showsVerticalScrollIndicator={false}
    >
      {header}
      <View style={{ paddingHorizontal: 18, gap: 14, marginTop: header ? -28 : insets.top + 16, width: '100%', maxWidth: 760, alignSelf: 'center' }}>{children}</View>
    </ScrollView>
  );
}

export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  const t = useTheme();
  return (
    <View style={{ marginBottom: 4 }}>
      <Text accessibilityRole="header" style={{ fontSize: 30, fontWeight: '800', color: t.text, letterSpacing: -0.5 }}>{title}</Text>
      {subtitle ? <Text style={{ fontSize: 15, color: t.muted, marginTop: 4 }}>{subtitle}</Text> : null}
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
  accessibilityLabel,
  accessibilityHint,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  /** Kurzer Text für Screenreader. Ohne Angabe liest der Screenreader den sichtbaren Inhalt vor. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
}) {
  const t = useTheme();
  const base: ViewStyle = {
    backgroundColor: t.card,
    borderRadius: 22,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: t.border,
    ...Platform.select({
      // Zweistufiger Schatten: enger Kontaktschatten + weicher Raumschatten → Karte „schwebt“ leicht.
      ios: { shadowColor: t.dark ? '#000' : '#0B1E46', shadowOpacity: t.dark ? 0.35 : 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
      android: { elevation: 3 },
      default: { boxShadow: `0 1px 2px ${t.shadow}, 0 10px 28px ${t.shadow}` } as ViewStyle,
    }),
  };
  if (!onPress) return <View style={[base, style]} accessibilityLabel={accessibilityLabel}>{children}</View>;
  return (
    <PressableScale onPress={onPress} scaleTo={0.97} style={[base, style]} accessibilityLabel={accessibilityLabel} accessibilityHint={accessibilityHint}>
      {children}
    </PressableScale>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
      <Text accessibilityRole="header" style={{ fontSize: 13, fontWeight: '700', color: t.muted, textTransform: 'uppercase', letterSpacing: 1 }}>{children}</Text>
      {right}
    </View>
  );
}

export function Button({
  title,
  onPress,
  icon,
  variant = 'primary',
  disabled,
  style,
  label,
  hint,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'accent' | 'ghost';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Pflicht bei Knöpfen nur mit Symbol (title leer): wird vom Screenreader vorgelesen. */
  label?: string;
  hint?: string;
}) {
  const t = useTheme();
  const bg = { primary: t.primary, secondary: t.cardAlt, accent: t.accent, ghost: 'transparent' }[variant];
  const fg = { primary: '#fff', secondary: t.text, accent: '#2A1F00', ghost: t.link }[variant];
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic={!disabled}
      accessibilityLabel={label ?? (title || undefined)}
      accessibilityHint={hint}
      style={[
        {
          backgroundColor: bg,
          borderRadius: 16,
          paddingVertical: 15,
          paddingHorizontal: 18,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={19} color={fg} accessibilityElementsHidden importantForAccessibility="no" /> : null}
      {title ? <Text style={{ color: fg, fontSize: 16, fontWeight: '700' }}>{title}</Text> : null}
    </PressableScale>
  );
}

export function ProgressBar({ value, color, height = 8, track, label }: { value: number; color?: string; height?: number; track?: string; label?: string }) {
  const t = useTheme();
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Fortschritt'}
      aria-label={label ?? 'Fortschritt'}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100), text: `${Math.round(v * 100)} Prozent` }}
      style={{ height, borderRadius: height, backgroundColor: track ?? t.cardAlt, overflow: 'hidden' }}
    >
      <View style={{ width: `${v * 100}%`, height: '100%', borderRadius: height, backgroundColor: color ?? t.primary }} />
    </View>
  );
}

export function Ring({
  value,
  size = 84,
  stroke = 9,
  color,
  track,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  children?: React.ReactNode;
}) {
  const t = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? t.cardAlt} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color ?? t.primary}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - v)}
        />
      </Svg>
      {children}
    </View>
  );
}

export function Chip({ label, active, onPress, color, a11yLabel }: { label: string; active?: boolean; onPress: () => void; color?: string; a11yLabel?: string }) {
  const t = useTheme();
  const c = color ?? t.primary;
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.92}
      accessibilityLabel={a11yLabel ?? label}
      accessibilityState={{ selected: !!active }}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 999,
        backgroundColor: active ? c : t.card,
        borderWidth: 1,
        borderColor: active ? c : t.border,
      }}
    >
      <Text style={{ color: active ? '#fff' : t.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </PressableScale>
  );
}

export function IconBubble({ icon, color, size = 44 }: { icon: IconName; color: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 3,
        backgroundColor: color + '22',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={size * 0.5} color={color} />
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>{children}</View>;
}

type TextA11y = { accessibilityRole?: AccessibilityRole; accessibilityLiveRegion?: 'none' | 'polite' | 'assertive'; accessibilityLabel?: string; selectable?: boolean };

export function Muted({ children, style, ...a11y }: { children: React.ReactNode; style?: StyleProp<TextStyle> } & TextA11y) {
  const t = useTheme();
  return <Text {...a11y} style={[{ color: t.muted, fontSize: 14 }, WRAP, style]}>{children}</Text>;
}

export function Title({ children, size = 17, style, ...a11y }: { children: React.ReactNode; size?: number; style?: StyleProp<TextStyle> } & TextA11y) {
  const t = useTheme();
  return <Text {...a11y} style={[{ color: t.text, fontSize: size, fontWeight: '700' }, WRAP, style]}>{children}</Text>;
}

export function Input({
  value,
  onChange,
  placeholder,
  multiline,
  lines = 4,
  editable = true,
  secure = false,
  label,
}: {
  value: string;
  onChange: (s: string) => void;
  placeholder?: string;
  multiline?: boolean;
  lines?: number;
  editable?: boolean;
  secure?: boolean;
  /** Beschriftung für Screenreader (wenn die sichtbare Beschriftung nicht direkt verknüpft ist). */
  label?: string;
}) {
  const t = useTheme();
  const [focused, setFocused] = React.useState(false);
  return (
    <TextInput
      accessibilityLabel={label ?? placeholder}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={t.muted}
      multiline={multiline}
      editable={editable}
      secureTextEntry={secure}
      autoCapitalize="none"
      autoCorrect={false}
      style={{
        backgroundColor: t.cardAlt,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 16,
        color: t.text,
        borderWidth: focused ? 2 : 1,
        borderColor: focused ? t.primary2 : t.inputBorder,
        opacity: editable ? 1 : 0.7,
        ...(multiline ? { minHeight: lines * 22 + 24, textAlignVertical: 'top' as const } : {}),
      }}
    />
  );
}

/** Kopfzeile mit Zurück-Knopf für Unterseiten. */
export function BackHeader({ title, subtitle, close, right }: { title: string; subtitle?: string; close?: boolean; right?: React.ReactNode }) {
  const t = useTheme();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <PressableScale onPress={back} scaleTo={0.88} accessibilityLabel={close ? 'Schließen' : 'Zurück'} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.card, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={close ? 'close' : 'chevron-back'} size={22} color={t.text} />
      </PressableScale>
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={{ color: t.text, fontSize: 24, fontWeight: '800' }}>{title}</Text>
        {subtitle ? <Text style={{ color: t.muted, fontSize: 14 }}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Scroll-Container für Unterseiten (zentriert, auf dem PC begrenzte Breite). */
export function Page({ children, width = 820 }: { children: React.ReactNode; width?: number }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ padding: 18, paddingTop: insets.top + 14, gap: 12, paddingBottom: 48 + insets.bottom, maxWidth: width, width: '100%', alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}
