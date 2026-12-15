import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAccount } from '../lib/account';
import { useCatalog } from '../lib/catalog';
import { useTheme } from '../lib/theme';
import { Button, Card, Muted, Title } from './ui';

/**
 * Hinweis, solange keine Fragen auf dem Gerät sind.
 * Die IHK-Prüfungsfragen werden aus rechtlichen Gründen nicht öffentlich ausgeliefert,
 * sondern nur an angemeldete Mitglieder der Lerngruppe.
 */
export function CatalogEmpty() {
  const t = useTheme();
  const { account } = useAccount();
  const { status, error, refresh } = useCatalog();

  if (account && !account.mustChangePassword && status !== 'fehler') {
    return (
      <Card accessibilityLabel="Fragen werden geladen" style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
        <ActivityIndicator color={t.primary2} />
        <Title>Fragen werden geladen …</Title>
        <Muted style={{ textAlign: 'center' }}>Beim ersten Mal kann das bis zu einer Minute dauern, wenn der Server gerade aufwacht.</Muted>
      </Card>
    );
  }
  return (
    <Card style={{ gap: 12, paddingVertical: 24 }}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Ionicons name="lock-closed-outline" size={36} color={t.primary2} accessibilityElementsHidden importantForAccessibility="no" />
        <Title size={19} style={{ textAlign: 'center' }} accessibilityRole="header">
          {account?.mustChangePassword ? 'Bitte zuerst ein eigenes Passwort festlegen' : 'Fragen nur für Mitglieder der Lerngruppe'}
        </Title>
      </View>
      <Muted style={{ textAlign: 'center', color: t.text }}>
        {account?.mustChangePassword
          ? 'Du hast dich mit einem Einmal-Passwort angemeldet. Lege unter „Rangliste“ ein eigenes Passwort fest – danach werden die Fragen geladen.'
          : 'Die Prüfungsfragen werden nicht öffentlich verteilt. Tritt deiner Lerngruppe bei oder melde dich an – danach stehen alle Fragen zur Verfügung, auch offline.'}
      </Muted>
      {status === 'fehler' && error ? (
        <Muted style={{ textAlign: 'center', color: t.error }} accessibilityLiveRegion="polite">
          {error}
        </Muted>
      ) : null}
      {status === 'fehler' && account ? <Button title="Nochmal versuchen" icon="refresh" variant="secondary" onPress={refresh} /> : null}
      <Button title={account ? 'Zur Rangliste' : 'Lerngruppe beitreten'} icon="people" onPress={() => router.push('/rangliste')} />
    </Card>
  );
}
