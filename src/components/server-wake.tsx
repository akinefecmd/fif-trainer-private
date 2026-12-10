import { ActivityIndicator, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useServerWaking } from '../lib/account';
import { useTheme } from '../lib/theme';

/**
 * Hinweisleiste oben, solange der (kostenlose) Server nach einer Pause aufwacht.
 * Erscheint nur, wenn eine Anfrage länger als ein paar Sekunden dauert.
 */
export function ServerWakeBanner() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const waking = useServerWaking();
  if (!waking) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        position: Platform.OS === 'web' ? ('fixed' as 'absolute') : 'absolute',
        top: insets.top + 8,
        left: 12,
        right: 12,
        zIndex: 1000,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 14,
        backgroundColor: t.primarySoft,
        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 6,
      }}
    >
      <ActivityIndicator color={t.primary2} />
      <Text style={{ flex: 1, color: t.text, fontSize: 13 }}>
        Server wacht auf … das dauert nach einer Pause bis zu einer Minute. Bitte kurz warten.
      </Text>
    </View>
  );
}
