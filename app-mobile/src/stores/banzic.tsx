import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { chargerSoirees, HYERES, placer, type Soiree } from '@/services/soirees';

type CheckIn = { h: string; early: boolean; bpm?: number; niveau?: number; mouvement?: number | null; score?: number; nuit?: { h: string; score: number; danse: number | null }[] };
type Profil = { pseudo: string; type: 'banger' | 'dj' | 'club' };
type Etat = {
  soirees: Soiree[];
  charge: boolean;
  erreur: string | null;
  moi: [number, number];
  gps: boolean;
  jyvais: Record<string, 1>;
  checkins: Record<string, CheckIn>;
  profil: Profil | null;
  basculerJyvais: (id: string) => void;
  checkIn: (id: string, c: CheckIn) => void;
  setProfil: (p: Profil | null) => void;
};

const Ctx = createContext<Etat | null>(null);
const CLE = 'banzic-v3';

export function BanzicProvider({ children }: { children: ReactNode }) {
  const [brut, setBrut] = useState<Awaited<ReturnType<typeof chargerSoirees>>>([]);
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [moi, setMoi] = useState<[number, number]>(HYERES);
  const [gps, setGps] = useState(false);
  const [jyvais, setJyvais] = useState<Record<string, 1>>({});
  const [checkins, setCheckins] = useState<Record<string, CheckIn>>({});
  const [profil, setProfilE] = useState<Profil | null>(null);

  useEffect(() => {
    chargerSoirees().then(setBrut).catch((e) => setErreur(String(e.message || e))).finally(() => setCharge(true));
    AsyncStorage.getItem(CLE).then((v) => {
      if (!v) return;
      try { const o = JSON.parse(v); setJyvais(o.jyvais || {}); setCheckins(o.checkins || {}); setProfilE(o.profil || null); } catch {}
    });
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        const p = await Location.getCurrentPositionAsync({});
        setMoi([p.coords.latitude, p.coords.longitude]); setGps(true);
      } catch {}
    })();
  }, []);

  useEffect(() => { AsyncStorage.setItem(CLE, JSON.stringify({ jyvais, checkins, profil })).catch(() => {}); }, [jyvais, checkins, profil]);

  const soirees = useMemo(() => placer(brut, moi), [brut, moi]);
  const v: Etat = {
    soirees, charge, erreur, moi, gps, jyvais, checkins, profil,
    basculerJyvais: (id) => setJyvais((j) => { const n = { ...j }; if (n[id]) delete n[id]; else n[id] = 1; return n; }),
    checkIn: (id, c) => setCheckins((x) => ({ ...x, [id]: c })),
    setProfil: setProfilE,
  };
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export function useBanzic() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useBanzic hors du BanzicProvider');
  return c;
}
