import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { flyerUrl, iso, jourTxt, type Soiree } from '@/services/soirees';
import { useBanzic } from '@/stores/banzic';
import { C, F } from '@/theme';

const PORTEE = 30; // km au bord du radar
const HEURES = [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30];
const hTxt = (h: number) => `${String(h % 24).padStart(2, '0')}h`;

function joursDe(mode: 'soir' | 'demain' | 'weekend') {
  const d = new Date(), out: string[] = [];
  if (mode === 'soir') return [iso(d)];
  if (mode === 'demain') { d.setDate(d.getDate() + 1); return [iso(d)]; }
  for (let i = 0; i < 7; i++) { const x = new Date(); x.setDate(x.getDate() + i); if ([5, 6, 0].includes(x.getDay())) out.push(iso(x)); if (out.length === 3) break; }
  return out;
}

export default function Radar() {
  const { soirees, charge, gps, erreur } = useBanzic();
  const ins = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const D = Math.min(Math.min(width, 430) - 32, 420), R = D / 2;
  const [mode, setMode] = useState<'soir' | 'demain' | 'weekend'>('soir');
  const maintenant = (() => { const h = new Date().getHours(); return h < 6 ? h + 24 : Math.max(18, h); })();
  const [heure, setHeure] = useState<number>(maintenant);
  const [sel, setSel] = useState<Soiree | null>(null);

  const jours = joursDe(mode);
  const visibles = useMemo(() => soirees.filter((s) => jours.includes(s.date) && s.km <= PORTEE), [soirees, mode]);
  const enCours = (s: Soiree) => (s.debut == null ? heure >= 23 : heure >= s.debut && heure < s.debut + 6);

  const angle = useSharedValue(0);
  useEffect(() => { angle.value = withRepeat(withTiming(360, { duration: 4200, easing: Easing.linear }), -1, false); }, []);
  const balayage = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));

  const blips = visibles.map((s, i) => {
    const r = R * 0.92 * Math.sqrt(Math.min(s.km, PORTEE) / PORTEE) + (i % 3) * 4;
    return { s, x: R + r * Math.sin(s.cap) + ((i * 7) % 11) - 5, y: R - r * Math.cos(s.cap) + ((i * 5) % 9) - 4, on: enCours(s) };
  });
  const nbOn = blips.filter((b) => b.on).length;

  return (
    <View style={{ flex: 1, backgroundColor: C.nuit }}>
    <ScrollView style={{ flex: 1 }} contentContainerStyle={[st.ecran, { paddingTop: ins.top + 14, paddingBottom: Math.max(ins.bottom, 12) + (sel ? 190 : 100) }]} showsVerticalScrollIndicator={false}>
      <View style={st.haut}>
        <Text style={st.marque}>banzic</Text>
        <Text style={st.pos}>{gps ? 'Ta position' : 'Autour d’Hyères'} · {PORTEE} km</Text>
      </View>
      <Text style={st.titre}>{nbOn ? `${nbOn} ${nbOn > 1 ? 'soirées vibrent' : 'soirée vibre'}` : 'Le radar écoute'}</Text>
      <Text style={st.sous}>{!charge ? 'Chargement…' : erreur ? erreur : `${visibles.length} soirée${visibles.length > 1 ? 's' : ''} ${mode === 'soir' ? 'ce soir' : mode === 'demain' ? 'demain' : 'ce week-end'} · à ${hTxt(heure)}`}</Text>

      <View style={st.modes}>
        {(['soir', 'demain', 'weekend'] as const).map((m) => (
          <Pressable key={m} onPress={() => { setMode(m); setSel(null); }} style={[st.mode, mode === m && st.modeOn]} accessibilityRole="button">
            <Text style={[st.modeTxt, mode === m && st.modeTxtOn]}>{m === 'soir' ? 'Ce soir' : m === 'demain' ? 'Demain' : 'Week-end'}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ width: D, height: D, alignSelf: 'center' }}>
        <Svg width={D} height={D}>
          {[1, 0.66, 0.33].map((k) => <Circle key={k} cx={R} cy={R} r={R * 0.98 * k} stroke={C.trait} strokeWidth={1.5} fill="none" />)}
          <Line x1={R} y1={0} x2={R} y2={D} stroke={C.trait} strokeWidth={1} />
          <Line x1={0} y1={R} x2={D} y2={R} stroke={C.trait} strokeWidth={1} />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, { pointerEvents: "none" }, balayage]}>
          <Svg width={D} height={D}>
            <Defs><LinearGradient id="g" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={C.uv} stopOpacity="0" /><Stop offset="1" stopColor={C.uv} stopOpacity="0.55" /></LinearGradient></Defs>
            <Path d={`M${R} ${R} L${R} 0 A${R} ${R} 0 0 1 ${R + R * Math.sin(Math.PI / 5)} ${R - R * Math.cos(Math.PI / 5)} Z`} fill="url(#g)" />
          </Svg>
        </Animated.View>
        <Text style={[st.km, { top: R - R * 0.33 - 16, left: R + 4 }]}>10 km</Text>
        <Text style={[st.km, { top: 6, left: R + 4 }]}>{PORTEE} km</Text>
        {blips.map(({ s, x, y, on }) => (
          <Pressable key={s.id} onPress={() => setSel(s)} accessibilityLabel={`${s.nom}, ${s.lieu_nom}`} hitSlop={8}
            style={[st.blip, { left: x - 11, top: y - 11, backgroundColor: on ? C.plasma : C.sodium, opacity: on ? 1 : 0.75 }, sel?.id === s.id && st.blipSel]} />
        ))}
        <View style={[st.moi, { left: R - 8, top: R - 8 }]} />
      </View>

      <View style={st.molette}>
        <Text style={st.moletteT}>Molette de la nuit</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 2 }}>
          {HEURES.map((h) => (
            <Pressable key={h} onPress={() => setHeure(h)} style={[st.cran, heure === h && st.cranOn]} accessibilityRole="button" accessibilityLabel={`Voir à ${hTxt(h)}`}>
              <Text style={[st.cranTxt, heure === h && st.cranTxtOn]}>{hTxt(h)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {visibles.length > 0 && <Text style={st.listeT}>{mode === 'soir' ? 'Ce soir près de toi' : mode === 'demain' ? 'Demain près de toi' : 'Ce week-end près de toi'}</Text>}
      {[...visibles].sort((a, b) => (enCours(b) ? 1 : 0) - (enCours(a) ? 1 : 0) || a.km - b.km).map((x) => (
        <Pressable key={x.id} onPress={() => router.push(`/soiree/${x.id}`)} style={st.ligne} accessibilityRole="button">
          {flyerUrl(x) ? <Image source={{ uri: flyerUrl(x)! }} style={st.ligneImg} contentFit="cover" contentPosition="top" /> : <View style={[st.ligneImg, { backgroundColor: C.trait }]} />}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={st.feuilleT} numberOfLines={2}>{x.nom}</Text>
            <Text style={st.feuilleL} numberOfLines={1}>{x.lieu_nom} · {Math.round(x.km)} km</Text>
            <Text style={st.feuilleH}>{jourTxt(x.date)}{x.heure ? ` · ${x.heure}` : ''}</Text>
          </View>
          <View style={[st.point, { backgroundColor: enCours(x) ? C.plasma : C.sodium, opacity: enCours(x) ? 1 : 0.6 }]} />
        </Pressable>
      ))}
    </ScrollView>

      {sel && (
        <Pressable onPress={() => router.push(`/soiree/${sel.id}`)} style={[st.feuille, { bottom: Math.max(ins.bottom, 12) + 74 }]} accessibilityRole="button">
          {flyerUrl(sel) ? <Image source={{ uri: flyerUrl(sel)! }} style={st.feuilleImg} contentFit="cover" contentPosition="top" /> : null}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={st.feuilleT} numberOfLines={2}>{sel.nom}</Text>
            <Text style={st.feuilleL} numberOfLines={1}>{sel.lieu_nom} · {Math.round(sel.km)} km</Text>
            <Text style={st.feuilleH}>{jourTxt(sel.date)}{sel.heure ? ` · ${sel.heure}` : ''}</Text>
          </View>
          <Text style={st.ouvrir}>Ouvrir</Text>
        </Pressable>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  ecran: { paddingHorizontal: 16, gap: 10 },
  listeT: { fontFamily: F.titreB, fontSize: 18, color: C.glace, marginTop: 10 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.trait },
  ligneImg: { width: 56, height: 70, borderRadius: 10 },
  point: { width: 12, height: 12, borderRadius: 6 },
  haut: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  marque: { fontFamily: F.titre, fontSize: 24, color: C.glace },
  pos: { fontFamily: F.texteM, fontSize: 13, color: C.gris },
  titre: { fontFamily: F.titre, fontSize: 30, lineHeight: 34, color: C.glace, marginTop: 6 },
  sous: { fontFamily: F.texte, fontSize: 15, color: C.gris },
  modes: { flexDirection: 'row', gap: 6 },
  mode: { minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.trait, justifyContent: 'center' },
  modeOn: { backgroundColor: C.glace, borderColor: C.glace },
  modeTxt: { fontFamily: F.texteB, fontSize: 14, color: C.glace },
  modeTxtOn: { color: C.nuit },
  km: { position: 'absolute', fontFamily: F.texteM, fontSize: 11, color: C.gris },
  blip: { position: 'absolute', width: 22, height: 22, borderRadius: 11, borderWidth: 3, borderColor: C.nuit },
  blipSel: { borderColor: C.glace, transform: [{ scale: 1.35 }] },
  moi: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: C.glace, borderWidth: 3, borderColor: C.uv },
  molette: { gap: 6 },
  moletteT: { fontFamily: F.texteM, fontSize: 13, color: C.gris },
  cran: { minWidth: 52, minHeight: 44, borderRadius: 12, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  cranOn: { backgroundColor: C.uv },
  cranTxt: { fontFamily: F.titreB, fontSize: 13, color: C.gris },
  cranTxtOn: { color: C.glace },
  feuille: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 20, backgroundColor: C.surface, borderWidth: 1, borderColor: C.trait },
  feuilleImg: { width: 64, height: 80, borderRadius: 10 },
  feuilleT: { fontFamily: F.titreB, fontSize: 15, color: C.glace },
  feuilleL: { fontFamily: F.texte, fontSize: 13, color: C.gris },
  feuilleH: { fontFamily: F.texteB, fontSize: 13, color: C.sodium },
  ouvrir: { fontFamily: F.texteB, fontSize: 14, color: C.nuit, backgroundColor: C.sodium, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, overflow: 'hidden' },
});
