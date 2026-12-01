import { Outfit_400Regular, Outfit_600SemiBold, Outfit_700Bold } from '@expo-google-fonts/outfit';
import { Unbounded_700Bold, Unbounded_800ExtraBold } from '@expo-google-fonts/unbounded';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BanzicProvider } from '@/stores/banzic';
import { C } from '@/theme';

export default function RootLayout() {
  const [ok] = useFonts({ Unbounded_700Bold, Unbounded_800ExtraBold, Outfit_400Regular, Outfit_600SemiBold, Outfit_700Bold });
  if (!ok) return <View style={{ flex: 1, backgroundColor: C.nuit }} />;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.nuit }}>
      <SafeAreaProvider>
        <BanzicProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.nuit } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="soiree/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          </Stack>
        </BanzicProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
