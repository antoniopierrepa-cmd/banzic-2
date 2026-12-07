// Suivi de la danse pendant toute la soirée (version web).
// Après un BANGER (ou depuis la fiche d'une soirée du jour, sur place), la personne lance « Suivre ma danse » :
// seul le capteur de mouvement tourne (pas de micro), une mesure par minute part en chiffres anonymes
// dans « ambiances ». La fiche de la soirée affiche « Ça danse : 70 % · 12 Bangers » et la courbe de la soirée.
// Limite du web : l'appli doit rester ouverte ; l'écran est gardé allumé, le relevé fait une pause sinon.
// En essai : visible seulement avec ?danse=1 dans l'adresse (?danse=0 pour le retirer).
(function () {
  'use strict';
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('danse') === '1') localStorage.setItem('bz-danse', '1');
    if (q.get('danse') === '0') localStorage.removeItem('bz-danse');
    if (localStorage.getItem('bz-danse') !== '1') return;
  } catch (e) { return; }

  const DB = window.BANZIC_DB || {};
  if (!DB.url) return;
  const H = { apikey: DB.cle, Authorization: 'Bearer ' + DB.cle, 'Content-Type': 'application/json' };
  const CLE_SUIVI = 'bz-danse-suivi', PROCHE_KM = 10;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  const isoJ = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const pct = (v) => Math.round((v || 0) * 100) + ' %';
  const lib = (d) => (d > 0.6 ? 'Ça danse fort' : d > 0.3 ? 'Ça danse' : 'Tranquille');

  let appareil;
  try { appareil = localStorage.getItem('banzic-appareil'); if (!appareil) { appareil = Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join(''); localStorage.setItem('banzic-appareil', appareil); } } catch (e) { appareil = 'anonyme-' + Date.now().toString(36); }

  const css = document.createElement('style');
  css.textContent = `
    .dz-pilule { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(96px + env(safe-area-inset-bottom)); z-index: 9000;
      width: min(92vw, 420px); padding: 12px 14px; border-radius: 18px; background: #17112A; color: #fff; border: 1px solid rgba(255,255,255,.12);
      box-shadow: 0 12px 40px rgba(0,0,0,.45); display: grid; grid-template-columns: 1fr auto; gap: 8px 12px; align-items: center; font-size: 14px; }
    .dz-pilule b { font-size: 15px; } .dz-pilule small { display: block; opacity: .75; font-size: 12px; margin-top: 2px; }
    .dz-jauge { grid-column: 1 / -1; height: 8px; border-radius: 4px; background: rgba(255,255,255,.12); overflow: hidden; }
    .dz-jauge i { display: block; height: 100%; background: linear-gradient(90deg,#ffad5c,#fa4f8c); transition: width .6s; }
    .dz-btn { min-height: 44px; padding: 0 16px; border: 0; border-radius: 12px; font: inherit; font-weight: 700; color: #fff; cursor: pointer;
      background: linear-gradient(90deg,#ffad5c,#fa4f8c); }
    .dz-btn.sec { background: rgba(255,255,255,.14); }
    .dz-btn:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
    .dz-actions { display: flex; gap: 6px; }
    .dz-fiche { margin: 10px 0; padding: 14px; border-radius: 14px; background: rgba(128,128,145,.12); }
    .dz-fiche-t { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
    .dz-fiche-t b { font-size: 28px; color: #fa4f8c; } .dz-fiche-t span { font-weight: 700; }
    .dz-fiche small { display: block; opacity: .75; font-size: 12px; margin-top: 4px; }
    .dz-courbe { display: flex; align-items: flex-end; gap: 3px; height: 56px; margin-top: 10px; }
    .dz-courbe i { flex: 1; max-width: 9px; border-radius: 3px; background: #ffad5c; } .dz-courbe i.fort { background: #fa4f8c; }
    .dz-axe { display: flex; justify-content: space-between; font-size: 11px; opacity: .7; margin-top: 4px; }
    .dz-fiche .dz-btn { width: 100%; margin-top: 10px; }`;
  document.head.appendChild(css);

  // Soirées annoncées hier et aujourd'hui (une soirée de la veille dure jusqu'au matin).
  let soirees = null;
  const chargerSoirees = () => soirees || (soirees = fetch(`${DB.url}/rest/v1/soirees?select=id,nom,lieu_nom,lat,lng,date&date=in.(${isoJ(new Date(Date.now() - 864e5))},${isoJ(new Date())})`, { headers: H })
    .then((r) => (r.ok ? r.json() : [])).then((j) => (window.BANZIC_NETTOYER ? window.BANZIC_NETTOYER(j) : j)).catch(() => []));
  const position = () => new Promise((ok, ko) => {
    if (!navigator.geolocation) return ko(new Error('pas de GPS'));
    navigator.geolocation.getCurrentPosition((p) => ok([p.coords.latitude, p.coords.longitude]), ko, { enableHighAccuracy: true, maximumAge: 60000, timeout: 12000 });
  });
  async function soireeAutour() {
    const [la, lo] = await position(), so = await chargerSoirees();
    const p = so.filter((s) => s.lat != null).map((s) => ({ s, d: km(la, lo, s.lat, s.lng) })).sort((a, b) => a.d - b.d)[0];
    return p && p.d <= PROCHE_KM ? p.s : null;
  }

  // ---- Le relevé : capteur de mouvement seul ----
  let suivi = null; // { soiree, debut, minute: [], fen: [], id, verrou }
  const pilule = document.createElement('div'); pilule.className = 'dz-pilule'; pilule.hidden = true;
  pilule.setAttribute('role', 'status'); pilule.setAttribute('aria-live', 'polite');
  document.body.appendChild(pilule);

  function proposer(s) {
    if (suivi) return;
    pilule.hidden = false;
    pilule.innerHTML = `<div><b>Suivre ma danse</b><small>${esc(s.nom)} · une mesure par minute, sans micro</small></div>
      <div class="dz-actions"><button type="button" class="dz-btn" data-dz-go>Lancer</button><button type="button" class="dz-btn sec" data-dz-non aria-label="Plus tard">Plus tard</button></div>`;
    pilule.querySelector('[data-dz-go]').onclick = () => demarrer(s);
    pilule.querySelector('[data-dz-non]').onclick = () => { pilule.hidden = true; try { localStorage.removeItem(CLE_SUIVI); } catch (e) {} };
  }

  function majPilule(d) {
    if (!suivi) return;
    const min = Math.floor((Date.now() - suivi.debut) / 60000);
    pilule.hidden = false;
    pilule.innerHTML = `<div><b>${d == null ? 'Bouge ton téléphone…' : lib(d) + ' · ' + pct(d)}</b><small>${esc(suivi.soiree.nom)} · ${min} min · ${suivi.envois} mesure${suivi.envois > 1 ? 's' : ''} partagée${suivi.envois > 1 ? 's' : ''}</small></div>
      <button type="button" class="dz-btn sec" data-dz-stop>Arrêter</button><div class="dz-jauge" aria-hidden="true"><i style="width:${pct(d)}"></i></div>`;
    pilule.querySelector('[data-dz-stop]').onclick = arreter;
  }

  const danseDe = (acc) => {
    if (acc.length < 20) return null;
    const m = acc.reduce((a, v) => a + v, 0) / acc.length;
    const sd = Math.sqrt(acc.reduce((a, v) => a + (v - m) ** 2, 0) / acc.length);
    return Math.max(0, Math.min(1, (sd - 0.3) / 3.7));
  };
  const surMouvement = (e) => {
    const a = e.accelerationIncludingGravity; if (!suivi || !a || a.x == null) return;
    suivi.fen.push(Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z)); if (suivi.fen.length > 300) suivi.fen.splice(0, suivi.fen.length - 300);
  };
  const reveil = async () => { if (!suivi) return; try { suivi.verrou = await navigator.wakeLock.request('screen'); } catch (e) { /* pas de verrou d'écran sur ce navigateur */ } };
  const auRetour = () => { if (document.visibilityState === 'visible') reveil(); };

  async function demarrer(s) {
    const DM = window.DeviceMotionEvent;
    if (!DM) { pilule.innerHTML = '<div><b>Pas de capteur de mouvement</b><small>Le suivi de la danse marche sur téléphone.</small></div><button type="button" class="dz-btn sec" data-dz-non>OK</button>'; pilule.querySelector('[data-dz-non]').onclick = () => { pilule.hidden = true; }; return; }
    if (DM.requestPermission) { try { if ((await DM.requestPermission()) !== 'granted') throw new Error(); } catch (e) { pilule.innerHTML = '<div><b>Capteur refusé</b><small>Autorise « Mouvement et orientation » dans les réglages du navigateur.</small></div><button type="button" class="dz-btn sec" data-dz-non>OK</button>'; pilule.querySelector('[data-dz-non]').onclick = () => { pilule.hidden = true; }; return; } }
    suivi = { soiree: s, debut: Date.now(), minute: [], fen: [], envois: 0, n: 0 };
    try { localStorage.setItem(CLE_SUIVI, JSON.stringify({ id: s.id, nom: s.nom, jusqua: Date.now() + 10 * 3600e3 })); } catch (e) {}
    window.addEventListener('devicemotion', surMouvement);
    document.addEventListener('visibilitychange', auRetour);
    reveil();
    majPilule(null);
    suivi.id = setInterval(() => {
      if (!suivi || document.hidden) return;
      const d = danseDe(suivi.fen.slice(-250)); if (d != null) suivi.minute.push(d);
      majPilule(d);
      if (++suivi.n % 30 === 0 && suivi.minute.length) {
        const moy = suivi.minute.reduce((a, v) => a + v, 0) / suivi.minute.length; suivi.minute = [];
        (async () => { const A = window.BANZIC_AUTH, x = A && A.session(), tok = x ? await A.jeton() : null; if (!x || !tok) return; // 07/12/2026 : au nom du compte connecté
        return fetch(`${DB.url}/rest/v1/ambiances`, { method: 'POST', headers: { ...H, Authorization: 'Bearer ' + tok, Prefer: 'return=minimal' }, body: JSON.stringify({ soiree_id: suivi.soiree.id, appareil: x.id, danse: Math.round(moy * 1000) / 1000 }) })
          .then((r) => { if (r.ok && suivi) { suivi.envois++; majPilule(d); } }).catch(() => {}); })();
      }
    }, 2000);
  }

  function arreter() {
    if (!suivi) return;
    clearInterval(suivi.id); window.removeEventListener('devicemotion', surMouvement); document.removeEventListener('visibilitychange', auRetour);
    try { suivi.verrou && suivi.verrou.release(); } catch (e) {}
    suivi = null; pilule.hidden = true;
    try { localStorage.removeItem(CLE_SUIVI); } catch (e) {}
  }

  // Après un BANGER confirmé : on propose le suivi si une soirée annoncée est à moins de 10 km.
  document.addEventListener('submit', (e) => {
    if (!e.target || e.target.id !== 'form-spot') return;
    setTimeout(() => soireeAutour().then((s) => { if (s) proposer(s); }).catch(() => {}), 400);
  }, true);

  // Page rechargée pendant une soirée : on propose de reprendre (un capteur ne se relance qu'après un toucher).
  try { const v = JSON.parse(localStorage.getItem(CLE_SUIVI) || 'null'); if (v && v.jusqua > Date.now()) proposer({ id: v.id, nom: v.nom }); else localStorage.removeItem(CLE_SUIVI); } catch (e) {}

  // ---- La fiche de la soirée : « Ça danse » en direct et la courbe ----
  async function blocFiche(scr) {
    const h2 = scr.querySelector('.sf-tete h2'); if (!h2) return;
    const titre = norm(h2.textContent);
    if (scr.querySelector('.dz-fiche') || scr.dataset.dzPour === titre) return; scr.dataset.dzPour = titre;
    const so = await chargerSoirees();
    const s = so.find((x) => norm(x.nom) === titre); if (!s) { delete scr.dataset.dzPour; return; }
    const [lv, pts] = await Promise.all([
      fetch(`${DB.url}/rest/v1/ambiance_live?select=danse,bangers&soiree_id=eq.${s.id}`, { headers: H }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      fetch(`${DB.url}/rest/v1/ambiances?select=danse,cree_le&soiree_id=eq.${s.id}&danse=not.is.null&cree_le=gt.${new Date(Date.now() - 8 * 3600e3).toISOString()}&order=cree_le.asc&limit=3000`, { headers: H }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
    ]);
    delete scr.dataset.dzPour;
    if (!scr.isConnected || !scr.querySelector('.sf-tete h2') || norm(scr.querySelector('.sf-tete h2').textContent) !== titre) return;
    const l = lv[0];
    const parT = {}; pts.forEach((p) => { const t = Math.floor(new Date(p.cree_le).getTime() / 600000); (parT[t] = parT[t] || []).push(p.danse); });
    const tr = Object.keys(parT).map(Number).sort((a, b) => a - b).map((t) => ({ t, d: parT[t].reduce((a, v) => a + v, 0) / parT[t].length })).slice(-36);
    const hh = (t) => new Date(t * 600000).toTimeString().slice(0, 5);
    const bloc = document.createElement('div'); bloc.className = 'dz-fiche';
    bloc.innerHTML = `<div class="sf-titre">Ça danse ?</div>
      ${l && l.danse != null ? `<div class="dz-fiche-t"><b>${pct(l.danse)}</b><span>${lib(l.danse)} · ${l.bangers} Banger${l.bangers > 1 ? 's' : ''}</span></div><small>Moyenne des 30 dernières minutes, mesurée par les téléphones des Bangers sur place.</small>`
        : '<small>Personne ne suit encore sa danse ici ces 30 dernières minutes.</small>'}
      ${tr.length ? `<div class="dz-courbe" aria-hidden="true">${tr.map((x) => `<i class="${x.d > 0.6 ? 'fort' : ''}" style="height:${6 + x.d * 50}px"></i>`).join('')}</div><div class="dz-axe"><span>${hh(tr[0].t)}</span><span>${hh(tr[tr.length - 1].t)}</span></div>` : ''}
      ${so.some((x) => x.id === s.id && x.date >= isoJ(new Date(Date.now() - 864e5))) ? '<button type="button" class="dz-btn" data-dz-ici>Je suis ici : suivre ma danse</button>' : ''}`;
    scr.querySelectorAll('.dz-fiche').forEach((x) => x.remove());
    const apres = scr.querySelector('.sf-bandeau-horaire') || scr.querySelector('.sf-tete');
    if (apres) apres.after(bloc);
    const b = bloc.querySelector('[data-dz-ici]');
    if (b) b.onclick = async () => {
      b.disabled = true; b.textContent = 'Je vérifie que tu es sur place…';
      try { const ici = await soireeAutour(); if (ici && ici.id === s.id) { b.remove(); demarrer(s); } else { b.disabled = false; b.textContent = 'Rapproche-toi du lieu (10 km) puis réessaie'; } }
      catch (e) { b.disabled = false; b.textContent = 'Active le GPS puis réessaie'; }
    };
  }
  new MutationObserver(() => { const scr = document.getElementById('screen-soiree'); if (scr && scr.querySelector('.sf-tete')) blocFiche(scr); })
    .observe(document.body, { childList: true, subtree: true });
})();
