// Story BANGER : le bouton BANGER de la barre du bas ouvre cet écran plein.
// 1. On touche le lieu (lieux publics autour, comme le formulaire BANGER) → il se range en bannière en haut à gauche
// 2. On choisit le DJ (line-up de la soirée annoncée ici, DJ déjà signalé, ou nom tapé) → il se range en carré dessous
// 3. Deux cercles à maintenir : « Ça bouge » et « Ambiance » → ils descendent dans la barre du bas
// 4. On reste appuyé sur BANGER pour filmer (10 s max), puis palette : filtres, texte, stickers ; lieu et DJ se déplacent
// 5. Publier = le bang est validé avec les règles habituelles (GPS, lieu public, compteur des Bangers).
//    La vidéo reste sur le téléphone : le partage des stories avec les autres viendra avec le stockage en ligne.
(function () {
  'use strict';
  const HTML = "\n  <video id=\"st-apercu\" playsinline muted autoplay></video>\n  <video id=\"st-r-video\" playsinline muted loop></video>\n  <canvas id=\"st-toile\" width=\"720\" height=\"1280\"></canvas>\n  <div class=\"voile-b\"></div>\n  <div class=\"haut-b\"><button class=\"b-fermer\" id=\"st-b-fermer\" aria-label=\"Fermer\"><svg viewBox=\"0 0 24 24\"><path d=\"M6 6l12 12M18 6L6 18\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"/></svg></button><button class=\"pill neon\" id=\"st-publier\" hidden>Publier ➜</button></div>\n\n  <div class=\"etape\" id=\"st-etape-lieu\"><p class=\"etiquette\">Tu es où ?</p><div class=\"lieux\" id=\"st-lieux\"></div></div>\n  <div class=\"etape\" id=\"st-etape-dj\" hidden><p class=\"etiquette\">Qui est aux platines ? <small>glisse le doigt sur le line-up</small></p>\n    <div class=\"lineup\" id=\"st-lineup\"></div>\n    <form class=\"tape\" id=\"st-tape\" hidden><input id=\"st-tape-nom\" maxlength=\"40\" placeholder=\"Tape son nom si tu le connais\" autocomplete=\"off\" aria-label=\"Nom du DJ\"><div class=\"rangee\"><button type=\"button\" class=\"pill\" id=\"st-tape-passe\">Je ne sais pas</button><button type=\"submit\" class=\"pill neon\">OK</button></div></form></div>\n  <div class=\"etape\" id=\"st-etape-mesures\" hidden><p class=\"etiquette\" style=\"justify-content:center\">Reste appuyé pour noter</p>\n    <div class=\"jauges\">\n      <div class=\"jauge-b\"><button class=\"jauge\" id=\"st-bouge\" aria-label=\"Ça bouge : maintiens le doigt, le pourcentage monte\"><span><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"13.5\" cy=\"4.2\" r=\"2\" fill=\"currentColor\"/><path d=\"M12.8 7.4 9.6 10.8l2.9 2.4-1.8 5.8M12.8 7.4l2.8 3.8 3.2-.9M12.4 13.2l3.6 1.9 1.4 4.3M9.6 10.8 6.2 9.2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg><b id=\"st-bouge-v\">0%</b><small>ça bouge</small></span></button><em id=\"st-bouge-t\">Combien dansent ?</em></div>\n      <div class=\"jauge-b\"><button class=\"jauge\" id=\"st-ambi\" aria-label=\"Ambiance : maintiens le doigt, le niveau monte\"><span><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 2.5c.5 3-1.6 4.6-3 6.4-1.4 1.8-2.5 3.4-2.5 5.7a5.5 5.5 0 0 0 11 0c0-2.4-1.3-4.2-2.6-5.6.1 1.6-.5 2.7-1.5 3.2.3-3.3-.7-6.6-1.4-9.7z\" fill=\"currentColor\"/></svg><b id=\"st-ambi-v\">0/5</b><small>ambiance</small></span></button><em id=\"st-ambi-t\">Le niveau de la soirée</em></div>\n    </div>\n    <p class=\"aide\">Plus tu restes appuyé, plus ça monte</p></div>\n\n  <div class=\"bulle-jauge\" id=\"st-bulle-j\" hidden aria-hidden=\"true\"><b></b><small></small></div>\n  <button class=\"ban\" id=\"st-ban\" hidden aria-label=\"Changer la soirée\"></button>\n  <button class=\"dj-pris\" id=\"st-dj-pris\" hidden aria-label=\"Changer de DJ\"></button>\n  <img class=\"logo-b\" id=\"st-logo-b\" src=\"img/banzic-mot.png\" alt=\"Banzic\" hidden>\n  <div class=\"calque\" id=\"st-calque\"></div>\n  <div class=\"encart\" id=\"st-encart\" hidden><button class=\"vinyle\" id=\"st-vinyle\" type=\"button\" aria-label=\"Publier la story\"><i class=\"vy-anneaux\"></i><span class=\"vy-centre\"><span class=\"vy-txt\">Publier</span></span></button><div class=\"e-infos\"><small class=\"e-marque\">BANZIC</small><div class=\"e-tete\"><div class=\"e-noms\"><b class=\"e-lieu\" id=\"st-e-lieu\"></b><span class=\"e-soiree\" id=\"st-e-soiree\"></span></div><div class=\"e-dj\" id=\"st-e-dj\"></div></div><div class=\"e-pills\"><span class=\"e-p p-db\"><b id=\"st-e-db\"></b><small>dB</small></span><span class=\"e-p p-bpm\"><b id=\"st-e-bpm\"></b><small>BPM</small></span><span class=\"e-p p-bg\"><b id=\"st-e-bg\"></b><small>ça bouge</small></span><span class=\"e-p p-amb\"><b id=\"st-e-amb\"></b><small>ambiance</small></span></div></div></div>\n\n  <div class=\"commande\" id=\"st-commande\" hidden>\n    <div class=\"donnee son\"><span class=\"ico\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 10v4h3l4 3.5v-11L7 10z\" fill=\"currentColor\"/><path d=\"M15 9.2a3.8 3.8 0 0 1 0 5.6M17.6 6.6a7.5 7.5 0 0 1 0 10.8\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\"/></svg></span><b id=\"st-d-db\">—</b><small>dB</small></div>\n    <div class=\"donnee bpm\"><span class=\"ico\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M2.5 12h4l2-5 4 10 2.5-6 1.5 1h5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></span><b id=\"st-d-bpm\">—</b><small>BPM</small></div>\n    <button class=\"declic cache\" id=\"st-declic\" aria-label=\"Reste appuyé sur BANGER pour filmer, 10 secondes maximum\"><span>BANGER</span></button>\n    <button class=\"donnee bg\" id=\"st-d-bg\" aria-label=\"Refaire Ça bouge\"><span class=\"ico\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"13.5\" cy=\"4.2\" r=\"2\" fill=\"currentColor\"/><path d=\"M12.8 7.4 9.6 10.8l2.9 2.4-1.8 5.8M12.8 7.4l2.8 3.8 3.2-.9M12.4 13.2l3.6 1.9 1.4 4.3M9.6 10.8 6.2 9.2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></span><b id=\"st-d-bouge\">—</b><small>ça bouge</small></button>\n    <button class=\"donnee amb\" id=\"st-d-amb\" aria-label=\"Refaire l'ambiance\"><span class=\"ico\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 2.5c.5 3-1.6 4.6-3 6.4-1.4 1.8-2.5 3.4-2.5 5.7a5.5 5.5 0 0 0 11 0c0-2.4-1.3-4.2-2.6-5.6.1 1.6-.5 2.7-1.5 3.2.3-3.3-.7-6.6-1.4-9.7z\" fill=\"currentColor\"/></svg></span><b id=\"st-d-ambi\">—</b><small>ambiance</small></button>\n  </div>\n  <div class=\"chrono\"><i></i><span id=\"st-chrono\">0.0</span> s / 10</div>\n\n  <div class=\"outils\" id=\"st-outils\" hidden>\n    <button id=\"st-o-filtre\" aria-label=\"Filtres\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"9\" cy=\"10\" r=\"5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\"/><circle cx=\"15\" cy=\"10\" r=\"5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\"/><circle cx=\"12\" cy=\"15\" r=\"5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\"/></svg></button>\n    <button id=\"st-o-texte\" aria-label=\"Ajouter un texte\">Aa</button>\n    <button id=\"st-o-sticker\" aria-label=\"Ajouter un sticker\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 4h11l5 5v11H4z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><path d=\"M15 4v5h5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><circle cx=\"9.5\" cy=\"11\" r=\"1.1\" fill=\"currentColor\"/><circle cx=\"14\" cy=\"11\" r=\"1.1\" fill=\"currentColor\"/><path d=\"M9 15c1.6 1.4 3.6 1.4 5 0\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\"/></svg></button>\n    <button id=\"st-partager\" aria-label=\"Enregistrer ou partager la vidéo\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></button>\n  </div>\n  <div class=\"filtres\" id=\"st-filtres\" role=\"group\" aria-label=\"Filtres\" hidden></div>\n  <div class=\"palette\" id=\"st-palette\" hidden role=\"dialog\" aria-label=\"Stickers\"><h3>Stickers <button id=\"st-pal-fermer\" aria-label=\"Fermer\">✕</button></h3><div class=\"grille\" id=\"st-grille\"></div></div>\n  <form class=\"palette\" id=\"st-pal-texte\" hidden aria-label=\"Ajouter un texte\"><h3>Texte <button type=\"button\" id=\"st-txt-fermer\" aria-label=\"Fermer\">✕</button></h3>\n    <div class=\"ecrire-txt\"><input id=\"st-txt-val\" maxlength=\"40\" placeholder=\"Ton message sur la soirée…\" autocomplete=\"off\" aria-label=\"Texte\"><div class=\"styles-txt\" id=\"st-styles-txt\" hidden><button type=\"button\" data-s=\"0\" class=\"on\" style=\"background:#fff;color:#111\">Blanc</button><button type=\"button\" data-s=\"1\" style=\"background:linear-gradient(90deg,#7B4DFF,#FF4FA3)\">Néon</button><button type=\"button\" data-s=\"2\" style=\"background:rgba(0,0,0,.6);box-shadow:0 0 0 2px #3DFF9A\">Nuit</button></div><button type=\"submit\" class=\"pill neon\">Ajouter</button></div></form>\n  <div class=\"prepa\" id=\"st-prepa\" hidden role=\"status\"><div><b>Préparation de ta story…</b><i><u id=\"st-prepa-b\"></u></i><small style=\"color:var(--dim)\">On incruste tes retouches dans la vidéo</small></div></div>\n  <div class=\"fin\" id=\"st-fin\" hidden role=\"dialog\" aria-label=\"Bang validé\"><div><b>Bang validé ✓</b><p id=\"st-fin-txt\">Ta présence est comptée pour cette soirée.</p><button class=\"pill neon\" id=\"st-fin-garder\" type=\"button\">Garder la vidéo sur mon téléphone</button><button class=\"pill\" id=\"st-fin-ok\" type=\"button\">Terminer</button></div></div>\n";
  const $ = (id) => document.getElementById('st-' + id);
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const init = (t) => String(t || '?').replace(/^(DJ|Le|La|Les)\s+/i, '').split(/\s+/).map((m) => m[0]).join('').slice(0, 2).toUpperCase() || '?';
  const COULEURS = [['#3DD6C6', '#3D8BFF'], ['#FF4FA3', '#7B4DFF'], ['#FFB547', '#FF4F8B'], ['#B58CFF', '#3DD6C6'], ['#3D8BFF', '#B58CFF'], ['#FF8A3D', '#FF4FA3']];
  const couleurDj = (n) => { let h = 7; for (const c of String(n || '')) h = (h * 31 + c.charCodeAt(0)) % 9973; return COULEURS[h % COULEURS.length]; };
  const imgCors = (src) => { const im = new Image(); im.crossOrigin = 'anonymous'; if (src) im.src = src; return im; };
  const LOGO = imgCors('img/banzic-mot.png');
  let B = null, minuterieToast = 0;
  function toast(t) { if (!B) return; B.querySelectorAll('.toast-st').forEach((x) => x.remove()); const d = document.createElement('div'); d.className = 'toast-st'; d.setAttribute('role', 'status'); d.textContent = t; B.appendChild(d); clearTimeout(minuterieToast); minuterieToast = setTimeout(() => d.remove(), 2600); }
  const avDj = (d, cls) => { const c = couleurDj(d.nom); return d.photo ? `<span class="av ${cls || ''}" style="background-image:url('${esc(d.photo)}')"></span>` : `<span class="av ${cls || ''}" style="--c1:${c[0]};--c2:${c[1]}">${esc(init(d.nom))}</span>`; };
  const API = () => window.BZ_BANGER;
  // Stories publiées : la liste (24 h) dans le téléphone, les vidéos dans sa base locale. En ligne plus tard (stockage partagé).
  const CLE = 'setly.stories', JOUR = 24 * 3600000;
  const lireMeta = () => { try { return (JSON.parse(localStorage.getItem(CLE)) || []).filter((x) => x.t > Date.now() - JOUR); } catch (e) { return []; } };
  const ecrireMeta = (xs) => { try { localStorage.setItem(CLE, JSON.stringify(xs)); } catch (e) { /* plein */ } };
  let baseP = null;
  const base = () => baseP || (baseP = new Promise((ok, ko) => { const r = indexedDB.open('banzic-stories', 1); r.onupgradeneeded = () => r.result.createObjectStore('clips'); r.onsuccess = () => ok(r.result); r.onerror = () => { baseP = null; ko(r.error); }; }));
  const ecrireClip = (k, v) => base().then((db) => new Promise((ok, ko) => { const tx = db.transaction('clips', 'readwrite'); tx.objectStore('clips').put(v, k); tx.oncomplete = ok; tx.onerror = () => ko(tx.error); }));
  const lireClip = (k) => base().then((db) => new Promise((ok) => { const rq = db.transaction('clips').objectStore('clips').get(k); rq.onsuccess = () => ok(rq.result || null); rq.onerror = () => ok(null); })).catch(() => null);
  const purgerClips = (garder) => base().then((db) => { const st = db.transaction('clips', 'readwrite').objectStore('clips'), rq = st.getAllKeys(); rq.onsuccess = () => rq.result.forEach((k) => { if (!garder.includes(k)) st.delete(k); }); }).catch(() => {});

  const FILTRES = [{ id: 'normal', nom: 'Normal', f: 'linear-gradient(135deg,#888,#444)' }, { id: 'neon', nom: 'Néon', f: 'linear-gradient(135deg,#FF4FA3,#7B4DFF)' }, { id: 'club', nom: 'Club', f: 'linear-gradient(135deg,#0b0718,#3D8BFF)' },
    { id: 'sunset', nom: 'Sunset', f: 'linear-gradient(135deg,#FFB547,#FF4F8B)' }, { id: 'nb', nom: 'Noir & blanc', f: 'linear-gradient(135deg,#eee,#111)' }, { id: 'vhs', nom: 'VHS', f: 'repeating-linear-gradient(0deg,#2a2a40 0 3px,#4a3a70 3px 6px)' }];
  const OBJETS = ['🔥', '🎧', '🪩', '🎶', '💃', '🕺', '🍾', '🥂', '✨', '🙌', '⚡️', '🌙', '❤️', '😍', '🤯', '🎉', '👑', '💜'];
  const NIVEAUX = ['', 'Calme', 'Ça démarre', 'Bonne ambiance', 'Ça chauffe', 'Soirée de feu !'];
  const niveau = (v) => v > 0 ? Math.max(1, Math.ceil(v / 20)) : 0;
  const texteBouge = (v) => v < 15 ? 'Ça bouge à peine' : v < 40 ? 'Quelques-uns dansent' : v < 70 ? 'Ça danse bien' : 'Tout le monde danse';
  let filtre = 'normal', avecFlyer = true, etat = 'ferme', flux = null, lieu = null, dj = null, bouge = 0, ambi = 0, anim = 0, pos = null, lieux = [];
  let ctxSon = null, anSon = null, bufSon = null, dbSon = 60, picsSon = [], dernierPicSon = 0, bpmSon = 0, derniereMaj = 0;
  let brut = null, urlBrut = null, dureeClip = 0, serie = [], mesure = null, rendu = null, attente = 0;

  function voler(de, vers, duree = 480) {
    return new Promise((ok) => {
      if (!de || !vers) { ok(); return; }
      const a = de.getBoundingClientRect(), b = vers.getBoundingClientRect(); if (!a.width || !b.width) { ok(); return; }
      const c = de.cloneNode(true); c.classList.add('vol'); c.removeAttribute('id');
      Object.assign(c.style, { position: 'fixed', left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', margin: '0', zIndex: '4100', transformOrigin: '0 0', transition: `transform ${duree}ms cubic-bezier(.2,.8,.2,1)` });
      B.appendChild(c); vers.style.visibility = 'hidden';
      requestAnimationFrame(() => requestAnimationFrame(() => { c.style.transform = `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / a.width}, ${b.height / a.height})`; }));
      setTimeout(() => { c.remove(); vers.style.visibility = ''; ok(); }, duree + 40);
    });
  }

  function monter() {
    B = document.createElement('section'); B.id = 'bz-story'; B.hidden = true; B.setAttribute('aria-label', 'Story BANGER'); B.innerHTML = HTML; document.body.appendChild(B);
    brancher();
  }
  async function ouvrir() {
    if (!B) monter();
    B.hidden = false; B.classList.remove('edit', 'rec'); $('fin').hidden = true; document.documentElement.style.overflow = 'hidden';
    dj = null; bouge = 0; ambi = 0; lieu = null; lieux = []; pos = null; avecFlyer = true; filtre = 'normal'; $('calque').innerHTML = '';
    etat = 'reglage'; allerA('lieu'); chercherLieux();
    await camera();
  }
  async function camera() {
    if (!flux) { try { flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
      catch (e) { flux = null; toast('Caméra non disponible : autorise la caméra et le micro pour Banzic'); } }
    const v = $('apercu'); if (flux) { v.srcObject = flux; v.play().catch(() => {}); }
    ctxSon = null; anSon = null; picsSon = []; bpmSon = 0;
    if (flux) { try { ctxSon = new (window.AudioContext || window.webkitAudioContext)(); anSon = ctxSon.createAnalyser(); anSon.fftSize = 1024; ctxSon.createMediaStreamSource(flux).connect(anSon); bufSon = new Float32Array(anSon.fftSize); if (ctxSon.state === 'suspended') ctxSon.resume().catch(() => {}); } catch (e) { anSon = null; } }
    cancelAnimationFrame(anim); anim = requestAnimationFrame(dessiner);
  }
  function arreterCamera() { if (flux) flux.getTracks().forEach((t) => t.stop()); flux = null; if (ctxSon) { ctxSon.close().catch(() => {}); ctxSon = null; } anSon = null; }
  function fermer() { etat = 'ferme'; clearTimeout(attente); cancelAnimationFrame(anim); arreterCamera(); $('r-video').pause(); B.hidden = true; document.documentElement.style.overflow = ''; }

  // Les lieux publics autour (les mêmes que le formulaire BANGER), avec le flyer de la soirée annoncée s'il y en a une
  function chercherLieux() {
    $('lieux').innerHTML = '<p class="lieux-vide">Je cherche les lieux autour de toi…</p>';
    if (!API()) { $('lieux').innerHTML = '<p class="lieux-vide">Lieux indisponibles pour le moment.</p>'; return; }
    API().chercher((proches, p, enCours) => {
      if (etat === 'ferme') return; pos = p;
      lieux = proches.sort((a, b) => a.km - b.km).slice(0, 12).map(({ l, km }, i) => { const inf = API().infos(l) || {};
        const x = { i, l, km, nom: l.nom, sous: inf.soiree ? inf.soiree.nom : (l.lib || l.zone || l.ville || 'En direct'), flyer: (inf.soiree && inf.soiree.flyer) || inf.image || '', lineup: inf.lineup || [], ici: inf.ici || '', gid: inf.gid };
        x.img = imgCors(x.flyer);
        if (!(inf.soiree && inf.soiree.flyer) && x.gid) API().photoLieu(x.gid).then((u) => { if (!u) return; x.flyer = u; x.img = imgCors(u); if (etat === 'lieu') majLieux(); });
        return x; });
      if (etat === 'lieu') majLieux(enCours);
    });
  }
  const fmKm = (km) => km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1).replace('.', ',') + ' km';

  function allerA(e, pop) {
    etat = e;
    $('etape-lieu').hidden = e !== 'lieu'; $('etape-dj').hidden = e !== 'dj'; $('etape-mesures').hidden = e !== 'mesures';
    $('ban').hidden = !lieu || e === 'lieu' || e === 'edit'; $('dj-pris').hidden = !(dj && dj.nom) || e === 'lieu' || e === 'dj' || e === 'edit';
    $('commande').hidden = !(e === 'mesures' || e === 'pret'); $('encart').hidden = e !== 'edit'; if (e === 'edit') remplirEncart();
    $('declic').classList.toggle('cache', e === 'mesures'); $('declic').classList.toggle('pop', !!pop);
    $('logo-b').hidden = !(e === 'pret' || e === 'edit');
    $('outils').hidden = e !== 'edit'; $('publier').hidden = true;
    $('declic').querySelector('span').textContent = e === 'edit' ? 'PUBLIER' : 'BANGER'; $('declic').setAttribute('aria-label', e === 'edit' ? 'Publier la story' : 'Reste appuyé sur BANGER pour filmer, 10 secondes maximum');
    $('b-fermer').setAttribute('aria-label', e === 'edit' ? 'Refaire la vidéo' : 'Fermer');
    B.classList.toggle('edit', e === 'edit');
    if (e !== 'edit') { fermerPanneaux(); [$('ban'), $('dj-pris')].forEach((el) => { el.style.transform = ''; el.dataset.x = 0; el.dataset.y = 0; }); }
    $('d-bouge').textContent = bouge ? bouge + '%' : '—'; $('d-ambi').textContent = ambi ? niveau(ambi) + '/5' : '—';
    if (e === 'lieu') majLieux(); if (e === 'dj') majLineup(); if (e === 'mesures') majJauges();
    if (!$('dj-pris').hidden) placerDj();
  }
  const suite = (pop) => allerA(!lieu ? 'lieu' : !dj ? 'dj' : !(bouge && ambi) ? 'mesures' : 'pret', pop);

  // 18/12/2026 : rien à banguer autour (pas sur place) : une carte explique qu'il faut être dans la soirée pour banguer et poster sa story
  function carteSurPlace(gps) {
    const R = Math.round(((API() && API().rayonKm && API().rayonKm()) || 0.03) * 1000);
    return `<div class="st-surplace" role="status">
      <span class="st-sp-ico" aria-hidden="true"><span class="st-sp-onde"></span><img src="icons/banzic-192-v20261203-2.png" alt=""><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg></span>
      <b>${gps ? 'Pas de soirée ici' : 'Active ta position'}</b>
      <p>${gps ? `Pour banguer et poster ta story, tu dois être sur place, à moins de ${R} m du club, du bar ou de la soirée.` : 'Banzic a besoin de ta position pour savoir dans quelle soirée tu es. Autorise la localisation, puis réessaie.'}</p>
      <small>C’est ce qui rend Banzic fiable : chaque story vient d’un vrai Banger, dans la vraie soirée.</small>
      <button type="button" class="st-sp-btn" data-st-checkin="1">Voir les soirées près de toi</button>
    </div>`;
  }
  function majLieux(enCours) {
    if (!lieux.length) { if (pos) $('lieux').innerHTML = enCours ? '<p class="lieux-vide">Je cherche les lieux autour de toi…</p>' : carteSurPlace(pos.src === 'gps'); return; }
    $('lieux').innerHTML = lieux.map((x) => `<button class="lieu-c" data-l="${x.i}" aria-label="${esc(x.nom)}, à ${fmKm(x.km)}"><span class="fly" style="background-image:url('${esc(x.flyer)}')"><em>${fmKm(x.km)}</em></span><b>${esc(x.nom)}</b><small>${esc(x.sous)}</small></button>`).join('');
  }
  function remplirBan() {
    $('ban').className = 'ban' + (avecFlyer && lieu.flyer ? '' : ' sans-flyer');
    $('ban').innerHTML = `<span class="mini" style="background-image:url('${esc(lieu.flyer)}')"></span><span><b>${esc(lieu.nom)}</b><small>${esc(lieu.sous)}</small></span>`;
  }
  function majLineup() {
    const noms = [...new Set([lieu.ici, ...lieu.lineup].filter(Boolean))];
    $('lineup').hidden = !noms.length; $('tape').hidden = !!noms.length; $('tape-nom').value = '';
    $('lineup').innerHTML = '<span class="bulle-dj" id="st-bulle-dj" hidden></span>' + noms.map((n) => `<button class="dj-o${n === lieu.ici ? ' maintenant' : ''}" data-dj="${esc(n)}" aria-label="${esc(n)}">${avDj({ nom: n, photo: API() ? API().photoDj(n) : '' })}</button>`).join('')
      + '<button class="dj-o autre" data-dj="" aria-label="Un autre DJ"><span class="av">+</span></button>';
  }
  function remplirDj() { $('dj-pris').innerHTML = dj.nom ? avDj(dj, 'carre') + `<span><b>${esc(dj.nom)}</b><small>aux platines</small></span>` : ''; }
  function placerDj() { const r = $('ban').getBoundingClientRect(), z = B.getBoundingClientRect(), dy = +($('ban').dataset.y || 0); $('dj-pris').style.top = (r.bottom - z.top - dy + 10) + 'px'; }

  function brancher() {
    $('b-fermer').onclick = () => { if (etat === 'edit') { refaire(); return; } fermer(); };
    $('lieux').addEventListener('click', (e) => { if (!e.target.closest('[data-st-checkin]')) return; fermer(); const t = document.querySelector('.tabs [data-tab="checkin"]'); if (t) t.click(); });
    $('lieux').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-l]'); if (!b || etat !== 'lieu') return; const x = lieux[+b.dataset.l]; if (!x) return;
      if (lieu !== x) { lieu = x; dj = null; }
      remplirBan(); $('ban').hidden = false; etat = 'vol';
      const vol = voler(b.querySelector('.fly'), avecFlyer && lieu.flyer ? $('ban').querySelector('.mini') : $('ban'));
      $('etape-lieu').hidden = true; await vol; suite();
    });
    $('ban').onclick = () => { if (etat === 'pret' || etat === 'dj' || etat === 'mesures') allerA('lieu'); };
    // line-up : les ronds gonflent sous le doigt, on lâche sur le bon DJ
    const lu = $('lineup'); let glisse = false;
    const loupe = (x) => {
      let proche = null, dmin = 1e9;
      lu.querySelectorAll('.dj-o').forEach((b) => { b.style.transform = ''; });
      lu.querySelectorAll('.dj-o').forEach((b) => { const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, d = Math.abs(x - cx), k = Math.max(0, 1 - d / 90);
        b.style.transform = `scale(${(1 + .7 * k).toFixed(3)})`; b.style.zIndex = String(Math.round(k * 10) + 1); if (d < dmin) { dmin = d; proche = b; } });
      const bu = $('bulle-dj'); if (!proche || !bu) return proche;
      const n = proche.dataset.dj, pr = proche.getBoundingClientRect(), lr = lu.getBoundingClientRect();
      bu.innerHTML = n ? `${esc(n)}<small>${n === lieu.ici ? 'annoncé ici en ce moment' : 'au line-up de la soirée'}</small>` : 'Autre DJ<small>j\'écris son nom</small>';
      bu.hidden = false; bu.style.left = (pr.left + pr.width / 2 - lr.left) + 'px'; bu.style.top = (pr.bottom - lr.top + 10) + 'px';
      return proche;
    };
    const relacher = () => { lu.querySelectorAll('.dj-o').forEach((b) => { b.style.transform = ''; b.style.zIndex = ''; }); const bu = $('bulle-dj'); if (bu) bu.hidden = true; };
    lu.addEventListener('pointerdown', (e) => { if (!e.target.closest('.dj-o') || etat !== 'dj') return; glisse = true; try { lu.setPointerCapture(e.pointerId); } catch (x) {} loupe(e.clientX); e.preventDefault(); });
    lu.addEventListener('pointermove', (e) => { if (glisse) loupe(e.clientX); });
    lu.addEventListener('pointerup', (e) => { if (!glisse) return; glisse = false; const b = loupe(e.clientX); relacher(); if (b) choisirDj(b.dataset.dj, b); });
    lu.addEventListener('pointercancel', () => { glisse = false; relacher(); });
    lu.addEventListener('keydown', (e) => { const b = e.target.closest('.dj-o'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choisirDj(b.dataset.dj, b); } });
    $('dj-pris').onclick = () => { if (etat === 'pret' || etat === 'mesures') { dj = null; allerA('dj'); } };
    $('dj-pris').addEventListener('animationend', () => $('dj-pris').classList.remove('st-apparait'));
    $('tape').addEventListener('submit', (e) => { e.preventDefault(); const n = $('tape-nom').value.trim(); if (!n) { $('tape-nom').focus(); return; } $('tape-nom').blur(); dj = { nom: n, photo: '' }; poserDj(null); });
    $('tape-passe').onclick = () => { $('tape-nom').blur(); dj = { nom: '', photo: '' }; poserDj(null); };
    jauge($('bouge'), (v) => { bouge = v; }); jauge($('ambi'), (v) => { ambi = v; });
    $('d-bg').onclick = $('d-amb').onclick = () => { if (etat === 'pret') allerA('mesures'); };
    brancherTournage(); brancherRetouche();
  }
  async function choisirDj(n, el) {
    if (!n) { $('lineup').hidden = true; $('tape').hidden = false; $('tape-nom').focus(); return; }
    dj = { nom: n, photo: API() ? API().photoDj(n) : '' }; await poserDj(el && el.querySelector('.av'));
  }
  async function poserDj(depuis) {
    remplirDj(); etat = 'vol';
    if (dj.nom) { $('dj-pris').hidden = false; placerDj(); const vol = voler(depuis, $('dj-pris').querySelector('.av')); $('etape-dj').hidden = true; if (!depuis) $('dj-pris').classList.add('st-apparait'); await vol; }
    suite();
  }

  // « Ça bouge » et « Ambiance » : on maintient le doigt, ça monte vite (0 → 100 % en 1,5 s)
  const MONTEE = 1500;
  function majJauges() {
    $('bouge').style.setProperty('--v', bouge); $('bouge-v').textContent = bouge + '%'; $('bouge').classList.toggle('fait', bouge > 0); $('bouge-t').textContent = bouge ? texteBouge(bouge) : 'Combien dansent ?';
    $('ambi').style.setProperty('--v', ambi); $('ambi-v').textContent = niveau(ambi) + '/5'; $('ambi').classList.toggle('fait', ambi > 0); $('ambi-t').textContent = ambi ? NIVEAUX[niveau(ambi)] : 'Le niveau de la soirée';
  }
  function jauge(el, regle) {
    let raf = 0;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (etat !== 'mesures') return; clearTimeout(attente); try { el.setPointerCapture(e.pointerId); } catch (x) {} el.classList.add('appui'); const t0 = performance.now(); doigt = { x: e.clientX, y: e.clientY };
      const monte = (now) => { regle(Math.min(100, Math.max(1, Math.round((now - t0) / MONTEE * 100)))); majJauges(); bulleJauge(el); if (el.classList.contains('appui')) raf = requestAnimationFrame(monte); };
      cancelAnimationFrame(raf); raf = requestAnimationFrame(monte); });
    el.addEventListener('pointermove', (e) => { if (!el.classList.contains('appui')) return; doigt = { x: e.clientX, y: e.clientY }; bulleJauge(el); });
    const fin = () => { if (!el.classList.contains('appui')) return; el.classList.remove('appui'); $('bulle-j').hidden = true; cancelAnimationFrame(raf); majJauges(); verifier(); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => el.addEventListener(ev, fin));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('keydown', (e) => { const d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 10 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -10 : 0; if (!d) return; e.preventDefault(); regle(Math.max(1, Math.min(100, (el === $('bouge') ? bouge : ambi) + d))); majJauges(); verifier(); });
  }
  // 08/12/2026 : pendant l'appui, une bulle au-dessus du doigt montre la valeur qui monte (le pouce cache le cercle)
  let doigt = null;
  function bulleJauge(el) {
    const bu = $('bulle-j'); if (!bu || !doigt) return; const est = el === $('bouge'), v = est ? bouge : ambi, z = B.getBoundingClientRect();
    bu.style.setProperty('--c', est ? '#FF8A00' : '#FF4F8B');
    bu.querySelector('b').textContent = est ? v + '%' : niveau(v) + '/5';
    bu.querySelector('small').textContent = est ? texteBouge(v) : NIVEAUX[niveau(v)];
    bu.style.left = Math.max(70, Math.min(z.width - 70, doigt.x - z.left)) + 'px'; bu.style.top = Math.max(80, doigt.y - z.top - 58) + 'px'; bu.hidden = false;
  }
  function verifier() { clearTimeout(attente); if (bouge && ambi) attente = setTimeout(verrouiller, 700); }
  async function verrouiller() {
    if (etat !== 'mesures') return; etat = 'vol';
    $('d-bouge').textContent = bouge + '%'; $('d-ambi').textContent = niveau(ambi) + '/5';
    const v1 = voler($('bouge'), $('d-bg').querySelector('.ico')), v2 = voler($('ambi'), $('d-amb').querySelector('.ico'));
    $('etape-mesures').hidden = true; await Promise.all([v1, v2]);
    allerA('pret', true);
  }

  // ----- Image : caméra en direct, puis la vidéo filmée (avec son filtre) pendant la retouche
  function dessiner(now) {
    const g = $('toile').getContext('2d');
    if (etat === 'edit') { const v = $('r-video'); fondVideo(g, urlBrut ? v : null, now); appliquerFiltre(g, now);
      if (now - derniereMaj > 120) { derniereMaj = now; $('d-db').textContent = dbA(urlBrut ? v.currentTime * 1000 : now % Math.max(1000, dureeClip)); } }
    else { fondVideo(g, flux ? $('apercu') : null, now); if (etat !== 'rec') mesurerSon(now); }
    if (etat !== 'ferme') anim = requestAnimationFrame(dessiner);
  }
  function fondVideo(g, v, now) {
    g.fillStyle = '#0b0718'; g.fillRect(0, 0, 720, 1280);
    if (v && v.readyState >= 2 && v.videoWidth) { const r = Math.max(720 / v.videoWidth, 1280 / v.videoHeight), w = v.videoWidth * r, h = v.videoHeight * r; g.drawImage(v, (720 - w) / 2, (1280 - h) / 2, w, h); }
    else { const gr = g.createRadialGradient(360 + 220 * Math.sin(now / 700), 520 + 120 * Math.cos(now / 900), 20, 360, 640, 760); gr.addColorStop(0, '#f2e6ff'); gr.addColorStop(.35, '#8a6ad8'); gr.addColorStop(1, '#120c22'); g.fillStyle = gr; g.fillRect(0, 0, 720, 1280); }
  }
  function mesurerSon(now) {
    let rms; if (anSon) { anSon.getFloatTimeDomainData(bufSon); rms = 0; for (const x of bufSon) rms += x * x; rms = Math.sqrt(rms / bufSon.length); } else rms = .06 + .05 * Math.abs(Math.sin(now / 250)) * (1 + Math.sin(now / 1800));
    const db = Math.max(40, Math.min(115, 20 * Math.log10(rms + 1e-6) + 100)); dbSon = Math.round(dbSon * .9 + db * .1);
    if (rms > .08 && now - dernierPicSon > 300 && db > dbSon + 2) { picsSon.push(now); dernierPicSon = now; } picsSon = picsSon.filter((x) => now - x < 6000);
    if (picsSon.length >= 4) { const ec = []; for (let k = 1; k < picsSon.length; k++) ec.push(picsSon[k] - picsSon[k - 1]); ec.sort((a, b) => a - b); let b = 60000 / ec[Math.floor(ec.length / 2)]; while (b < 90) b *= 2; while (b > 160) b /= 2; bpmSon = Math.round(b); }
    if (now - derniereMaj > 150) { derniereMaj = now; const bpm = bpmSon || (anSon ? 0 : 124); $('d-db').textContent = dbSon; $('d-bpm').textContent = bpm || '…'; B.style.setProperty('--bpm', bpm || 120); }
  }
  function appliquerFiltre(g, t) {
    const W = 720, H = 1280; g.save();
    if (filtre === 'neon') { g.globalCompositeOperation = 'overlay'; const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#FF4FA3'); gr.addColorStop(1, '#7B4DFF'); g.fillStyle = gr; g.globalAlpha = .75; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'screen'; g.globalAlpha = .16; g.fillStyle = '#B58CFF'; g.fillRect(0, 0, W, H); }
    else if (filtre === 'club') { g.globalCompositeOperation = 'multiply'; g.fillStyle = '#3a4bd0'; g.globalAlpha = .55; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'screen'; const x = W / 2 + Math.sin(t / 400) * 260, gr = g.createRadialGradient(x, 300, 10, x, 300, 420); gr.addColorStop(0, 'rgba(61,214,198,.55)'); gr.addColorStop(1, 'rgba(61,214,198,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    else if (filtre === 'sunset') { g.globalCompositeOperation = 'soft-light'; const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#FFB547'); gr.addColorStop(1, '#FF4F8B'); g.fillStyle = gr; g.globalAlpha = .85; g.fillRect(0, 0, W, H); }
    else if (filtre === 'nb') { g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'soft-light'; g.fillStyle = '#fff'; g.globalAlpha = .25; g.fillRect(0, 0, W, H); }
    else if (filtre === 'vhs') { g.globalCompositeOperation = 'overlay'; g.fillStyle = '#6a3cff'; g.globalAlpha = .25; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = .16; g.fillStyle = '#000'; for (let y = (t / 30) % 4; y < H; y += 4) g.fillRect(0, y, W, 2); g.globalAlpha = .5; g.fillStyle = '#fff'; g.font = '700 34px monospace'; g.fillText('▶ PLAY', 96, 860); }
    g.restore();
  }

  // ----- On reste appuyé sur BANGER pour filmer (10 s max)
  const DUREE = 10000; let arret = false, enCours = false;
  const typeVideo = () => ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
  function brancherTournage() {
    const declic = $('declic');
    declic.addEventListener('click', () => { if (etat === 'edit') publier(); }); // après le tournage, le rond devient « PUBLIER »
    declic.addEventListener('pointerdown', (e) => { e.preventDefault(); if (enCours || etat !== 'pret') return; try { declic.setPointerCapture(e.pointerId); } catch (x) {} arret = false; enregistrer(); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => declic.addEventListener(ev, () => { arret = true; }));
    declic.addEventListener('contextmenu', (e) => e.preventDefault());
    declic.addEventListener('keydown', (e) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (etat === 'edit') { if (!e.repeat) publier(); return; } if (e.repeat || enCours || etat !== 'pret') return; arret = false; enregistrer(); });
    declic.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') arret = true; });
  }
  async function enregistrer() {
    enCours = true; B.classList.add('rec'); etat = 'rec'; const declic = $('declic');
    const an = anSon, buf = bufSon, type = typeVideo(); let rec = null; const morceaux = [];
    if (flux && window.MediaRecorder) { try { rec = new MediaRecorder(flux, type ? { mimeType: type, videoBitsPerSecond: 5e6 } : undefined); rec.ondataavailable = (e) => e.data.size && morceaux.push(e.data); rec.start(250); } catch (e) { rec = null; } }
    serie = []; let dbAff = dbSon; const t0 = performance.now();
    await new Promise((fini) => {
      const tour = (now) => {
        const ecoule = now - t0; let rms;
        if (an) { an.getFloatTimeDomainData(buf); rms = 0; for (const x of buf) rms += x * x; rms = Math.sqrt(rms / buf.length); }
        else rms = .06 + .05 * Math.abs(Math.sin(ecoule / 250)) * (1 + Math.sin(ecoule / 1800));
        const db = Math.max(40, Math.min(115, Math.round(20 * Math.log10(rms + 1e-6) + 100))); dbAff = Math.round(dbAff * .85 + db * .15);
        serie.push({ t: ecoule, db: dbAff, brut: db }); $('d-db').textContent = dbAff;
        $('chrono').textContent = (ecoule / 1000).toFixed(1); declic.style.setProperty('--p', Math.min(100, ecoule / DUREE * 100));
        if (ecoule < DUREE && !(arret && ecoule > 500)) requestAnimationFrame(tour); else { dureeClip = ecoule; fini(); }
      };
      requestAnimationFrame(tour);
    });
    if (rec) await new Promise((ok) => { rec.onstop = ok; rec.stop(); });
    const vals = serie.map((x) => x.brut), deb = Math.floor(vals.length * .2), dbMoy = Math.round(vals.slice(deb).reduce((a, b) => a + b, 0) / Math.max(1, vals.length - deb));
    mesure = { db: dbMoy, bpm: bpmSon || (anSon ? 0 : 124) };
    brut = morceaux.length ? new Blob(morceaux, { type: (rec && rec.mimeType) || type || 'video/webm' }) : null;
    if (urlBrut) URL.revokeObjectURL(urlBrut); urlBrut = brut ? URL.createObjectURL(brut) : null;
    enCours = false; declic.style.setProperty('--p', 0); B.classList.remove('rec'); arreterCamera();
    retouche();
  }
  async function refaire() { $('r-video').pause(); B.classList.remove('edit'); $('calque').innerHTML = ''; etat = 'reglage'; await camera(); suite(); }

  // ----- Retouche plein écran
  const dbA = (t) => { if (!serie.length) return mesure ? mesure.db : dbSon; let i = serie.findIndex((x) => x.t >= t); if (i < 0) i = serie.length - 1; return serie[i].db; };
  // 08/12/2026 : l'encart BANZIC en bas de la story (lieu, soirée, DJ, dB, BPM, ça bouge, ambiance) ; le centre du vinyle publie
  function remplirEncart() {
    $('e-lieu').textContent = lieu ? lieu.nom : ''; $('e-soiree').textContent = lieu && lieu.sous ? lieu.sous : '';
    $('e-dj').innerHTML = dj && dj.nom ? avDj(dj, 'e-av') + `<b>${esc(dj.nom)}</b>` : '';
    const db = mesure && mesure.db ? Math.round(mesure.db) : null, bpm = mesure && mesure.bpm ? Math.round(mesure.bpm) : null;
    $('e-db').textContent = db != null ? db : '--'; $('e-bpm').textContent = bpm != null ? bpm : '---';
    $('e-bg').textContent = (bouge || 0) + '%'; $('e-amb').textContent = niveau(ambi) + '/5';
    const ct = $('vinyle').querySelector('.vy-centre'), c = dj && dj.nom ? couleurDj(dj.nom) : null;
    ct.classList.toggle('photo', !!c); ct.style.backgroundImage = c ? (dj.photo ? `url('${esc(dj.photo)}')` : `linear-gradient(135deg, ${c[0]}, ${c[1]})`) : '';
    ct.querySelector('.vy-txt').textContent = c ? (dj.photo ? '' : init(dj.nom)) : 'Publier';
  }
  function retouche() {
    filtre = 'normal'; rendu = null; $('calque').innerHTML = '';
    const v = $('r-video'); if (urlBrut) { v.src = urlBrut; v.muted = true; v.play().catch(() => {}); } else v.removeAttribute('src');
    allerA('edit'); dessinerFiltres(); toast('Ajoute ce que tu veux, déplace le lieu et le DJ');
    cancelAnimationFrame(anim); anim = requestAnimationFrame(dessiner);
  }
  function dessinerFiltres() {
    $('filtres').innerHTML = (lieu && lieu.flyer ? `<button data-flyer="1" class="${avecFlyer ? 'on' : ''}" aria-pressed="${avecFlyer}" style="--f:url('${esc(lieu.flyer)}') center/cover"><i></i>Flyer ${avecFlyer ? 'oui' : 'non'}</button>` : '')
      + FILTRES.map((f) => `<button data-f="${f.id}" class="${f.id === filtre ? 'on' : ''}" aria-pressed="${f.id === filtre}" style="--f:${f.f}"><i></i>${f.nom}</button>`).join('');
  }
  function fermerPanneaux() { $('palette').hidden = true; $('pal-texte').hidden = true; $('filtres').hidden = true; B.querySelectorAll('.outils button').forEach((b) => b.classList.remove('on')); }
  function deplacable(el) {
    let dep = null;
    el.addEventListener('pointerdown', (e) => { if (etat !== 'edit' || e.target.closest('.suppr')) return; e.preventDefault(); e.stopPropagation(); if (el.classList.contains('objet')) selectionner(el); else deselectionner();
      try { el.setPointerCapture(e.pointerId); } catch (x) {} dep = { x: e.clientX, y: e.clientY, ox: +(el.dataset.x || 0), oy: +(el.dataset.y || 0) }; });
    el.addEventListener('pointermove', (e) => { if (!dep) return; const nx = dep.ox + e.clientX - dep.x, ny = dep.oy + e.clientY - dep.y; el.dataset.x = nx; el.dataset.y = ny; el.style.transform = `translate(${nx}px, ${ny}px)`; });
    el.addEventListener('pointerup', () => { dep = null; });
  }
  function ajouterObjet(o) {
    const el = document.createElement('div'); el.className = 'objet ' + o.type + (o.type === 'texte' ? ' s' + o.s : ''); el.dataset.type = o.type; el.dataset.s = o.s || 0;
    const v = document.createElement('span'); v.className = 'val'; v.textContent = o.val; el.appendChild(v);
    const z = $('calque').getBoundingClientRect(), x = z.width / 2 - (o.type === 'texte' ? 90 : 27), y = z.height * (o.type === 'texte' ? .52 : .4);
    el.style.transform = `translate(${x}px, ${y}px)`; el.dataset.x = x; el.dataset.y = y;
    $('calque').appendChild(el); selectionner(el); deplacable(el);
  }
  function deselectionner() { B.querySelectorAll('.objet').forEach((o) => { o.classList.remove('actif'); const s = o.querySelector('.suppr'); if (s) s.remove(); }); }
  function selectionner(el) { deselectionner(); el.classList.add('actif');
    const s = document.createElement('button'); s.className = 'suppr'; s.setAttribute('aria-label', 'Enlever'); s.textContent = '✕'; s.onclick = (e) => { e.stopPropagation(); el.remove(); }; el.appendChild(s); }
  let styleTxt = 3, occupe = false; // 08/12/2026 : un seul style de texte, simple (bande noire transparente)
  function brancherRetouche() {
    $('filtres').addEventListener('click', (e) => {
      if (e.target.closest('[data-flyer]')) { avecFlyer = !avecFlyer; $('ban').classList.toggle('sans-flyer', !avecFlyer); dessinerFiltres(); return; }
      const b = e.target.closest('[data-f]'); if (!b) return; filtre = b.dataset.f; dessinerFiltres();
    });
    $('o-filtre').onclick = () => { const o = $('filtres').hidden; fermerPanneaux(); $('filtres').hidden = !o; $('o-filtre').classList.toggle('on', o); };
    $('o-sticker').onclick = () => { const o = $('palette').hidden; fermerPanneaux(); $('palette').hidden = !o; $('o-sticker').classList.toggle('on', o); };
    $('o-texte').onclick = () => { const o = $('pal-texte').hidden; fermerPanneaux(); $('pal-texte').hidden = !o; $('o-texte').classList.toggle('on', o); if (o) $('txt-val').focus(); };
    $('pal-fermer').onclick = fermerPanneaux; $('txt-fermer').onclick = fermerPanneaux;
    $('grille').innerHTML = OBJETS.map((o) => `<button data-o="${o}" aria-label="Ajouter ${o}">${o}</button>`).join('');
    $('grille').addEventListener('click', (e) => { const b = e.target.closest('[data-o]'); if (!b) return; ajouterObjet({ type: 'emoji', val: b.dataset.o }); fermerPanneaux(); });
    $('styles-txt').addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; styleTxt = +b.dataset.s; $('styles-txt').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); });
    $('pal-texte').addEventListener('submit', (e) => { e.preventDefault(); const t = $('txt-val').value.trim(); if (!t) { $('txt-val').focus(); return; } $('txt-val').value = ''; $('txt-val').blur(); ajouterObjet({ type: 'texte', val: t, s: styleTxt }); fermerPanneaux(); });
    deplacable($('ban')); deplacable($('dj-pris'));
    $('toile').addEventListener('pointerdown', () => { deselectionner(); fermerPanneaux(); });
    $('r-video').addEventListener('ended', (e) => { e.target.currentTime = 0; e.target.play().catch(() => {}); });
    $('publier').onclick = publier; $('vinyle').onclick = publier;
    $('partager').onclick = () => garder(false);
    $('fin-garder').onclick = () => garder(true);
    $('fin-ok').onclick = fermer;
  }

  // ----- Plan de la story : ce qui est à l'écran, relevé à sa place dans la vidéo 720 × 1280
  const ICONES = { son: [['M4 10v4h3l4 3.5v-11L7 10z', 1], ['M15 9.2a3.8 3.8 0 0 1 0 5.6M17.6 6.6a7.5 7.5 0 0 1 0 10.8', 0]], bpm: [['M2.5 12h4l2-5 4 10 2.5-6 1.5 1h5', 0]],
    bg: [['M15.5 4.2a2 2 0 1 1-4 0a2 2 0 1 1 4 0', 1], ['M12.8 7.4 9.6 10.8l2.9 2.4-1.8 5.8M12.8 7.4l2.8 3.8 3.2-.9M12.4 13.2l3.6 1.9 1.4 4.3M9.6 10.8 6.2 9.2', 0]],
    amb: [['M12 2.5c.5 3-1.6 4.6-3 6.4-1.4 1.8-2.5 3.4-2.5 5.7a5.5 5.5 0 0 0 11 0c0-2.4-1.3-4.2-2.6-5.6.1 1.6-.5 2.7-1.5 3.2.3-3.3-.7-6.6-1.4-9.7z', 1]] };
  function arrondi(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function construirePlan() {
    deselectionner(); fermerPanneaux();
    const t = $('toile').getBoundingClientRect(), s = Math.max(t.width / 720, t.height / 1280), ox = t.left + (t.width - 720 * s) / 2, oy = t.top + (t.height - 1280 * s) / 2;
    const conv = (el) => { const r = el.getBoundingClientRect(); return { x: (r.left - ox) / s, y: (r.top - oy) / s, w: r.width / s, h: r.height / s }; };
    const ops = [];
    const texte = (el, align, lueur, dyn) => { const cs = getComputedStyle(el); let txt = el.textContent; if (cs.textTransform === 'uppercase') txt = txt.toUpperCase();
      ops.push({ k: 'texte', r: conv(el), txt, dyn, align, font: `${cs.fontWeight} ${parseFloat(cs.fontSize) / s}px ${cs.fontFamily}`, c: cs.color, lueur, ombre: 6 / s }); };
    if (!$('ban').hidden) { const b = $('ban');
      ops.push({ k: 'boite', r: conv(b), rad: 14 / s, fill: 'rgba(14,8,28,.75)', stroke: 'rgba(181,140,255,.85)', lw: 1.5 / s });
      if (avecFlyer && lieu.flyer) ops.push({ k: 'img', img: lieu.img, r: conv(b.querySelector('.mini')), rad: 9 / s });
      texte(b.querySelector('b'), 'left'); texte(b.querySelector('small'), 'left'); }
    if (!$('dj-pris').hidden) { const d = $('dj-pris'), av = d.querySelector('.av'), c = couleurDj(dj.nom);
      ops.push({ k: 'avatar', r: conv(av), rad: 14 / s, c1: c[0], c2: c[1], ring: '#3DFF9A', lw: 3 / s, img: dj.photo ? (dj.img || (dj.img = imgCors(dj.photo))) : null, ini: init(dj.nom), font: `800 ${18 / s}px "DM Sans", sans-serif` });
      texte(d.querySelector('b'), 'left', 'rgba(0,0,0,.85)'); texte(d.querySelector('small'), 'left', 'rgba(0,0,0,.85)'); }
    if (!$('logo-b').hidden) ops.push({ k: 'img', img: LOGO, r: conv($('logo-b')), rad: 0, lueur: 'rgba(123,77,255,.9)', contain: true });
    if (!$('commande').hidden) $('commande').querySelectorAll('.donnee').forEach((d) => { const k = getComputedStyle(d).getPropertyValue('--k').trim(), nom = ['son', 'bpm', 'bg', 'amb'].find((n) => d.classList.contains(n));
      ops.push({ k: 'rond', r: conv(d.querySelector('.ico')), fill: 'rgba(12,7,24,.6)', stroke: k, lw: 1.5 / s, lueur: k }); ops.push({ k: 'icone', nom, r: conv(d.querySelector('svg')), c: k });
      texte(d.querySelector('b'), 'center', k, nom === 'son' ? 'db' : null); texte(d.querySelector('small'), 'center'); });
    if (!$('commande').hidden) { const sp = $('declic').querySelector('span'); ops.push({ k: 'banger', r: conv(sp) }); texte(sp, 'center'); ops[ops.length - 1].txt = 'BANGER'; }
    if (!$('encart').hidden) { const e = $('encart');
      ops.push({ k: 'boite', r: conv(e), rad: 30 / s, fill: 'rgba(22,16,34,.82)', stroke: 'rgba(255,255,255,.14)', lw: 1.5 / s });
      ops.push({ k: 'vinyle', r: conv($('vinyle')) });
      const ct = $('vinyle').querySelector('.vy-centre'); if (dj && dj.nom) { const c = couleurDj(dj.nom), rc = conv(ct); ops.push({ k: 'avatar', r: rc, rad: rc.w / 2, c1: c[0], c2: c[1], ring: '#F5A623', lw: 2.5 / s, img: dj.photo ? (dj.img || (dj.img = imgCors(dj.photo))) : null, ini: init(dj.nom), font: `800 ${20 / s}px "DM Sans", sans-serif` }); }
      texte(e.querySelector('.e-marque'), 'left'); texte($('e-lieu'), 'left'); if ($('e-soiree').textContent) texte($('e-soiree'), 'left');
      const av = e.querySelector('.e-av'); if (av) { const c = couleurDj(dj.nom); ops.push({ k: 'avatar', r: conv(av), rad: 8 / s, c1: c[0], c2: c[1], ring: 'rgba(255,255,255,.35)', lw: 1.5 / s, img: dj.photo ? (dj.img || (dj.img = imgCors(dj.photo))) : null, ini: init(dj.nom), font: `800 ${14 / s}px "DM Sans", sans-serif` }); texte(e.querySelector('.e-dj b'), 'left'); }
      e.querySelectorAll('.e-p').forEach((p) => { const cs = getComputedStyle(p); ops.push({ k: 'pastille', r: conv(p), rad: parseFloat(cs.borderTopLeftRadius) / s, c: cs.getPropertyValue('--k').trim(), lw: 2 / s });
        const b = p.querySelector('b'), sm = p.querySelector('small'); texte(b, 'left', null, p.classList.contains('p-db') && b.textContent !== '--' ? 'db' : null); texte(sm, 'left'); }); } // dans la vidéo, le rond reste « BANGER »
    B.querySelectorAll('.objet').forEach((o) => { const cs = getComputedStyle(o), v = o.querySelector('.val'), r = conv(o);
      if (o.dataset.type === 'emoji') ops.push({ k: 'emoji', r, txt: v.textContent, fs: parseFloat(cs.fontSize) / s });
      else { ops.push({ k: 'bulle', r, rad: parseFloat(cs.borderTopLeftRadius) / s, st: +o.dataset.s, lw: 2 / s }); texte(v, 'left'); } });
    return ops;
  }
  const pret = (im) => im && im.complete && im.naturalWidth;
  function dessinerPlan(g, ops, t) {
    ops.forEach((o) => { const r = o.r; g.save();
      if (o.k === 'boite') { arrondi(g, r.x, r.y, r.w, r.h, o.rad); g.fillStyle = o.fill; g.fill(); g.lineWidth = o.lw; g.strokeStyle = o.stroke; g.stroke(); }
      else if (o.k === 'img') { const im = o.img; if (pret(im)) { if (o.lueur) { g.shadowColor = o.lueur; g.shadowBlur = 16; }
          if (o.contain) g.drawImage(im, r.x, r.y, r.w, r.h); else { arrondi(g, r.x, r.y, r.w, r.h, o.rad); g.clip(); const k = Math.max(r.w / im.naturalWidth, r.h / im.naturalHeight); g.drawImage(im, r.x + (r.w - im.naturalWidth * k) / 2, r.y + (r.h - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k); } } }
      else if (o.k === 'avatar') { const gr = g.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h); gr.addColorStop(0, o.c1); gr.addColorStop(1, o.c2); arrondi(g, r.x, r.y, r.w, r.h, o.rad); g.fillStyle = gr; g.fill();
        if (pret(o.img)) { g.save(); g.clip(); const im = o.img, k = Math.max(r.w / im.naturalWidth, r.h / im.naturalHeight); g.drawImage(im, r.x + (r.w - im.naturalWidth * k) / 2, r.y + (r.h - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k); g.restore(); }
        else { g.fillStyle = '#fff'; g.font = o.font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.ini, r.x + r.w / 2, r.y + r.h / 2); }
        arrondi(g, r.x, r.y, r.w, r.h, o.rad); g.lineWidth = o.lw; g.strokeStyle = o.ring; g.stroke(); }
      else if (o.k === 'rond') { g.beginPath(); g.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, 7); g.fillStyle = o.fill; g.shadowColor = o.lueur; g.shadowBlur = 14; g.fill(); g.shadowBlur = 0; g.lineWidth = o.lw; g.strokeStyle = o.stroke; g.stroke(); }
      else if (o.k === 'icone') { g.translate(r.x, r.y); g.scale(r.w / 24, r.h / 24); g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = o.c; g.strokeStyle = o.c; ICONES[o.nom].forEach(([d, plein]) => { const p = new Path2D(d); if (plein) g.fill(p); else g.stroke(p); }); }
      else if (o.k === 'banger') { const cx = r.x + r.w / 2, cy = r.y + r.h / 2, gr = g.createRadialGradient(cx - r.w * .15, cy - r.h * .2, 2, cx, cy, r.w / 2); gr.addColorStop(0, '#9CFFC9'); gr.addColorStop(.6, '#2EE07F'); gr.addColorStop(1, '#13a85a'); g.fillStyle = gr; g.shadowColor = 'rgba(61,255,154,.7)'; g.shadowBlur = 26; g.beginPath(); g.arc(cx, cy, r.w / 2, 0, 7); g.fill(); }
      else if (o.k === 'vinyle') { const cx = r.x + r.w / 2, cy = r.y + r.h / 2, R = r.w / 2;
        g.beginPath(); g.arc(cx, cy, R * .86, 0, 7); g.fillStyle = '#141418'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10; g.fill(); g.shadowBlur = 0;
        g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1; for (let k = .42; k < .84; k += .045) { g.beginPath(); g.arc(cx, cy, R * k, 0, 7); g.stroke(); }
        [['#5FC8D2', .97, -1.5, 1.95], ['#D9B45C', .92, -1.45, 1.2], ['#E38FA8', .88, -1.6, 3.4]].forEach(([c, k, a0, a1]) => { g.beginPath(); g.arc(cx, cy, R * k, a0, a1); g.strokeStyle = c; g.lineWidth = R * .035; g.lineCap = 'round'; g.stroke(); });
        const gr = g.createLinearGradient(cx, cy - R * .36, cx, cy + R * .36); gr.addColorStop(0, '#C9422A'); gr.addColorStop(1, '#F5A623'); g.beginPath(); g.arc(cx, cy, R * .36, 0, 7); g.fillStyle = gr; g.fill();
        g.beginPath(); g.arc(cx, cy, R * .055, 0, 7); g.fillStyle = '#0b0b0b'; g.fill(); }
      else if (o.k === 'pastille') { arrondi(g, r.x, r.y, r.w, r.h, o.rad); g.fillStyle = 'rgba(40,32,58,.85)'; g.fill(); g.lineWidth = o.lw; g.strokeStyle = o.c; g.stroke(); }
      else if (o.k === 'emoji') { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 12; g.shadowOffsetY = 6; g.font = `${o.fs}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textBaseline = 'middle'; g.fillText(o.txt, r.x, r.y + r.h / 2); }
      else if (o.k === 'bulle') { if (o.st === 1) { const gr = g.createLinearGradient(r.x, 0, r.x + r.w, 0); gr.addColorStop(0, '#7B4DFF'); gr.addColorStop(1, '#FF4FA3'); g.fillStyle = gr; } else g.fillStyle = o.st === 2 ? 'rgba(0,0,0,.6)' : o.st === 3 ? 'rgba(0,0,0,.55)' : '#fff';
        arrondi(g, r.x, r.y, r.w, r.h, o.rad); g.fill(); if (o.st === 2) { g.lineWidth = o.lw; g.strokeStyle = '#3DFF9A'; g.stroke(); } }
      else if (o.k === 'texte') { g.font = o.font; g.fillStyle = o.c; g.textBaseline = 'middle'; g.textAlign = o.align; if (o.lueur) { g.shadowColor = o.lueur; g.shadowBlur = o.ombre * 1.6; }
        const txt = o.dyn === 'db' ? String(dbA(t)) : o.txt; g.fillText(txt, o.align === 'center' ? r.x + r.w / 2 : r.x, r.y + r.h / 2, r.w + 4); }
      g.restore(); });
  }

  // ----- Fabrication de la vidéo finale (filtre + tout ce qui est posé + son)
  function rendre(ops) {
    const c = document.createElement('canvas'); c.width = 720; c.height = 1280; const g = c.getContext('2d');
    const v = document.createElement('video'); v.playsInline = true; v.src = urlBrut;
    const flot = c.captureStream(30); let ac = null;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); const so = ac.createMediaElementSource(v), de = ac.createMediaStreamDestination(); so.connect(de); de.stream.getAudioTracks().forEach((t) => flot.addTrack(t)); } catch (e) { ac = null; v.muted = true; }
    const lecture = v.play();
    return (async () => {
      await lecture;
      const type = typeVideo(), morceaux = [], rec = new MediaRecorder(flot, type ? { mimeType: type, videoBitsPerSecond: 5e6 } : undefined);
      rec.ondataavailable = (e) => e.data.size && morceaux.push(e.data); rec.start(250);
      await new Promise((fini) => { const limite = performance.now() + dureeClip + 4000;
        const tour = (now) => { const t = v.currentTime * 1000; fondVideo(g, v, now); appliquerFiltre(g, now); dessinerPlan(g, ops, t); $('prepa-b').style.width = Math.min(100, t / Math.max(1, dureeClip) * 100) + '%';
          if (v.ended || t >= dureeClip - 20 || now > limite) fini(); else requestAnimationFrame(tour); };
        requestAnimationFrame(tour); });
      v.pause(); await new Promise((ok) => { rec.onstop = ok; rec.stop(); }); if (ac) ac.close().catch(() => {});
      return morceaux.length ? new Blob(morceaux, { type: rec.mimeType || type || 'video/webm' }) : null;
    })();
  }
  let planPublie = null;
  async function finaliser(ops) {
    if (!brut) return null;
    ops = ops || construirePlan(); const sig = JSON.stringify([filtre, ops.map((o) => [o.k, o.r, o.txt, o.st])]);
    if (rendu && rendu.sig === sig) return rendu.blob;
    $('prepa-b').style.width = '0%'; $('prepa').hidden = false;
    let blob = null; try { blob = await rendre(ops); } catch (e) { blob = null; }
    $('prepa').hidden = true;
    if (!blob) { blob = brut; toast('Retouches non incrustées sur ce téléphone : vidéo d\'origine'); }
    rendu = { sig, blob }; return blob;
  }
  // Publier : le bang est validé (mêmes règles que le formulaire), la story finale est fabriquée puis rangée dans le Check-in du lieu (24 h)
  async function publier() {
    if (occupe || etat !== 'edit' || !API()) return;
    planPublie = construirePlan();
    const com = (B.querySelector('.objet.texte .val') || {}).textContent || '';
    const n = niveau(ambi), ok = API().valider({ pos: pos || {}, lieu: lieu.l, dj: dj && dj.nom ? dj.nom : '', note: n, temp: n <= 2 ? 0 : n === 3 ? 1 : 2, com: com.slice(0, 80) });
    if (!ok) return;
    $('r-video').pause(); etat = 'fini';
    let blob = null; if (brut) { occupe = true; blob = await finaliser(planPublie); occupe = false; }
    const meta = { id: 'st' + Date.now(), t: Date.now(), nom: lieu.nom, sous: lieu.sous, lat: +lieu.l.lat, lng: +lieu.l.lng, dj: dj && dj.nom ? dj.nom : '', djPhoto: dj && dj.photo ? dj.photo : '',
      bouge, note: n, db: mesure ? mesure.db : null, bpm: mesure ? mesure.bpm : null, par: 'toi', video: false };
    if (blob) { try { await ecrireClip(meta.id, blob); meta.video = true; } catch (e) { meta.video = false; } }
    const xs = lireMeta(); xs.push(meta); ecrireMeta(xs); purgerClips(xs.map((x) => x.id));
    if (API().rafraichir) API().rafraichir();
    $('fin-txt').textContent = `Ta Banger story est dans le Check-in du ${lieu.nom} pendant 24 h${dj && dj.nom ? ', avec ' + dj.nom + ' aux platines' : ''}. Pour l'instant, elle se voit sur ton téléphone ; bientôt, tous les Bangers la verront.`;
    $('fin-garder').hidden = !blob; $('fin').hidden = false;
  }
  async function garder(apresPublication) {
    if (occupe) return; if (!brut) { toast('Pas de vidéo : autorise la caméra pour filmer'); return; }
    const deja = !!rendu; occupe = true; const blob = await finaliser(apresPublication ? planPublie : null); occupe = false;
    const ext = /mp4/.test(blob.type) ? 'mp4' : 'webm', f = new File([blob], `banzic-${String(lieu.nom).replace(/\W+/g, '-').toLowerCase()}.${ext}`, { type: blob.type });
    try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Banzic', text: `Ambiance en direct au ${lieu.nom} sur Banzic` }); return; } }
    catch (e) { if (e.name === 'AbortError') return; if (e.name === 'NotAllowedError' && !deja) { toast('Vidéo prête : touche encore le bouton'); return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); toast('Vidéo enregistrée');
  }

  // ---------- Lecteur : les Banger stories d'un lieu, à faire défiler à l'horizontale
  let V = null, urlsV = [];
  const hm = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const distKm = (a, b) => { const R = 6371, dLa = (b[0] - a[0]) * Math.PI / 180, dLo = (b[1] - a[1]) * Math.PI / 180, x = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  function fermerVue() { if (!V) return; V.hidden = true; V.querySelectorAll('video').forEach((v) => v.pause()); urlsV.forEach((u) => URL.revokeObjectURL(u)); urlsV = []; document.documentElement.style.overflow = ''; }
  async function voir(o) {
    if (!V) {
      V = document.createElement('section'); V.id = 'bz-sv'; V.hidden = true; V.setAttribute('role', 'dialog'); V.setAttribute('aria-label', 'Banger stories');
      V.innerHTML = '<div class="sv-barres"></div><div class="sv-haut"><span class="sv-titre"><b></b><small></small></span><button type="button" class="sv-fiche">Fiche</button><button type="button" class="sv-x" aria-label="Fermer">✕</button></div><div class="sv-piste"></div>';
      document.body.appendChild(V);
      V.querySelector('.sv-x').onclick = fermerVue;
      V.querySelector('.sv-fiche').onclick = () => { const f = V.dataset.fiche; fermerVue(); if (API() && API().ouvrirFiche) API().ouvrirFiche(f); };
      const piste = V.querySelector('.sv-piste');
      piste.addEventListener('scroll', () => { const i = Math.round(piste.scrollLeft / Math.max(1, piste.clientWidth)); V.querySelectorAll('.sv-barres i').forEach((b, k) => b.classList.toggle('on', k <= i));
        V.querySelectorAll('.sv-clip').forEach((c, k) => { const v = c.querySelector('video'); if (v) { if (k === i) v.play().catch(() => {}); else v.pause(); } }); }, { passive: true });
      piste.addEventListener('click', (e) => {
        const a = e.target.closest('[data-sv-aime]'); if (a) { a.classList.toggle('aime'); a.setAttribute('aria-pressed', a.classList.contains('aime')); return; }
        const v = e.target.closest('.sv-clip') && e.target.closest('.sv-clip').querySelector('video'); if (v) { v.muted = !v.muted; toastVue(v.muted ? 'Son coupé' : 'Son activé'); }
      });
      document.addEventListener('keydown', (e) => { if (V && !V.hidden && e.key === 'Escape') fermerVue(); });
    }
    const xs = lireMeta().filter((x) => distKm([o.lat, o.lng], [x.lat, x.lng]) <= 0.15).sort((a, b) => a.t - b.t);
    V.dataset.fiche = o.fiche || ''; V.querySelector('.sv-fiche').hidden = !o.fiche;
    V.querySelector('.sv-titre b').textContent = o.titre || (xs[0] && xs[0].nom) || 'Banger stories';
    V.querySelector('.sv-titre small').textContent = xs.length + ' Banger stor' + (xs.length > 1 ? 'ies validées' : 'y validée') + ' · 24 h';
    V.querySelector('.sv-barres').innerHTML = xs.map((x, k) => `<i class="${k ? '' : 'on'}"></i>`).join('');
    const piste = V.querySelector('.sv-piste'); piste.innerHTML = ''; urlsV.forEach((u) => URL.revokeObjectURL(u)); urlsV = [];
    for (const x of xs) {
      const blob = x.video ? await lireClip(x.id) : null, url = blob ? URL.createObjectURL(blob) : ''; if (url) urlsV.push(url);
      const c = document.createElement('div'); c.className = 'sv-clip';
      c.innerHTML = (url ? `<video src="${url}" playsinline muted loop></video>` : `<div class="sv-faux"></div><div class="sv-infos">${x.dj ? `<b>${esc(x.dj)}</b><small>aux platines</small>` : ''}<span>${x.db != null ? x.db + ' dB · ' : ''}${x.bpm ? x.bpm + ' BPM · ' : ''}${x.bouge}% ça bouge · ${x.note}/5 ambiance</span></div>`)
        + `<div class="sv-auteur"><span class="av" style="--c1:#2A1748;--c2:#4a2a80">${esc(init(x.par || 'B'))}</span>@${esc(x.par || 'banger')}<small>${hm(x.t)}</small></div>`
        + `<button type="button" class="sv-aime" data-sv-aime="1" aria-pressed="false" aria-label="J'aime"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.5 8 3.6 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.6 0 5.7 3.5 4.5 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button>`;
      piste.appendChild(c);
    }
    if (!xs.length) piste.innerHTML = '<div class="sv-clip"><div class="sv-faux"></div><div class="sv-infos"><b>Plus de story ici</b><small>Elles s\'effacent au bout de 24 h</small></div></div>';
    V.hidden = false; document.documentElement.style.overflow = 'hidden'; piste.scrollLeft = 0;
    const v0 = piste.querySelector('video'); if (v0) v0.play().catch(() => {});
  }
  let tV = 0; function toastVue(t) { const d = document.createElement('div'); d.className = 'sv-toast'; d.textContent = t; V.appendChild(d); clearTimeout(tV); tV = setTimeout(() => d.remove(), 1400); }

  window.BzStory = { ouvrir, fermer, voir };
})();
