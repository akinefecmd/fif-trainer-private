import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AccountProvider } from '../lib/account';
import { ProgressProvider } from '../lib/progress';
import { useTheme } from '../lib/theme';

export default function RootLayout() {
  const t = useTheme();
  return (
    <SafeAreaProvider>
      <ProgressProvider>
        <AccountProvider>
          <StatusBar style={t.dark ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="quiz" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="karten-lernen" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="ausbilder" />
            <Stack.Screen name="tests" />
            <Stack.Screen name="test-neu" options={{ presentation: 'modal' }} />
          </Stack>
        </AccountProvider>
      </ProgressProvider>
    </SafeAreaProvider>
  );
}
