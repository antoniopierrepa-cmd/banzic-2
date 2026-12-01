import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { iso } from '@/services/soirees';
import { useBanzic } from '@/stores/banzic';
import { C, F } from '@/theme';

const vibre = () => { if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); };
const ambiance = (bpm: number) => (bpm < 100 ? 'Ça se chauffe' : bpm < 124 ? 'Ça groove' : bpm < 140 ? 'Ça tape fort' : 'En feu');

// Check-in « Bracelet » : on maintient pour enfiler son bracelet, puis on tape le rythme du son pour donner l'ambiance.
export default function Bracelet() {
  const { soirees, checkins, checkIn, charge } = useBanzic();
  const ins = useSafeAreaInsets();
  const ce = useMemo(() => soirees.filter((s) => s.date === iso(new Date()) && s.km <= 50).sort((a, b) => a.km - b.km), [soirees]);
  const [choix, setChoix] = useState<string | null>(null);
  const s = ce.find((x) => x.id === choix) || ce[0];
  const ci = s ? checkins[s.id] : undefined;

  const p = useSharedValue(0);
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rempli = useAnimatedStyle(() => ({ transform: [{ scale: p.value }], opacity: 0.35 + p.value * 0.65 }));
  const appuie = () => {
    if (!s || ci) return;
    p.value = withTiming(1, { duration: 1200 });
    minuteur.current = setTimeout(() => { const d = new Date(), h = d.getHours(); checkIn(s.id, { h: d.toTimeString().slice(0, 5), early: h >= 17 && h < 23 }); vibre(); }, 1200);
  };
  const lache = () => { if (minuteur.current) clearTimeout(minuteur.current); if (!ci) { cancelAnimation(p); p.value = withTiming(0, { duration: 200 }); } };

  const taps = useRef<number[]>([]);
  const [bpm, setBpm] = useState<number | null>(null);
  const tape = () => {
    const t = Date.now(); taps.current = [...taps.current.filter((x) => t - x < 4000), t].slice(-8); vibre();
    if (taps.current.length >= 4 && s) {
      const iv = taps.current.slice(1).map((x, i) => x - taps.current[i]), b = Math.round(60000 / (iv.reduce((a, c) => a + c, 0) / iv.length));
      setBpm(b); checkIn(s.id, { ...(checkins[s.id] as any), bpm: b });
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.nuit }} contentContainerStyle={[st.ecran, { paddingTop: ins.top + 16, paddingBottom: ins.bottom + 110 }]}>
      <Text style={st.titre}>Bracelet</Text>
      <Text style={st.sous}>Tu es en soirée ? Enfile ton bracelet pour rejoindre les Bangers sur place.</Text>
      {ce.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {ce.slice(0, 10).map((x) => (
            <Pressable key={x.id} onPress={() => setChoix(x.id)} style={[st.puce, s?.id === x.id && st.puceOn]}>
              <Text style={[st.puceTxt, s?.id === x.id && { color: C.nuit }]} numberOfLines={1}>{x.lieu_nom}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {!s ? <Text style={st.vide}>{charge ? 'Pas de soirée annoncée ce soir près de toi.' : 'Chargement…'}</Text> : (
        <>
          <View style={st.carte}>
            <Text style={st.nom} numberOfLines={2}>{s.nom}</Text>
            <Text style={st.lieu}>{s.lieu_nom} · {Math.round(s.km)} km</Text>
          </View>
          <Pressable onPressIn={appuie} onPressOut={lache} accessibilityRole="button" accessibilityLabel="Maintiens pour faire ton check-in" style={st.anneau}>
            <Animated.View style={[st.rempli, ci ? { transform: [{ scale: 1 }], opacity: 1 } : rempli]} />
            <Text style={[st.anneauTxt, ci && { color: C.nuit }]}>{ci ? 'Bracelet\nenfilé' : 'Maintiens\nle doigt'}</Text>
          </Pressable>
          {ci ? (
            <>
              <Text style={st.info}>Check-in à {ci.h}{ci.early ? ' · badge Early Banger' : ''}</Text>
              <Text style={st.h2}>Tape le rythme</Text>
              <Text style={st.sous}>Tape au tempo du son pendant quelques secondes : ta note donne l’ambiance en direct aux autres Bangers.</Text>
              <Pressable onPress={tape} style={st.pad} accessibilityRole="button" accessibilityLabel="Taper le rythme">
                <Text style={st.bpm}>{bpm ?? ci.bpm ?? '—'}</Text>
                <Text style={st.bpmL}>{bpm || ci.bpm ? `BPM · ${ambiance(bpm ?? ci.bpm!)}` : 'Tape ici'}</Text>
              </Pressable>
            </>
          ) : <Text style={st.info}>Arrive avant 23 h pour gagner le badge Early Banger.</Text>}
        </>
      )}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  ecran: { paddingHorizontal: 18, gap: 14 },
  titre: { fontFamily: F.titre, fontSize: 32, color: C.glace },
  h2: { fontFamily: F.titre, fontSize: 22, color: C.glace, marginTop: 8 },
  sous: { fontFamily: F.texte, fontSize: 15, color: C.gris, lineHeight: 21 },
  puce: { minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.trait, justifyContent: 'center', maxWidth: 200 },
  puceOn: { backgroundColor: C.sodium, borderColor: C.sodium },
  puceTxt: { fontFamily: F.texteB, fontSize: 13, color: C.glace },
  carte: { backgroundColor: C.surface, borderRadius: 18, padding: 16, gap: 4, borderWidth: 1, borderColor: C.trait },
  nom: { fontFamily: F.titreB, fontSize: 18, color: C.glace },
  lieu: { fontFamily: F.texte, fontSize: 14, color: C.gris },
  anneau: { alignSelf: 'center', width: 220, height: 220, borderRadius: 110, borderWidth: 14, borderColor: C.uv, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  rempli: { ...StyleSheet.absoluteFill, backgroundColor: C.sodium, borderRadius: 110 },
  anneauTxt: { fontFamily: F.titreB, fontSize: 18, color: C.glace, textAlign: 'center' },
  info: { fontFamily: F.texteM, fontSize: 14, color: C.sodium, textAlign: 'center' },
  pad: { height: 170, borderRadius: 24, backgroundColor: C.plasma, alignItems: 'center', justifyContent: 'center', gap: 4 },
  bpm: { fontFamily: F.titre, fontSize: 56, color: C.glace },
  bpmL: { fontFamily: F.texteB, fontSize: 15, color: C.glace },
  vide: { fontFamily: F.texte, fontSize: 16, color: C.gris, textAlign: 'center', marginTop: 40 },
});
