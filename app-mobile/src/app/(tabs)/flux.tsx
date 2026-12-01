import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { djsDe, flyerUrl, iso, jourTxt, type Soiree } from '@/services/soirees';
import { useBanzic } from '@/stores/banzic';
import { C, F } from '@/theme';

// Le flux : une soirée par écran, on glisse vers le haut. Double-tap ou bouton : « J'y vais », le bracelet se referme.
function Carte({ s, h }: { s: Soiree; h: number }) {
  const { jyvais, basculerJyvais } = useBanzic();
  const ins = useSafeAreaInsets();
  const pris = !!jyvais[s.id];
  const pop = useSharedValue(0);
  const dernier = useRef(0);
  const style = useAnimatedStyle(() => ({ opacity: pop.value, transform: [{ scale: 0.6 + pop.value * 0.6 }] }));
  const jyVais = () => {
    if (!pris) { pop.value = withSequence(withSpring(1), withTiming(0, { duration: 500 })); if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); }
    basculerJyvais(s.id);
  };
  const tap = () => { const t = Date.now(); if (t - dernier.current < 300) { if (!pris) jyVais(); } dernier.current = t; };
  const img = flyerUrl(s), djs = djsDe(s);
  return (
    <Pressable onPress={tap} style={{ height: h, backgroundColor: C.nuit }}>
      {img ? <Image source={{ uri: img }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" /> : null}
      <View style={st.ombre} />
      <Animated.View style={[st.pop, { pointerEvents: "none" }, style]}><Text style={st.popTxt}>J’y vais</Text></Animated.View>
      <View style={[st.bas, { paddingBottom: Math.max(ins.bottom, 12) + 84 }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={st.date}>{jourTxt(s.date)}{s.heure ? ` · ${s.heure}` : ''}</Text>
          <Text style={st.nom} numberOfLines={3}>{s.nom}</Text>
          <Text style={st.lieu} numberOfLines={1}>{s.lieu_nom} · {s.ville} · {Math.round(s.km)} km</Text>
          {djs.length ? <Text style={st.djs} numberOfLines={1}>{djs.join(' · ')}</Text> : null}
        </View>
        <View style={st.actions}>
          <Pressable onPress={jyVais} style={[st.rond, pris && st.rondOn]} accessibilityRole="button" accessibilityLabel={pris ? 'Ne plus y aller' : 'J’y vais'}>
            <Text style={[st.rondTxt, pris && { color: C.nuit }]}>{pris ? '✓' : '+'}</Text>
          </Pressable>
          <Text style={st.actTxt}>{pris ? 'J’y vais' : 'J’y vais ?'}</Text>
          <Pressable onPress={() => router.push(`/soiree/${s.id}`)} style={st.rond} accessibilityRole="button" accessibilityLabel="Ouvrir la soirée">
            <Text style={st.rondTxt}>i</Text>
          </Pressable>
          <Text style={st.actTxt}>Billet</Text>
        </View>
      </View>
    </Pressable>
  );
}

export default function Flux() {
  const { soirees, charge } = useBanzic();
  const [h, setH] = useState(0);
  const ins = useSafeAreaInsets();
  const liste = useMemo(() => {
    const fin = new Date(); fin.setDate(fin.getDate() + 10); const lim = iso(fin);
    return soirees.filter((s) => s.flyer && s.date <= lim && s.km <= 100).sort((a, b) => a.date.localeCompare(b.date) || a.km - b.km);
  }, [soirees]);
  const onLayout = (e: LayoutChangeEvent) => setH(e.nativeEvent.layout.height);
  return (
    <View style={{ flex: 1, backgroundColor: C.nuit }} onLayout={onLayout}>
      {h > 0 && (liste.length ? (
        <FlatList data={liste} keyExtractor={(s) => String(s.id)} renderItem={({ item }) => <Carte s={item} h={h} />}
          pagingEnabled snapToInterval={h} decelerationRate="fast" showsVerticalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: h, offset: h * i, index: i })} windowSize={3} initialNumToRender={2} />
      ) : (
        <View style={st.vide}><Text style={st.videTxt}>{charge ? 'Aucune soirée avec flyer à moins de 100 km dans les 10 prochains jours.' : 'Chargement…'}</Text></View>
      ))}
      <Text style={[st.entete, { top: ins.top + 12 }]}>Flux · glisse vers le haut</Text>
    </View>
  );
}

const st = StyleSheet.create({
  ombre: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(11,7,22,0.35)' },
  pop: { position: 'absolute', alignSelf: 'center', top: '40%', backgroundColor: C.sodium, borderRadius: 999, paddingHorizontal: 26, paddingVertical: 16 },
  popTxt: { fontFamily: F.titre, fontSize: 26, color: C.nuit },
  bas: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end', gap: 12, paddingHorizontal: 18, paddingTop: 80, backgroundColor: 'rgba(11,7,22,0.72)' },
  date: { fontFamily: F.texteB, fontSize: 14, color: C.sodium },
  nom: { fontFamily: F.titre, fontSize: 26, lineHeight: 30, color: C.glace },
  lieu: { fontFamily: F.texteM, fontSize: 15, color: C.glace },
  djs: { fontFamily: F.texte, fontSize: 14, color: C.gris },
  actions: { alignItems: 'center', gap: 4 },
  rond: { width: 54, height: 54, borderRadius: 27, borderWidth: 2, borderColor: C.glace, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(11,7,22,0.5)' },
  rondOn: { backgroundColor: C.sodium, borderColor: C.sodium },
  rondTxt: { fontFamily: F.titre, fontSize: 22, color: C.glace },
  actTxt: { fontFamily: F.texteM, fontSize: 12, color: C.glace, marginBottom: 8 },
  entete: { position: 'absolute', left: 18, fontFamily: F.texteB, fontSize: 13, color: C.glace, backgroundColor: 'rgba(11,7,22,0.6)', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, overflow: 'hidden' },
  vide: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  videTxt: { fontFamily: F.texte, fontSize: 16, color: C.gris, textAlign: 'center' },
});
