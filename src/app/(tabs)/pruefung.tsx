import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { CatalogEmpty } from '../../components/catalog-empty';
import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Chip, Muted, PageTitle, Row, Screen, SectionTitle, Title } from '../../components/ui';
import { EXAMS, FAECHER, QUESTIONS } from '../../data';
import { useProgress } from '../../lib/progress';
import { FACH, examLabel, ihkNote, useTheme } from '../../lib/theme';

export default function Pruefung() {
  const t = useTheme();
  const { state, setPrefs } = useProgress();
  const examTime = state.examTime ?? 'auto';
  // Reihenfolge: zufällig (Standard) oder wie im Original-Prüfungsbogen
  const original = state.examOrder === 'original';
  /** Zeitlimit in Sekunden für eine Prüfung mit n Fragen ("" = ohne Limit). */
  const limitFor = (n: number) => (examTime === 'off' ? '' : examTime === 'auto' ? String(Math.round(n * 90)) : String(Number(examTime) * 60));

  const best = useMemo(() => {
    const b: Record<string, number> = {};
    for (const s of state.hist) {
      if (s.mode !== 'exam' || !s.x || !s.f) continue;
      const k = `${s.x}-${s.f}`;
      const p = Math.round((s.r / s.n) * 100);
      b[k] = Math.max(b[k] ?? 0, p);
    }
    return b;
  }, [state.hist]);

  if (!QUESTIONS.length) {
    return (
      <Screen>
        <PageTitle title="Prüfung" />
        <CatalogEmpty />
      </Screen>
    );
  }

  return (
    <Screen>
      <PageTitle title="Prüfung" subtitle="Echte Abschlussprüfungen unter Prüfungsbedingungen – Auswertung erst am Ende, mit IHK-Note." />

      <Card style={{ backgroundColor: t.accentSoft, borderColor: t.accentSoft }}>
        <Row style={{ alignItems: 'flex-start' }}>
          <Ionicons name="information-circle" size={22} color={t.accentText} />
          <Muted style={{ flex: 1, color: t.text }}>
            Bestanden ab 50 %. Gewertet wird nach dem IHK-Notenschlüssel (92 % = sehr gut, 81 % = gut, 67 % = befriedigend).
          </Muted>
        </Row>
      </Card>

      <Card style={{ gap: 10 }}>
        <Row>
          <Ionicons name="hourglass-outline" size={20} color={t.text} />
          <Title size={16} accessibilityRole="header">Zeitlimit</Title>
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Zeitlimit für Prüfungen">
          {[
            ['off', 'Ohne'],
            ['auto', '1,5 min je Frage'],
            ['30', '30 min'],
            ['60', '60 min'],
            ['90', '90 min'],
            ['120', '120 min'],
          ].map(([v, label]) => (
            <Chip key={v} label={label} active={examTime === v} onPress={() => setPrefs({ examTime: v })} a11yLabel={`Zeitlimit ${label}`} />
          ))}
        </View>
        <Row style={{ marginTop: 6 }}>
          <Ionicons name="shuffle" size={20} color={t.text} />
          <Title size={16} accessibilityRole="header">Reihenfolge</Title>
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Reihenfolge von Fragen und Antworten">
          <Chip label="Zufällig gemischt" active={!original} onPress={() => setPrefs({ examOrder: 'zufall' })} />
          <Chip label="Wie im Original" active={original} onPress={() => setPrefs({ examOrder: 'original' })} />
        </View>
        <Muted style={{ fontSize: 12 }}>
          Gemischt: Fragen und Antworten jedes Mal neu durcheinander – so lernst du Inhalte statt Positionen. „Wie im Original“ nur zur Generalprobe.
        </Muted>
        <Muted style={{ fontSize: 12 }}>
          Bei Ablauf wird automatisch abgegeben. Warnung 5 Minuten und 1 Minute vorher. Die Zeiten sind Übungswerte – die echte Prüfungsdauer steht in deiner Einladung der IHK.
        </Muted>
      </Card>

      <Card
        onPress={() => router.push({ pathname: '/quiz', params: { mode: 'exam', x: 'mix', n: '25', limit: limitFor(25) } })}
        accessibilityHint={limitFor(25) ? `Startet die Prüfung mit ${Math.round(Number(limitFor(25)) / 60)} Minuten Zeitlimit` : 'Startet die Prüfung ohne Zeitlimit'}
        style={{ backgroundColor: t.primary, borderColor: t.primary }}
      >
        <Row>
          <Ionicons name="sparkles" size={26} color={t.accent} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>Zufallsprüfung</Text>
            <Text style={{ color: '#C9D8F5', fontSize: 13, marginTop: 2 }}>25 Fragen aus allen Jahrgängen und Fächern</Text>
          </View>
          <Ionicons name="play-circle" size={32} color="#fff" />
        </Row>
      </Card>

      <SectionTitle>Prüfungen ({EXAMS.length})</SectionTitle>
      {EXAMS.map((x) => (
        <Card key={x}>
          <Row style={{ marginBottom: 12 }}>
            <Text style={{ fontSize: 22 }}>{x[0] === 'S' ? '☀️' : '❄️'}</Text>
            <Title>{examLabel(x)}</Title>
          </Row>
          <View style={{ gap: 8 }}>
            {FAECHER.map((f) => {
              const n = QUESTIONS.filter((q) => q.x === x && q.f === f).length;
              if (!n) return null;
              const b = best[`${x}-${f}`];
              const note = b !== undefined ? ihkNote(b) : null;
              return (
                <Pressable
                  key={f}
                  accessibilityRole="button"
                  accessibilityHint={`${examLabel(x)}: Prüfung starten`}
                  onPress={() => router.push({ pathname: '/quiz', params: { mode: 'exam', x, f, n: '9999', ...(original ? { ordered: '1' } : {}), limit: limitFor(n) } })}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    padding: 12,
                    minHeight: 52,
                    borderRadius: 14,
                    backgroundColor: pressed ? t.primarySoft : t.cardAlt,
                  })}
                >
                  <View style={{ width: 8, height: 28, borderRadius: 4, backgroundColor: FACH[f].color }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: t.text, fontWeight: '600', fontSize: 15 }}>{FACH[f].short}</Text>
                    <Muted style={{ fontSize: 12 }}>{n} Fragen</Muted>
                  </View>
                  {note ? (
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ color: b! >= 50 ? t.success : t.error, fontWeight: '800' }}>{b} %</Text>
                      <Muted style={{ fontSize: 11 }}>Note {note.note}</Muted>
                    </View>
                  ) : (
                    <Ionicons name="play" size={18} color={t.primary2} />
                  )}
                </Pressable>
              );
            })}
          </View>
        </Card>
      ))}
    </Screen>
  );
}
