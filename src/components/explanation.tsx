import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Question } from '../data';
import { useAccount } from '../lib/account';
import { explanationFor, useExplanations } from '../lib/explanations';
import { errText } from '../lib/remote';
import { useTheme } from '../lib/theme';
import { Button, Input, Muted } from './ui';

const SOURCE_LABEL = {
  ausbilder: 'Erklärung vom Ausbilder',
  ki: 'Automatisch erstellte Erklärung – bei Zweifel Ausbilder fragen',
  basis: '',
} as const;

/** Zeigt die Erklärung zu einer Frage. Ausbilder können sie direkt ändern. */
export function Explanation({ q, compact }: { q: Question; compact?: boolean }) {
  const t = useTheme();
  const { account } = useAccount();
  const { map, save } = useExplanations();
  const ex = explanationFor(q, map);
  const trainer = account?.role === 'ausbilder';
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const startEdit = () => {
    setDraft(ex?.text ?? '');
    setErr(null);
    setEditing(true);
  };
  const submit = async (value: string) => {
    setBusy(true);
    setErr(null);
    try {
      await save(q.id, value.trim());
      setEditing(false);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <View style={{ gap: 8, marginTop: 8 }}>
        <Muted style={{ fontSize: 12, fontWeight: '700' }}>Erklärung für alle Azubis der Gruppe</Muted>
        <Input value={draft} onChange={setDraft} multiline lines={4} placeholder="Warum ist die richtige Antwort richtig?" />
        {err ? <Text style={{ color: t.error, fontSize: 13 }}>{err}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title="Abbrechen" variant="secondary" onPress={() => setEditing(false)} style={{ flex: 1 }} />
          {map[q.id] ? <Button title="Zurücksetzen" variant="secondary" disabled={busy} onPress={() => submit('')} style={{ flex: 1 }} /> : null}
          <Button title={busy ? 'Speichern …' : 'Speichern'} disabled={busy || !draft.trim()} onPress={() => submit(draft)} style={{ flex: 1 }} />
        </View>
      </View>
    );
  }

  if (!ex && !trainer) return null;
  const label = ex ? SOURCE_LABEL[ex.source] : '';
  return (
    <View style={{ marginTop: 8, gap: 4 }}>
      {ex ? (
        <Muted style={{ lineHeight: 20, fontSize: compact ? 13 : 15, color: t.text }}>
          {compact ? '💡 ' : ''}
          {ex.text}
        </Muted>
      ) : null}
      {label ? (
        <Muted style={{ fontSize: 11 }}>
          {label}
          {ex?.source === 'ausbilder' && ex.by ? ` (${ex.by})` : ''}
        </Muted>
      ) : null}
      {trainer ? (
        <Pressable accessibilityRole="button" onPress={startEdit} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
          <Ionicons name="create-outline" size={15} color={t.primary2} />
          <Text style={{ color: t.primary2, fontSize: 13, fontWeight: '700' }}>{ex ? 'Erklärung ändern' : 'Erklärung schreiben'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
