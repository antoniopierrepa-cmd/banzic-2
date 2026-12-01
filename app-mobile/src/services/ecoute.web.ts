// Écoute de l'ambiance dans le navigateur : le son du micro et les secousses du téléphone sont analysés en direct, jamais enregistrés ni envoyés.
export type Mesure = { bpm: number | null; niveau: number; mouvement: number | null; score: number };
export type Ecoute = { arreter: () => void; fini: Promise<Mesure> };

export const ecouteDispo = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

export async function ecouter(duree: number, surBarres: (b: number[]) => void): Promise<Ecoute> {
  // iPhone : l'accès aux mouvements se demande pendant le toucher, avant le micro.
  const DM = (window as any).DeviceMotionEvent;
  let capteur = !!DM;
  if (DM?.requestPermission) { try { capteur = (await DM.requestPermission()) === 'granted'; } catch { capteur = false; } }
  const acc: number[] = [];
  const surMouvement = (e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity; if (a?.x == null || a.y == null || a.z == null) return;
    acc.push(Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z));
  };
  if (capteur) window.addEventListener('devicemotion', surMouvement);
  const flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
  const ctx: AudioContext = new Ctx();
  const an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.2;
  ctx.createMediaStreamSource(flux).connect(an);
  const freq = new Uint8Array(an.frequencyBinCount), temps = new Float32Array(an.fftSize);
  const hz = ctx.sampleRate / an.fftSize, basse = Math.max(2, Math.round(150 / hz));
  const env: number[] = [], rms: number[] = [];
  let avant = 0, stop = false;
  const PAS = 20; // échantillonnage 50 fois par seconde

  const fini = new Promise<Mesure>((ok) => {
    const t0 = Date.now();
    const id = setInterval(() => {
      an.getByteFrequencyData(freq); an.getFloatTimeDomainData(temps);
      let e = 0; for (let i = 1; i < basse; i++) e += freq[i] * freq[i];
      e = Math.sqrt(e / basse);
      env.push(Math.max(0, e - avant)); avant = e;
      let r = 0; for (let i = 0; i < temps.length; i++) r += temps[i] * temps[i];
      rms.push(Math.sqrt(r / temps.length));
      const barres: number[] = []; for (let b = 0; b < 24; b++) { const i = Math.floor(Math.pow(b / 24, 1.8) * 300) + 1; barres.push(freq[i] / 255); }
      surBarres(barres);
      if (stop || Date.now() - t0 > duree) {
        clearInterval(id); flux.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {});
        window.removeEventListener('devicemotion', surMouvement);
        ok(analyser(env, rms, 1000 / PAS, acc));
      }
    }, PAS);
  });
  return { arreter: () => { stop = true; }, fini };
}

// Tempo par autocorrélation des attaques de basse, entre 80 et 170 BPM ; niveau en dB relatif au maximum du micro ;
// mouvement = écart-type de l'accélération (immobile ≈ 0,1 m/s², on danse ≈ 3 à 6 m/s²).
function analyser(env: number[], rms: number[], fs: number, acc: number[]): Mesure {
  const moy = rms.reduce((a, b) => a + b, 0) / Math.max(1, rms.length);
  const db = 20 * Math.log10(Math.max(moy, 1e-5)); // de -100 (silence) à 0
  const niveau = Math.max(0, Math.min(1, (db + 55) / 45));
  let bpm: number | null = null, force = 0;
  if (env.length > fs * 4) {
    const m = env.reduce((a, b) => a + b, 0) / env.length, x = env.map((v) => v - m);
    const e0 = x.reduce((a, v) => a + v * v, 0) || 1;
    const lmin = Math.floor((60 / 170) * fs), lmax = Math.ceil((60 / 80) * fs);
    const ac: number[] = [];
    for (let l = 0; l <= lmax + 1; l++) { let s = 0; for (let i = l; i < x.length; i++) s += x[i] * x[i - l]; ac[l] = s / e0; }
    let best = lmin; for (let l = lmin; l <= lmax; l++) if (ac[l] > ac[best]) best = l;
    const a = ac[best - 1] ?? 0, b = ac[best], c = ac[best + 1] ?? 0, d = a - 2 * b + c;
    const lag = best + (d !== 0 ? 0.5 * (a - c) / d : 0);
    force = b;
    if (b > 0.16) bpm = Math.round((60 * fs) / lag);
  }
  let mouvement: number | null = null;
  if (acc.length > 20) {
    const ma = acc.reduce((a, v) => a + v, 0) / acc.length;
    const sd = Math.sqrt(acc.reduce((a, v) => a + (v - ma) ** 2, 0) / acc.length);
    mouvement = Math.max(0, Math.min(1, (sd - 0.3) / 3.7));
  }
  const rythme = bpm ? 20 + Math.min(10, force * 25) : 0;
  const score = Math.round(Math.min(100, mouvement == null ? niveau * 70 + rythme : niveau * 45 + rythme + mouvement * 25));
  return { bpm, niveau, mouvement, score };
}

