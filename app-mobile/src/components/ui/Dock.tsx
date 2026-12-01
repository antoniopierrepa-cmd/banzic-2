import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F } from '@/theme';

const LABELS: Record<string, string> = { index: 'Radar', flux: 'Flux', bracelet: 'Bracelet', moi: 'Moi' };

// Dock flottant à la place de la barre d'onglets : une pilule posée sur l'écran, l'onglet actif s'allume en sodium.
export function Dock({ state, navigation }: { state: { index: number; routes: { key: string; name: string }[] }; navigation: { navigate: (n: string) => void } }) {
  const ins = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom: Math.max(ins.bottom, 12) + 6 }]}>
      <View style={s.pilule}>
        {state.routes.map((r, i) => {
          const on = state.index === i;
          return (
            <Pressable key={r.key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => navigation.navigate(r.name)} style={[s.item, on && s.on]}>
              <Text style={[s.txt, on && s.txtOn]}>{LABELS[r.name] || r.name}</Text>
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
