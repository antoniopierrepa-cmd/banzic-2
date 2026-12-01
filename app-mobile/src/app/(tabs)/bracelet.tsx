import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ecouteDispo, ecouter, suivre, type Ecoute, type Mesure, type Suivi } from '@/services/ecoute';
import { iso } from '@/services/soirees';
import { useBanzic } from '@/stores/banzic';
import { C, F } from '@/theme';

const vibre = () => { if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); };
const ambiance = (bpm: number) => (bpm < 100 ? 'Ça se chauffe' : bpm < 124 ? 'Ça groove' : bpm < 140 ? 'Ça tape fort' : 'En feu');
const verdict = (score: number) => (score < 30 ? 'Calme pour l’instant' : score < 55 ? 'Ça se chauffe' : score < 75 ? 'Ça bouge bien' : score < 90 ? 'Ça tape fort' : 'En feu');
const DUREE = 10000;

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
  const [tapMode, setTapMode] = useState(!ecouteDispo());
  const tape = () => {
    const t = Date.now(); taps.current = [...taps.current.filter((x) => t - x < 4000), t].slice(-8); vibre();
    if (taps.current.length >= 4 && s) {
      const iv = taps.current.slice(1).map((x, i) => x - taps.current[i]), b = Math.round(60000 / (iv.reduce((a, c) => a + c, 0) / iv.length));
      setBpm(b); checkIn(s.id, { ...(checkins[s.id] as any), bpm: b });
    }
  };

  // Écoute du son de la soirée : 10 secondes au micro, puis tempo, volume et note d'ambiance.
  const [barres, setBarres] = useState<number[]>([]);
  const [reste, setReste] = useState(0);
  const [erreurMicro, setErreurMicro] = useState('');
  const enCours = useRef<Ecoute | null>(null);
  const lancerEcoute = async () => {
    if (!s || enCours.current) return;
    setErreurMicro('');
    try {
      const e = await ecouter(DUREE, setBarres); enCours.current = e;
      const t0 = Date.now(); setReste(10);
      const cpt = setInterval(() => setReste(Math.max(0, Math.ceil((DUREE - (Date.now() - t0)) / 1000))), 250);
      const m = await e.fini; clearInterval(cpt); enCours.current = null; setReste(0); setBarres([]); vibre();
      checkIn(s.id, { ...(checkins[s.id] as any), bpm: m.bpm ?? undefined, niveau: m.niveau, mouvement: m.mouvement, score: m.score });
    } catch {
      enCours.current = null; setReste(0);
      setErreurMicro('Le micro n’est pas autorisé. Autorise-le dans ton navigateur, ou tape le rythme à la place.'); setTapMode(true);
    }
  };

  // Mode soirée : relevé continu ; un point par minute est ajouté à la courbe de la nuit.
  const [live, setLive] = useState<Mesure | null>(null);
  const [actif, setActif] = useState(false);
  const suivi = useRef<Suivi | null>(null);
  const minute = useRef<Mesure[]>([]);
  const ciRef = useRef(ci); ciRef.current = ci;
  const idRef = useRef(s?.id); idRef.current = s?.id;
  const lancerSuivi = async () => {
    if (!s || suivi.current) return;
    setErreurMicro('');
    try {
      minute.current = [];
      suivi.current = await suivre((m) => {
        setLive(m); minute.current.push(m);
        if (minute.current.length >= 30 && idRef.current && ciRef.current) {
          const ms = minute.current; minute.current = [];
          const sc = Math.round(ms.reduce((a, x) => a + x.score, 0) / ms.length);
          const dz = ms.every((x) => x.mouvement == null) ? null : ms.reduce((a, x) => a + (x.mouvement ?? 0), 0) / ms.length;
          const c = ciRef.current;
          checkIn(idRef.current, { ...c, score: sc, bpm: m.bpm ?? c.bpm, niveau: m.niveau, mouvement: dz, nuit: [...(c.nuit || []), { h: new Date().toTimeString().slice(0, 5), score: sc, danse: dz }].slice(-480) });
        }
      }, setBarres);
      setActif(true); vibre();
    } catch {
      suivi.current = null;
      setErreurMicro('Le micro n’est pas autorisé. Autorise-le dans ton navigateur pour lancer le mode soirée.');
    }
  };
  const arreterSuivi = () => { suivi.current?.arreter(); suivi.current = null; setActif(false); setLive(null); setBarres([]); };
  useEffect(() => () => { suivi.current?.arreter(); }, []);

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
              <Text style={st.h2}>Mode soirée</Text>
              <Text style={st.sous}>Banzic relève toute la soirée si ça danse, avec le son et le mouvement de ton téléphone. Garde l’appli ouverte, l’écran reste allumé. Rien n’est enregistré.</Text>
              {actif ? (
                <View style={st.resultat} accessibilityLiveRegion="polite">
                  <Text style={st.enDirect}>En direct</Text>
                  <View style={[st.barres, { height: 80 }]}>
                    {Array.from({ length: 24 }, (_, i) => (
                      <View key={i} style={[st.barre, { height: 6 + (barres[i] ?? 0) * 74, backgroundColor: i % 3 === 0 ? C.sodium : C.plasma }]} />
                    ))}
                  </View>
                  <Text style={st.score}>{live ? live.score : '…'}</Text>
                  <Text style={st.verdict}>{live ? verdict(live.score) : 'Banzic écoute…'}</Text>
                  <View style={st.mesures}>
                    <View style={st.mesure}><Text style={st.mesureV}>{live?.bpm ?? '—'}</Text><Text style={st.mesureL}>BPM</Text></View>
                    <View style={st.mesure}>
                      <View style={st.jauge}><View style={[st.jaugeIn, { width: `${Math.round((live?.niveau ?? 0) * 100)}%` }]} /></View>
                      <Text style={st.mesureL}>Volume</Text>
                    </View>
                    <View style={st.mesure}>
                      {live?.mouvement == null ? <Text style={st.mesureV}>—</Text> : <View style={st.jauge}><View style={[st.jaugeIn, { backgroundColor: C.sodium, width: `${Math.round(live.mouvement * 100)}%` }]} /></View>}
                      <Text style={st.mesureL}>Ça danse</Text>
                    </View>
                  </View>
                  <Pressable onPress={arreterSuivi} style={st.relancer} accessibilityRole="button"><Text style={st.relancerTxt}>Arrêter le mode soirée</Text></Pressable>
                </View>
              ) : (
                <Pressable onPress={lancerSuivi} style={[st.pad, { backgroundColor: C.uv, height: 120 }]} accessibilityRole="button">
                  <Text style={[st.micro, { fontSize: 24, textAlign: 'center' }]}>Lancer le mode soirée</Text>
                  <Text style={st.bpmL}>Relevé en continu toute la nuit</Text>
                </Pressable>
              )}
              {(ci.nuit?.length ?? 0) > 0 && (
                <View style={st.nuitCarte}>
                  <Text style={st.nuitT}>Ta nuit</Text>
                  <View style={st.nuitBarres}>
                    {ci.nuit!.slice(-40).map((p, i) => (
                      <View key={i} style={[st.nuitBarre, { height: 6 + p.score * 0.9, backgroundColor: (p.danse ?? 0) > 0.5 ? C.plasma : C.sodium }]} />
                    ))}
                  </View>
                  <View style={st.nuitAxe}><Text style={st.mesureL}>{ci.nuit!.slice(-40)[0].h}</Text><Text style={st.mesureL}>{ci.nuit![ci.nuit!.length - 1].h}</Text></View>
                  <Text style={st.mesureL}>Une barre par minute · rose quand ça danse</Text>
                </View>
              )}

              {!actif && <>
              <Text style={st.h2}>Fais écouter l’ambiance</Text>
              <Text style={st.sous}>Danse 10 secondes avec ton téléphone en main. Banzic mesure le tempo, le volume et si ça bouge, puis donne la note d’ambiance aux autres Bangers. Rien n’est enregistré.</Text>
              {reste > 0 ? (
                <View style={st.ecoute} accessibilityLiveRegion="polite">
                  <View style={st.barres}>
                    {Array.from({ length: 24 }, (_, i) => (
                      <View key={i} style={[st.barre, { height: 8 + (barres[i] ?? 0) * 110, backgroundColor: i % 3 === 0 ? C.sodium : C.plasma }]} />
                    ))}
                  </View>
                  <Text style={st.bpmL}>Bouge ! Banzic écoute… {reste} s</Text>
                  <Pressable onPress={() => enCours.current?.arreter()} style={st.lien}><Text style={st.lienTxt}>Arrêter</Text></Pressable>
                </View>
              ) : ci.score != null ? (
                <View style={st.resultat}>
                  <Text style={st.score}>{ci.score}</Text>
                  <Text style={st.verdict}>{verdict(ci.score)}</Text>
                  <View style={st.mesures}>
                    <View style={st.mesure}><Text style={st.mesureV}>{ci.bpm ?? '—'}</Text><Text style={st.mesureL}>BPM</Text></View>
                    <View style={st.mesure}>
                      <View style={st.jauge}><View style={[st.jaugeIn, { width: `${Math.round((ci.niveau ?? 0) * 100)}%` }]} /></View>
                      <Text style={st.mesureL}>Volume</Text>
                    </View>
                    <View style={st.mesure}>
                      {ci.mouvement == null ? <Text style={st.mesureV}>—</Text> : <View style={st.jauge}><View style={[st.jaugeIn, { backgroundColor: C.sodium, width: `${Math.round(ci.mouvement * 100)}%` }]} /></View>}
                      <Text style={st.mesureL}>Ça danse</Text>
                    </View>
                  </View>
                  <Pressable onPress={lancerEcoute} style={st.relancer} accessibilityRole="button"><Text style={st.relancerTxt}>Réécouter</Text></Pressable>
                </View>
              ) : !tapMode ? (
                <Pressable onPress={lancerEcoute} style={st.pad} accessibilityRole="button" accessibilityLabel="Écouter l’ambiance pendant 10 secondes">
                  <Text style={st.micro}>Écouter</Text>
                  <Text style={st.bpmL}>10 secondes : son + mouvement</Text>
                </Pressable>
              ) : null}
              {!!erreurMicro && <Text style={st.erreur}>{erreurMicro}</Text>}
              {tapMode && reste === 0 && (
                <Pressable onPress={tape} style={[st.pad, { height: 140 }]} accessibilityRole="button" accessibilityLabel="Taper le rythme">
                  <Text style={st.bpm}>{bpm ?? ci.bpm ?? '—'}</Text>
                  <Text style={st.bpmL}>{bpm || ci.bpm ? `BPM · ${ambiance(bpm ?? ci.bpm!)}` : 'Tape au rythme du son'}</Text>
                </Pressable>
              )}
              {reste === 0 && ecouteDispo() && (
                <Pressable onPress={() => setTapMode((v) => !v)} style={st.lien}><Text style={st.lienTxt}>{tapMode ? 'Utiliser le micro' : 'Pas de micro ? Tape le rythme'}</Text></Pressable>
              )}
              </>}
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
  micro: { fontFamily: F.titre, fontSize: 40, color: C.glace },
  ecoute: { height: 200, borderRadius: 24, backgroundColor: C.surface, borderWidth: 1, borderColor: C.trait, alignItems: 'center', justifyContent: 'center', gap: 10 },
  barres: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 120 },
  barre: { width: 7, borderRadius: 4 },
  resultat: { borderRadius: 24, backgroundColor: C.surface, borderWidth: 1, borderColor: C.trait, padding: 18, alignItems: 'center', gap: 6 },
  score: { fontFamily: F.titre, fontSize: 72, color: C.sodium, lineHeight: 80 },
  verdict: { fontFamily: F.titreB, fontSize: 20, color: C.glace },
  mesures: { flexDirection: 'row', gap: 8, alignSelf: 'stretch', marginTop: 8 },
  mesure: { flex: 1, backgroundColor: C.nuit, borderRadius: 14, padding: 12, alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 74 },
  mesureV: { fontFamily: F.titre, fontSize: 26, color: C.glace },
  mesureL: { fontFamily: F.texteM, fontSize: 13, color: C.gris },
  jauge: { alignSelf: 'stretch', height: 10, borderRadius: 5, backgroundColor: C.trait, overflow: 'hidden' },
  jaugeIn: { height: 10, borderRadius: 5, backgroundColor: C.plasma },
  relancer: { minHeight: 44, paddingHorizontal: 20, borderRadius: 999, borderWidth: 1, borderColor: C.trait, justifyContent: 'center', marginTop: 6 },
  relancerTxt: { fontFamily: F.texteB, fontSize: 14, color: C.glace },
  lien: { minHeight: 44, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  lienTxt: { fontFamily: F.texteB, fontSize: 14, color: C.gris, textDecorationLine: 'underline' },
  erreur: { fontFamily: F.texteM, fontSize: 14, color: C.plasma, textAlign: 'center' },
  enDirect: { fontFamily: F.texteB, fontSize: 13, color: C.plasma },
  nuitCarte: { borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.trait, padding: 16, gap: 8 },
  nuitT: { fontFamily: F.titreB, fontSize: 18, color: C.glace },
  nuitBarres: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 100 },
  nuitBarre: { flex: 1, maxWidth: 10, borderRadius: 3 },
  nuitAxe: { flexDirection: 'row', justifyContent: 'space-between' },
  vide: { fontFamily: F.texte, fontSize: 16, color: C.gris, textAlign: 'center', marginTop: 40 },
});
