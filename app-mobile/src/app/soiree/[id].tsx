import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { djsDe, flyerUrl, jourTxt } from '@/services/soirees';
import { useBanzic } from '@/stores/banzic';
import { C, F } from '@/theme';

// Le billet : flyer en entier, talon perforé, et les actions de la soirée.
export default function Billet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { soirees, jyvais, basculerJyvais, charge } = useBanzic();
  const ins = useSafeAreaInsets();
  const s = soirees.find((x) => String(x.id) === String(id));
  const fermer = () => (router.canGoBack() ? router.back() : router.replace('/'));
  if (!s) return <View style={[st.fond, { paddingTop: ins.top + 20 }]}><Text style={st.l}>{charge ? 'Soirée introuvable.' : 'Chargement…'}</Text><Pressable onPress={fermer} style={st.btnSec}><Text style={st.btnSecTxt}>Fermer</Text></Pressable></View>;
  const pris = !!jyvais[s.id], img = flyerUrl(s), djs = djsDe(s);
  return (
    <ScrollView style={st.fond} contentContainerStyle={{ padding: 16, paddingTop: ins.top + 12, paddingBottom: ins.bottom + 30, gap: 14 }}>
      <Pressable onPress={fermer} style={st.fermer} accessibilityRole="button" accessibilityLabel="Fermer"><Text style={st.fermerTxt}>Fermer</Text></Pressable>
      <View style={st.billet}>
        {img ? <Image source={{ uri: img }} style={st.img} contentFit="contain" /> : null}
        <View style={st.perfo}><View style={[st.trou, { left: -12 }]} /><View style={[st.trou, { right: -12 }]} /></View>
        <View style={st.talon}>
          <Text style={st.date}>{jourTxt(s.date)}{s.heure ? ` · ${s.heure}` : ''}</Text>
          <Text style={st.nom}>{s.nom}</Text>
          <Text style={st.lieu}>{s.lieu_nom} · {s.ville} · {Math.round(s.km)} km</Text>
          {djs.length ? <Text style={st.djs}>{djs.join(' · ')}</Text> : null}
        </View>
      </View>
      <Pressable onPress={() => basculerJyvais(s.id)} style={[st.btn, pris && { backgroundColor: C.sodium }]} accessibilityRole="button">
        <Text style={[st.btnTxt, pris && { color: C.nuit }]}>{pris ? 'J’y vais · rappel le jour J' : 'J’y vais'}</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`)} style={[st.btnSec, { flex: 1 }]}><Text style={st.btnSecTxt}>Y aller</Text></Pressable>
        {s.url ? <Pressable onPress={() => Linking.openURL(s.url!)} style={[st.btnSec, { flex: 1 }]}><Text style={st.btnSecTxt}>L’annonce</Text></Pressable> : null}
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  fond: { flex: 1, backgroundColor: C.nuit },
  fermer: { alignSelf: 'flex-end', minHeight: 44, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.trait, justifyContent: 'center' },
  fermerTxt: { fontFamily: F.texteB, fontSize: 14, color: C.glace },
  billet: { backgroundColor: C.glace, borderRadius: 18, overflow: 'hidden' },
  img: { width: '100%', aspectRatio: 4 / 5, backgroundColor: '#05030B' },
  perfo: { height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: C.nuit },
  trou: { position: 'absolute', top: -12, width: 24, height: 24, borderRadius: 12, backgroundColor: C.nuit },
  talon: { padding: 16, gap: 4 },
  date: { fontFamily: F.texteB, fontSize: 14, color: C.plasma },
  nom: { fontFamily: F.titre, fontSize: 24, lineHeight: 28, color: C.nuit },
  lieu: { fontFamily: F.texteM, fontSize: 15, color: C.nuit },
  djs: { fontFamily: F.texte, fontSize: 14, color: '#4A4366' },
  l: { fontFamily: F.texte, fontSize: 16, color: C.gris, textAlign: 'center', marginBottom: 16 },
  btn: { height: 54, borderRadius: 16, backgroundColor: C.plasma, alignItems: 'center', justifyContent: 'center' },
  btnTxt: { fontFamily: F.texteB, fontSize: 17, color: C.glace },
  btnSec: { height: 50, borderRadius: 14, borderWidth: 1, borderColor: C.trait, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnSecTxt: { fontFamily: F.texteB, fontSize: 15, color: C.glace },
});
