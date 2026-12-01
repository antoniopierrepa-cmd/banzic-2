// Relevé d'ambiance dans le panneau BANGER (étape 3 · L'ambiance).
// 10 secondes : le micro mesure le tempo et le volume, le capteur de mouvement mesure si ça danse.
// Le résultat règle le thermomètre (Froid / Moyen / Chaud) et, à la confirmation, part en chiffres anonymes
// dans la table « ambiances » pour la soirée annoncée à moins de 150 m.
// Rien n'est enregistré : le son est analysé en direct puis le micro est coupé.
// En essai : visible seulement avec ?releve=1 dans l'adresse (?releve=0 pour le retirer).
(function () {
  'use strict';
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('releve') === '1') localStorage.setItem('bz-releve', '1');
    if (q.get('releve') === '0') localStorage.removeItem('bz-releve');
    if (localStorage.getItem('bz-releve') !== '1') return;
  } catch (e) { return; }

  const DUREE = 10000, PAS = 20;
  const DB = window.BANZIC_DB || {};
  let mesure = null, enCours = false;

  const css = document.createElement('style');
  css.textContent = `
    .rv { margin: 4px 0 12px; padding: 12px; border-radius: 14px; background: rgba(128,128,145,.12); }
    .rv-btn { width: 100%; min-height: 48px; border: 0; border-radius: 12px; font: inherit; font-weight: 700; font-size: 15px; color: #fff;
      background: linear-gradient(90deg,#ffad5c,#fa4f8c); cursor: pointer; }
    .rv-btn:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
    .rv-btn[disabled] { opacity: .7; cursor: default; }
    .rv-aide { margin: 8px 0 0; font-size: 12px; opacity: .75; }
    .rv-barres { display: flex; align-items: flex-end; gap: 3px; height: 54px; margin-top: 10px; }
    .rv-barres i { flex: 1; min-height: 4px; border-radius: 3px; background: #fa4f8c; }
    .rv-barres i:nth-child(3n) { background: #ffad5c; }
    .rv-res { margin-top: 10px; display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; align-items: baseline; }
    .rv-note { grid-row: span 2; font-size: 40px; font-weight: 800; line-height: 1; color: #ffad5c; }
    .rv-verdict { font-weight: 700; }
    .rv-det { font-size: 13px; opacity: .8; }
    .rv-erreur { margin-top: 8px; font-size: 13px; color: #ff6b8a; }
    @media (prefers-reduced-motion: reduce) { .rv-barres i { transition: none; } }`;
  document.head.appendChild(css);

  const verdict = (n) => (n < 30 ? 'Calme pour l’instant' : n < 55 ? 'Ça se chauffe' : n < 75 ? 'Ça bouge bien' : n < 90 ? 'Ça tape fort' : 'En feu');
  const temperature = (n) => (n < 40 ? 0 : n < 70 ? 1 : 2);

  // Tempo par autocorrélation des attaques de basse (80 à 170 BPM), volume en dB, danse = écart-type de l'accélération.
  function analyser(env, rms, fs, acc) {
    const moy = rms.reduce((a, b) => a + b, 0) / Math.max(1, rms.length);
    const niveau = Math.max(0, Math.min(1, (20 * Math.log10(Math.max(moy, 1e-5)) + 55) / 45));
    let bpm = null, force = 0;
    if (env.length > fs * 4) {
      const m = env.reduce((a, b) => a + b, 0) / env.length, x = env.map((v) => v - m);
      const e0 = x.reduce((a, v) => a + v * v, 0) || 1;
      const lmin = Math.floor((60 / 170) * fs), lmax = Math.ceil((60 / 80) * fs), ac = [];
      for (let l = 0; l <= lmax + 1; l++) { let s = 0; for (let i = l; i < x.length; i++) s += x[i] * x[i - l]; ac[l] = s / e0; }
      let best = lmin; for (let l = lmin; l <= lmax; l++) if (ac[l] > ac[best]) best = l;
      const a = ac[best - 1] || 0, b = ac[best], c = ac[best + 1] || 0, d = a - 2 * b + c;
      force = b; if (b > 0.16) bpm = Math.round((60 * fs) / (best + (d !== 0 ? 0.5 * (a - c) / d : 0)));
    }
    let danse = null;
    if (acc.length > 20) {
      const ma = acc.reduce((a, v) => a + v, 0) / acc.length;
      const sd = Math.sqrt(acc.reduce((a, v) => a + (v - ma) ** 2, 0) / acc.length);
      danse = Math.max(0, Math.min(1, (sd - 0.3) / 3.7));
    }
    const rythme = bpm ? 20 + Math.min(10, force * 25) : 0;
    const score = Math.round(Math.min(100, danse == null ? niveau * 70 + rythme : niveau * 45 + rythme + danse * 25));
    return { bpm, niveau, danse, score };
  }

  async function ecouter(surBarres) {
    const DM = window.DeviceMotionEvent;
    let capteur = !!DM;
    if (DM && DM.requestPermission) { try { capteur = (await DM.requestPermission()) === 'granted'; } catch (e) { capteur = false; } }
    const acc = [];
    const surMouvement = (e) => { const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; acc.push(Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z)); };
    const flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    if (capteur) window.addEventListener('devicemotion', surMouvement);
    const Ctx = window.AudioContext || window.webkitAudioContext, ctx = new Ctx();
    const an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.2;
    ctx.createMediaStreamSource(flux).connect(an);
    const freq = new Uint8Array(an.frequencyBinCount), temps = new Float32Array(an.fftSize);
    const basse = Math.max(2, Math.round(150 / (ctx.sampleRate / an.fftSize)));
    const env = [], rms = []; let avant = 0;
    return new Promise((ok) => {
      const t0 = Date.now();
      const id = setInterval(() => {
        an.getByteFrequencyData(freq); an.getFloatTimeDomainData(temps);
        let e = 0; for (let i = 1; i < basse; i++) e += freq[i] * freq[i];
        e = Math.sqrt(e / basse); env.push(Math.max(0, e - avant)); avant = e;
        let r = 0; for (let i = 0; i < temps.length; i++) r += temps[i] * temps[i];
        rms.push(Math.sqrt(r / temps.length));
        const b = []; for (let k = 0; k < 24; k++) b.push(freq[Math.floor(Math.pow(k / 24, 1.8) * 300) + 1] / 255);
        surBarres(b, Math.ceil((DUREE - (Date.now() - t0)) / 1000));
        if (Date.now() - t0 > DUREE) {
          clearInterval(id); flux.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {});
          window.removeEventListener('devicemotion', surMouvement);
          ok(analyser(env, rms, 1000 / PAS, acc));
        }
      }, PAS);
    });
  }

  function regler(form, m) {
    const r = form.querySelector('input[name=temp]'); if (!r) return;
    r.value = String(temperature(m.score));
    r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true }));
    const com = form.querySelector('input[name=com]');
    if (com && !com.value) com.placeholder = `${verdict(m.score)}${m.bpm ? ', ' + m.bpm + ' BPM' : ''}…`;
  }

  function dessiner(bloc) {
    if (enCours) return;
    bloc.innerHTML = mesure
      ? `<div class="rv-res"><span class="rv-note">${mesure.score}</span><span class="rv-verdict">${verdict(mesure.score)}</span>
           <span class="rv-det">${mesure.bpm ? mesure.bpm + ' BPM · ' : ''}volume ${Math.round(mesure.niveau * 100)} %${mesure.danse != null ? ' · ça danse ' + Math.round(mesure.danse * 100) + ' %' : ''}</span></div>
         <p class="rv-aide">Le thermomètre est réglé tout seul. Tu peux encore le changer.</p>
         <button type="button" class="rv-btn" data-rv-go="1" style="margin-top:8px;background:rgba(128,128,145,.3)">Mesurer à nouveau</button>`
      : `<button type="button" class="rv-btn" data-rv-go="1">Mesurer l’ambiance · 10 s</button>
         <p class="rv-aide">Tends ton téléphone vers la piste et bouge avec : Banzic écoute le son et sent si ça danse, puis règle le thermomètre. Rien n’est enregistré.</p>`;
  }

  async function lancer(bloc) {
    const form = bloc.closest('form'); if (enCours || !form) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { bloc.insertAdjacentHTML('beforeend', '<p class="rv-erreur">Ton navigateur ne donne pas accès au micro.</p>'); return; }
    enCours = true;
    bloc.innerHTML = `<button type="button" class="rv-btn" disabled>Banzic écoute… <span data-rv-reste>10</span> s</button><div class="rv-barres" aria-hidden="true">${'<i></i>'.repeat(24)}</div>`;
    const barres = bloc.querySelectorAll('.rv-barres i'), reste = bloc.querySelector('[data-rv-reste]');
    try {
      mesure = await ecouter((b, s) => { b.forEach((v, i) => { if (barres[i]) barres[i].style.height = (4 + v * 50) + 'px'; }); if (reste) reste.textContent = Math.max(0, s); });
      enCours = false; dessiner(bloc); regler(form, mesure);
      if (navigator.vibrate) navigator.vibrate(60);
    } catch (e) {
      enCours = false; dessiner(bloc);
      bloc.insertAdjacentHTML('beforeend', '<p class="rv-erreur">Le micro n’est pas autorisé. Autorise-le dans les réglages du navigateur, ou règle le thermomètre à la main.</p>');
    }
  }

  // Partage : à la confirmation, la mesure va à la soirée annoncée la plus proche (150 m max, ce jour-là).
  let appareil = null;
  try { appareil = localStorage.getItem('banzic-appareil'); if (!appareil) { appareil = Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join(''); localStorage.setItem('banzic-appareil', appareil); } } catch (e) { appareil = 'anonyme-' + Date.now(); }
  const H = () => ({ apikey: DB.cle, Authorization: 'Bearer ' + DB.cle, 'Content-Type': 'application/json' });
  const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  const isoJ = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function partager(m) {
    if (!DB.url || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(async (p) => {
      try {
        const auj = new Date(), hier = new Date(Date.now() - 864e5);
        const r = await fetch(`${DB.url}/rest/v1/soirees?select=id,lat,lng&date=in.(${isoJ(hier)},${isoJ(auj)})`, { headers: H() });
        const so = r.ok ? await r.json() : [];
        const proche = so.filter((s) => s.lat != null).map((s) => ({ s, d: km(p.coords.latitude, p.coords.longitude, s.lat, s.lng) })).sort((a, b) => a.d - b.d)[0];
        if (!proche || proche.d > 0.15) return;
        await fetch(`${DB.url}/rest/v1/ambiances`, { method: 'POST', headers: { ...H(), Prefer: 'return=minimal' },
          body: JSON.stringify({ soiree_id: proche.s.id, appareil, score: m.score, bpm: m.bpm, niveau: m.niveau, danse: m.danse }) });
      } catch (e) { /* hors ligne : la mesure reste locale */ }
    }, () => {}, { enableHighAccuracy: true, maximumAge: 60000, timeout: 10000 });
  }
  document.addEventListener('submit', (e) => {
    if (e.target && e.target.id === 'form-spot' && mesure) { const m = mesure; setTimeout(() => partager(m), 0); }
  }, true);

  // Le panneau BANGER se redessine souvent : on remet le bloc dès que l'étape « L'ambiance » apparaît.
  function poser() {
    const th = document.querySelector('#form-spot .ps-thermo');
    if (!th || th.previousElementSibling && th.previousElementSibling.classList.contains('rv')) return;
    const bloc = document.createElement('div'); bloc.className = 'rv';
    th.before(bloc); dessiner(bloc);
    const r = th.closest('form').querySelector('input[name=temp]'); if (mesure && r) regler(th.closest('form'), mesure);
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-rv-go]'); if (b) lancer(b.closest('.rv')); });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-spot-fermer]')) mesure = null; });
  new MutationObserver(poser).observe(document.body, { childList: true, subtree: true });
})();
