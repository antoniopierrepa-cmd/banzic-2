import { SITE } from '@/theme';

export type Soiree = {
  id: string;
  nom: string;
  date: string;
  heure: string | null;
  djs: string | null;
  lieu_nom: string;
  ville: string;
  lat: number;
  lng: number;
  url: string | null;
  flyer: string | null;
  km: number;
  cap: number;
  debut: number | null;
};

const DB = { url: 'https://khhczvdaqavckldvktuj.supabase.co', cle: 'sb_publishable_jGLNracthkcwsmPop7WHAg_QczuO5Ya' };
export const HYERES: [number, number] = [43.1204, 6.1286];

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const J = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const M = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const jourTxt = (d: string) => { const x = new Date(d + 'T12:00:00'); return `${J[x.getDay()]} ${x.getDate()} ${M[x.getMonth()]}`; };

export const flyerUrl = (s: Pick<Soiree, 'flyer'>) => (!s.flyer ? null : /^https?:/.test(s.flyer) ? s.flyer : SITE + s.flyer);
export const djsDe = (s: Pick<Soiree, 'djs'>) =>
  String(s.djs || '').split(/,| et | b2b | x /i).map((x) => x.replace(/\(.*?\)/g, '').trim()).filter((x) => x.length > 1);

function distance(a: number, b: number, c: number, d: number) {
  const r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
function cap(a: number, b: number, c: number, d: number) {
  const r = Math.PI / 180, y = Math.sin((d - b) * r) * Math.cos(c * r), x = Math.cos(a * r) * Math.sin(c * r) - Math.sin(a * r) * Math.cos(c * r) * Math.cos((d - b) * r);
  return Math.atan2(y, x);
}
// Heure de début lue dans le texte libre (« 23h – 4h », « dès 20h15 »), ramenée sur l'échelle de la nuit 18 → 30 (6 h)
export function debutNuit(h: string | null): number | null {
  const m = String(h || '').match(/(\d{1,2})\s*h\s*(\d{2})?/i);
  if (!m) return null;
  let v = +m[1] + (m[2] ? +m[2] / 60 : 0);
  if (v < 12) v += 24;
  return v;
}

export async function chargerSoirees(): Promise<Omit<Soiree, 'km' | 'cap'>[]> {
  const auj = iso(new Date());
  const r = await fetch(`${DB.url}/rest/v1/soirees?select=id,nom,date,heure,djs,lieu_nom,ville,lat,lng,url,flyer&date=gte.${auj}&order=date`, {
    headers: { apikey: DB.cle, Authorization: 'Bearer ' + DB.cle },
  });
  if (!r.ok) throw new Error('Chargement impossible');
  const d = (await r.json()) as any[];
  return d.filter((s) => s.lat && !/libertin/i.test(`${s.nom} ${s.lieu_nom}`)).map((s) => ({ ...s, debut: debutNuit(s.heure) }));
}

export function placer(liste: Omit<Soiree, 'km' | 'cap'>[], moi: [number, number]): Soiree[] {
  return liste.map((s) => ({ ...s, km: distance(moi[0], moi[1], s.lat, s.lng), cap: cap(moi[0], moi[1], s.lat, s.lng) }));
}
