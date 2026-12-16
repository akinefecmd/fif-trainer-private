import { Stack } from 'expo-router';
import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ServerWakeBanner } from '../components/server-wake';
import { AccountProvider } from '../lib/account';
import { CatalogProvider } from '../lib/catalog';
import { CustomQuestionsProvider } from '../lib/custom';
import { ExplanationsProvider } from '../lib/explanations';
import { ProgressProvider } from '../lib/progress';
import { ReminderSync } from '../lib/reminder';
import { useTheme } from '../lib/theme';

// Seitensprache Deutsch (WCAG 3.1.1): sonst liest der Screenreader mit englischer Aussprache vor,
// und die automatische Silbentrennung langer Wörter greift nicht.
if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.lang = 'de';

export default function RootLayout() {
  const t = useTheme();
  return (
    <SafeAreaProvider>
      <ProgressProvider>
        <ReminderSync />
        <AccountProvider>
          <CatalogProvider>
          <CustomQuestionsProvider>
          <ExplanationsProvider>
          <StatusBar style={t.dark ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="quiz" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="karten-lernen" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="ausbilder" />
            <Stack.Screen name="tests" />
            <Stack.Screen name="test-neu" options={{ presentation: 'modal' }} />
            <Stack.Screen name="nachrichten" />
            <Stack.Screen name="berichtsheft" />
            <Stack.Screen name="fragen" />
            <Stack.Screen name="suche" />
            <Stack.Screen name="duell" />
            <Stack.Screen name="szenarien" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="coach" />
            <Stack.Screen name="blitz" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="fokus" />
            <Stack.Screen name="inhalte" />
            <Stack.Screen name="rechtliches" />
          </Stack>
          <ServerWakeBanner />
          </ExplanationsProvider>
          </CustomQuestionsProvider>
          </CatalogProvider>
        </AccountProvider>
      </ProgressProvider>
    </SafeAreaProvider>
  );
}
