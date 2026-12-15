import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { BackHeader, Card, Muted, Page, Row, SectionTitle, Title } from '../components/ui';
import { useAccount } from '../lib/account';
import { useCatalog } from '../lib/catalog';
import { errText, useApi, useRemote } from '../lib/remote';
import { examLabel, useTheme } from '../lib/theme';

interface ExamStatus {
  x: string;
  n: number;
  /** Status laut content/freigaben.json */
  file: 'oeffentlich' | 'intern' | 'deaktiviert';
  active: number;
  override: string | null;
}

const FILE_LABEL = {
  oeffentlich: 'Freigegeben (öffentlich)',
  intern: 'Intern – Nutzungsrecht ungeklärt',
  deaktiviert: 'Gesperrt (laut Freigabe-Datei)',
} as const;

/**
 * Ausbilder: Prüfungen für die Gruppe ein- und ausschalten.
 * Veröffentlichen ist hier bewusst NICHT möglich – das ist eine Rechtsentscheidung
 * und läuft nur über content/freigaben.json im Repository (siehe docs/RECHTLICHE-FRAGEN.md).
 */
export default function Inhalte() {
  const t = useTheme();
  const { account } = useAccount();
  const { refresh } = useCatalog();
  const api = useApi();
  const { data, error, reload } = useRemote<{ exams: ExamStatus[]; oeffentlich: number }>(account?.role === 'ausbilder' ? '/api/catalog/status' : null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const toggle = async (e: ExamStatus, on: boolean) => {
    setBusy(e.x);
    setErr(null);
    try {
      await api('/api/catalog/status', { body: { exam: e.x, status: on ? 'intern' : 'deaktiviert' } });
      await reload();
      refresh();
    } catch (x) {
      setErr(errText(x));
    } finally {
      setBusy(null);
    }
  };

  const exams = data?.exams ?? [];
  const activeQ = exams.reduce((a, e) => a + e.active, 0);
  const totalQ = exams.reduce((a, e) => a + e.n, 0);

  return (
    <Page>
      <BackHeader title="Prüfungsinhalte" subtitle="Welche Prüfungen deine Gruppe nutzen kann" />
      {account?.role !== 'ausbilder' ? <Muted>Nur für Ausbilder.</Muted> : null}

      <Card style={{ backgroundColor: t.accentSoft, borderColor: t.accentText, borderWidth: 1, gap: 8 }}>
        <Row style={{ alignItems: 'flex-start' }}>
          <Ionicons name="shield-checkmark-outline" size={22} color={t.accentText} />
          <View style={{ flex: 1, gap: 6 }}>
            <Title size={15}>Nutzungsrechte noch nicht geklärt</Title>
            <Muted style={{ color: t.text }}>
              Die IHK-Prüfungsfragen werden nur an angemeldete Mitglieder deiner Lerngruppe ausgeliefert, nicht öffentlich. Du kannst einzelne Prüfungen hier
              für alle sperren (z. B. wenn ein Rechteinhaber widerspricht). Veröffentlichen ist absichtlich nur über die Freigabe-Datei im Projekt möglich.
            </Muted>
            <Muted style={{ color: t.text, fontSize: 12 }}>Änderungen gelten für Azubis spätestens beim nächsten Öffnen der App.</Muted>
          </View>
        </Row>
      </Card>

      {error || err ? (
        <Text accessibilityLiveRegion="polite" style={{ color: t.error, fontWeight: '600' }}>
          {err ?? error}
        </Text>
      ) : null}

      {data ? (
        <Muted>
          {activeQ} von {totalQ} Fragen aktiv · {data.oeffentlich} öffentlich freigegeben
        </Muted>
      ) : null}

      <SectionTitle>Prüfungen ({exams.length})</SectionTitle>
      {exams.map((e) => {
        const on = e.active > 0;
        const locked = e.file === 'deaktiviert';
        return (
          <Card key={e.x} style={{ paddingVertical: 14 }}>
            <Row>
              <View style={{ flex: 1, gap: 2 }}>
                <Title size={16}>{examLabel(e.x)}</Title>
                <Muted style={{ fontSize: 12 }}>
                  {e.n} Fragen · {FILE_LABEL[e.file]}
                  {on && e.active < e.n ? ` · ${e.active} aktiv` : ''}
                </Muted>
              </View>
              <Switch
                value={on}
                disabled={locked || busy === e.x}
                onValueChange={(v) => toggle(e, v)}
                accessibilityLabel={`${examLabel(e.x)} für die Gruppe ${on ? 'aktiv' : 'gesperrt'}`}
                trackColor={{ true: t.primary2, false: t.inputBorder }}
              />
            </Row>
          </Card>
        );
      })}
    </Page>
  );
}
