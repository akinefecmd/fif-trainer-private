import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackHeader, Card, Muted, Row, SectionTitle, Title, WRAP } from '../components/ui';
import { LEGAL, legalIncomplete } from '../data/legal';
import { useTheme } from '../lib/theme';

/** Impressum und Datenschutzhinweise – beschreibt, welche Daten die App tatsächlich verarbeitet. */
export default function Rechtliches() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const P = ({ children }: { children: React.ReactNode }) => <Text style={[WRAP, { color: t.text, fontSize: 15, lineHeight: 22 }]}>{children}</Text>;
  const H = ({ children }: { children: string }) => <Title size={16} accessibilityRole="header" style={{ marginTop: 6 }}>{children}</Title>;
  const v = (x: string) => (x.startsWith('BITTE_EINTRAGEN') ? '— noch nicht eingetragen —' : x);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={{ padding: 18, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, gap: 14, width: '100%', maxWidth: 760, alignSelf: 'center' }}>
      <BackHeader title="Datenschutz & Impressum" subtitle={`Stand: ${LEGAL.stand}`} />
      {legalIncomplete() ? (
        <Card style={{ backgroundColor: t.accentSoft, borderColor: t.accentText, borderWidth: 1 }}>
          <Row style={{ alignItems: 'flex-start' }}>
            <Ionicons name="alert-circle" size={22} color={t.accentText} />
            <Muted style={{ flex: 1, color: t.text }}>
              Entwurf: Einige Pflichtangaben fehlen noch. Vor einer öffentlichen Veröffentlichung müssen sie ergänzt und rechtlich geprüft werden.
            </Muted>
          </Row>
        </Card>
      ) : null}

      <SectionTitle>Impressum</SectionTitle>
      <Card style={{ gap: 6 }}>
        <P>{v(LEGAL.verantwortlich)}</P>
        <P>{v(LEGAL.anschrift)}</P>
        <P>E-Mail: {v(LEGAL.email)}</P>
        <Muted style={{ fontSize: 13, marginTop: 6 }}>
          Der FiF Trainer ist ein privates Lernprojekt und kein Angebot der IHK oder eines Verkehrsunternehmens.
        </Muted>
      </Card>

      <SectionTitle>Datenschutz</SectionTitle>
      <Card style={{ gap: 10 }}>
        <H>Wer ist verantwortlich?</H>
        <P>Verantwortlich für die Verarbeitung ist die im Impressum genannte Person.</P>

        <H>Ohne Konto</H>
        <P>Ohne Anmeldung speichert die App deinen Lernfortschritt nur auf deinem Gerät. Es werden dann keine Lerndaten an den Server übertragen.</P>

        <H>Mit Konto in einer Lerngruppe</H>
        <P>
          Wenn du einer Lerngruppe beitrittst, speichert der Server: deinen Namen, dein Passwort (nur als Prüfwert, nicht im Klartext), Anmeldesitzungen (ebenfalls nur als Prüfwert), deinen Lernfortschritt
          (beantwortete Fragen, Lerntage, Ergebnisse), freiwillig ein Profilbild, Berichtsheft-Einträge, Nachrichten, Tests und Duelle. Zweck: Lernen auf mehreren Geräten, Rangliste und
          Betreuung durch die Ausbilder deiner Gruppe. Rechtsgrundlage: deine Einwilligung bzw. die Nutzung des von dir gewünschten Dienstes (Art. 6 Abs. 1 lit. a und b DSGVO).
        </P>
        <P>Ausbilder deiner Gruppe sehen den Lernstand, die Aktivität und das Berichtsheft der Azubis ihrer Gruppe.</P>

        <H>Server und Dienstleister</H>
        <P>Server: {v(LEGAL.hosting)}</P>
        {LEGAL.datenbank && !LEGAL.datenbank.startsWith('BITTE') ? <P>Datenbank: {LEGAL.datenbank}</P> : null}

        <H>KI-Lerncoach</H>
        <P>
          Nur wenn du den KI-Lerncoach benutzt, wird dein Text an einen KI-Anbieter geschickt, damit eine Antwort erzeugt werden kann: {v(LEGAL.kiAnbieter)}. Bitte gib dort keine
          persönlichen Daten ein. KI-Antworten können Fehler enthalten.
        </P>

        <H>Deine Rechte</H>
        <P>
          Du kannst deine gespeicherten Daten jederzeit unter „Rangliste → Konto“ herunterladen und dein Konto dort selbst löschen. Außerdem hast du das Recht auf Auskunft,
          Berichtigung, Einschränkung, Widerspruch und Beschwerde bei einer Datenschutz-Aufsichtsbehörde.
        </P>

        <H>Keine Werbung, kein Tracking</H>
        <P>Die App enthält keine Werbung, keine Analyse- oder Tracking-Dienste und verkauft keine Daten.</P>
      </Card>
      <View />
    </ScrollView>
  );
}
