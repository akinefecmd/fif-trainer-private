import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useTheme } from '../../lib/theme';

type Icon = React.ComponentProps<typeof Ionicons>['name'];

const TABS: { name: string; title: string; icon: Icon; iconActive: Icon }[] = [
  { name: 'index', title: 'Start', icon: 'home-outline', iconActive: 'home' },
  { name: 'ueben', title: 'Üben', icon: 'school-outline', iconActive: 'school' },
  { name: 'pruefung', title: 'Prüfung', icon: 'stopwatch-outline', iconActive: 'stopwatch' },
  { name: 'rangliste', title: 'Rangliste', icon: 'trophy-outline', iconActive: 'trophy' },
  { name: 'statistik', title: 'Statistik', icon: 'stats-chart-outline', iconActive: 'stats-chart' },
];

export default function TabLayout() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.primary2,
        tabBarInactiveTintColor: t.muted,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.border, ...(Platform.OS === 'web' ? { height: 68, paddingBottom: 10 } : {}) },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        sceneStyle: { backgroundColor: t.bg },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, focused, size }) => (
              <Ionicons name={focused ? tab.iconActive : tab.icon} size={size - 2} color={color as string} />
            ),
          }}
        />
      ))}
      <Tabs.Screen name="karten" options={{ href: null, title: 'Karten' }} />
    </Tabs>
  );
}
