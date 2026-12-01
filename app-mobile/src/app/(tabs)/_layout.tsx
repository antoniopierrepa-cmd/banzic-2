import { Tabs } from 'expo-router';
import { Dock } from '@/components/ui/Dock';
import { C } from '@/theme';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <Dock {...(p as any)} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.nuit } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="flux" />
      <Tabs.Screen name="bracelet" />
      <Tabs.Screen name="moi" />
    </Tabs>
  );
}
