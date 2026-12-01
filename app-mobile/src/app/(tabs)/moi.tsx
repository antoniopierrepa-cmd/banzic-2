import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { flyerUrl, jourTxt } from '@/services/soirees';
import { useBanzic } from '@/stores/banzic';
import { C, F } from '@/theme';

const TYPES = [['banger', 'Banger', 'Je sors'], ['dj', 'DJ', 'Je mixe'], ['club', 'Club', 'J’organise']] as const;

export default function Moi() {
  const { profil, setProfil, jyvais, checkins, soirees } = useBanzic();
  const ins = useSafeAreaInsets();
  const [pseudo, setPseudo] = useState('');
  const [type, setType] = useState<'banger' | 'dj' | 'club'>('banger');
  const mes = soirees.filter((s) => jyvais[s.id]).sort((a, b) => a.date.localeCompare(b.date));
  const ci = Object.values(checkins), early = ci.filter((c) => c.early).length;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.nuit }} contentContainerStyle={[st.ecran, { paddingTop: ins.top + 16, paddingBottom: ins.bottom + 110 }]}>
      {!profil ? (
        <>
          <Text style={st.titre}>Ton profil</Text>
          <View style={st.types}>
            {TYPES.map(([k, t, d]) => (
              <Pressable key={k} onPress={() => setType(k)} style={[st.type, type === k && st.typeOn]} accessibilityRole="button">
                <Text style={[st.typeT, type === k && { color: C.nuit }]}>{t}</Text><Text style={[st.typeD, type === k && { color: C.nuit }]}>{d}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={st.label}>{type === 'club' ? 'Nom du club' : type === 'dj' ? 'Nom de DJ' : 'Pseudo'}</Text>
          <TextInput value={pseudo} onChangeText={setPseudo} style={st.champ} placeholder="Ton nom" placeholderTextColor={C.gris} accessibilityLabel="Ton nom" />
          <Pressable disabled={!pseudo.trim()} onPress={() => setProfil({ pseudo: pseudo.trim(), type })} style={[st.btn, !pseudo.trim() && { opacity: 0.4 }]} accessibilityRole="button">
            <Text style={st.btnTxt}>Créer mon profil</Text>
          </Pressable>
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={st.titre}>{profil.pseudo}</Text>
            <Pressable onPress={() => setProfil(null)} style={st.petit}><Text style={st.petitTxt}>Changer</Text></Pressable>
          </View>
          <Text style={st.label}>{profil.type === 'dj' ? 'DJ · fiche DJ Pro gratuite la première année' : profil.type === 'club' ? 'Club · revendique ta fiche' : 'Banger'}</Text>
          <View style={st.stats}>
            {[[ci.length, 'Check-in'], [early, 'Early Banger'], [mes.length, 'J’y vais']].map(([n, l]) => (
              <View key={String(l)} style={st.stat}><Text style={st.statN}>{n}</Text><Text style={st.statL}>{l}</Text></View>
            ))}
          </View>
        </>
      )}
      <Text style={st.h2}>Mes soirées</Text>
      {mes.length ? mes.map((s) => (
        <Pressable key={s.id} onPress={() => router.push(`/soiree/${s.id}`)} style={st.ligne} accessibilityRole="button">
          {flyerUrl(s) ? <Image source={{ uri: flyerUrl(s)! }} style={st.vign} contentFit="cover" contentPosition="top" /> : null}
          <View style={{ flex: 1 }}><Text style={st.ligneT} numberOfLines={1}>{s.nom}</Text><Text style={st.ligneL}>{jourTxt(s.date)} · {s.lieu_nom}</Text></View>
        </Pressable>
      )) : <Text style={st.label}>Dans le flux, touche « J’y vais » ou tape deux fois sur un flyer.</Text>}
      <Text style={st.note}>Maquette de test : tes données restent sur ton téléphone.</Text>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  ecran: { paddingHorizontal: 18, gap: 12 },
  titre: { fontFamily: F.titre, fontSize: 30, color: C.glace },
  h2: { fontFamily: F.titre, fontSize: 20, color: C.glace, marginTop: 10 },
  label: { fontFamily: F.texte, fontSize: 14, color: C.gris },
  types: { flexDirection: 'row', gap: 8 },
  type: { flex: 1, minHeight: 80, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.trait, alignItems: 'center', justifyContent: 'center', gap: 2 },
  typeOn: { backgroundColor: C.sodium, borderColor: C.sodium },
  typeT: { fontFamily: F.titreB, fontSize: 16, color: C.glace },
  typeD: { fontFamily: F.texte, fontSize: 12, color: C.gris },
  champ: { height: 50, borderRadius: 14, borderWidth: 1, borderColor: C.trait, backgroundColor: C.surface, paddingHorizontal: 14, fontFamily: F.texte, fontSize: 16, color: C.glace },
  btn: { height: 50, borderRadius: 14, backgroundColor: C.plasma, alignItems: 'center', justifyContent: 'center' },
  btnTxt: { fontFamily: F.texteB, fontSize: 16, color: C.glace },
  petit: { minHeight: 40, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: C.trait, justifyContent: 'center' },
  petitTxt: { fontFamily: F.texteB, fontSize: 13, color: C.glace },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: C.surface, borderRadius: 14, padding: 12, alignItems: 'center' },
  statN: { fontFamily: F.titre, fontSize: 24, color: C.sodium },
  statL: { fontFamily: F.texte, fontSize: 12, color: C.gris },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.surface, borderRadius: 14, padding: 10 },
  vign: { width: 48, height: 60, borderRadius: 8 },
  ligneT: { fontFamily: F.texteB, fontSize: 15, color: C.glace },
  ligneL: { fontFamily: F.texte, fontSize: 13, color: C.gris },
  note: { fontFamily: F.texte, fontSize: 12, color: C.gris, textAlign: 'center', marginTop: 16 },
});
