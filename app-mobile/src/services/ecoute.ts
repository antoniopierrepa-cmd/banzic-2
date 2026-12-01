// Version téléphone : l'analyse du micro arrivera avec expo-audio dans la vraie appli. Pour la maquette, on se rabat sur le tempo tapé.
export type Mesure = { bpm: number | null; niveau: number; mouvement: number | null; score: number };
export type Ecoute = { arreter: () => void; fini: Promise<Mesure> };
export const ecouteDispo = () => false;
export async function ecouter(_d: number, _b: (b: number[]) => void): Promise<Ecoute> { throw new Error('micro indisponible'); }
export type Suivi = { arreter: () => void };
export async function suivre(_m: (m: Mesure) => void, _b: (b: number[]) => void): Promise<Suivi> { throw new Error('micro indisponible'); }