// Mode soirée : micro et capteur restent ouverts, l'ambiance est recalculée toutes les 2 secondes
// sur les 10 dernières secondes de son et les 5 dernières secondes de mouvement.
export type Suivi = { arreter: () => void };
export async function suivre(surMesure: (m: Mesure) => void, surBarres: (b: number[]) => void): Promise<Suivi> {
  const DM = (window as any).DeviceMotionEvent;
  let capteur = !!DM;
  if (DM?.requestPermission) { try { capteur = (await DM.requestPermission()) === 'granted'; } catch { capteur = false; } }
  const acc: number[] = [];
  const surMouvement = (e: DeviceMotionEvent) => {
    const a = e.accelerationIncludingGravity; if (a?.x == null || a.y == null || a.z == null) return;
    acc.push(Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z)); if (acc.length > 300) acc.splice(0, acc.length - 300);
  };
  if (capteur) window.addEventListener('devicemotion', surMouvement);
  const flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
  const ctx: AudioContext = new Ctx();
  const an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.2;
  ctx.createMediaStreamSource(flux).connect(an);
  const freq = new Uint8Array(an.frequencyBinCount), temps = new Float32Array(an.fftSize);
  const basse = Math.max(2, Math.round(150 / (ctx.sampleRate / an.fftSize)));
  const env: number[] = [], rms: number[] = [];
  let avant = 0, n = 0;
  // Garde l'écran allumé tant que le mode soirée tourne (sinon le navigateur coupe le micro).
  let verrou: any = null;
  const reveil = async () => { try { verrou = await (navigator as any).wakeLock?.request('screen'); } catch {} };
  reveil();
  const auRetour = () => { if (document.visibilityState === 'visible') { reveil(); ctx.resume().catch(() => {}); } };
  document.addEventListener('visibilitychange', auRetour);
  const id = setInterval(() => {
    an.getByteFrequencyData(freq); an.getFloatTimeDomainData(temps);
    let e = 0; for (let i = 1; i < basse; i++) e += freq[i] * freq[i];
    e = Math.sqrt(e / basse); env.push(Math.max(0, e - avant)); avant = e;
    let r = 0; for (let i = 0; i < temps.length; i++) r += temps[i] * temps[i];
    rms.push(Math.sqrt(r / temps.length));
    if (env.length > 500) { env.shift(); rms.shift(); }
    if (n % 3 === 0) { const b: number[] = []; for (let k = 0; k < 24; k++) { const i = Math.floor(Math.pow(k / 24, 1.8) * 300) + 1; b.push(freq[i] / 255); } surBarres(b); }
    if (++n % 100 === 0) surMesure(analyser(env, rms, 50, capteur ? acc.slice(-250) : []));
  }, 20);
  return {
    arreter: () => {
      clearInterval(id); flux.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {});
      window.removeEventListener('devicemotion', surMouvement); document.removeEventListener('visibilitychange', auRetour);
      try { verrou?.release(); } catch {}
    },
  };
}
