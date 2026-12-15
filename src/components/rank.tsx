import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { pct, TIER_ORDER, TIERS, type Tier } from '../lib/readiness';
import { useTheme } from '../lib/theme';
import { Card } from './ui';

export interface Entry {
  id: string;
  name: string;
  lehrjahr: number;
  readiness: number;
  tier: Tier;
  perFach: Record<string, number>;
  week: number;
  streak: number;
  mastered: number;
  profilePicture?: string;
  lastActive: number;
  me?: boolean;
}

export function TierBadge({ tier, size = 40 }: { tier: Tier; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 4, backgroundColor: TIERS[tier].color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '900', fontSize: size * 0.5 }}>{tier}</Text>
    </View>
  );
}

export function TierList({ list, onPress }: { list: Entry[]; onPress?: (e: Entry) => void }) {
  const t = useTheme();
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      {TIER_ORDER.map((tier, i) => {
        const people = list.filter((e) => e.tier === tier);
        return (
          <View key={tier} style={{ flexDirection: 'row', borderTopWidth: i ? 1 : 0, borderTopColor: t.border, minHeight: 64 }}>
            <View style={{ width: 74, backgroundColor: TIERS[tier].color, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 }}>
              <Text style={{ color: '#ffffffdd', fontSize: 9, fontWeight: '800' }}>NOTE</Text>
              <Text style={{ color: '#fff', fontSize: 26, fontWeight: '900', lineHeight: 30 }}>{tier}</Text>
              <Text style={{ color: '#ffffffdd', fontSize: 9, fontWeight: '700', textAlign: 'center' }}>{TIERS[tier].min ? `ab ${TIERS[tier].min} %` : 'unter 30 %'}</Text>
            </View>
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 8, alignItems: 'center' }}>
              {people.length ? (
                people.map((e) => (
                  <Pressable accessibilityRole="button"
                    key={e.id}
                    onPress={onPress ? () => onPress(e) : undefined}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 12,
                      backgroundColor: e.me ? TIERS[tier].color + '33' : t.cardAlt,
                      borderWidth: e.me ? 1.5 : 0,
                      borderColor: TIERS[tier].color,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {e.profilePicture ? (
                        <Image source={{ uri: e.profilePicture }} style={{ width: 28, height: 28, borderRadius: 14 }} />
                      ) : (
                        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.cardAlt, alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ color: t.muted, fontSize: 12, fontWeight: '800' }}>{(e.me ? 'Du' : e.name).slice(0, 1).toUpperCase()}</Text>
                        </View>
                      )}
                      <Text style={{ color: t.text, fontSize: 13, fontWeight: '700' }}>
                        {e.me ? 'Du' : e.name} <Text style={{ color: t.muted, fontWeight: '600' }}>{pct(e.readiness)}</Text>
                      </Text>
                    </View>
                  </Pressable>
                ))
              ) : (
                <Text style={{ color: t.muted, fontSize: 12 }}>{TIERS[tier].emoji} {TIERS[tier].label}</Text>
              )}
            </View>
          </View>
        );
      })}
    </Card>
  );
}

