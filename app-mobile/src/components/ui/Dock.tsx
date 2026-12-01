import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '@/theme';

const ONGLETS = [['/', 'Radar'], ['/flux', 'Flux'], ['/bracelet', 'Bracelet'], ['/moi', 'Moi']] as const;

// Dock flottant à la place de la barre d'onglets : une pilule posée sur l'écran, l'onglet actif s'allume en sodium.
export function Dock() {
  const ins = useSafeAreaInsets();
  const chemin = usePathname();
  return (
    <View style={[s.wrap, { bottom: Math.max(ins.bottom, 12) + 6, pointerEvents: 'box-none' }]}>
      <View style={s.pilule}>
        {ONGLETS.map(([href, label]) => {
          const on = href === '/' ? chemin === '/' || chemin === '' : chemin.startsWith(href);
          return (
            <Pressable key={href} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => router.navigate(href)} style={[s.item, on && s.on]}>
              <Text style={[s.txt, on && s.txtOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pilule: { flexDirection: 'row', gap: 4, padding: 5, borderRadius: 999, backgroundColor: 'rgba(23,17,42,0.92)', borderWidth: 1, borderColor: C.trait },
  item: { minHeight: 44, paddingHorizontal: 16, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  on: { backgroundColor: C.sodium },
  txt: { fontFamily: F.texteB, fontSize: 14, color: C.gris },
  txtOn: { color: C.nuit },
});
