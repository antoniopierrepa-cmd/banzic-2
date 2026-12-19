(function () {
  'use strict';

  const D = window.DEMO;
  const fichierRadarLocal = document.currentScript?.dataset.radarSrc;
  function chargerRessource(url, style = false) {
    return new Promise((resolve, reject) => {
      const node = document.createElement(style ? 'link' : 'script');
      if (style) { node.rel = 'stylesheet'; node.href = url; }
      else node.src = url;
      node.onload = resolve;
      node.onerror = () => { node.remove(); reject(new Error(url)); };
      document.head.appendChild(node);
    });
  }

  // Heure réelle (le programme de démo du jeudi est rejoué à l'heure du jour).
  // Pour une démo à une heure précise : index.html?heure=01:40
  function heureReelle() {
    let h, m;
    const forcee = new URLSearchParams(location.search).get('heure');
    if (forcee && /^\d{1,2}:\d{2}$/.test(forcee)) [h, m] = forcee.split(':').map(Number);
    else { const d = new Date(); h = d.getHours(); m = d.getMinutes(); }
    return (h < 12 ? h + 24 : h) * 60 + m;
  }
  const $ = (s) => document.querySelector(s);

  // ---------- Temps : minutes depuis le jeudi 00:00. Avant midi = après minuit (même nuit).
  const toMin = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return (h < 12 ? h + 24 : h) * 60 + m;
  };
  const fmt = (min) => {
    const m = ((min % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  };
  const dans = (min) => {
    if (min < 60) return min + ' min';
    const h = Math.floor(min / 60), r = min % 60;
    return h + ' h' + (r ? ' ' + String(r).padStart(2, '0') : '');
  };

  // ---------- Stockage local (favoris, confirmations)
  const LANCEMENT_GRATUIT = true; // 07/12/2026 : pas d'argent ni de niveaux Banger affichés pour l'instant (on crée d'abord la communauté)
  // 07/12/2026 : slogans éphémères sous le logo de l'accueil (fondu qui remonte, une phrase après l'autre)
  const SLOGANS = ['La France qui bouge, détectée en temps réel.', 'Un banger ? Un truc qui déchire.', 'Un banger : une bombe, un carton.', 'Electro, house, rap : on scrute pour toi.', 'Chaque nuit, chaque ville, chaque flyer.', 'Ton radar nocturne sur toute la France.', 'Zéro soirée ratée.',
    'Toutes les soirées de France, au même endroit.', 'Le son de ce soir, repéré avant tout le monde.', 'Du club au warehouse, rien ne nous échappe.', 'Ta prochaine nuit commence ici.', '101 départements, une seule appli.'];
  let sloganI = 0;
  // Place les slogans juste sous « MUSIC • DJ • EVENTS • WORLDWIDE », quelle que soit la façon dont la photo est recadrée (iPhone : plein écran)
  const placerSlogans = () => {
    const box = document.querySelector('#accueil .acc-slogans'), img = box && box.parentElement.querySelector('img'); if (!img || !img.clientHeight) return;
    const W = img.clientWidth, H = img.clientHeight, nw = img.naturalWidth || 1086, nh = img.naturalHeight || 1448, fit = getComputedStyle(img).objectFit;
    const k = fit === 'cover' ? Math.max(W / nw, H / nh) : fit === 'contain' ? Math.min(W / nw, H / nh) : W / nw;
    const hImg = nh * k, haut = img.offsetTop + (H - hImg) / 2;
    box.style.top = Math.round(haut + hImg * 0.302) + 'px';
  };
  window.addEventListener('resize', placerSlogans);
  setInterval(placerSlogans, 1000);
  setInterval(() => {
    const box = document.querySelector('#accueil .acc-slogans'); if (!box || document.hidden) return;
    sloganI = (sloganI + 1) % SLOGANS.length;
    const ancien = box.querySelector('.as-txt'); if (ancien) { ancien.classList.add('sort'); setTimeout(() => ancien.remove(), 650); }
    const n = document.createElement('span'); n.className = 'as-txt'; n.textContent = SLOGANS[sloganI]; box.appendChild(n);
  }, 3400);
  const store = {
    get(k, d) { try { const v = localStorage.getItem('setly.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('setly.' + k, JSON.stringify(v)); } catch (e) { /* mode privé */ } }
  };

  // ---------- Langue de l'interface (i18n.js). Une clé absente retombe sur le français.
  const LANGUES = window.LANGUES || [{ id: 'fr', nom: 'Français' }];
  const I18N = window.I18N || { fr: {} };
  const langueDetectee = () => { const n = (navigator.language || 'fr').slice(0, 2); return I18N[n] ? n : 'fr'; };
  let LANG = store.get('langue', null) || (store.get('profil', null) || {}).langue || langueDetectee();
  if (!I18N[LANG]) LANG = 'fr';
  const T = (k, v) => {
    let s = (I18N[LANG] && I18N[LANG][k]) || I18N.fr[k] || k;
    if (v) Object.keys(v).forEach((x) => { s = s.replace('{' + x + '}', v[x]); });
    return s;
  };
  const MOIS_EL = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
  const moisNom = (k) => { if (LANG === 'el') return MOIS_EL[k]; try { return new Intl.DateTimeFormat(LANG, { month: 'long' }).format(new Date(2026, k, 15)); } catch (e) { return ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][k]; } };
  const Maj = (x) => x.charAt(0).toUpperCase() + x.slice(1);

  // ---------- Données préparées
  const lieux = {};
  D.lieux.forEach((l) => { lieux[l.id] = l; });
  const soirees = {};
  D.soirees.forEach((s) => { soirees[s.lieu] = { ...s, d: toMin(s.debut), f: toMin(s.fin) }; });
  const passages = D.passages.map((p, i) => ({ ...p, id: i, d: toMin(p.debut), f: toMin(p.fin), c: p.constate ? toMin(p.constate) : null }));
  const passageParId = (id) => passages.find((p) => p.id === id);

  // Photos des lieux (CDN Ibiza Spotlight pour la démo). En cas d'échec, un dégradé prend le relais.
  const photoUrl = (l, style) => l && l.photo ? D.photoBase + (style || 'auto_1500_width') + '/public/' + l.photo : '';
  // Ordre d'essai : ta photo locale (dossier photos/, nommée d'après l'identifiant du lieu, ex. pacha.jpg),
  // puis la photo en ligne, puis un dégradé.
  window.photoSuivante = (img) => {
    const essais = JSON.parse(img.dataset.essais || '[]');
    const suiv = essais.shift();
    if (suiv) { img.dataset.essais = JSON.stringify(essais); img.src = suiv; return; }
    const v = document.createElement('span'); v.className = img.className + ' photo-vide'; img.replaceWith(v);
  };
  const photo = (l, cls, style) => {
    if (!l) return `<span class="${cls} photo-vide"></span>`;
    const essais = [];
    if (window.PHOTOS_LIEUX && window.PHOTOS_LIEUX[l.id]) essais.push(window.PHOTOS_LIEUX[l.id].f);
    essais.push(artLieu(l)); // sinon une illustration du lieu
    return `<img class="${cls}" src="photos/${l.id}.jpg" alt="${esc(l.nom)}" loading="lazy" data-essais='${JSON.stringify(essais)}' onerror="photoSuivante(this)">`;
  };

  // Cartes visuelles communes à toutes les pages (même style que l'accueil) : couleur, badge, gros nom, infos dessous
  const vCarte = ({ tag = 'button', attr = '', c = '#3D8BFF', img = '', badge = '', type = '', nom = '', lieu = '', bas = [], extra = '' }) =>
    `<${tag} class="dc-carte vc" ${attr} style="--mc:${c}"><span class="dc-art"${img ? ` style="--photo:url('${esc(urlSure(img))}')"` : ''}>${badge ? `<span class="dc-badge">${badge}</span>` : ''}${extra}
      ${type ? `<span class="dc-type">${type}</span>` : ''}<b class="dc-nom">${nom}</b>${lieu ? `<span class="dc-lieu">${lieu}</span>` : ''}</span>
      ${bas.filter(Boolean).length ? `<span class="dc-bas">${bas.filter(Boolean).map((b) => `<small>${b}</small>`).join('')}</span>` : ''}</${tag}>`;
  const rangCartes = (cartes) => cartes.length ? `<div class="acc-rang dc-rang">${cartes.join('')}</div>` : '';
  // Illustration originale d'un lieu sans photo : dessinée selon son type (club, plage, bar, rooftop), couleurs tirées de son nom
  function artLieu(l) {
    const nom = (l && l.nom) || 'Lieu'; let g = 7; for (const ch of nom) g = (g * 31 + ch.charCodeAt(0)) >>> 0;
    const r = () => { g = (g * 1103515245 + 12345) >>> 0; return g / 4294967296; };
    const h1 = Math.floor(r() * 360), h2 = (h1 + 140 + Math.floor(r() * 80)) % 360;
    const typ = /plage|beach/i.test((l && (l.type + ' ' + (l.style || ''))) || '') ? 'plage' : /rooftop/i.test(l && l.type || '') ? 'rooftop' : /bar|resto|restaurant|lounge/i.test((l && (l.type + ' ' + (l.style || ''))) || '') ? 'bar' : 'club';
    const ini = nom.replace(/[^A-Za-zÀ-ÿ0-9 ]/g, '').split(/\s+/).filter((w) => w && !/^(le|la|les|l|the|club|de|du)$/i.test(w)).map((w) => w[0]).join('').slice(0, 3).toUpperCase() || nom[0];
    let foule = ''; for (let i = 0; i < 26; i++) { const x = i * 19 + r() * 8, rr = 9 + r() * 6; foule += `<circle cx='${x.toFixed(0)}' cy='${(318 - r() * 10).toFixed(0)}' r='${rr.toFixed(0)}' fill='#05040A'/><rect x='${(x - rr).toFixed(0)}' y='${(316 - r() * 8).toFixed(0)}' width='${(rr * 2).toFixed(0)}' height='30' rx='8' fill='#05040A'/>`; }
    let svg;
    if (typ === 'plage') {
      svg = `<defs><linearGradient id='c' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='hsl(${h1},70%,55%)'/><stop offset='.55' stop-color='hsl(28,95%,62%)'/><stop offset='.56' stop-color='hsl(195,70%,38%)'/><stop offset='1' stop-color='hsl(200,75%,22%)'/></linearGradient></defs>
        <rect width='480' height='320' fill='url(#c)'/><circle cx='${(150 + r() * 180).toFixed(0)}' cy='170' r='46' fill='hsl(45,100%,72%)' opacity='.95'/>
        <rect y='176' width='480' height='3' fill='hsl(40,100%,80%)' opacity='.6'/><rect y='196' width='480' height='2' fill='hsl(40,100%,80%)' opacity='.35'/>
        <path d='M0 270 Q120 248 240 262 T480 255 L480 320 L0 320Z' fill='hsl(38,60%,72%)'/>
        <path d='M70 270 C72 220 66 170 84 120' stroke='#1A0F0A' stroke-width='9' fill='none'/><path d='M84 120 q-50 -10 -78 22 M84 120 q-20 -40 -66 -38 M84 120 q30 -40 76 -30 M84 120 q50 0 70 34 M84 120 q-6 -46 10 -66' stroke='#1A0F0A' stroke-width='10' fill='none' stroke-linecap='round'/>
        <path d='M330 268 L330 210' stroke='#2A1A12' stroke-width='4'/><path d='M282 214 Q330 176 378 214Z' fill='hsl(${h2},80%,55%)'/>`;
    } else if (typ === 'rooftop') {
      let tours = ''; let x = 0; while (x < 480) { const w = 26 + r() * 40, hh = 60 + r() * 120; tours += `<rect x='${x.toFixed(0)}' y='${(300 - hh).toFixed(0)}' width='${w.toFixed(0)}' height='${hh.toFixed(0)}' fill='hsl(${h1},30%,${(10 + r() * 8).toFixed(0)}%)'/>`; x += w + 2; }
      svg = `<defs><linearGradient id='c' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='hsl(${h1},60%,22%)'/><stop offset='1' stop-color='hsl(${h2},80%,55%)'/></linearGradient></defs><rect width='480' height='320' fill='url(#c)'/>${tours}<rect y='290' width='480' height='30' fill='#0A0712'/>${foule}`;
    } else if (typ === 'bar') {
      svg = `<defs><filter id='n'><feGaussianBlur stdDeviation='5'/></filter></defs><rect width='480' height='320' fill='hsl(${h1},35%,9%)'/>
        <text x='240' y='160' text-anchor='middle' font-family='Arial Black,Arial' font-weight='900' font-size='92' fill='hsl(${h1},100%,62%)' filter='url(#n)'>${ini}</text>
        <text x='240' y='160' text-anchor='middle' font-family='Arial Black,Arial' font-weight='900' font-size='92' fill='none' stroke='hsl(${h1},100%,85%)' stroke-width='3'>${ini}</text>
        <rect y='230' width='480' height='90' fill='hsl(${h2},40%,16%)'/><rect y='226' width='480' height='8' fill='hsl(${h2},70%,45%)'/>${foule}`;
    } else {
      let lasers = ''; for (let i = 0; i < 7; i++) { const x = 40 + r() * 400, hh = i % 2 ? h1 : h2; lasers += `<path d='M240 30 L${(x - 14).toFixed(0)} 330 L${(x + 14).toFixed(0)} 330Z' fill='hsl(${hh},100%,60%)' opacity='.28'/>`; }
      svg = `<defs><radialGradient id='c' cx='50%' cy='0%' r='90%'><stop offset='0' stop-color='hsl(${h1},70%,30%)'/><stop offset='1' stop-color='#07050E'/></radialGradient></defs><rect width='480' height='320' fill='url(#c)'/>${lasers}
        <circle cx='240' cy='42' r='24' fill='hsl(${h2},30%,80%)'/><path d='M216 42 H264 M240 18 V66 M222 28 H258 M222 56 H258' stroke='hsl(${h2},20%,55%)' stroke-width='2'/>${foule}`;
    }
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 480 320'>${svg}</svg>`).replace(/'/g, '%27');
  }
  const creditLieu = (l) => { const p = window.PHOTOS_LIEUX && l && window.PHOTOS_LIEUX[l.id];
    return `<span class="hero-credit">${p ? (p.libre ? `Photo : ${esc(p.auteur || 'Wikimedia Commons')} · ${esc(p.licence)} · Wikimedia Commons` : `Photo : ${esc(p.auteur)} (prototype)`) : 'Illustration'}</span>`; };
  const imgLieu = (l) => !l ? '' : (window.PHOTOS_LIEUX && window.PHOTOS_LIEUX[l.id]) ? window.PHOTOS_LIEUX[l.id].f : artLieu(l);
  const COUL_TYPE_LIEU = { club: '#FF8A3D', plage: '#3DD6C6' };

  // Signalements : un utilisateur signale le DJ qui joue dans un lieu. Le passage est créé tout de suite,
  // visible pour lui (en attente), et diffusé quand 2 autres personnes sur place l'ont confirmé.
  const SIGNALEMENTS = (function () { try { return JSON.parse(localStorage.getItem('setly.signalements')) || []; } catch (e) { return []; } })();
  function ajouterPassageSignale(sg) {
    passages.push({ id: sg.id, lieu: sg.lieu, salle: 'Signalé par les Bangers', dj: sg.dj, d: sg.t, f: sg.t + 120,
      debut: fmtMin(sg.t), fin: fmtMin(sg.t + 120), c: null, confirmations: 0, communaute: true });
  }
  function fmtMin(min) { const m = ((min % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  SIGNALEMENTS.forEach(ajouterPassageSignale);

  const state = {
    t: heureReelle(),
    tab: 'live',
    filtre: 'tout',
    q: '',
    favs: store.get('favs', []), // un nouveau compte ne suit encore personne
    autres: store.get('autres', {}),
    mesAvis: store.get('mesAvis', {}),
    autresAvis: store.get('autresAvis', {}),
    signaler: false,
    vueCarte: 'carte',
    voted: store.get('voted', {}),
    lieuOuvert: null
  };

  // Validation façon Waze : la confirmation d'un utilisateur est enregistrée tout de suite et visible
  // pour lui, mais elle n'est diffusée aux autres qu'une fois que 2 autres personnes ont confirmé.
  const SEUIL_AUTRES = 2;
  const autresConf = (p) => (p.confirmations || 0) + (state.autres[p.id] || 0);
  const monVote = (p) => !!state.voted[p.id];
  const monVoteValide = (p) => monVote(p) && autresConf(p) >= SEUIL_AUTRES;
  const confirmations = (p) => autresConf(p) + (monVoteValide(p) ? 1 : 0);

  // Avis sur un set : « À ne pas rater », « Sympa », « Bof ». Le résumé n'est public qu'à partir de 3 avis,
  // et l'avis d'un utilisateur compte dans le public dès que 2 autres personnes ont donné le leur.
  const AVIS = [['top', 'À ne pas rater'], ['bien', 'Sympa'], ['bof', 'Bof']];
  const SEUIL_AVIS = 3;
  function resumeAvis(p) {
    const base = { top: 0, bien: 0, bof: 0, ...(p.avis || {}), ...(state.autresAvis[p.id] || {}) };
    const autresTotal = base.top + base.bien + base.bof;
    const mien = state.mesAvis[p.id];
    const mienCompte = mien && autresTotal >= 2;
    if (mienCompte) base[mien] += 1;
    const total = base.top + base.bien + base.bof;
    let verdict = null;
    if (total >= SEUIL_AVIS) {
      const top = base.top / total, bof = base.bof / total;
      verdict = top >= 0.6 ? (p.tete ? { code: 'feu', txt: 'Le public adore' } : { code: 'pepite', txt: 'Pépite à suivre' })
        : bof >= 0.5 ? { code: 'mitige', txt: 'Avis mitigés' } : { code: 'bien', txt: 'Bien noté' };
    }
    return { ...base, total, mien, mienCompte, verdict };
  }
  const badgeAvis = (p) => { const r = resumeAvis(p); return r.verdict ? `<span class="badge avis-${r.verdict.code}">${r.verdict.txt} · ${r.total} avis</span>` : ''; };
  const estConfirme = (p) => confirmations(p) >= 3;
  const debutReel = (p) => p.c ?? p.d;

  function statutLieu(id, t) {
    const s = soirees[id];
    if (!s) return { code: 'ferme', label: 'Fermé ce soir' };
    if (t >= s.d && t < s.f) return { code: 'live', label: 'Live' };
    if (t < s.d) return s.d - t <= 120 ? { code: 'bientot', label: 'Dans ' + dans(s.d - t) } : { code: 'plustard', label: 'Dès ' + s.debut };
    return { code: 'fini', label: 'Terminé' };
  }
  const passagesDe = (id) => passages.filter((p) => p.lieu === id);
  const enCours = (id, t) => passagesDe(id).filter((p) => t >= p.d && t < p.f);
  const suivant = (p) => passagesDe(p.lieu).filter((x) => x.salle === p.salle && x.d >= p.f).sort((a, b) => a.d - b.d)[0];

  // ---------- Petits gabarits
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Sécurité (07/12/2026) : tout ce qui vient de la base partagée est nettoyé avant d'être affiché.
  // Une adresse (photo, flyer, lien) n'est gardée que si c'est une vraie image ou un lien http(s) ; le texte perd < > " `.
  const urlSure = (u) => {
    const s = String(u == null ? '' : u).trim(); if (!s) return '';
    if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(s)) return s;
    if (/^data:image\/svg\+xml;(charset=utf-8|utf8),[^"'<>\s`\\]*$/i.test(s)) return s; // visuels dessinés par l'appli elle-même
    if (/^https?:\/\//i.test(s)) { try { const x = new URL(s); return /^https?:$/.test(x.protocol) ? x.href.replace(/['"()<>\s\\`]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')) : ''; } catch (e) { return ''; } }
    return /^(?!\/\/)[\w\-./%]+$/.test(s) && !/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : '';
  };
  const CLES_URL = /^(photo|dj_photo|flyer|url|source_url|logo|img|image|site|youtube|gmaps|lien|page)$/i;
  const nettoyerBase = (v, cle, parent) => {
    if (typeof v === 'string') {
      if (cle !== 'titre' && (CLES_URL.test(cle || '') || parent === 'liens' || parent === 'liens_live')) return urlSure(v);
      return v.replace(/[<>"`]/g, '');
    }
    if (Array.isArray(v)) return v.map((x) => nettoyerBase(x, cle, parent));
    if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach((k) => { o[k] = nettoyerBase(v[k], k, cle); }); return o; }
    return v;
  };
  window.BANZIC_NETTOYER = nettoyerBase;
  const heartSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
  // Tout nom de DJ est un lien vers sa fiche (les B2B et les listes « A, B » sont découpés)
  const lienDj1 = (nom) => `<span class="lien-dj-txt" role="link" tabindex="0" data-dj-lien="${esc(nom)}">${esc(nom)}</span>`;
  const lienDjs = (txt) => !txt ? '' : String(txt).split(/(,\s*|\s+(?:B2B|b2b|feat\.)\s+)/).map((part, i) => i % 2 ? esc(part) : (part.trim() ? lienDj1(part.trim()) : '')).join('');
  const heart = (dj) => `<button class="heart ${state.favs.includes(dj) ? 'on' : ''}" data-fav="${esc(dj)}" aria-label="${state.favs.includes(dj) ? 'Retirer' : 'Ajouter'} ${esc(dj)} de mes DJ" aria-pressed="${state.favs.includes(dj)}">${heartSvg}</button>`;
  const fiab = (p) => p.inconnu ? '' : (estConfirme(p)
    ? `<span class="badge b-ok">Confirmé · ${confirmations(p)}</span>`
    : `<span class="badge b-est">Estimé</span>`) +
    (monVote(p) && !monVoteValide(p) ? ` <span class="badge b-attente">${p.communaute ? 'Ton signalement' : 'Ta confirmation'} · en attente</span>` : '');
  const horaire = (p) => {
    let s = `${p.debut} – ${p.fin}`;
    if (p.c != null && p.c !== p.d) s = `Annoncé ${p.debut} · réel ${fmt(p.c)}`;
    return s;
  };

  // ---------- Écran En direct
  const FILTRES = [['tout', 'Tout'], ['club', 'Clubs'], ['plage', 'Plage'], ['favs', 'Mes DJ']];

  function renderChips() {
    $('#chips').innerHTML = FILTRES.map(([k, l]) => `<button class="chip ${state.filtre === k ? 'on' : ''}" data-filtre="${k}" aria-pressed="${state.filtre === k}">${l}</button>`).join('');
  }

  function carteSet(p) {
    const l = lieux[p.lieu];
    const n = suivant(p);
    const pct = Math.max(0, Math.min(100, Math.round((state.t - p.d) / (p.f - p.d) * 100)));
    return `<div class="card ${l.type}" role="button" tabindex="0" data-lieu="${l.id}">
      <div class="card-head"><span class="ch-g">${photo(l, 'thumb', 'generic_small_square_thumb')}<span><span class="venue">${esc(l.nom)}</span> · ${esc(p.salle)}</span></span><span class="badge b-live">LIVE</span></div>
      <div class="dj-row">
        <div class="dj ${p.inconnu ? 'unknown' : ''}">${p.inconnu ? esc(p.dj) : lienDjs(p.dj)}${p.note ? ' <span class="note">' + esc(p.note) + '</span>' : ''}</div>
        ${p.inconnu ? '' : heart(p.dj)}
      </div>
      <div class="slot">${p.communaute ? 'Signalé par les Bangers à ' + p.debut : horaire(p)} ${fiab(p)} ${l.experience === 'show' ? '<span class="badge b-show">Show</span>' : ''} ${badgeAvis(p)}</div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      ${n ? `<div class="next">Ensuite : <b>${n.inconnu ? esc(n.dj) : lienDjs(n.dj)}</b> à ${n.debut}</div>` : `<div class="next">Jusqu'à la fermeture · ${soirees[p.lieu].fin}</div>`}
    </div>`;
  }

  function matchQ(p) {
    if (!state.q) return true;
    const q = state.q.toLowerCase();
    return p.dj.toLowerCase().includes(q) || lieux[p.lieu].nom.toLowerCase().includes(q);
  }
  function matchFiltre(p) {
    if (state.filtre === 'club' || state.filtre === 'plage') return lieux[p.lieu].type === state.filtre;
    if (state.filtre === 'favs') return state.favs.includes(p.dj);
    return true;
  }

  // Pépites : warm-ups (pas têtes d'affiche) que le public adore, en ce moment ou plus tôt ce soir
  function pepitesDuSoir() {
    const t = state.t;
    return passages.filter((p) => !p.inconnu && !p.tete && resumeAvis(p).verdict && resumeAvis(p).verdict.code === 'pepite' && t >= p.d && t < p.f + 180)
      .map((p) => ({ p, now: t < p.f, r: resumeAvis(p) }))
      .sort((a, b) => (b.now ? 1 : 0) - (a.now ? 1 : 0) || b.r.top - a.r.top);
  }
  function blocPepites() {
    if (state.q || state.filtre === 'favs') return '';
    const toutes = pepitesDuSoir();
    if (!toutes.length) return '';
    const ps = toutes.slice(0, 3);
    return `<div class="section-title">Pépites de ce soir <small>warm-ups adorés du public</small></div><div class="pepites">` +
      ps.map(({ p, now, r }) => `<button class="pepite" data-lieu="${p.lieu}">
        <span class="pep-ico" aria-hidden="true">★</span>
        <span class="pep-txt"><b>${lienDjs(p.dj)}</b><small>${esc(lieux[p.lieu].nom)} · ${now ? 'en ce moment, jusqu\'à ' + p.fin : 'a cartonné plus tôt (' + p.debut + ')'}</small>
        <small>${r.top} sur ${r.total} disent « à ne pas rater »</small></span>
        <span class="badge ${now ? 'b-live' : 'b-off'}">${now ? 'LIVE' : 'Terminé'}</span></button>`).join('') + (toutes.length > 3 ? `<p class="avis-detail">et ${toutes.length - 3} autre${toutes.length > 4 ? 's' : ''} plus tôt ce soir</p>` : '') + '</div>';
  }
  let pepitesAnnoncees = {};
  try { pepitesAnnoncees = JSON.parse(sessionStorage.getItem('setly.pepites')) || {}; } catch (e) { /* */ }
  function alertePepite() {
    const reglage = state.profil ? state.profil.alertePepites !== false : true;
    if (!reglage) return;
    const live = pepitesDuSoir().find((x) => x.now && !pepitesAnnoncees[x.p.id]);
    if (!live) return;
    pepitesAnnoncees[live.p.id] = true;
    try { sessionStorage.setItem('setly.pepites', JSON.stringify(pepitesAnnoncees)); } catch (e) { /* */ }
    setTimeout(() => state.dest === 'ibiza' && toast(`Pépite en ce moment : ${live.p.dj} à ${lieux[live.p.lieu].nom}, ${live.r.top} avis « à ne pas rater »`), 1200);
  }

  function renderLive() {
    const acc = $('#accueil'), voirAcc = state.vueAcc === 'accueil' && estInscrit();
    if (acc) acc.hidden = !voirAcc;
    majChipsAcc();
    if (voirAcc) { $('#chips').hidden = true; $('#live-note').hidden = true; $('#live-list').innerHTML = ''; renderAccueil(); return; }
    if (!estInscrit()) { $('#chips').hidden = true; $('#live-note').hidden = true; $('#live-list').innerHTML = portail('live'); return; }
    const ibiza = state.dest === 'ibiza';
    setTimeout(() => { const l = $('#live-list'); if (l && !l.querySelector('.dest-retour') && state.vueAcc !== 'accueil') l.insertAdjacentHTML('afterbegin', '<button type="button" class="mt-retour dest-retour" data-dest-retour="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Accueil</button>'); }, 0);
    $('#chips').hidden = !ibiza; $('#live-note').hidden = true; // petit texte « Démo : … » retiré (01/12/2026)
    if (!ibiza) { renderDestLive(); return; }
    actualiserRadarSaison('ibiza');
    const t = state.t;
    const now = passages.filter((p) => t >= p.d && t < p.f && matchQ(p) && matchFiltre(p))
      .sort((a, b) => (b.tete ? 1 : 0) - (a.tete ? 1 : 0) || (a.inconnu ? 1 : 0) - (b.inconnu ? 1 : 0) || lieux[a.lieu].nom.localeCompare(lieux[b.lieu].nom));
    const soon = passages.filter((p) => p.d > t && p.d - t <= 90 && !p.inconnu && matchQ(p) && matchFiltre(p)).sort((a, b) => a.d - b.d);
    const autres = D.lieux.filter((l) => ['fini', 'ferme', 'plustard'].includes(statutLieu(l.id, t).code))
      .filter((l) => !state.q || l.nom.toLowerCase().includes(state.q.toLowerCase()))
      .filter((l) => state.filtre === 'tout' || l.type === state.filtre);

    let h = '';
    const pr = state.profil;
    { const di = DEST.ibiza, ni = di.mois[MOIS_NOW];
      h += `<div class="dest-banniere" style="background-image:url('ibiza-saison.webp');background-position:center"></div><div class="dest-tete"><div><h2>${esc(di.nom)}</h2><small>${esc(di.pays)} · ${T('saison')} : ${esc(di.saison)}</small></div>${pastilleMois(ni)}</div>`
        + filDest(); }
    h += blocLogosIbiza();
    h += blocDecls();
    h += blocPepites();
    h += blocSpots();
    h += `<div class="section-title">En ce moment <small>${now.length} set${now.length > 1 ? 's' : ''}</small></div>`;
    h += now.length ? rangCartes(now.map((p) => { const l = lieux[p.lieu], n = suivant(p), pct = Math.max(0, Math.min(100, Math.round((t - p.d) / (p.f - p.d) * 100)));
      return vCarte({ tag: 'div', attr: `role="button" tabindex="0" data-lieu="${l.id}"`, c: COUL_TYPE_LIEU[l.type] || '#FF8A3D', img: imgLieu(l), badge: '<i></i>Live',
        extra: p.inconnu ? '' : heart(p.dj), type: esc(l.nom), nom: esc(p.dj), lieu: esc(p.salle) + `<span class="vc-barre"><i style="width:${pct}%"></i></span>`,
        bas: [p.communaute ? 'Signalé à ' + p.debut : `${p.debut} → ${p.fin}`, n ? 'Ensuite : ' + esc(n.dj) : 'Jusqu\'à la fermeture'] }); })) : `<div class="empty">Aucun set en ce moment${state.filtre !== 'tout' || state.q ? ' pour ce filtre' : ''}.<br>Les soirées reprennent en fin d'après-midi : regarde ce qui arrive juste en dessous.</div>`;

    if (soon.length) {
      h += `<div class="section-title">Bientôt <small>dans l'heure et demie</small></div>`;
      h += rangCartes(soon.map((p) => vCarte({ attr: `data-lieu="${p.lieu}"`, c: '#F2B53A', img: imgLieu(lieux[p.lieu]), badge: 'Dans ' + dans(p.d - t),
        type: esc(lieux[p.lieu].nom), nom: esc(p.dj), lieu: esc(p.salle), bas: ['Début ' + p.debut] })));
    }
    if (autres.length && state.filtre !== 'favs') {
      h += `<div class="section-title">Pas en live <small>${autres.length} lieux</small></div>`;
      h += rangCartes(autres.map((l) => { const s = statutLieu(l.id, t);
        return vCarte({ attr: `data-lieu="${l.id}"`, c: '#5A6378', img: imgLieu(l), badge: s.label, type: l.type === 'plage' ? 'Plage' : 'Club', nom: esc(l.nom), lieu: esc(l.zone) }); }));
    }
    $('#live-list').innerHTML = h;
    alertePepite();
  }

  // ---------- Écran Mes DJ
  function prochainSetDe(dj) {
    const sets = passages.filter((p) => p.dj === dj && p.f > state.t).sort((a, b) => a.d - b.d);
    return sets[0];
  }

  // Page commune : deux collections distinctes, alimentées par les actions existantes.
  function soireesGardees() {
    const ids = new Set(mesSoirees());
    return soireesAvecKm().concat(window.BANZIC_FLYER_SAMPLES || []).filter(x => ids.has(x.id));
  }
  function renderFavs() {
    const soirees = state.favPanel === 'soirees', gs = soireesGardees();
    const tabs = $('#fav-hub-tabs');
    tabs.innerHTML = [['dj', '♥', 'Mes DJ', state.favs.length], ['soirees', '◎', 'Mes soirées', gs.length]].map(([id, ico, nom, n]) => {
      const on = (soirees ? 'soirees' : 'dj') === id;
      return `<button type="button" role="tab" id="fav-tab-${id}" class="fav-hub-tab ${id}${on ? ' on' : ''}" data-fav-panel="${id}" aria-selected="${on}" aria-controls="fav-list" tabindex="${on ? 0 : -1}"><span aria-hidden="true">${ico}</span> ${nom} <small>${n}</small></button>`;
    }).join('');
    $('#fav-list').setAttribute('role', 'tabpanel');
    $('#fav-list').setAttribute('aria-labelledby', soirees ? 'fav-tab-soirees' : 'fav-tab-dj');
    if (!soirees) renderFavDjs();
    else {
      document.querySelectorAll('#screen-fav > :not(#fav-list):not(#fav-hub-tabs):not(.fav-retour)').forEach(el => { el.hidden = true; });
      $('#fav-list').innerHTML = `<p class="fav-hub-note">Les soirées marquées « Intéressé » (marque-page) · rappel le jour J</p>` + (gs.length ? `<div class="ms-liste ms-grille">${gs.map(x => {
        if (x.demo) return `<div class="ms-item"><div class="ms-open" data-review-flyer="${esc(x.id.replace('demo:review-', ''))}" role="button" tabindex="0"><img src="${esc(x.flyerUrl)}" alt=""><span class="ms-txt"><small>ESSAI · Capture fournie</small><b>${esc(x.nom)}</b><span>Fiche extraite du flyer</span></span></div><button type="button" class="ag-bang on" data-garder="${esc(x.id)}" aria-pressed="true">${ICO_BANG}<span>Intéressé</span></button></div>`;
        ficheSoireeJour(x); const dt = new Date(x.date + 'T12:00:00');
        // Mes soirées en grille de flyers (02/12/2026), comme la page d'un lieu
        return `<div class="ms-item ms-carte"><button type="button" class="ms-open" data-ag-fiche="s:${esc(x.id)}" aria-label="Voir la soirée ${esc(x.nom)}"><span class="ms-flyer"><img src="${esc(radarUrl(x.flyerUrl) || afficheSoiree(x))}" data-fallback="${afficheSoiree(x)}" onerror="this.onerror=null;this.src=this.dataset.fallback" alt="" referrerpolicy="no-referrer"></span><b>${esc(x.nom)}</b><small>${['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'][dt.getDay()]} ${dt.getDate()} ${MOIS_CRT[dt.getMonth()]}${x.heure ? ' · ' + esc(x.heure.replace(':', 'h')) : ''} · ${esc(x.l.nom || x.l.ville || '')}</small>${pastilleInterets(x.id)}</button><button type="button" class="ag-bang on ms-retirer" data-garder="${esc(x.id)}" aria-pressed="true" aria-label="Retirer ${esc(x.nom)} de mes soirées">${ICO_GARDE}<span>Intéressé</span></button></div>`;
      }).join('')}</div>` : `<div class="empty">Aucune soirée gardée pour l’instant.<br>Touche le marque-page sous un flyer (ou « Garder » dans l’Agenda) pour la retrouver ici.</div>`);
    }
    tabs.hidden = false;
  }
  function ouvrirFavoris(panel) {
    state.favPanel = panel === 'soirees' ? 'soirees' : 'dj';
    setTab('fav');
  }
  document.addEventListener('click', e => {
    const open = e.target.closest('[data-fav-open]');
    if (open) { ouvrirFavoris(open.dataset.favOpen); return; }
    const tab = e.target.closest('[data-fav-panel]');
    if (tab) { const id = tab.dataset.favPanel; state.favPanel = id; renderFavs(); $('#fav-tab-' + id).focus(); }
  });
  document.addEventListener('keydown', e => {
    const tab = e.target.closest('[data-fav-panel]');
    if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const id = e.key === 'Home' ? 'dj' : e.key === 'End' ? 'soirees' : tab.dataset.favPanel === 'dj' ? 'soirees' : 'dj';
    state.favPanel = id; renderFavs(); $('#fav-tab-' + id).focus();
  });

  // Un set futur ne tourne pas : seules les diffusions et déclarations commencées sont live.
  function liveFavori(nom) {
    const pro = djProParNom(nom);
    if (!pro) return '';
    if (enStream(pro)) return 'En live en ligne';
    const decl = DECLS.find(x => x.dj === pro.id && Number(x.debut) <= Date.now() && declActive(x));
    return decl ? 'En live · ' + ((lieuDe(decl) || {}).nom || 'Aux platines') : '';
  }
  // Annuaire des DJ Banzic (fiches créées dans l'appli), rangé par région
  function annuaireRegions() {
    const tous = DJS_ANNUAIRE.slice(); try { if (MON_DJ && !tous.some((d) => sansAccent(d.nom) === sansAccent(MON_DJ.nom))) tous.push(MON_DJ); } catch (e) { /* */ }
    if (!tous.length) return '';
    const parR = {}; tous.forEach((d) => { const r = regionDj(d); (parR[r] = parR[r] || []).push(d); });
    const regions = Object.keys(parR).sort((a, b) => parR[b].length - parR[a].length || a.localeCompare(b));
    const choix = state.annuaireRegion && parR[state.annuaireRegion] ? state.annuaireRegion : null;
    const liste = (choix ? parR[choix] : tous).slice().sort((a, b) => a.nom.localeCompare(b.nom));
    return `<div class="section-title" id="annuaire-dj">Annuaire des DJ <small>${tous.length} DJ sur Banzic · par région</small></div>
      <div class="chips annuaire-regions"><button type="button" class="chip ${choix ? '' : 'on'}" data-annuaire-region="">Toutes</button>${regions.map((r) => `<button type="button" class="chip ${choix === r ? 'on' : ''}" data-annuaire-region="${esc(r)}">${esc(r)} <small>${parR[r].length}</small></button>`).join('')}</div>
      <div class="fav-dj-liste">${liste.map((d) => `<div class="fav-dj-bandeau"><button type="button" class="fav-dj-ouvrir" data-dj-pro="${esc(d.nom)}"><span class="fav-vinyle">${avatarDj(d.nom)}</span><span class="fav-dj-identite"><b>${esc(d.nom)}</b><small>${esc([d.ville, regionDj(d)].filter(Boolean).join(' · '))}${(d.styles || []).length ? ' · ' + esc(d.styles.slice(0, 2).join(', ')) : ''}${(d.materiel || []).length ? ' · ' + esc(d.materiel.slice(0, 2).join(', ')) : ''}</small></span></button></div>`).join('')}</div>
      <p class="aide">Pour un cours, une résidence ou une soirée privée, contacte le DJ depuis sa fiche. Banzic ne prend aucune commission.</p>`;
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-annuaire-region]'); if (!b) return; state.annuaireRegion = b.dataset.annuaireRegion || null; renderFavDjs(); const t = $('#annuaire-dj'); if (t) t.scrollIntoView({ block: 'start' }); });
  function renderFavDjs() {
    const ibiza = state.dest === 'ibiza';
    document.querySelectorAll('#screen-fav > :not(#fav-list):not(#fav-hub-tabs):not(.fav-retour)').forEach((el) => { el.hidden = !ibiza; });
    if (!ibiza && !state.favs.length) { $('#fav-list').innerHTML = `<div class="empty">${esc(T('lineups_bientot', { d: DEST[state.dest].nom }))}</div>` + annuaireRegions(); remplirAvatars($('#fav-list')); return; }
    const t = state.t;
    if (!state.favs.length) {
      $('#fav-list').innerHTML = `<div class="empty">Ajoute tes DJ préférés : l'appli te dit où et à quelle heure ils jouent ce soir.</div>` + annuaireRegions();
    } else {
      const rows = state.favs.slice().sort((a, b) => Number(!!liveFavori(b)) - Number(!!liveFavori(a))).map(nom => {
        const live = liveFavori(nom);
        return `<div class="fav-dj-bandeau"><button type="button" class="fav-dj-ouvrir" data-dj-pro="${esc(nom)}"><span class="fav-vinyle${live ? ' tourne' : ''}">${avatarDj(nom)}</span><span class="fav-dj-identite"><b>${esc(nom)}</b><small>${live ? esc(live) : 'DJ favori'}</small></span>${live ? '<span class="fav-live"><i></i>LIVE</span>' : ''}<span aria-hidden="true">›</span></button>${heart(nom)}</div>`;
      });
      $('#fav-list').innerHTML = `<div class="section-title">Mes DJ <small>${state.favs.length} suivis</small></div><div class="fav-dj-liste">${rows.join('')}</div>` + annuaireRegions();
      remplirAvatars($('#fav-list'));
    }
    // Annuaire : une fiche pour chaque DJ passé à Ibiza (line-up de ce soir + toute la saison 2025)
    const q = sansAccent(($('#fav-search').value || '').trim());
    const nb = nbDatesDj();
    const tous = [...tousLesDjs().entries()].map(([k, nom]) => ({ k, nom, n: nb.get(k) || 0 }));
    const sugg = tous.filter((x) => !state.favs.includes(x.nom) && (!q || x.k.includes(q)))
      .sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom)).slice(0, q ? 30 : 12);
    $('#fav-titre-annuaire').innerHTML = `Tous les DJ passés à Ibiza <small>${tous.length} fiches</small>`;
    $('#fav-suggest').innerHTML = sugg.map((x) => `<div class="mini">${avatarDj(x.nom)}<button class="lien-dj venue" data-dj-pro="${esc(x.nom)}">${esc(x.nom)}<br><small>${x.n ? x.n + ' date' + (x.n > 1 ? 's' : '') + ' en 2025' : 'Ce soir'}${djProParNom(x.nom) && djProParNom(x.nom).officiel ? ' · ✓ Officiel' : ''}</small></button>${heart(x.nom)}</div>`).join('') || '<div class="empty">Aucun DJ trouvé.</div>';
    remplirAvatars($('#fav-suggest'));
  }

  function toggleFav(dj) {
    const i = state.favs.indexOf(dj);
    if (i >= 0) state.favs.splice(i, 1); else { state.favs.push(dj); rappelCompte(); }
    BDD.envoyerInteraction(dj, i >= 0 ? 'desabonne' : 'abonne');
    store.set('favs', state.favs);
    render();
    if (state.lieuOuvert) renderSheet();
  }

  // ---------- Carte
  let map, layer;
  function couleur(l, t) {
    const s = statutLieu(l.id, t).code;
    if (s === 'live') return l.type === 'plage' ? '#3DD6C6' : '#FF8A3D';
    if (s === 'bientot') return '#F2B53A';
    return '#8A8498';
  }
  let FONDS = null, fondActif = null;
  function choisirFond(nom) {
    if (!map || !FONDS[nom]) return;
    if (fondActif) map.removeLayer(fondActif);
    fondActif = FONDS[nom].addTo(map);
    fondActif.eachLayer((l) => l.bringToBack && l.bringToBack());
    store.set('fond', nom);
    document.querySelectorAll('[data-fond]').forEach((b) => { const on = b.dataset.fond === nom; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('#map').classList.toggle('satellite', nom === 'satellite');
  }
  // ---------- Ma position sur la carte : point bleu « Tu es ici »
  let moiLayer = null;
  function dessinerMoi() {
    if (!map || !moiLayer) return;
    moiLayer.clearLayers();
    const m = state.maPos; if (!m) return;
    if (m.acc && m.acc < 2000) L.circle([m.lat, m.lng], { radius: m.acc, color: '#4DA3FF', weight: 1, opacity: .5, fillColor: '#4DA3FF', fillOpacity: .12, interactive: false }).addTo(moiLayer);
    L.marker([m.lat, m.lng], { icon: L.divIcon({ className: 'moi-pin', iconSize: [22, 22], iconAnchor: [11, 11], html: '<i></i>' }), zIndexOffset: 1000, keyboard: false })
      .bindPopup('<div class="pop-venue">Tu es ici</div><div class="pop-slot">' + esc(state.zoneGeo && state.zoneGeo.nom || '') + (m.acc ? ' · précision ' + Math.round(m.acc) + ' m' : '') + '</div><button class="pop-btn" data-spot-ici="1">Un DJ joue ici</button>')
      .addTo(moiLayer);
  }
  function villeProche(lat, lng) {
    const vs = (window.VILLES || []).map((v) => ({ n: v[0], km: distKm([lat, lng], [v[2], v[3]]) })).sort((x, y) => x.km - y.km);
    return vs[0] && vs[0].km < 25 ? vs[0].n : null;
  }
  let chargementCarte, styleCarte;
  function chargerCarte() {
    if (!chargementCarte) {
      styleCarte ||= chargerRessource('leaflet.css', true).catch(error => { styleCarte = null; throw error; });
      chargementCarte = Promise.all([window.L || chargerRessource('leaflet.js'), styleCarte])
        .then(() => personnaliserLeaflet())
        .catch(error => { chargementCarte = null; throw error; });
    }
    return chargementCarte;
  }
  function initMap() {
    if (map || typeof L === 'undefined') return;
    map = L.map('map', { zoomControl: false, attributionControl: true }).setView(DEST[state.dest].centre, DEST[state.dest].zoom);
    map.on('popupopen', (ev) => remplirPhotosGoogle(ev.popup.getElement()));
    // Deux fonds Esri (acceptent les pages ouvertes depuis un fichier local) : nuit et satellite
    const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
    FONDS = {
      nuit: L.layerGroup([
        L.tileLayer(esri + 'Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16, attribution: 'Fond de carte &copy; Esri' }),
        L.tileLayer(esri + 'Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', { maxZoom: 16 })
      ]),
      satellite: L.layerGroup([
        L.tileLayer(esri + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Imagerie &copy; Esri' }),
        L.tileLayer(esri + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18 })
      ])
    };
    // Si le fond de carte ne charge pas (aperçu dans Claude, réseau coupé) : fond dessiné de secours + petit mot
    let tuilesOk = 0, tuilesKo = 0;
    Object.values(FONDS).forEach((g) => g.eachLayer((t) => { t.on('tileload', () => { tuilesOk++; $('#map').classList.remove('sans-fond'); }); t.on('tileerror', () => { tuilesKo++; if (!tuilesOk && tuilesKo >= 4) $('#map').classList.add('sans-fond'); }); }));
    setTimeout(() => { if (!tuilesOk) $('#map').classList.add('sans-fond'); }, 4000);
    choisirFond(store.get('fond', 'nuit'));
    L.control.zoom({ position: 'topright' }).addTo(map);
    layer = L.layerGroup().addTo(map);
    moiLayer = L.layerGroup().addTo(map);
    map.on('moveend', () => { if (state.tab === 'map') renderMap(); });
    map.on('click', () => fermerEncartCarte());
    dessinerMoi();
  }
  function renderGalerie() {
    if (state.dest !== 'ibiza') { renderGalerieDest(); return; }
    const t = state.t;
    const ordre = { live: 0, bientot: 1, plustard: 2, fini: 3, ferme: 4 };
    const tri = D.lieux.slice().sort((a, b) => ordre[statutLieu(a.id, t).code] - ordre[statutLieu(b.id, t).code] || a.nom.localeCompare(b.nom));
    const grp = (titre, liste) => liste.length ? `<div class="section-title">${titre} <small>${liste.length}</small></div><div class="galerie">` + liste.map((l) => {
      const st = statutLieu(l.id, t), cur = enCours(l.id, t).filter((p) => !p.inconnu)[0];
      const cls = st.code === 'live' ? 'b-live ' + l.type : st.code === 'bientot' ? 'b-soon' : 'b-off';
      return `<button class="g-lieu" data-lieu="${l.id}">${photo(l, 'g-img')}
        <span class="g-info"><b>${esc(l.nom)}</b><small>${esc(l.zone)}</small>
        <span class="badge ${cls}">${st.code === 'live' ? (cur ? esc(cur.dj) : 'LIVE') : st.label}</span></span></button>`;
    }).join('') + '</div>' : '';
    $('#galerie-lieux').innerHTML =
      grp('Clubs', tri.filter((l) => l.type === 'club')) + grp('Plages et beach clubs', tri.filter((l) => l.type === 'plage')) +
      '<p class="demo-note">Photos : Ibiza Spotlight, pour la démo. Pour l\'appli publique, il faudra les photos des lieux partenaires ou celles de Google, avec leur crédit.</p>';
  }
  function renderMap() {
    const etatMonde = $('#carte-monde-etat');
    etatMonde.hidden = !state.carteMonde;
    if (state.carteMonde) {
      if (!map) return;
      const now = Date.now(), lignes = lignesCarteMonde(now);
      const totaux = [0, 0, 0];
      lignes.forEach(({ jourMonde }) => { totaux[jourMonde]++; });
      const resume = JOURS_CARTE_MONDE.map(([libelle, couleur], jour) =>
        `<span class="carte-monde-${couleur}"><i aria-hidden="true"></i>${libelle} <b>${totaux[jour]}</b></span>`).join('');
      const contenu = mondeEtat === 'chargement' ? 'Chargement des soirées dans le monde…' :
        resume + (mondeEtat === 'erreur' ? '<small>Sources partiellement indisponibles</small>' : '');
      if (etatMonde.innerHTML !== contenu) etatMonde.innerHTML = contenu;
      actualiserCarteMonde(now);
      layer.clearLayers();
      marqueursDecls(true);
      marqueursRadar(lignes.filter(row => map.getBounds().contains(row.point)));
      return;
    }
    radarPourCarte();
    renderCheckin(false, false, true);
    try { renderCartesMap(); } catch (e) { console.warn(e); }
    const leg = [['#B58CFF', 'Signalé en live'], ['#F2C94C', 'DJ déclaré aujourd’hui'], ['#3DD6C6', 'Soirée du jour']];
    $('.map-legend').innerHTML = leg.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('');
    if (state.vueCarte === 'lieux') $('#galerie-lieux').innerHTML = renderCheckin(true, true).join('') || '<div class="empty">Aucune soirée du jour annoncée autour de toi.</div>';
    if (!map) return;
    if (MODE_TEST) ajouterSoireesTest(centreGeographique());
    layer.clearLayers();
    // Les signalements individuels des BANGERS ne créent plus de repères sur la carte.
    // Seuls les vinyles des soirées portent le compteur de présences.
    marqueursDecls();
    marqueursRadar();
    // Plus de petits repères bleus pour toutes les discothèques (01/12/2026) : la carte ne montre que les soirées et les DJ
  }

  // Actualiser les vinyles à chaque changement d'heure de début/fin, sans recharger la page.
  setInterval(() => { if (map && document.getElementById('map')) { try { renderMap(); } catch (e) { console.warn(e); } } }, 60000);
  // ---------- Fiche lieu
  // Bouton retour explicite : « Retour à la carte » quand on vient de la carte, sinon « Retour »
  const ECRANS_RETOUR = { map: 'Retour à la carte', live: 'Retour', agenda: 'Retour à l\'agenda', fav: 'Retour à mes DJ', profil: 'Retour au profil' };
  function libelleRetour(btn) {
    const txt = ECRANS_RETOUR[state.tab] || 'Retour';
    let span = btn.querySelector('span'); if (!span) { span = document.createElement('span'); btn.appendChild(span); }
    span.textContent = txt; btn.setAttribute('aria-label', txt);
  }
  function ouvrirLieu(id) {
    if (!estInscrit()) { if (state.djOuvert) fermerDj(); toast('Inscris-toi pour voir les soirées en direct'); setTab('profil'); return; }
    libelleRetour($('#sheet-back'));
    state.lieuOuvert = id;
    state.signaler = false;
    renderSheet();
    $('#sheet').classList.add('open');
    $('#sheet').setAttribute('aria-hidden', 'false');
    $('#sheet-back').focus({ preventScroll: true }); document.querySelector('.app').scrollLeft = 0;
  }
  function fermerLieu() {
    state.lieuOuvert = null;
    $('#sheet').classList.remove('open');
    $('#sheet').setAttribute('aria-hidden', 'true');
  }

  function renderSheet() {
    const id = state.lieuOuvert;
    if (!id) return;
    if (!lieux[id] && LIEUX_DEST[id]) { renderSheetDest(LIEUX_DEST[id]); return; }
    if (!lieux[id] && LIEUX_IBIZA_PLUS[id]) { renderSheetIbizaPlus(LIEUX_IBIZA_PLUS[id]); return; }
    const l = lieux[id], s = soirees[id], t = state.t, st = statutLieu(id, t);
    const cls = st.code === 'live' ? 'b-live ' + l.type : st.code === 'bientot' ? 'b-soon' : 'b-off';
    $('#sheet-status').innerHTML = `<span class="badge ${cls}">${st.code === 'live' ? 'LIVE' : st.label}</span>`;

    let h = `<div class="hero">${photo(l, 'hero-img')}${creditLieu(l)}</div><h2>${esc(l.nom)}</h2>
      <div class="meta">${l.type === 'plage' ? 'Beach club' : 'Club'} · ${esc(l.zone)} · ★ ${l.note}
      ${l.experience === 'show' ? '<span class="badge b-show">Lieu-spectacle</span>' : '<span class="badge b-est">On danse</span>'}</div>`;

    if (!s) {
      h += `<div class="event"><div class="event-title">Pas de soirée annoncée ce soir</div><div class="event-sub">${D.date}</div></div>`;
      h += rendrePassages(id, l, t);
    } else {
      h += `<div class="event"><div class="event-title">${esc(s.titre)}</div><div class="event-sub">${D.date} · ${s.debut} – ${s.fin}${s.prix ? ' · ' + esc(s.prix) : ''}</div></div>`;
      h += rendrePassages(id, l, t);
      h += `<p class="source">Line-up : Ibiza Spotlight. Ordre et horaires de passage non publiés par le lieu : « estimé » tant que moins de 3 personnes sur place l'ont confirmé.</p>`;
    }
    h += state.signaler
      ? `<form id="form-signaler" class="form-email" novalidate>
          <label class="champ"><span>Qui joue ici en ce moment ?</span>
            <input class="search" name="dj" list="liste-djs" placeholder="Nom du DJ" autocomplete="off"></label>
          <datalist id="liste-djs">${[...tousLesDjs().values()].slice(0, 400).map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
          <p class="erreur" id="err-dj" hidden>Écris le nom du DJ</p>
          <button type="submit" class="btn-plein">Signaler</button>
          <button type="button" class="lien-demo" data-annuler-signal="1">Annuler</button>
          <p class="conseil" style="margin:0">Ton signalement apparaît tout de suite pour toi. Il est validé quand 3 Bangers sur place l'ont confirmé (toi compris).</p>
        </form>`
      : `<button class="alerte signaler" data-signaler="1">Signaler le DJ qui joue ici</button>`;
    $('#sheet-body').innerHTML = h;
    $('#sheet-actions').innerHTML = `
      <a class="btn-ghost" href="https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}" target="_blank" rel="noopener">Itinéraire</a>
      <a class="btn-main" href="https://www.ibiza-spotlight.com/night/tickets" target="_blank" rel="noopener">Prendre mon billet</a>`;
  }

  function rendrePassages(id, l, t) {
    let h = '';
    const salles = [...new Set(passagesDe(id).map((p) => p.salle))];
    salles.forEach((salle) => {
      h += `<div class="room"><div class="room-name">${esc(salle)}</div>`;
      passagesDe(id).filter((p) => p.salle === salle).sort((a, b) => a.d - b.d).forEach((p) => {
        const now = t >= p.d && t < p.f, done = t >= p.f;
        const deja = state.voted[p.id];
        const av = resumeAvis(p);
        const peutNoter = !p.inconnu && (now || done);
        h += `<div class="pass ${now ? 'now' : ''} ${done ? 'done' : ''}">
          <div class="pass-time">${fmt(debutReel(p))}</div>
          <div>
            <div class="pass-dj">${p.inconnu ? esc(p.dj) : lienDjs(p.dj)}${p.tete ? '<span class="star" aria-label="tête d\'affiche">★</span>' : ''}${p.note ? ' <span class="note">' + esc(p.note) + '</span>' : ''}</div>
            <div class="pass-info">${p.communaute ? 'Signalé à ' + p.debut : horaire(p)} ${fiab(p)} ${now ? '<span class="badge b-live ' + l.type + '">En ce moment</span>' : ''} ${badgeAvis(p)}</div>
            ${now && !p.inconnu && !deja ? `<button class="confirm" data-vote="${p.id}">Je suis sur place : il joue</button>` : ''}
            ${deja ? (monVoteValide(p)
              ? `<p class="statut-vote ok">${p.communaute ? 'Ton signalement' : 'Ta confirmation'} est validé${p.communaute ? '' : 'e'} : d'autres personnes sur place l'ont confirmé${p.communaute ? '' : 'e'}, visible par tous.</p>`
              : `<p class="statut-vote">${p.communaute ? 'Ton signalement est enregistré' : 'Ta confirmation est enregistrée'}. Toi seul le vois pour l'instant : visible par tous quand ${SEUIL_AUTRES} autres personnes sur place l'auront confirmé (${Math.min(autresConf(p), SEUIL_AUTRES)}/${SEUIL_AUTRES}).</p>
                 <button class="lien-demo" data-autre="${p.id}">Démo : simuler la confirmation d'un autre utilisateur</button>`) : ''}
            ${peutNoter ? `<div class="avis" role="group" aria-label="Ton avis sur ce set">
                <span class="avis-q">${av.mien ? 'Ton avis' : 'Ça vaut le coup ?'}</span>
                ${AVIS.map(([k, lab]) => `<button class="avis-btn ${av.mien === k ? 'on' : ''}" data-avis="${p.id}" data-val="${k}" aria-pressed="${av.mien === k}">${lab}</button>`).join('')}
              </div>
              ${av.mien && !av.mienCompte ? `<p class="statut-vote">Ton avis est enregistré. Il comptera publiquement quand 2 autres personnes auront donné le leur.</p>
                <button class="lien-demo" data-autre-avis="${p.id}" data-val="${av.mien}">Démo : simuler l'avis d'un autre utilisateur</button>` : ''}
              ${av.total ? `<div class="avis-barre" title="${av.top} à ne pas rater, ${av.bien} sympa, ${av.bof} bof"><i class="a-top" style="flex:${av.top}"></i><i class="a-bien" style="flex:${av.bien}"></i><i class="a-bof" style="flex:${av.bof}"></i></div>
                <p class="avis-detail">${av.top} à ne pas rater · ${av.bien} sympa · ${av.bof} bof${av.total < SEUIL_AVIS ? ' · résumé public à partir de ' + SEUIL_AVIS + ' avis' : ''}</p>` : ''}` : ''}
          </div>
        </div>`;
      });
      h += `</div>`;
    });
    return h;
  }

  function donnerAvis(pid, val) {
    if (state.mesAvis[pid] === val) delete state.mesAvis[pid]; else state.mesAvis[pid] = val;
    store.set('mesAvis', state.mesAvis);
    rappelCompte();
    renderSheet(); render();
  }

  function signaler(lieu, dj) {
    const sg = { id: 1000 + Date.now() % 1000000, lieu, dj, t: state.t };
    SIGNALEMENTS.push(sg);
    try { localStorage.setItem('setly.signalements', JSON.stringify(SIGNALEMENTS)); } catch (e) { /* */ }
    ajouterPassageSignale(sg);
    state.voted[sg.id] = Date.now(); store.set('voted', state.voted);
    INDEX_DJ = null;
    state.signaler = false;
    rappelCompte();
    renderSheet(); render();
    toast('Signalé : visible par toi, en attente de confirmation');
  }

  // ---------- Règle des Bangers : on ne confirme que là où le téléphone se trouve vraiment
  const RAYON_M = 30;                 // 30 m pour les Bangers et DJ dans un lieu (08/12/2026)
  const RAYON_BATEAU_M = 500;         // 500 m pour un bateau (il bouge)
  let posDemo = null;                  // prototype seulement : position simulée pour tester sans être à Ibiza
  const fmtDist = (m) => m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',') + ' km';
  function calqueGeo(html) {
    let c = document.getElementById('geo-calque');
    if (!c) { c = document.createElement('div'); c.id = 'geo-calque'; c.className = 'avis-calque'; (document.querySelector('.app') || document.body).appendChild(c);
      c.addEventListener('click', (e) => { if (e.target === c || e.target.closest('[data-geo-fermer]')) c.hidden = true; }); }
    c.innerHTML = `<div class="avis-feuille geo-feuille" role="dialog" aria-modal="true">${html}</div>`; c.hidden = false; return c;
  }
  // lieu : { nom, lat, lng } ; action : ce qu'on fait une fois la présence vérifiée
  function surPlace(lieu, action, opts) {
    opts = opts || {};
    const rayon = opts.rayon || RAYON_M;
    if (!lieu || lieu.lat == null) { action(null); return; }
    const verifier = (lat, lng, src) => {
      const d = distKm([lat, lng], [lieu.lat, lieu.lng]) * 1000;
      if (d <= rayon) { action({ lat, lng, src }); return; }
      const c = calqueGeo(`<div class="avis-tete"><h2>Tu n'es pas sur place</h2><button class="ps-x" data-geo-fermer="1" type="button" aria-label="Fermer">×</button></div>
        <p class="conseil">Pour confirmer, ton téléphone doit être à moins de <b>${fmtDist(rayon)}</b> de <b>${esc(lieu.nom)}</b>. Il est à <b>${fmtDist(d)}</b>.</p>
        <p class="aide">C'est la règle des Bangers : on confirme seulement ce qu'on voit de ses yeux. C'est ce qui rend l'info fiable pour tout le monde.</p>
        <button class="btn-plein" data-geo-fermer="1" type="button">Compris</button>
        <button class="lien-demo" data-geo-demo="1" type="button">Démo : me placer à ${esc(lieu.nom)}</button>`);
      c.querySelector('[data-geo-demo]').onclick = () => { posDemo = { lat: lieu.lat, lng: lieu.lng, nom: lieu.nom }; c.hidden = true; toast('Démo : te voilà à ' + lieu.nom); action({ lat: lieu.lat, lng: lieu.lng, src: 'demo' }); };
    };
    if (posDemo) { verifier(posDemo.lat, posDemo.lng, 'demo'); return; }
    if (!navigator.geolocation) { refusGeo(lieu, action); return; }
    toast('Je vérifie que tu es sur place…');
    navigator.geolocation.getCurrentPosition((p) => verifier(p.coords.latitude, p.coords.longitude, 'gps'), () => refusGeo(lieu, action), { enableHighAccuracy: true, maximumAge: 60000, timeout: 8000 });
  }
  function refusGeo(lieu, action) {
    const c = calqueGeo(`<div class="avis-tete"><h2>Active ta position</h2><button class="ps-x" data-geo-fermer="1" type="button" aria-label="Fermer">×</button></div>
      <p class="conseil">Pour confirmer qui joue à <b>${esc(lieu.nom)}</b>, Banzic doit vérifier que tu y es. Autorise la position pour Banzic dans les réglages de ton téléphone, puis réessaie.</p>
      <p class="aide">Ta position sert seulement à cette vérification. Elle n'est jamais montrée aux autres.</p>
      <button class="btn-plein" data-geo-fermer="1" type="button">Compris</button>
      <button class="lien-demo" data-geo-demo="1" type="button">Démo : me placer à ${esc(lieu.nom)}</button>`);
    c.querySelector('[data-geo-demo]').onclick = () => { posDemo = { lat: lieu.lat, lng: lieu.lng, nom: lieu.nom }; c.hidden = true; toast('Démo : te voilà à ' + lieu.nom); action({ lat: lieu.lat, lng: lieu.lng, src: 'demo' }); };
  }

  function voter(pid) {
    state.voted[pid] = Date.now();
    store.set('voted', state.voted);
    rappelCompte();
    const p = passageParId(pid);
    toast(monVoteValide(p) ? 'Merci ! Confirmée par d\'autres : visible par tous' : 'Enregistré : visible par toi, en attente de validation');
    renderSheet();
    render();
  }

  // ---------- Agenda façon Bison Futé
  // Prévisions d'affluence par jour et par lieu. Démo : seule la soirée du jeudi 1er octobre
  // a un line-up réel ; les autres jours, ouvertures et prévisions sont simulées.
  const NIVEAUX = [
    // Popularité estimée : une tendance du nombre de gens attendus, pas une mesure
    { code: 'vert', get label() { return T('pop0'); }, get court() { return T('pop0'); }, couleur: '#3FBF7F' },
    { code: 'orange', get label() { return T('pop1'); }, get court() { return T('pop1'); }, couleur: '#F59E2E' },
    { code: 'rouge', get label() { return T('pop2'); }, get court() { return T('pop2'); }, couleur: '#E5484D' },
    { code: 'noir', get label() { return T('pop3'); }, get court() { return T('pop3'); }, couleur: '#050505' }
  ];
  const JOURS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
  const JOURS_LONGS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const EVENEMENTS = {
    '2026-09-26': 'Week-end des closings',
    '2026-09-27': 'Week-end des closings',
    '2026-10-03': 'Week-end des closings',
    '2026-10-04': 'Week-end des closings',
    '2026-10-12': 'Jour férié en Espagne',
    '2026-10-17': 'Vacances scolaires (France)',
    '2026-10-18': 'Vacances scolaires (France)'
  };
  const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973; return h; };
  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  const AGENDA = (() => {
    const out = [];
    const debut = new Date(2026, 8, 21); // lundi 21 septembre
    for (let i = 0; i < 28; i++) {
      const d = new Date(debut); d.setDate(debut.getDate() + i);
      const key = iso(d), wd = (d.getDay() + 6) % 7;
      const finSaison = d >= new Date(2026, 9, 12);
      const closing = d >= new Date(2026, 8, 25) && d <= new Date(2026, 9, 4);
      let base = [0, 0, 1, 1, 2, 2, 1][wd] + (closing ? 1 : 0) + (EVENEMENTS[key] && !closing ? 1 : 0) - (finSaison ? 1 : 0);
      const lieuxDuJour = [];
      if (key === '2026-10-01') {
        const reel = { unvrs: 3, amnesia: 2, pacha: 2, akasha: 1, '528': 1, chinois: 3, lio: 1, espardis: 1, borabora: 1, destino: 2, obeach: 1, mambo: 2, cafedelmar: 2, bluemarlin: 0 };
        D.soirees.forEach((s) => lieuxDuJour.push({ id: s.lieu, niveau: reel[s.lieu] ?? 1, titre: s.titre, tetes: passagesDe(s.lieu).filter((p) => p.tete).map((p) => p.dj).filter((v, j, a) => a.indexOf(v) === j && !s.titre.includes(v)), reel: true }));
        base = 2;
      } else {
        D.lieux.forEach((l) => {
          const h = hash(l.id + key);
          const ouvertures = 2 + (hash(l.id) % 3);
          const ouvert = finSaison ? ['pacha', 'lio', 'chinois', 'espardis', 'cafedelmar', 'mambo'].includes(l.id) && h % 3 !== 0
            : l.type === 'plage' ? h % 5 !== 0 : (hash(l.id) + wd) % 7 < ouvertures;
          if (!ouvert) return;
          const niveau = Math.max(0, Math.min(3, base + (l.experience === 'show' ? 1 : 0) + (h % 3) - 1 - (l.capacite < 1000 ? 0 : 0)));
          lieuxDuJour.push({ id: l.id, niveau, titre: null, tetes: [], reel: false });
        });
      }
      const niveau = Math.max(0, Math.min(3, base));
      out.push({ key, date: d, wd, niveau, evenement: EVENEMENTS[key] || null, lieux: lieuxDuJour.sort((a, b) => b.niveau - a.niveau) });
    }
    return out;
  })();

  Object.assign(state, {
    jour: '2026-10-01',
    envie: store.get('envie', 'foule'),
    alertes: store.get('alertes', {}),
    sejour: store.get('sejour', null),
    choixSejour: null
  });

  const pastille = (n, petit) => `<span class="niv niv-${NIVEAUX[n].code}${petit ? ' petit' : ''}">${petit ? NIVEAUX[n].court : NIVEAUX[n].label}</span>`;
  const dansSejour = (key) => state.sejour && key >= state.sejour[0] && key <= state.sejour[1];

  function conseil(j) {
    const nom = (x) => esc(lieux[x.id].nom);
    if (!j.lieux.length) return 'Peu de soirées ce jour-là.';
    // Conseil neutre : les soirées les plus populaires, et celles où il y aura de la place
    const gros = j.lieux.filter((x) => x.niveau >= 2).slice(0, 3);
    const calmes = j.lieux.filter((x) => x.niveau <= 1).slice(0, 3);
    let s = gros.length ? `Les plus populaires : <b>${gros.map(nom).join(', ')}</b>, prends ton billet à l'avance.` : 'Soirée calme : peu d\'endroits seront vraiment pleins.';
    if (calmes.length) s += ` Plus de place à ${calmes.map(nom).join(', ')}.`;
    return s;
  }

  // Saisons : Ibiza (programme 2025 réel) et les autres destinations (window.SAISONS_MONDE)
  let SM_IBIZA = null;
  const SM = () => {
    if (state.dest === 'ibiza') return SM_IBIZA || (SM_IBIZA = { source: 'Programme réel de la saison 2025 (calendrier Ibiza Spotlight).', noms: S0.noms, lignes: S0.lignes });
    return window.SAISONS_MONDE && SAISONS_MONDE[state.dest];
  };
  // 4 onglets pour chaque destination : Toute l'année · Prévisions · Calendrier · Tendances (saison 2026).
  // Ibiza garde sa clé « 2026 » pour ses prévisions ; sa saison 2025 d'origine reste accessible par un lien.
  const toggleAnnee = () => {
    if (state.dest !== 'ibiza' && !SM()) return '';
    const prev = state.dest === 'ibiza' ? '2026' : 'prev';
    const b = (k, l) => `<button class="seg ${state.annee === k ? 'on' : ''}" data-annee="${k}" aria-pressed="${state.annee === k}">${l}</button>`;
    return `<div class="segs annees quatre" role="group" aria-label="Agenda">${b('annee', 'Année')}${b(prev, 'Prévisions')}${b('cal', 'Calendrier')}${b('tend', 'Tendances')}</div>`;
  };

  function renderAgenda() {
    if (state.mode === 'geo') { renderAgendaSud(); return; }
    if ((state.annee === 'cal' || state.annee === 'tend') && SM()) { renderSaisonMonde('2026', state.annee); return; }
    if (state.dest !== 'ibiza' && SM()) { if (state.annee === 'prev') renderSaisonMonde('prev', 'cal'); else renderAnnee(); return; }
    if (!['annee', '2025', '2026'].includes(state.annee) || state.dest !== 'ibiza') state.annee = state.dest === 'ibiza' ? (state.annee || 'annee') : 'annee';
    if (!['annee', '2025', '2026'].includes(state.annee)) state.annee = 'annee';
    if (state.annee === 'annee') { renderAnnee(); return; }
    if (state.annee === '2025') { renderSaison(); return; }
    let h = toggleAnnee() + `<div class="section-title">${T('pop_titre')} <small>21 sept. – 18 oct.</small></div>
      <div class="legende">${NIVEAUX.map((n, i) => `<span><i class="niv-dot niv-${n.code}"></i>${n.label}</span>`).join('')}</div>
      <div class="cal" role="grid" aria-label="Calendrier des soirées">
        ${JOURS.map((j) => `<div class="cal-h" role="columnheader">${j}</div>`).join('')}`;
    AGENDA.forEach((j) => {
      const n = NIVEAUX[j.niveau];
      const premier = j.date.getDate() === 1 || j === AGENDA[0];
      h += `<button class="cal-d niv-${n.code} ${state.jour === j.key ? 'sel' : ''} ${dansSejour(j.key) ? 'sejour' : ''} ${state.choixSejour && state.choixSejour[0] === j.key ? 'sejour arrivee' : ''}" data-jour="${j.key}" aria-label="${JOURS_LONGS[j.wd]} ${j.date.getDate()} ${MOIS[j.date.getMonth()]} : ${n.label}">
        <span class="cal-n">${j.date.getDate()}${premier ? ' <small>' + MOIS[j.date.getMonth()].slice(0, 4) + '.</small>' : ''}</span>
        <span class="cal-icons">${j.evenement ? '<i class="ev" title="' + esc(j.evenement) + '"></i>' : ''}${state.alertes[j.key] ? '<i class="bell"></i>' : ''}</span>
      </button>`;
    });
    h += `</div>
      <button class="lien-sejour" data-sejour="1">${state.choixSejour ? (state.choixSejour.length ? 'Maintenant, touche ton jour de départ' : 'Touche ton jour d\'arrivée') : state.sejour ? 'Changer mes dates de séjour' : 'Indiquer mes dates de séjour'}</button>`;

    const j = AGENDA.find((x) => x.key === state.jour);
    if (j) {
      const alerte = state.alertes[j.key];
      h += `<div class="jour">
        <div class="jour-top"><div>
          <div class="jour-titre">${JOURS_LONGS[j.wd]} ${j.date.getDate()} ${MOIS[j.date.getMonth()]}</div>
          ${j.evenement ? `<div class="jour-ev">${esc(j.evenement)}</div>` : ''}
        </div>${pastille(j.niveau)}</div>
        <p class="conseil">${conseil(j)}</p>
        <button class="alerte ${alerte ? 'on' : ''}" data-alerte="${j.key}" aria-pressed="${!!alerte}">${alerte ? 'Alerte activée : on te prévient la veille' : 'Me prévenir si la prévision change'}</button>
        <div class="jour-lieux">`;
      j.lieux.forEach((x) => {
        const l = lieux[x.id];
        h += `<button class="jl" data-lieu-jour="${x.id}" data-jour-lieu="${j.key}">
          <span class="jl-g"><span class="venue">${esc(l.nom)}</span>
          <small>${x.titre ? esc(x.titre) + (x.tetes.length ? ' · ' + x.tetes.map(lienDj1).join(', ') : '') : 'Line-up pas encore publié'}</small>
          <small>${l.experience === 'show' ? 'Lieu-spectacle · on regarde' : (l.type === 'plage' ? 'Beach club' : 'Club') + ' · on danse'}</small></span>
          ${pastille(x.niveau, true)}
        </button>`;
      });
      if (!j.lieux.length) h += '<div class="empty">Aucune soirée prévue.</div>';
      h += `</div></div>`;
    }
    if (state.sejour) {
      const nuits = AGENDA.filter((x) => dansSejour(x.key));
      const fmt = (k) => { const d = new Date(k + 'T12:00:00'); return d.getDate() + ' ' + MOIS[d.getMonth()]; };
      const meilleures = [...nuits].sort((a, b) => b.niveau - a.niveau).slice(0, 3);
      h += `<div class="section-title" id="ton-sejour">Ton séjour <small>${nuits.length} ${nuits.length > 1 ? 'nuits' : 'nuit'}</small></div>
        <p class="conseil">Du <b>${fmt(state.sejour[0])}</b> au <b>${fmt(state.sejour[1])}</b>.${meilleures.length ? ` Tes plus grosses soirées : ${meilleures.map((x) => `<b>${JOURS_LONGS[x.wd].toLowerCase()} ${x.date.getDate()}</b>`).join(', ')}.` : ''}</p>
        <div class="plan-sejour">`;
      nuits.forEach((x) => {
        const top = x.lieux.slice(0, 3);
        h += `<button class="ps-jour ${state.jour === x.key ? 'sel' : ''}" data-jour="${x.key}">
          <span class="ps-tete"><span class="ps-date"><b>${JOURS_LONGS[x.wd]} ${x.date.getDate()}</b> ${MOIS[x.date.getMonth()]}</span>${pastille(x.niveau, true)}</span>
          ${x.evenement ? `<span class="ps-ev">${esc(x.evenement)}</span>` : ''}
          <span class="ps-lieux">${top.length ? top.map((y) => `<span class="ps-l"><i class="niv-dot niv-${NIVEAUX[y.niveau].code}"></i>${esc(lieux[y.id].nom)}${y.titre ? ' · <small>' + esc(y.titre) + '</small>' : ''}</span>`).join('') : '<span class="ps-l">Peu de soirées ce soir-là</span>'}</span>
        </button>`;
      });
      h += `</div>`;
    }
    h += `<p class="demo-note">Démo : seul le jeudi 1er octobre a un line-up réel. Les autres jours, les ouvertures et les prévisions sont simulées. Dans l'appli, la prévision combinera line-ups annoncés, jours fériés, vacances et historique d'affluence.</p>`;
    $('#screen-agenda').innerHTML = h;
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2600);
  }

  // ---------- Saison 2025 réelle : calendrier, tendances, import/export du tableau
  const S0 = window.SAISON2025 || { noms: {}, zones: {}, lignes: [] };
  const NOM_VERS_ID = {};
  Object.keys(S0.noms).forEach((id) => { NOM_VERS_ID[S0.noms[id].toLowerCase()] = id; });
  const NIV_TXT = { vert: 0, orange: 1, rouge: 2, noir: 3, fluide: 0, 'chargé': 1, 'très chargé': 2, 'saturé': 3, 'peu de monde': 0, 'du monde': 1, 'beaucoup de monde': 2, '0': 0, '1': 1, '2': 2, '3': 3 };
  const TYPES = ['normal', 'opening', 'closing'];
  const MOIS_SAISON = [3, 4, 5, 6, 7, 8, 9];
  const JOURS_ORD = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

  function chargerSaison() {
    const perso = store.get('saison2025', null);
    const src = perso && perso.lignes ? perso : S0;
    return {
      perso: !!(perso && perso.lignes),
      lignes: src.lignes.map((r) => ({ date: r[0], lieu: r[1], soiree: r[2], type: r[3], djs: r[4], niveau: r[5], reel: !!r[6], notes: r[7] || '' }))
    };
  }
  let SAISON = chargerSaison();
  Object.assign(state, { annee: store.get('annee', 'annee'), vue25: 'cal', mois25: 7, jour25: '2025-08-15' });

  const nomLieu = (id) => S0.noms[id] || (lieux[id] && lieux[id].nom) || id;
  const zoneLieu = (id) => S0.zones[id] || 'Autre';
  const parJour = () => {
    const m = {};
    SAISON.lignes.forEach((r) => { (m[r.date] = m[r.date] || []).push(r); });
    return m;
  };
  // Niveau d'un jour façon Bison Futé : moyenne des soirées du jour, comparée au reste de la saison
  // (30 % des jours en vert, 30 % en orange, 25 % en rouge, 15 % en noir).
  const moyJour = (rs) => rs.reduce((a, r) => a + r.niveau, 0) / rs.length;
  let SEUILS = null;
  function seuils() {
    if (SEUILS) return SEUILS;
    const v = Object.values(parJour()).filter((rs) => rs.length >= 3).map(moyJour).sort((a, b) => a - b);
    const q = (p) => v.length ? v[Math.min(v.length - 1, Math.floor(p * v.length))] : 1;
    SEUILS = [q(0.3), q(0.6), q(0.85)];
    return SEUILS;
  }
  function niveauJour(rs) {
    if (!rs || !rs.length) return -1;
    const m = moyJour(rs), s = seuils();
    return m < s[0] ? 0 : m < s[1] ? 1 : m < s[2] ? 2 : 3;
  }
  const barres = (counts) => {
    const tot = counts.reduce((a, b) => a + b, 0) || 1;
    return `<span class="stack">${counts.map((c, i) => c ? `<i class="niv-${NIVEAUX[i].code}" style="width:${(c / tot * 100).toFixed(1)}%" title="${NIVEAUX[i].label} : ${c}"></i>` : '').join('')}</span>`;
  };

  // Saison d'une destination : calendrier jour par jour + tendances, comme la saison 2025 d'Ibiza.
  // 2025 = programme réel ; 2026 = démo (2025 recopié sur le même jour de la semaine) ;
  // Prévisions = la même programmation projetée sur les prochaines dates à venir.
  const decaleJours = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return iso(x); };
  function dateProjetee(r, an) {
    const fixe = /réveillon/i.test(r[2]);
    if (an === '2025') return r[0];
    if (an === '2026') return fixe ? (+r[0].slice(0, 4) + 1) + r[0].slice(4) : decaleJours(r[0], 364);
    const auj = iso(new Date());
    for (let k = 1; k < 6; k++) { const d = fixe ? (+r[0].slice(0, 4) + k) + r[0].slice(4) : decaleJours(r[0], 364 * k); if (d >= auj) return d; }
    return r[0];
  }
  function lignesMonde(an) {
    const sm = SM(); if (!sm) return [];
    return sm.lignes.map((r) => ({ date: dateProjetee(r, an), lieu: r[1], soiree: r[2], type: r[3], djs: r[4], niveau: r[5] }));
  }
  function renderSaisonMonde(an, vueSaison) {
    state.smVue = vueSaison || 'cal';
    const sm = SM(), d = DEST[state.dest], ls = lignesMonde(an), pj = {};
    ls.forEach((r) => { (pj[r.date] = pj[r.date] || []).push(r); });
    const jours = Object.keys(pj).sort();
    const cle = state.dest + an;
    if (state.smCle !== cle) { state.smCle = cle; const auj = iso(new Date()); const j0 = an === 'prev' ? jours.find((k) => k >= auj) : jours.find((k) => pj[k].some((r) => r.niveau >= 2)) || jours[0]; state.smJour = j0; state.smMois = j0 ? new Date(j0 + 'T12:00:00').getMonth() : MOIS_NOW; state.smAn = j0 ? +j0.slice(0, 4) : new Date().getFullYear(); }
    let h = toggleAnnee() + `${an === '2026' ? `<p class="conseil sm-titre">Saison 2026 · ${esc(d.nom)}</p>` : ''}
      <div class="legende">${NIVEAUX.map((n) => `<span><i class="niv-dot niv-${n.code}"></i>${n.label}</span>`).join('')}</div>`;
    if (an === 'prev') h += `<p class="conseil">Prévisions pour ${esc(d.nom)} : les prochaines dates, d'après la programmation de la saison passée.</p>`;
    h += (state.smVue === 'tend') ? tendancesMonde(ls, sm) : calMonde(an, pj, jours, sm, d);
    h += `<div class="section-title">Ces données</div><p class="conseil">${ls.length} soirées sur ${jours.length} jours.${state.dest === 'ibiza' ? ' <button class="lien-demo" data-annee="2025">Voir la saison 2025 d\'origine (télécharger, importer ton tableau)</button>' : ''}</p>
      <p class="demo-note">${esc(sm.source)}${an === '2025' ? '' : ' <b>Démo :</b> c\'est le programme 2025 recopié sur le même jour de la semaine (le Réveillon reste le 31 décembre), pour voir comment l\'appli fonctionne. Les vraies dates le remplaceront.'} L'affluence est une estimation (taille du lieu, têtes d'affiche, mois, jour), pas une mesure.</p>`;
    $('#screen-agenda').innerHTML = h;
  }
  function calMonde(an, pj, jours, sm, d) {
    const ABR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    const moisListe = [...new Set(jours.map((k) => k.slice(0, 7)))].sort(), annees = new Set(moisListe.map((k) => k.slice(0, 4)));
    const mm = state.smAn + '-' + String(state.smMois + 1).padStart(2, '0');
    let h = `<div class="mois-grille sm-mois" role="group" aria-label="Mois">${moisListe.map((k) => { const [y, m] = k.split('-').map(Number);
        return `<button class="mois-btn ${k === mm ? 'on' : ''}" data-sm-mois="${k}" aria-pressed="${k === mm}">${ABR[m - 1]}${annees.size > 1 ? ' ' + y : ''}</button>`; }).join('')}</div>
      <div class="cal" role="grid" aria-label="Calendrier ${MOIS[state.smMois]} ${state.smAn}">${JOURS.map((j) => `<div class="cal-h">${j}</div>`).join('')}`;
    const premier = new Date(state.smAn, state.smMois, 1), decal = (premier.getDay() + 6) % 7, nb = new Date(state.smAn, state.smMois + 1, 0).getDate();
    for (let i = 0; i < decal; i++) h += '<span></span>';
    for (let j = 1; j <= nb; j++) {
      const key = iso(new Date(state.smAn, state.smMois, j)), rs = pj[key], n = rs ? Math.max(...rs.map((r) => r.niveau)) : -1;
      const evt = rs && rs.some((r) => r.type === 2) ? 'closing' : rs && rs.some((r) => r.type === 1) ? 'opening' : '';
      h += n < 0 ? `<span class="cal-d vide"><span class="cal-n">${j}</span></span>`
        : `<button class="cal-d niv-${NIVEAUX[n].code} ${state.smJour === key ? 'sel' : ''}" data-sm-jour="${key}" aria-label="${j} ${MOIS[state.smMois]} : ${rs.length} soirée${rs.length > 1 ? 's' : ''}"><span class="cal-n">${j}</span><span class="cal-icons">${evt ? '<i class="ev"></i>' : ''}${rs.length > 1 ? `<b class="sm-nb">${rs.length}</b>` : ''}</span></button>`;
    }
    h += '</div>';
    const rs = (pj[state.smJour] || []).slice().sort((a, b) => b.niveau - a.niveau);
    if (rs.length) {
      const dj = new Date(state.smJour + 'T12:00:00');
      h += `<div class="jour"><div class="jour-top"><div><div class="jour-titre">${JOURS_LONGS[(dj.getDay() + 6) % 7]} ${dj.getDate()} ${MOIS[dj.getMonth()]} ${dj.getFullYear()}</div>
        <div class="jour-ev">${rs.length} soirée${rs.length > 1 ? 's' : ''} à ${esc(d.nom)}${an === '2025' ? '' : an === 'prev' ? ' · prévision' : ' · démo'}</div></div>${pastille(Math.max(...rs.map((r) => r.niveau)))}</div><div class="jour-lieux">`;
      rs.forEach((r) => {
        h += `<div class="jl"><span class="jl-g"><span class="venue">${esc(sm.noms[r.lieu] || r.lieu)}${r.type ? ` <span class="badge ${r.type === 2 ? 'b-soon' : 'b-ok'}">${TYPES[r.type]}</span>` : ''}</span>
          ${r.soiree ? `<small>${esc(r.soiree)}</small>` : ''}<small class="djs">${r.djs ? lienDjs(r.djs) : 'DJ non annoncés'}</small></span>
          <span style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">${pastille(r.niveau, true)}<small class="src">estimé</small></span></div>`;
      });
      h += '</div></div>';
    }
    return h;
  }
  function tendancesMonde(L, sm) {
    if (!L.length) return '<div class="empty">Pas encore de soirées relevées.</div>';
    const grp = (keyFn, ordre) => { const g = {}; L.forEach((r) => { const k = keyFn(r); (g[k] = g[k] || [0, 0, 0, 0])[r.niveau]++; });
      return (ordre || Object.keys(g)).filter((k) => g[k]).map((k) => ({ k, c: g[k], n: g[k].reduce((a, b) => a + b, 0), plein: (g[k][2] + g[k][3]) / g[k].reduce((a, b) => a + b, 0) })); };
    const bloc = (titre, items, lab) => `<div class="section-title">${titre} <small>soirées · % pleines</small></div><div class="tend">` +
      items.map((x) => `<div class="tl"><span class="tl-k">${lab(x.k)}</span>${barres(x.c)}<span class="tl-v">${x.n} · ${Math.round(x.plein * 100)} %</span></div>`).join('') + '</div>';
    const mois = grp((r) => r.date.slice(0, 7)).sort((a, b) => a.k.localeCompare(b.k));
    const jours = grp((r) => (new Date(r.date + 'T12:00:00').getDay() + 6) % 7, ['0', '1', '2', '3', '4', '5', '6']);
    const lieuxT = grp((r) => r.lieu).sort((a, b) => b.plein - a.plein || b.n - a.n);
    const djCount = {}; L.forEach((r) => { const t = (r.djs || '').split(',')[0].trim(); if (t) t.split(/\s+B2B\s+/i).forEach((x) => { djCount[x] = (djCount[x] || 0) + 1; }); });
    const topDj = Object.entries(djCount).sort((a, b) => b[1] - a[1]).slice(0, 10), maxDj = topDj.length ? topDj[0][1] : 1;
    const mj = jours.slice().sort((a, b) => b.plein - a.plein)[0];
    let h = `<p class="conseil">Les soirées les plus pleines tombent le <b>${JOURS_ORD[+mj.k].toLowerCase()}</b> (${Math.round(mj.plein * 100)} % de soirées rouges ou noires).</p>`;
    h += bloc('Par mois', mois, (k) => { const [y, m] = k.split('-').map(Number); return Maj(MOIS[m - 1]) + ' ' + y; });
    h += bloc('Par jour de la semaine', jours, (k) => JOURS_ORD[+k]);
    h += bloc('Par lieu', lieuxT, (k) => esc(sm.noms[k] || k));
    h += `<div class="section-title">DJ les plus présents <small>soirées en tête d'affiche</small></div><div class="tend">` + topDj.map(([n, c]) =>
      `<div class="tl"><span class="tl-k">${lienDjs(n)}</span><span class="stack"><i class="niv-orange" style="width:${(c / maxDj * 100).toFixed(0)}%"></i></span><span class="tl-v">${c}</span></div>`).join('') + '</div>';
    return h;
  }
  document.addEventListener('click', (e) => {
    const an = state.annee === 'prev' ? 'prev' : '2026', vu = state.annee === 'tend' ? 'tend' : 'cal';
    const m = e.target.closest('[data-sm-mois]'); if (m) { const [y, mo] = m.dataset.smMois.split('-').map(Number); state.smAn = y; state.smMois = mo - 1; renderSaisonMonde(an, vu); return; }
    const j = e.target.closest('[data-sm-jour]'); if (j) { state.smJour = j.dataset.smJour; renderSaisonMonde(an, vu); return; }
  });

  function renderSaison() {
    const vue = (k, l) => `<button class="seg ${state.vue25 === k ? 'on' : ''}" data-vue25="${k}" aria-pressed="${state.vue25 === k}">${l}</button>`;
    let h = toggleAnnee() + `<div class="segs" role="group" aria-label="Affichage" style="margin-top:8px">${vue('cal', 'Calendrier')}${vue('tend', 'Tendances')}</div>
      <div class="legende">${NIVEAUX.map((n) => `<span><i class="niv-dot niv-${n.code}"></i>${n.label}</span>`).join('')}</div>`;
    h += state.vue25 === 'tend' ? renderTendances() : renderCal25();
    h += `<div class="section-title">Tes données</div>
      <p class="conseil">${SAISON.lignes.length} soirées sur ${Object.keys(parJour()).length} jours${SAISON.perso ? ', <b>ton tableau importé</b>' : ', données d\'origine'}. Ouvre le tableau dans Numbers ou Excel, remplis la colonne <b>affluence_reelle</b> (vert, orange, rouge ou noir) avec ce que tu sais, puis réimporte-le : tes valeurs remplacent l'estimation.</p>
      <div class="actions-25">
        <button class="alerte" data-export25="1">Télécharger le tableau</button>
        <label class="alerte import">Importer mon tableau<input type="file" accept=".csv,text/csv" id="import25" hidden></label>
        ${SAISON.perso ? '<button class="alerte" data-reset25="1">Revenir aux données d\'origine</button>' : ''}
      </div>
      <p class="demo-note">Programme réel de la saison 2025 (calendrier Ibiza Spotlight, du 25 avril au 18 octobre ; DC10, Café Mambo, Café del Mar et Blue Marlin n'y figurent pas). L'affluence est une estimation (taille du lieu, mois, jour, têtes d'affiche, opening ou closing), pas une mesure, tant que tu ne la remplaces pas par tes données.</p>`;
    $('#screen-agenda').innerHTML = h;
  }

  function renderCal25() {
    const pj = parJour();
    const m = state.mois25;
    const ABR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    const actifs = new Set(Object.keys(pj).map((k) => +k.slice(5, 7) - 1));
    const nav = ABR.map((ab, x) => `<button class="mois-btn ${x === m ? 'on' : ''} ${actifs.has(x) ? '' : 'hors'}" data-mois25="${x}" aria-pressed="${x === m}" aria-label="${MOIS[x]} 2025${actifs.has(x) ? '' : ', hors saison'}">${ab}</button>`).join('');
    let h = `<div class="mois-grille" role="group" aria-label="Mois">${nav}</div>
      ${actifs.has(m) ? '' : '<p class="conseil hors-saison">Hors saison : pas de soirée relevée ce mois-ci. La saison 2025 va du 25 avril au 18 octobre.</p>'}
      <div class="cal" role="grid" aria-label="Calendrier ${MOIS[m]} 2025">${JOURS.map((j) => `<div class="cal-h">${j}</div>`).join('')}`;
    const premier = new Date(2025, m, 1), decal = (premier.getDay() + 6) % 7, nb = new Date(2025, m + 1, 0).getDate();
    for (let i = 0; i < decal; i++) h += '<span></span>';
    for (let d = 1; d <= nb; d++) {
      const key = iso(new Date(2025, m, d)), rs = pj[key], n = niveauJour(rs);
      const evt = rs && rs.some((r) => r.type === 2) ? 'closing' : rs && rs.some((r) => r.type === 1) ? 'opening' : '';
      h += n < 0 ? `<span class="cal-d vide" aria-label="${d} : pas de données"><span class="cal-n">${d}</span></span>`
        : `<button class="cal-d niv-${NIVEAUX[n].code} ${state.jour25 === key ? 'sel' : ''}" data-jour25="${key}" aria-label="${d} ${MOIS[m]} : ${NIVEAUX[n].label}${evt ? ', ' + evt : ''}">
          <span class="cal-n">${d}</span><span class="cal-icons">${evt ? '<i class="ev" title="' + evt + '"></i>' : ''}</span></button>`;
    }
    h += '</div>';
    const rs = (pj[state.jour25] || []).slice().sort((a, b) => b.niveau - a.niveau);
    if (rs.length) {
      const d = new Date(state.jour25 + 'T12:00:00');
      h += `<div class="jour"><div class="jour-top"><div><div class="jour-titre">${JOURS_LONGS[(d.getDay() + 6) % 7]} ${d.getDate()} ${MOIS[d.getMonth()]} 2025</div>
        <div class="jour-ev">${rs.length} soirées</div></div>${pastille(niveauJour(rs))}</div><div class="jour-lieux">`;
      rs.forEach((r) => {
        h += `<div class="jl"><span class="jl-g"><span class="venue">${esc(nomLieu(r.lieu))}${r.type ? ` <span class="badge ${r.type === 2 ? 'b-soon' : 'b-ok'}">${TYPES[r.type]}</span>` : ''}</span>
          <small>${esc(r.soiree)}</small><small class="djs">${r.djs ? lienDjs(r.djs) : 'DJ non annoncés'}</small>
          ${r.notes ? `<small>Note : ${esc(r.notes)}</small>` : ''}</span>
          <span style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">${pastille(r.niveau, true)}<small class="src">${r.reel ? 'ta donnée' : 'estimé'}</small></span></div>`;
      });
      h += '</div></div>';
    }
    return h;
  }

  function renderTendances() {
    const L = SAISON.lignes;
    const grp = (keyFn, ordre) => {
      const g = {};
      L.forEach((r) => { const k = keyFn(r); (g[k] = g[k] || [0, 0, 0, 0])[r.niveau]++; });
      return (ordre || Object.keys(g)).filter((k) => g[k]).map((k) => ({ k, c: g[k], n: g[k].reduce((a, b) => a + b, 0), plein: (g[k][2] + g[k][3]) / g[k].reduce((a, b) => a + b, 0) }));
    };
    const bloc = (titre, sous, items, lab) => `<div class="section-title">${titre} <small>${sous}</small></div><div class="tend">` +
      items.map((x) => `<div class="tl"><span class="tl-k">${lab(x.k)}</span>${barres(x.c)}<span class="tl-v">${x.n} · ${Math.round(x.plein * 100)} %</span></div>`).join('') + '</div>';
    const mois = grp((r) => +r.date.slice(5, 7) - 1, MOIS_SAISON.map(String)).map((x) => ({ ...x, k: +x.k }));
    const jours = grp((r) => (new Date(r.date + 'T12:00:00').getDay() + 6) % 7, [0, 1, 2, 3, 4, 5, 6].map(String));
    const zones = grp((r) => zoneLieu(r.lieu)).sort((a, b) => b.plein - a.plein);
    const lieuxT = grp((r) => r.lieu).sort((a, b) => b.plein - a.plein || b.n - a.n);
    // Têtes d'affiche : le premier nom annoncé de chaque soirée (B2B séparés)
    const djCount = {};
    L.forEach((r) => {
      const tete = r.djs.split(',')[0].trim();
      if (tete) tete.split(/\s+B2B\s+/i).forEach((d) => { djCount[d] = (djCount[d] || 0) + 1; });
    });
    const topDj = Object.entries(djCount).sort((a, b) => b[1] - a[1]).slice(0, 12);
    const maxDj = topDj.length ? topDj[0][1] : 1;
    const meilleurJour = jours.slice().sort((a, b) => b.plein - a.plein)[0];
    const meilleurMois = mois.slice().sort((a, b) => b.plein - a.plein)[0];
    let h = `<p class="conseil">Les soirées les plus pleines tombent le <b>${JOURS_ORD[+meilleurJour.k].toLowerCase()}</b> (${Math.round(meilleurJour.plein * 100)} % de soirées rouges ou noires) et au mois d'<b>${MOIS[meilleurMois.k]}</b>. Chaque barre montre la part de soirées avec peu de monde, du monde, beaucoup de monde ou saturées. Le chiffre indique le nombre de soirées, puis la part de soirées pleines.</p>`;
    h += bloc('Par mois', 'soirées · % pleines', mois, (k) => MOIS[k].charAt(0).toUpperCase() + MOIS[k].slice(1));
    h += bloc('Par jour de la semaine', 'soirées · % pleines', jours, (k) => JOURS_ORD[+k]);
    h += bloc('Par zone', 'de la plus pleine à la plus calme', zones, (k) => esc(k));
    h += bloc('Par lieu', 'de la plus pleine à la plus calme', lieuxT, (k) => esc(nomLieu(k)));
    h += `<div class="section-title">Têtes d'affiche les plus programmées <small>nombre de dates</small></div><div class="tend">` +
      topDj.map(([d, n]) => `<div class="tl"><span class="tl-k">${lienDj1(d)}</span><span class="stack"><i class="dj-bar" style="width:${(n / maxDj * 100).toFixed(1)}%" title="${esc(d)} : ${n} dates"></i></span><span class="tl-v">${n}</span></div>`).join('') + '</div>';
    return h;
  }

  // Lecture d'un CSV (séparateur ; ou ,) avec guillemets
  function lireCSV(txt) {
    txt = txt.replace(/^﻿/, '');
    const sep = (txt.split('\n')[0].match(/;/g) || []).length >= (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    const out = []; let row = [], cell = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (q) { if (c === '"' && txt[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cell); out.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); out.push(row); }
    return out.filter((r) => r.some((x) => x.trim()));
  }

  function importer(fichier) {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const rows = lireCSV(String(fr.result));
        const tete = rows.shift().map((x) => x.trim().toLowerCase());
        const col = (n) => tete.indexOf(n);
        const need = ['date', 'lieu', 'soiree'];
        if (need.some((n) => col(n) < 0)) { toast('Colonnes manquantes : date, lieu, soiree'); return; }
        const lignes = [];
        rows.forEach((r) => {
          const nom = (r[col('lieu')] || '').trim();
          const id = NOM_VERS_ID[nom.toLowerCase()] || nom.toLowerCase().replace(/[^a-z0-9]+/g, '');
          if (!S0.noms[id] && nom) S0.noms[id] = nom;
          if (col('zone') >= 0 && r[col('zone')] && !S0.zones[id]) S0.zones[id] = r[col('zone')].trim();
          const reelle = col('affluence_reelle') >= 0 ? (r[col('affluence_reelle')] || '').trim().toLowerCase() : '';
          const estimee = col('affluence_estimee') >= 0 ? (r[col('affluence_estimee')] || '').trim().toLowerCase() : '';
          const niv = NIV_TXT[reelle] ?? NIV_TXT[estimee] ?? 0;
          const type = Math.max(0, TYPES.indexOf((r[col('type')] || 'normal').trim().toLowerCase()));
          const date = (r[col('date')] || '').trim();
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
          lignes.push([date, id, (r[col('soiree')] || '').trim(), type, col('djs') >= 0 ? (r[col('djs')] || '').trim() : '', niv, NIV_TXT[reelle] !== undefined, col('notes') >= 0 ? (r[col('notes')] || '').trim() : '']);
        });
        if (!lignes.length) { toast('Aucune ligne lisible dans ce fichier'); return; }
        store.set('saison2025', { lignes });
        SAISON = chargerSaison(); SEUILS = null; INDEX_DJ = null;
        renderSaison();
        toast(lignes.length + ' soirées importées');
      } catch (err) { toast('Impossible de lire ce fichier'); }
    };
    fr.readAsText(fichier, 'utf-8');
  }

  function exporter() {
    const JRS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
    const cel = (v) => /[;"\n]/.test(v) ? '"' + String(v).replace(/"/g, '""') + '"' : v;
    const lignes = [['date', 'jour', 'lieu', 'zone', 'soiree', 'type', 'djs', 'affluence_estimee', 'affluence_reelle', 'notes'].join(';')];
    SAISON.lignes.forEach((r) => {
      const wd = (new Date(r.date + 'T12:00:00').getDay() + 6) % 7;
      lignes.push([r.date, JRS[wd], nomLieu(r.lieu), zoneLieu(r.lieu), r.soiree, TYPES[r.type], r.djs, r.reel ? '' : NIVEAUX[r.niveau].code, r.reel ? NIVEAUX[r.niveau].code : '', r.notes].map(cel).join(';'));
    });
    const blob = new Blob(['﻿' + lignes.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'saison-2025.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }

  function clicSaison(e) {
    const an = e.target.closest('[data-annee]');
    if (an) { state.annee = an.dataset.annee; store.set('annee', state.annee); renderAgenda(); return true; }
    if (state.annee === 'annee') return clicAnnee(e);
    if (state.annee !== '2025') return false;
    const v = e.target.closest('[data-vue25]');
    if (v) { state.vue25 = v.dataset.vue25; renderSaison(); return true; }
    const mo = e.target.closest('[data-mois25]');
    if (mo) {
      state.mois25 = +mo.dataset.mois25;
      const jours = Object.keys(parJour()).filter((k) => +k.slice(5, 7) - 1 === state.mois25).sort();
      state.jour25 = jours[0] || null;
      renderSaison(); return true;
    }
    const j = e.target.closest('[data-jour25]');
    if (j) { state.jour25 = j.dataset.jour25; renderSaison(); return true; }
    if (e.target.closest('[data-export25]')) { exporter(); return true; }
    if (e.target.closest('[data-reset25]')) { try { localStorage.removeItem('setly.saison2025'); } catch (err) { /* */ } SAISON = chargerSaison(); SEUILS = null; INDEX_DJ = null; renderSaison(); toast('Données d\'origine rétablies'); return true; }
    return e.target.closest('label.import') ? true : false;
  }
  document.addEventListener('change', (e) => { if (e.target.id === 'import25' && e.target.files[0]) importer(e.target.files[0]); });

  function clicAgenda(e) {
    const sd = e.target.closest('[data-sud-dep]');
    if (sd) { state.sudDep = sd.dataset.sudDep; renderAgendaSud(); return true; }
    const st = e.target.closest('[data-sud-type]');
    if (st) { const k = st.dataset.sudType; state.sudTypes = k === 'tout' ? [] : [k]; listeAgendaSud(); return true; }
    if (clicSaison(e)) return true;
    const env = e.target.closest('[data-envie]');
    if (env) { state.envie = env.dataset.envie; store.set('envie', state.envie); renderAgenda(); return true; }
    const sej = e.target.closest('[data-sejour]');
    if (sej) { state.choixSejour = []; renderAgenda(); toast('Touche ton jour d\'arrivée dans le calendrier'); return true; }
    const jr = e.target.closest('[data-jour]');
    if (jr) {
      const k = jr.dataset.jour;
      if (state.choixSejour) {
        state.choixSejour.push(k);
        if (state.choixSejour.length === 1) toast('Maintenant, touche ton jour de départ');
        if (state.choixSejour.length === 2) {
          state.sejour = state.choixSejour.sort(); state.choixSejour = null; store.set('sejour', state.sejour);
          toast('Séjour enregistré : ton programme jour par jour est en dessous');
          state.jour = k; renderAgenda();
          setTimeout(() => { const t = document.getElementById('ton-sejour'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
          return true;
        }
      }
      state.jour = k; renderAgenda(); return true;
    }
    const al = e.target.closest('[data-alerte]');
    if (al) {
      const k = al.dataset.alerte;
      if (state.alertes[k]) delete state.alertes[k]; else state.alertes[k] = true;
      store.set('alertes', state.alertes);
      renderAgenda();
      toast(state.alertes[k] ? 'Alerte activée : notification la veille au soir' : 'Alerte retirée');
      return true;
    }
    const jl = e.target.closest('[data-lieu-jour]');
    if (jl) {
      if (jl.dataset.jourLieu === '2026-10-01') ouvrirLieu(jl.dataset.lieuJour);
      else toast('Line-up pas encore publié pour ce soir-là');
      return true;
    }
    return false;
  }

  // ---------- Profil et niveaux (Disque → Casque → Platine → DJ, chacun en bronze, argent, or)
  const OBJETS = [
    { nom: 'Disque', icone: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r=".6"/>' },
    { nom: 'Casque', icone: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>' },
    { nom: 'Platine', icone: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="10" cy="12" r="4"/><circle cx="10" cy="12" r="1"/><path d="M17 8v7"/>' },
    { nom: 'Cabine', icone: '<path d="M3 11h18v9H3z"/><circle cx="8" cy="7" r="3"/><circle cx="16" cy="7" r="3"/><path d="M7 15h10"/>' }
  ];
  const METAUX = [
    { nom: 'bronze', couleur: '#C98A55' },
    { nom: 'argent', couleur: '#C9CED6' },
    { nom: 'or', couleur: '#F2C94C' }
  ];
  const NIVEAUX_PROFIL = [];
  OBJETS.forEach((o, i) => METAUX.forEach((m, j) => NIVEAUX_PROFIL.push({ objet: o, metal: m, rang: i * 3 + j })));
  const PALIERS = [0, 50, 110, 190, 280, 380, 500, 650, 830, 1030, 1250, 1500];
  // Destinations : chaque secteur a sa saison, l'appli travaille toute l'année
  const DESTINATIONS = [
    { id: 'ibiza', nom: 'Ibiza', saison: 'mai à octobre' },
    { id: 'mykonos', nom: 'Mykonos', saison: 'juin à septembre' },
    { id: 'tulum', nom: 'Tulum', saison: 'décembre à avril' },
    { id: 'miami', nom: 'Miami', saison: 'hiver et Miami Music Week en mars' },
    { id: 'dubai', nom: 'Dubaï', saison: 'novembre à avril' },
    { id: 'phuket', nom: 'Phuket', saison: 'novembre à avril' }
  ];
  const nomDest = (p) => p.ville ? p.ville : p.destination === 'autre' ? (p.destinationAutre || 'Ailleurs') : (DESTINATIONS.find((d) => d.id === p.destination) || {}).nom || '';
  const STYLES = ['House', 'Tech house', 'Techno', 'Afro house', 'Melodic', 'Disco & funk', 'EDM', 'Trance', 'Latino'];
  // Tous les genres (inspirés des catégories SoundCloud), en cartes illustrées qu'on fait défiler
  const GENRES = ['House', 'Deep house', 'Tech house', 'Techno', 'Hard techno', 'Melodic', 'Afro house', 'Amapiano', 'Minimal', 'Progressive', 'Trance', 'Disco & funk', 'Nu disco', 'EDM', 'Dance', 'Drum & bass', 'Dubstep', 'Bass music', 'UK garage', 'Électro', 'Ambient', 'Hip-hop & rap', 'Trap', 'R&B & soul', 'Pop', 'Latino', 'Reggaeton', 'Dancehall', 'Reggae', 'Afrobeats', 'Rock', 'Indie', 'Metal', 'Jazz & blues', 'Classique', 'Musiques du monde', 'Lo-fi'];
  const _visuG = {};
  function visuGenre(g) {
    if (_visuG[g]) return _visuG[g];
    let h = 5; for (const ch of g) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
    const pals = [['#FF4FA3', '#7B2FFF'], ['#FF8A3D', '#FF2D55'], ['#3DD6C6', '#1E6FFF'], ['#F2C53A', '#FF6B00'], ['#B23DFF', '#1E0A3C'], ['#00E5FF', '#7B2FFF'], ['#3DF28A', '#0A6B5C'], ['#FF2D55', '#2A0010']];
    const t = g.toLowerCase(), c = /techno|minimal|hard|metal/.test(t) ? pals[4] : /house|disco|funk|garage/.test(t) ? pals[1] : /afro|amapiano|reggae|dancehall|latino|monde/.test(t) ? pals[3] : /rap|trap|r&b/.test(t) ? pals[5] : /trance|progressive|melodic|ambient|lo-fi/.test(t) ? pals[2] : /drum|dubstep|bass|électro/.test(t) ? pals[6] : /rock|indie|pop/.test(t) ? pals[0] : pals[h % 8];
    const m = h % 4;
    const motif = m === 0 ? Array.from({ length: 14 }, (_, i) => { const hh = 8 + ((h >> (i % 16)) % 34); return `<rect x="${6 + i * 8}" y="${70 - hh}" width="5" height="${hh}" rx="2" fill="#fff" opacity=".55"/>`; }).join('')
      : m === 1 ? [18, 30, 42, 54].map((r) => `<circle cx="98" cy="20" r="${r}" fill="none" stroke="#fff" stroke-width="2.5" opacity="${0.6 - r / 120}"/>`).join('')
      : m === 2 ? `<path d="M0 52 L14 38 L28 56 L42 30 L56 50 L70 26 L84 46 L98 22 L120 40" fill="none" stroke="#fff" stroke-width="3" opacity=".55" stroke-linejoin="round"/>`
      : `<circle cx="96" cy="30" r="22" fill="none" stroke="#fff" stroke-width="10" opacity=".25"/><circle cx="96" cy="30" r="5" fill="#fff" opacity=".7"/>` + `<path d="M0 64 Q30 40 60 64 T120 60" fill="none" stroke="#fff" stroke-width="2" opacity=".4"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient></defs><rect width="120" height="80" fill="url(#g)"/>${motif}<rect width="120" height="80" fill="url(#g)" opacity=".15"/></svg>`;
    return (_visuG[g] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  }

  // Loupe : sur les fiches profil, toucher ou survoler un petit avatar, un style ou un pin l'affiche en grand au-dessus du doigt
  (function () {
    let loupe = null, cible = null;
    const SEL = '.profil-form .av-illus-chip, .profil-form .genre-carte:not(.sm-grille .genre-carte), .profil-form .choix-pin'; // pas de loupe dans la page Style musical : les cartes sont déjà grandes
    const fermer = () => { if (loupe) { loupe.remove(); loupe = null; } cible = null; };
    const ouvrir = (el) => {
      if (el === cible) return; fermer(); cible = el;
      const r = el.getBoundingClientRect(); loupe = document.createElement('div'); loupe.className = 'loupe';
      const img = el.querySelector('img');
      if (el.classList.contains('genre-carte')) loupe.innerHTML = `<div class="lp-genre" style="background:linear-gradient(180deg,rgba(0,0,0,0) 30%,rgba(5,7,15,.78)),${getComputedStyle(el).getPropertyValue('--gi')} center/cover">${esc(el.textContent.trim())}</div>`;
      else if (el.classList.contains('choix-pin')) loupe.innerHTML = `<div class="lp-pin"><img src="${img.src}" alt=""></div>`;
      else loupe.innerHTML = `<div class="lp-rond"><img src="${img.src}" alt=""></div>`;
      loupe.style.left = Math.min(window.innerWidth - 100, Math.max(100, r.left + r.width / 2)) + 'px';
      loupe.style.top = Math.max(130, r.top - 8) + 'px';
      document.body.appendChild(loupe); requestAnimationFrame(() => loupe && loupe.classList.add('vue'));
    };
    document.addEventListener('pointerover', (e) => { const el = e.target.closest && e.target.closest(SEL); if (el) ouvrir(el); else if (e.pointerType === 'mouse') fermer(); });
    document.addEventListener('pointerdown', (e) => { const el = e.target.closest && e.target.closest(SEL); if (el) ouvrir(el); });
    ['pointerup', 'pointercancel'].forEach((ev) => document.addEventListener(ev, (e) => { if (e.pointerType !== 'mouse') setTimeout(fermer, 450); }));
    document.addEventListener('scroll', fermer, true);
  })();
  function cartesGenres(nom, choisis, type, liste) {
    const sel = choisis || [];
    return `<div class="genres-rang">${(liste || GENRES).map((g) => { const on = sel.includes(g);
      return `<label class="genre-carte ${on ? 'on' : ''}" style="--gi:url('${visuGenre(g)}')"><input type="${type || 'checkbox'}" name="${nom}" value="${esc(g)}" ${on ? 'checked' : ''} hidden><span>${esc(g)}</span><i class="gc-coche" aria-hidden="true"></i></label>`; }).join('')}</div>`;
  }
  // 11/12/2026 : dans la fiche profil, une petite bannière « Style musical » ; un toucher ouvre une page avec tous les styles en quadrillage
  function banniereStyles(styles) {
    const st = (styles || []).filter(Boolean);
    return `<button type="button" class="sm-ban" data-sm-ouvrir="1"><span class="sm-vig">${(st.length ? st.slice(0, 3) : ['House', 'Techno', 'Afro house']).map((g) => `<b style="background-image:url('${visuGenre(g)}')"></b>`).join('')}</span>
      <span class="sm-txt"><strong>${st.length ? esc(st.slice(0, 3).join(', ')) + (st.length > 3 ? ' +' + (st.length - 3) : '') : 'Choisis tes styles'}</strong><small>${st.length ? 'Touche pour changer tes styles' : 'Ton fil de soirées s’adapte à tes goûts'}</small></span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`;
  }
  const stylesCoches = (page) => [...page.querySelectorAll('input[name="styles"]:checked')].map((i) => i.value);
  document.addEventListener('click', (e) => {
    const ouvrir = e.target.closest('[data-sm-ouvrir]');
    if (ouvrir) { const pg = ouvrir.parentNode.querySelector('.sm-page'); if (pg) { pg.hidden = false; document.body.classList.add('sm-ouverte'); pg.scrollTop = 0; } return; }
    const fermer = e.target.closest('[data-sm-fermer], [data-sm-valider]'); if (!fermer) return;
    const pg = fermer.closest('.sm-page'); if (!pg) return;
    const st = stylesCoches(pg);
    pg.hidden = true; document.body.classList.remove('sm-ouverte');
    const ban = pg.parentNode.querySelector('.sm-ban'); if (ban) ban.outerHTML = banniereStyles(st);
    if (st.length && $('#err-styles')) $('#err-styles').hidden = true;
    // Profil déjà créé : les styles sont enregistrés tout de suite, et le fil de l'accueil suit
    if (fermer.dataset.smValider && state.profil && st.length) { state.profil = { ...state.profil, styles: st }; store.set('profil', state.profil); AUTH.sauverFiche(state.profil); toast('Tes styles sont enregistrés'); }
  });
  document.addEventListener('change', (e) => {
    const pg = e.target.closest('.sm-page'); if (pg) { const n = stylesCoches(pg).length, c = pg.querySelector('.sm-compte'); if (c) c.textContent = n + ' choisi' + (n > 1 ? 's' : ''); }
  });
  document.addEventListener('change', (e) => {
    const c = e.target.closest('.genre-carte'); if (!c) return;
    c.closest('.genres-rang').querySelectorAll('.genre-carte').forEach((l) => l.classList.toggle('on', l.querySelector('input').checked));
  });

  Object.assign(state, { typeCompte: store.get('typeCompte', 'banger'), profil: store.get('profil', null), compte: store.get('compte', null), editProfil: false, modeEmail: false, rappelCompte: store.get('rappelCompte', false) });
  const FOURNISSEURS = { apple: 'Apple', google: 'Google', email: 'email' };
  // Comptes Banzic (07/12/2026) : vraie connexion Supabase, sans mot de passe, avec Google ou un lien reçu par e-mail.
  // La fiche Banger est gardée dans la table « bangers » (une ligne par compte) pour la retrouver sur n'importe quel téléphone.
  const AUTH = (() => {
    const C = () => window.BANZIC_DB || {};
    const retour = () => location.origin + location.pathname;
    const lire = () => store.get('session', null), garder = (x) => store.set('session', x);
    const entetes = (tok) => Object.assign({ apikey: C().cle, 'Content-Type': 'application/json' }, tok ? { Authorization: 'Bearer ' + tok } : {});
    const google = () => { location.href = C().url + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(retour()); };
    const lienEmail = (email) => fetch(C().url + '/auth/v1/otp?redirect_to=' + encodeURIComponent(retour()), { method: 'POST', headers: entetes(), body: JSON.stringify({ email, create_user: true }) })
      .then((r) => { if (!r.ok) throw r.status; });
    async function jeton() {
      const x = lire(); if (!x) return null; if (Date.now() < x.exp - 60000) return x.at;
      const r = await fetch(C().url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: entetes(), body: JSON.stringify({ refresh_token: x.rt }) }).catch(() => null);
      if (!r || !r.ok) return null; const j = await r.json();
      garder(Object.assign(x, { at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 })); return x.at;
    }
    // Retour de Google ou du lien e-mail : la session arrive dans l'adresse (#access_token=…), on la range et on nettoie l'adresse
    async function retourConnexion() {
      const h = new URLSearchParams(location.hash.slice(1)); if (!h.get('access_token') && !h.get('error_description')) return null;
      history.replaceState(null, '', retour() + location.search);
      if (h.get('error_description')) return { erreur: h.get('error_description') };
      const at = h.get('access_token'), r = await fetch(C().url + '/auth/v1/user', { headers: entetes(at) }).catch(() => null);
      const u = r && r.ok ? await r.json() : null; if (!u) return null;
      const x = { at, rt: h.get('refresh_token'), exp: Date.now() + (+h.get('expires_in') || 3600) * 1000, id: u.id, email: u.email, fournisseur: (u.app_metadata && u.app_metadata.provider) === 'google' ? 'google' : 'email' };
      garder(x); return x;
    }
    // Fiche Banger dans la base (si la table n'existe pas encore, l'appli continue avec la fiche du téléphone)
    const lireFiche = async () => { const tok = await jeton(), x = lire(); if (!tok) return null;
      const r = await fetch(C().url + '/rest/v1/bangers?select=profil&id=eq.' + x.id, { headers: entetes(tok) }).catch(() => null);
      const j = r && r.ok ? await r.json() : null; return j && j[0] ? nettoyerBase(j[0].profil) : null; };
    const sauverFiche = async (profil) => { const tok = await jeton(), x = lire(); if (!tok || !profil) return;
      const p = Object.assign({}, profil); if (String(p.photo || '').startsWith('data:') && p.photo.length > 150000) p.photo = '';
      fetch(C().url + '/rest/v1/bangers', { method: 'POST', headers: Object.assign(entetes(tok), { Prefer: 'resolution=merge-duplicates,return=minimal' }), body: JSON.stringify({ id: x.id, profil: p }) }).catch(() => {}); };
    const deconnecter = async () => { const tok = await jeton(); if (tok) fetch(C().url + '/auth/v1/logout', { method: 'POST', headers: entetes(tok) }).catch(() => {}); store.set('session', null); };
    const supprimerCompte = async () => { const tok = await jeton(); if (!tok) return true;
      const r = await fetch(C().url + '/rest/v1/rpc/supprimer_mon_compte', { method: 'POST', headers: entetes(tok), body: '{}' }).catch(() => null);
      return !!(r && r.ok); };
    return { google, lienEmail, retourConnexion, lireFiche, sauverFiche, deconnecter, supprimerCompte, session: lire, jeton };
  })();
  window.BANZIC_AUTH = { session: AUTH.session, jeton: AUTH.jeton };
  const invitCompte = (action) => (state.profil && state.profil.pseudo ? 'Connecte-toi à ton compte Banger pour ' : 'Crée ton compte Banger pour ') + action;
  setTimeout(() => AUTH.retourConnexion().then(async (x) => {
    if (!x) return; if (x.erreur) { toast('Connexion impossible : ' + x.erreur); return; }
    state.compte = { fournisseur: x.fournisseur, email: x.email, id: x.id, date: new Date().toISOString().slice(0, 10) }; store.set('compte', state.compte);
    state.lienEnvoye = ''; state.modeEmail = false;
    const f = await AUTH.lireFiche();
    if (f && f.pseudo) { state.profil = f; store.set('profil', f); } else if (state.profil) AUTH.sauverFiche(state.profil);
    setTab('profil'); renderProfil();
    toast(f && f.pseudo ? 'Re-bonjour ' + f.pseudo + ' : tu as retrouvé ta fiche' : 'Compte créé : complète ta fiche Banger');
  }).catch(() => {}), 300);

  // Écran de connexion : Apple, Google, ou email. Démo : la connexion est simulée.
  function ecranConnexion() {
    // 07/12/2026 : arrivée par « Revendiquer ma fiche » d'un DJ → on s'inscrit comme un Banger (carte et avantages Banger),
    // sans le tableau DJ ; le parcours enchaîne ensuite sur la fiche DJ (typeCompte 'dj' gardé en interne)
    const viaRevendication = !!state.nomRevendique && !MON_DJ;
    if (viaRevendication) state.typeCompte = 'dj';
    else state.typeCompte = 'banger';
    return `<div class="connexion">
      <label class="langue-ligne"><span>${T('langue')}</span>${selectLangue()}</label>
      <div class="section-title">${state.profil && state.profil.pseudo ? 'Connecte-toi' : T('creer_compte')}</div>
      ${state.profil && state.profil.pseudo ? `<p class="conseil dj-dabord" style="margin:0 0 4px">Ton profil « ${esc(state.profil.pseudo)} » est sur ce téléphone. Connecte-toi avec Google ou un lien e-mail : il sera gardé dans ton compte, et tu pourras liker, banguer et commenter.</p>` : ''}
      <!-- 07/12/2026 : plus de choix Banger / DJ ici ; tout le monde crée un profil Banger, les DJ cochent « Tu es DJ ? » sur la fiche -->
      ${viaRevendication || (state.profil && state.profil.pseudo) ? '' : `<p class="conseil dj-dabord" style="margin:0 0 4px">🎧 ${T('dj_dabord')}</p>`}
      ${LANCEMENT_GRATUIT ? '' : state.typeCompte === 'dj' && !viaRevendication
        ? `<div class="avantages-banger av-dj"><b class="ab-titre">Tes avantages DJ</b>
          <table class="tab-formules"><thead><tr><th></th><th>DJ Live</th><th class="pro">DJ Pro</th></tr></thead><tbody><tr><th><b>Je mixe maintenant</b><small>te déclarer en un geste quand tu joues</small></th><td class="oui">●</td><td class="oui">●</td></tr><tr><th><b>Ton profil sur la carte en direct</b><small>les Bangers autour te voient</small></th><td class="oui">●</td><td class="oui">●</td></tr><tr><th><b>Bandeau et Check-in</b><small>ton set dans le fil et les départs</small></th><td class="oui">●</td><td class="oui">●</td></tr><tr><th><b>Note de crédibilité</b><small>grandit à chaque set confirmé</small></th><td class="oui">●</td><td class="oui">●</td></tr><tr><th><b>Tes dates à l'avance</b><small>annonce tes soirées dans ton agenda</small></th><td class="non">–</td><td class="oui">●</td></tr><tr><th><b>Tes liens sur ta fiche</b><small>YouTube, SoundCloud, Mixcloud, Twitch, Instagram, TikTok</small></th><td class="non">–</td><td class="oui">●</td></tr><tr><th><b>Tes lives diffusés</b><small>dans « Les DJ en live » de l'accueil</small></th><td class="non">–</td><td class="oui">●</td></tr></tbody><tfoot><tr><th>Par mois</th><td>${FORMULES_DJ.live.prix.replace(' / mois', '')}</td><td class="pro">${FORMULES_DJ.pro.prix.replace(' / mois', '')}</td></tr></tfoot></table>
          <small>Sans engagement. Tu crées d'abord ton profil de base, puis ta fiche DJ, et tu choisis ta formule.</small></div>`
        : `<div class="avantages-banger"><b class="ab-titre">Tes avantages Banger</b>
          <ul><li><i>%</i><span><b>Promos sur les soirées</b>préventes et réductions sur les entrées</span></li>
            <li><i>T</i><span><b>Billets offerts</b>à gagner selon ton niveau</span></li>
            <li><i>★</i><span><b>Invitations VIP</b>entrées et coupe-file aux plus hauts paliers</span></li>
            <li><i>♪</i><span><b>Line-ups en avant-première</b>tu sais avant tout le monde qui joue</span></li></ul>
          <small>Plus tu contribues (tu repères, tu confirmes, tu bangues), plus tu montes de niveau et plus tes avantages grandissent. Avantages en préparation avec les clubs partenaires.</small></div>`}
      <p class="conseil">Un compte garde tes DJ, tes alertes et ta progression, même si tu changes de téléphone. Un seul toucher, pas de mot de passe.</p>
      <button class="btn-compte google" data-connexion="google">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9c-.3 1.4-1 2.5-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.7 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8C3.9 20.6 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.8 14.2c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2V7H2.1C1.4 8.5 1 10.2 1 12s.4 3.5 1.1 5l3.7-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2C17.5 2.1 15 1 12 1 7.7 1 3.9 3.4 2.1 7l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>
        ${T('avec_google')}</button>
      ${state.lienEnvoye ? `<div class="form-email lien-envoye" role="status"><b>📩 ${esc(T('lien_envoye', { e: state.lienEnvoye }))}</b>
          <small>${T('lien_aide')}</small>
          <button type="button" class="btn-ghost" data-lien-autre="1">${T('lien_changer')}</button></div>`
        : state.modeEmail ? `<form id="form-email" class="form-email" novalidate>
          <label class="champ"><span>${T('ton_email')}</span><input class="search" type="email" name="email" placeholder="toi@exemple.com" autocomplete="email"></label>
          <p class="erreur" id="err-email" hidden>Entre une adresse email valide</p>
          <button type="submit" class="btn-plein">${T('lien_recevoir')}</button></form>`
        : '<button class="btn-compte email" data-connexion="email">✉️ ' + T('lien_email') + '</button>'}
      <p class="demo-note">${T('lien_note')}</p>
      <button class="lien-demo" data-plus-tard="1">${T('plus_tard')}</button>
    </div>`;
  }
  function connecter(fournisseur, email) {
    state.compte = {
      fournisseur,
      email: email || (fournisseur === 'apple' ? 'adresse masquée par Apple' : 'ton compte Google'),
      date: new Date().toISOString().slice(0, 10)
    };
    store.set('compte', state.compte);
    state.modeEmail = false;
    renderProfil();
    toast('Compte créé avec ' + FOURNISSEURS[fournisseur] + ' : choisis ton pseudo');
  }
  // Rappel discret, une seule fois, au premier geste qui mérite d'être sauvegardé
  function rappelCompte() { return; // Prototype 2 : pas de rappel d'inscription

    if (state.compte || state.rappelCompte) return;
    state.rappelCompte = true; store.set('rappelCompte', true);
    setTimeout(() => toast('Crée ton compte (onglet Profil) pour ne pas perdre ta progression'), 2800);
  }

  function points() {
    const mes = passages.filter((p) => monVote(p));
    const confirms = mes.filter(monVoteValide).length;
    return {
      confirms, attente: mes.length - confirms, mes,
      // Tout le monde démarre Disque bronze : seules les confirmations validées sur place font monter
      total: confirms * 10
    };
  }
  function niveauProfil(pts) {
    let i = 0;
    while (i + 1 < PALIERS.length && pts >= PALIERS[i + 1]) i++;
    return i;
  }
  const badgeNiveau = (n, taille) => `<span class="medaille" style="--m:${n.metal.couleur};width:${taille}px;height:${taille}px" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${n.objet.icone}</svg></span>`;
  const nomNiveau = (n) => `${n.objet.nom} ${n.metal.nom}`;

  // Photo ou avatar du profil Banger (facultatif)
  const AVATARS = ['🎧', '😎', '🪩', '🌴', '🔥', '🦩', '🐬', '🌙', '🍹', '👽'];
  // Avatars illustrés Banzic : 10 hommes, 10 femmes (choix dans le profil)
  const AV_ILLUS = { h: Array.from({ length: 10 }, (_, i) => 'h' + String(i + 1).padStart(2, '0')), f: Array.from({ length: 10 }, (_, i) => 'f' + String(i + 1).padStart(2, '0')) };
  // 07/12/2026 : plus d'avatars hommes/femmes à choisir ; sans photo, le profil prend le visuel de son style de musique préféré
  const SANS_AVATARS = true;
  const avStyle = (a) => /^style:/.test(a || '') ? a.slice(6) : '';
  const avIllus = (a) => avStyle(a) ? '' : /^av:[hf]\d\d$/.test(a || '') ? a.slice(3) : 'h01';
  function avatarHtml(photo, avatar, taille) {
    if (!photo && avStyle(avatar)) return `<span class="av-rond av-style" style="width:${taille}px;height:${taille}px"><img src="${visuGenre(avStyle(avatar))}" alt=""></span>`;
    if (!photo && SANS_AVATARS && !/^av:/.test(avatar || '')) return `<span class="av-rond" style="width:${taille}px;height:${taille}px;font-size:${Math.round(taille * 0.52)}px">🎧</span>`;
    if (!photo && avIllus(avatar)) return `<span class="av-rond av-illus" style="width:${taille}px;height:${taille}px"><img src="avatars-banzic/${avIllus(avatar)}.jpg" alt=""></span>`;
    if (photo) return `<span class="av-rond" style="width:${taille}px;height:${taille}px"><img src="${esc(urlSure(photo))}" alt=""></span>`;
    return `<span class="av-rond" style="width:${taille}px;height:${taille}px;font-size:${Math.round(taille * 0.52)}px">${avatar || '🎧'}</span>`;
  }
  // Filtre local : aplats de couleurs et contours, sans service externe.
  let photoLecture = 0;
  let photoEnLecture = false;
  let portraitPrepare = null;
  function illustrerPortrait(ctx, taille) {
    const image = ctx.getImageData(0, 0, taille, taille);
    const source = new Uint8ClampedArray(image.data), pixels = image.data;
    const luma = new Float32Array(taille * taille);
    // Lissage qui conserve les limites du visage et réduit le bruit de la photo.
    for (let y = 0; y < taille; y++) for (let x = 0; x < taille; x++) {
      const i = (y * taille + x) * 4;
      let r = 0, g = 0, b = 0, poids = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const xx = Math.max(0, Math.min(taille - 1, x + dx));
        const yy = Math.max(0, Math.min(taille - 1, y + dy));
        const j = (yy * taille + xx) * 4;
        const ecart = Math.abs(source[i] - source[j]) + Math.abs(source[i + 1] - source[j + 1]) + Math.abs(source[i + 2] - source[j + 2]);
        const w = Math.exp(-ecart / 45) / (1 + dx * dx + dy * dy);
        r += source[j] * w; g += source[j + 1] * w; b += source[j + 2] * w; poids += w;
      }
      r /= poids; g /= poids; b /= poids;
      const gris = 0.299 * r + 0.587 * g + 0.114 * b;
      luma[y * taille + x] = gris;
      [r, g, b].forEach((v, k) => {
        const vif = Math.max(0, Math.min(255, (gris + (v - gris) * 1.28 - 128) * 1.08 + 132));
        pixels[i + k] = Math.round(vif / 24) * 24;
      });
    }
    for (let y = 1; y < taille - 1; y++) for (let x = 1; x < taille - 1; x++) {
      const n = y * taille + x, i = n * 4;
      const gx = -luma[n - taille - 1] + luma[n - taille + 1] - 2 * luma[n - 1] + 2 * luma[n + 1] - luma[n + taille - 1] + luma[n + taille + 1];
      const gy = -luma[n - taille - 1] - 2 * luma[n - taille] - luma[n - taille + 1] + luma[n + taille - 1] + 2 * luma[n + taille] + luma[n + taille + 1];
      const contour = Math.min(0.65, Math.max(0, (Math.hypot(gx, gy) - 65) / 260));
      for (let k = 0; k < 3; k++) pixels[i + k] *= 1 - contour;
    }
    ctx.putImageData(image, 0, 0);
  }
  function photoReduite(file) {
    return new Promise((ok, ko) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        try {
        const t = 320, c = document.createElement('canvas'); c.width = c.height = t;
        const m = Math.min(img.naturalWidth, img.naturalHeight);
        c.getContext('2d').drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, t, t);
        const original = c.toDataURL('image/jpeg', 0.88);
        illustrerPortrait(c.getContext('2d'), t);
        ok({ original, illustree: c.toDataURL('image/jpeg', 0.88) });
        } catch (err) { ko(err); } finally { URL.revokeObjectURL(url); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(); };
      img.src = url;
    });
  }
  function majApercuAvatar() {
    const f = document.getElementById('form-profil'); if (!f) return;
    const av = (f.querySelector('input[name="avatar"]:checked') || {}).value || '';
    $('#av-apercu').innerHTML = avatarHtml(state.photoTemp, av, 72);
    $('#av-retirer').hidden = !state.photoTemp;
  }

  function formProfil(p) {
    p = p || { pseudo: state.nomRevendique ? String(state.nomRevendique).slice(0, 20) : '', styles: [], langue: LANG, notifs: true, geoloc: true, presence: true, classement: true };
    photoLecture++; photoEnLecture = false; portraitPrepare = null;
    state.photoTemp = p.photo || '';
    const coche = (id, label, aide, val) => `<label class="reglage"><span><b>${label}</b><small>${aide}</small></span>
      <input type="checkbox" name="${id}" ${val ? 'checked' : ''}><i class="interrupteur" aria-hidden="true"></i></label>`;
    return `<form id="form-profil" class="profil-form" novalidate>
      <div class="carte-banger"><div class="cb-tete"><span class="cb-titre">${state.profil ? 'Modifier mon profil Banger' : state.typeCompte === 'dj' && !state.nomRevendique ? 'Profil DJ · étape 1 sur 2 : ton profil de base' : 'Créer mon profil Banger'}</span></div>
      ${state.profil ? '' : LANCEMENT_GRATUIT ? '<p class="conseil" style="margin:6px 0 0">Ton profil de Banger garde tes DJ, tes alertes et tes soirées.</p>' : '<p class="conseil" style="margin:6px 0 0">Ton profil de Banger garde tes DJ, tes alertes et ta progression, de Disque bronze jusqu\'au Graal : Cabine or.</p>'}</div>
      ${state.profil || MON_DJ ? '' : `<label class="case-dj${state.nomRevendique ? ' on' : ''}"><input type="checkbox" name="estDj" ${state.nomRevendique ? 'checked' : ''}>
        <span><b>Tu es DJ ? Coche ici</b><small>Tu crées d'abord ton profil Banger, puis tu remplis ta fiche DJ. Banzic l'étudie et te répond par écrit pour la valider.</small></span><i class="cdj-coche" aria-hidden="true"></i></label>`}
      <label class="champ"><span>Pseudo</span>
        <input class="search" name="pseudo" maxlength="20" value="${esc(p.pseudo)}" placeholder="nightowl_ibz" autocomplete="nickname"></label>
      <p class="erreur" id="err-pseudo" hidden>Choisis un pseudo d'au moins 2 caractères</p>
      <div class="champ"><span>${SANS_AVATARS ? 'Ta photo' : 'Ta photo ou ton avatar'} <small class="aide">(si tu veux)</small></span>
        <div class="av-zone"><span id="av-apercu">${avatarHtml(p.photo, p.avatar, 72)}</span>
          <div class="av-actions"><label class="av-btn">📷 Choisir une photo<input type="file" accept="image/*" id="av-fichier" hidden></label>
          <button type="button" class="av-retirer" id="av-retirer" data-av-retirer="1" ${p.photo ? '' : 'hidden'}>Retirer la photo</button></div></div>
        ${SANS_AVATARS ? '' : [['h', 'Hommes'], ['f', 'Femmes']].map(([g, t]) => `<div class="av-rang-titre">${t}</div><div class="av-rang">${AV_ILLUS[g].map((id) => { const v = 'av:' + id, on = (avIllus(p.avatar) ? p.avatar : 'av:h01') === v; return `<label class="chip av-chip av-illus-chip ${on ? 'on' : ''}"><input type="radio" name="avatar" value="${v}" ${on ? 'checked' : ''} hidden><img src="avatars-banzic/${id}.jpg" alt="" loading="lazy"></label>`; }).join('')}</div>`).join('')}
        <small class="aide">${SANS_AVATARS ? 'Sans photo, ton profil prend le visuel de ton style de musique préféré.' : 'Fais défiler et touche ton avatar, ou mets ta photo à la place.'}</small></div>
      <div class="champ" id="champ-styles"><span>Style musical</span>
        ${banniereStyles(p.styles || [])}
        <div class="sm-page" hidden role="dialog" aria-label="Style musical">
          <div class="sm-tete"><button type="button" class="sm-retour" data-sm-fermer="1" aria-label="Retour"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button><h2>Style musical</h2></div>
          <div class="sm-info"><b>Ton fil d'actu</b>Sur l'accueil, tu retrouves les soirées qui peuvent t'intéresser à ${Math.min(100, state.ckRayon || 100)} km autour de chez toi, dans les styles que tu choisis ici. Tu peux les changer quand tu veux. La distance se règle dans le Check-in : elle vaut pour toute l'appli.</div>
          <p class="sm-sous"><b>Tes styles</b> · un ou plusieurs · <em class="sm-compte">${(p.styles || []).length} choisi${(p.styles || []).length > 1 ? 's' : ''}</em></p>
          ${cartesGenres('styles', p.styles).replace('class="genres-rang"', 'class="genres-rang sm-grille"')}
          <button type="button" class="sm-valider" data-sm-valider="1">Valider mes styles</button>
        </div>
      <p class="erreur" id="err-styles" hidden>Choisis au moins un style</p></div>
      <label class="champ" id="champ-ville"><span>Ta ville <small class="aide">(obligatoire : c'est elle qui règle la carte et ce qui se passe autour de toi)</small></span>
        <span class="ville-ligne"><input class="search" name="ville" list="liste-villes-profil" maxlength="40" value="${esc(p.ville || '')}" placeholder="Toulon, Marseille, Ibiza…" autocomplete="address-level2">
        <button type="button" class="ville-gps" data-ville-gps="1" aria-label="Utiliser ma position"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 3 10.5l7.2 2.3L12.5 20z" fill="currentColor"/></svg>Ma position</button></span>
        <datalist id="liste-villes-profil">${(window.VILLES || []).map((v) => `<option value="${esc(v[0])}">`).join('')}</datalist></label>
      <p class="erreur" id="err-ville" hidden>Indique ta ville pour voir ce qui se passe autour de toi</p>
      <button type="button" class="confid-lien" data-confid-ouvrir="1"><span class="cl-ico" aria-hidden="true">🔒</span><span class="cl-txt"><b>Confidentialité et autorisations</b><small id="confid-etat">Tout est autorisé ✓</small></span><span class="cl-fl" aria-hidden="true">›</span></button>
      <div id="bloc-confid" class="confid-page" hidden>
      <div class="cp-haut"><button type="button" class="cp-retour" data-confid-fermer="1">‹ Retour</button><b>Confidentialité et autorisations</b></div>
      ${(() => { const cles = ['notifs', 'geoloc', 'presence', 'camera', 'mouvement', 'stories', 'charte', 'alertePepites'].concat(LANCEMENT_GRATUIT ? [] : ['classement']);
        const tout = cles.every((k) => k === 'alertePepites' ? p.alertePepites !== false : ['camera', 'mouvement', 'stories', 'charte'].includes(k) ? p[k] !== false : !!p[k]);
        return `<label class="reglage tout-accepter"><span><b>Tout accepter</b><small>Un seul toucher pour tout autoriser. Tu peux retirer ce que tu veux juste en dessous.</small></span>
      <input type="checkbox" name="toutAccepter" ${tout ? 'checked' : ''}><i class="interrupteur" aria-hidden="true"></i></label>`; })()}
      ${coche('notifs', 'Questions sur place', 'Le QCM rapide quand tu arrives dans un lieu, une fois par lieu', p.notifs)}
      ${coche('geoloc', 'Position en arrière-plan', 'Pour savoir qui joue autour de toi et t\'envoyer le QCM', p.geoloc)}
      ${coche('presence', 'Compter ma présence', 'Toujours anonyme : un +1 dans l\'affluence du lieu, jamais ton nom', p.presence)}
      ${LANCEMENT_GRATUIT ? '' : coche('classement', 'Apparaître au classement', 'Ton pseudo et ton niveau dans le classement de la saison', p.classement)}
      ${coche('camera', 'Caméra et micro pour les stories', 'Filmer ta story de 10 s sur place et relever l\'ambiance (le son), sans écran d\'accord à chaque fois', p.camera !== false)}
      ${coche('mouvement', 'Mouvement du téléphone', 'Pendant ta story, savoir si ça danse autour de toi', p.mouvement !== false)}
      ${coche('stories', 'Partager mes stories', 'Tes stories visibles 24 h par les Bangers autour de la soirée, avec ton pseudo', p.stories !== false)}
      ${coche('charte', 'La charte du Banger', 'Une story, puis la piste : tu filmes vite, dans le respect des autres, puis tu profites et tu danses', p.charte !== false)}
      ${coche('alertePepites', 'Alerte pépites', 'Être prévenu quand un warm-up très bien noté joue en ce moment', p.alertePepites !== false)}
      <button type="button" class="btn-plein" data-confid-fermer="1">Valider</button>
      <p class="aide liens-legaux">Le détail est dans la <a href="cgu.html" target="_blank" rel="noopener">charte des utilisateurs (CGU)</a> et la <a href="confidentialite.html" target="_blank" rel="noopener">politique de confidentialité</a>.</p>
      </div>
      <div class="section-title">Bons plans et alertes</div>
      ${coche('emailInfos', 'Recevoir les bons plans par email', 'Line-ups de ta semaine, grosses closings, préventes. Jamais de spam, désinscription en un clic.', p.emailInfos !== false)}
      ${coche('alerteDj', 'Être prévenu quand mes DJ jouent', 'Un message dès qu\'un DJ que tu suis est annoncé près de toi', p.alerteDj !== false)}
      <label class="champ"><span>Ton email</span>
        <input class="search" type="email" name="emailContact" value="${esc(p.emailContact || (state.compte && /@/.test(state.compte.email) ? state.compte.email : ''))}" placeholder="toi@exemple.com" autocomplete="email" inputmode="email"></label>
      <p class="erreur" id="err-emailc" hidden>Entre ton email pour recevoir les bons plans et les alertes</p>
      <button type="submit" class="btn-plein">${state.profil ? 'Enregistrer' : state.typeCompte === 'dj' && !state.nomRevendique ? 'Continuer : ma fiche DJ' : 'Créer mon profil Banger'}</button>
      ${state.profil ? '<button type="button" class="alerte" data-annuler-profil="1">Annuler</button>' : ''}
    </form>`;
  }

  // Bannière compacte du profil qui ouvre une page à part (réglages, profil officiel…)
  const banniereProfil = (page, kick, titre, sous, ico) => `<button class="ech-banniere bp-${page}" data-page-profil="${page}"><span class="bp-ico" aria-hidden="true">${ico}</span><span class="ech-txt"><small>${kick}</small><b>${titre}</b><span>${sous}</span></span><svg class="ech-fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  const retourProfil = () => `<button class="mt-retour" data-page-profil-retour="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Mon profil</button>`;
  // L'échelle des Bangers : page à part, ouverte depuis la bannière de la fiche profil
  function pageEchelle() {
    const i = niveauProfil(points().total);
    let h = `<div class="mt-page"><button class="mt-retour" data-echelle-retour="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Mon profil</button>
      <div class="section-title">L'échelle des Bangers <small>de Disque bronze au Graal</small></div>
      <p class="conseil">Tout le monde commence Disque bronze. Pour monter, confirme sur place le DJ qui joue : chaque confirmation validée par d'autres te rapporte +10 points.</p>
      <div class="echelle">`;
    OBJETS.forEach((o, oi) => {
      h += `<div class="echelle-ligne"><span class="echelle-obj">${o.nom}</span>`;
      METAUX.forEach((m, mi) => {
        const r = oi * 3 + mi, atteint = r <= i;
        h += `<span class="echelle-pas ${atteint ? 'ok' : ''} ${r === i ? 'actuel' : ''}" title="${o.nom} ${m.nom} : ${PALIERS[r]} points">
          ${badgeNiveau(NIVEAUX_PROFIL[r], 34)}<small>${m.nom}</small><small class="ech-pts">${PALIERS[r]} pts</small></span>`;
      });
      h += '</div>';
    });
    return h + '</div></div>';
  }
  function pageReglages() {
    const p = state.profil;
    return `<div class="mt-page">${retourProfil()}
      <div class="section-title">Mes réglages</div>
      <div class="jour reglages-resume">
        <label class="langue-ligne"><span>${T('langue')}</span>${selectLangue()}</label>
        <span>Questions sur place : <b>${p.notifs ? 'oui' : 'non'}</b> · Position : <b>${p.geoloc ? 'oui' : 'non'}</b></span>
        <span>Présence anonyme : <b>${p.presence ? 'oui' : 'non'}</b> · Classement : <b>${p.classement ? 'oui' : 'non'}</b></span>
        <span>Compte : <b>${FOURNISSEURS[state.compte.fournisseur]}</b> · ${esc(state.compte.email)}</span>
        <span>Bons plans par email : <b>${p.emailInfos ? 'oui' : 'non'}</b> · Alerte pépites : <b>${p.alertePepites !== false ? 'oui' : 'non'}</b></span>
        <span>Ville : <b>${esc(p.ville || 'à renseigner')}</b> · Alerte mes DJ : <b>${p.alerteDj ? 'oui' : 'non'}</b></span>
        ${p.emailContact ? `<span>Email : <b>${esc(p.emailContact)}</b></span>` : ''}
      </div>
      <button class="alerte" data-modifier-profil="1">Modifier mon profil Banger</button>
      ${AUTH.session() ? '<button class="alerte" data-deconnecter="1">Se déconnecter</button><p class="aide">Ton compte et ta fiche restent chez Banzic : reconnecte-toi avec Google ou un lien e-mail pour tout retrouver.</p>' : ''}
      <button class="alerte danger" data-supprimer-profil="1">Supprimer mon compte</button>
    </div>`;
  }
  const pageOfficiel = () => `<div class="mt-page">${retourProfil()}${MON_DJ ? blocVerif(MON_DJ) : ''}</div>`;
  const lienCarteMonde = '<button type="button" class="lien-carte-monde" data-carte-monde>Carte mondiale en direct <span aria-hidden="true">›</span></button>';
  const nomFicheCarteMonde = (nom) => sansAccent(String(nom || '')).toLowerCase().replace(/[^a-z0-9]/g, '');
  const estPierrotCarteMonde = (nom) => ['djpierro', 'djpierrot'].includes(nomFicheCarteMonde(nom));
  const estManuCarteMonde = (nom) => ['manuelagazelle', 'manulagazelle', 'manugazelle'].includes(nomFicheCarteMonde(nom));

  // 07/12/2026 : la photo du Banger (ou le visuel de son style) dans le rond du profil, en haut à droite
  function majIcoProfil() {
    let url = ''; try { url = state.profil ? photoProfil() : ''; } catch (e) { url = ''; }
    document.querySelectorAll('#barre-haut .bh-profil, .tab-profil').forEach((b) => {
      let img = b.querySelector('img.tp-photo');
      if (!url) { if (img) img.remove(); b.classList.remove('avec-photo'); return; }
      if (!img) { img = document.createElement('img'); img.className = 'tp-photo'; img.alt = ''; b.insertBefore(img, b.firstChild); }
      if (img.getAttribute('src') !== url) img.setAttribute('src', url);
      b.classList.add('avec-photo');
    });
  }
  setTimeout(majIcoProfil, 1500); setInterval(majIcoProfil, 4000);
  function renderProfil() {
    setTimeout(majIcoProfil, 0);
    const p = state.profil;
    if (!state.compte || !AUTH.session()) { $('#profil-contenu').innerHTML = ecranConnexion(); return; } // 07/12/2026 : vrai compte obligatoire
    if (!p || state.editProfil) { $('#profil-contenu').innerHTML = formProfil(p); return; }
    if (state.vueDj === 'creer') { $('#profil-contenu').innerHTML = formDjPro(); return; }
    if (state.vueDj === 'mixe' && MON_DJ) { $('#profil-contenu').innerHTML = formMixe(); return; }
    if (state.vueDj === 'liens' && MON_DJ) { $('#profil-contenu').innerHTML = formLiens(); return; }
    if (state.vueDj === 'annonce' && MON_DJ) { $('#profil-contenu').innerHTML = formAnnonce(); return; }
    if (state.vueDj === 'stream' && MON_DJ) { $('#profil-contenu').innerHTML = formStream(); return; }
    if (state.vueEchelle) { $('#profil-contenu').innerHTML = pageEchelle(); return; }
    if (state.pageProfil === 'reglages') { $('#profil-contenu').innerHTML = pageReglages(); return; }
    if (state.pageProfil === 'officiel' && MON_DJ) { $('#profil-contenu').innerHTML = pageOfficiel(); return; }
    const pt = points(), i = niveauProfil(pt.total), n = NIVEAUX_PROFIL[i], suiv = NIVEAUX_PROFIL[i + 1];
    const pct = suiv ? Math.round((pt.total - PALIERS[i]) / (PALIERS[i + 1] - PALIERS[i]) * 100) : 100;
    const stB = (v, t) => `<span class="fp-stat"><b>${v}</b><small>${t}</small></span>`;
    const illusP = !p.photo && avIllus(p.avatar);
    const sousB = `${esc(nomDest(p))}${(p.suivies || []).length ? ' · suit ' + (p.suivies || []).map((id) => (DESTINATIONS.find((d) => d.id === id) || {}).nom).filter(Boolean).join(', ') : ''}`;
    let h = illusP
      // Avec l'illustration : pas de rond, le pseudo est incrusté à droite de la grande image, là où regarde le DJ
      ? `<div class="fp fp-banger"><div class="fp-cover fp-illus" style="--fp-img:url('avatars-banzic/${avIllus(p.avatar)}-c.jpg')">
          <div class="fp-incruste"><div class="fp-nom">${esc(p.pseudo)}</div><div class="fp-sous">${sousB}</div></div></div>
`
      : `<div class="fp fp-banger"><div class="fp-cover"${p.photo ? ` style="--fp-img:url('${p.photo}')"` : ''}><i class="fp-lasers"></i></div>
      <div class="fp-tete"><span class="fp-av">${avatarHtml(p.photo, p.avatar, 92)}${LANCEMENT_GRATUIT ? '' : `<span class="fp-med">${badgeNiveau(n, 34)}</span>`}</span>
        <div class="fp-id"><div class="fp-nom">${esc(p.pseudo)}</div><div class="fp-sous">${sousB}</div></div></div>
`;
    const sansNiv = LANCEMENT_GRATUIT;
    h += `      <div class="fp-corps">
        <div class="fp-badges"><span class="fp-badge b-banger">Banger</span>${sansNiv ? '' : `<span class="fp-badge b-niv" style="--m:${n.metal.couleur}">${nomNiveau(n)}${i === NIVEAUX_PROFIL.length - 1 ? ' · le Graal' : ''}</span>`}</div>
        <div class="fp-puces">${p.styles.map((x) => `<span class="fp-puce">${esc(x)}</span>`).join('') || '<span class="fp-puce">Aucun style choisi</span>'}</div>
        <div class="fp-stats">${sansNiv ? '' : stB(pt.total, 'points')}${stB(pt.confirms, 'DJ confirmés')}${sansNiv ? '' : stB(pt.attente, 'en attente')}${stB(state.favs.length, 'DJ suivis')}</div>
        ${sansNiv ? '' : `<div class="fp-prog"><div class="fp-prog-top"><b>${suiv ? nomNiveau(suiv) : 'Niveau maximum'}</b><small>${suiv ? `encore ${PALIERS[i + 1] - pt.total} points` : 'tu as atteint le Graal'}</small></div><div class="bar"><i style="width:${pct}%"></i></div></div>`}
        <div class="fp-actions"><button class="fp-btn plein" data-modifier-profil="1">Modifier mon profil</button></div>
      </div></div>
      ${state.favs.length ? `<div class="section-title">Mes DJ préférés <small>${state.favs.length}</small></div><div class="fp-vins">${state.favs.slice(0, 12).map((d) => `<button class="fp-vin" data-dj-pro="${esc(d)}"><span class="fp-disque">${avatarDj(d)}</span><small>${esc(d)}</small></button>`).join('')}</div>` : ''}
      <div class="section-title">Mes contributions <small>${pt.mes.length}</small></div>
      ${pt.mes.length ? '<div class="jour">' + pt.mes.map((p) => `<div class="jl"><span class="jl-g"><span class="venue">${lienDjs(p.dj)}</span><small>${esc(lieux[p.lieu].nom)} · ${horaire(p)}</small></span>
        ${monVoteValide(p) ? '<span class="badge b-ok">Validée · visible par tous</span>' : `<span class="badge b-attente">En attente ${Math.min(autresConf(p), SEUIL_AUTRES)}/${SEUIL_AUTRES}</span>`}</div>`).join('') + '</div>'
        : '<p class="conseil">Pas encore de contribution. Sur place, confirme le DJ qui joue : tu le vois tout de suite, les autres le voient dès que d\'autres personnes l\'ont confirmé.</p>'}
      ${sansNiv ? '' : `<button class="ech-banniere" data-echelle="1" aria-label="Voir l'échelle des Bangers">
        <span class="ech-med">${badgeNiveau(n, 44)}</span>
        <span class="ech-txt"><small>L'échelle des Bangers</small><b>Tu es ${nomNiveau(n)}</b><span>De Disque bronze au Graal · ${NIVEAUX_PROFIL.length} niveaux</span></span>
        <svg class="ech-fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>`}`;
    h += `
      ${banniereProfil('reglages', 'Mes réglages', 'Compte, alertes, confidentialité', esc(p.ville || 'Ville à renseigner') + ' · ' + FOURNISSEURS[state.compte.fournisseur], '⚙')}
      <p class="demo-note">Démo : le profil reste dans ce navigateur. Dans l'appli, il sera lié à un compte et les points viendront des contributions validées par les autres.</p>`;
    // 07/12/2026 : DJ revendiqué et validé → un seul compte, un seul nom, un seul profil (fonctions Banger + Espace DJ, sans changer de mode)
    if (djValide()) {
      if (p.pseudo !== MON_DJ.nom) { p.pseudo = MON_DJ.nom; store.set('profil', p); }
      h = h.replace('<span class="fp-badge b-banger">Banger</span>', '<span class="fp-badge b-banger">Banger</span><span class="fp-badge b-dj">DJ ✓</span>')
        .replace(/<div class="fp-nom">[^<]*<\/div>/g, `<div class="fp-nom">${esc(MON_DJ.nom)}</div>`);
      const reglages = `${banniereProfil('reglages', 'Mes réglages', 'Compte, alertes, confidentialité', esc(p.ville || 'Ville à renseigner') + ' · ' + FOURNISSEURS[state.compte.fournisseur], '⚙')}`;
      h = h.replace(reglages, '');
      const coupe = h.indexOf('<div class="section-title">Mes DJ préférés') >= 0 ? h.indexOf('<div class="section-title">Mes DJ préférés') : h.indexOf('<div class="section-title">Mes contributions');
      h = h.slice(0, coupe) + `<div class="espace-dj-avant">${blocEspaceDj()}</div>` + h.slice(coupe) + reglages + banniereClub();
      $('#profil-contenu').innerHTML = h; return;
    }
    // 07/12/2026 : un Banger sans fiche DJ n'a plus les deux cartes du haut ; en bas, trois encarts fins :
    // Mes réglages, Vous gérez un club ?, et « Devenir DJ » plus discret
    if (!MON_DJ) {
      const reglages = banniereProfil('reglages', 'Mes réglages', 'Compte, alertes, confidentialité', esc(p.ville || 'Ville à renseigner') + ' · ' + FOURNISSEURS[state.compte.fournisseur], '⚙');
      h = h.replace(reglages, '');
      const devenirDj = `<button class="ech-banniere bp-devenir-dj" data-devenir-dj="1"><span class="bp-ico" aria-hidden="true">🎧</span><span class="ech-txt"><small>Tu mixes ?</small><b>Devenir DJ ici</b><span>Ta fiche DJ, validée par Banzic</span></span><svg class="ech-fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
      $('#profil-contenu').innerHTML = h + `<div class="bans-fins">${reglages}${banniereClub()}${devenirDj}</div>`; return;
    }
    // Deux onglets en haut : Banger (la fiche Banger se déroule) ou Espace DJ (l'espace DJ se déroule), sur la même page
    const og = state.ongletProfil || (MON_DJ ? 'dj' : 'banger');
    const onglets = `<div class="onglets-profil" role="tablist">
      <button class="op-carte ${og === 'banger' ? 'on' : ''}" role="tab" aria-selected="${og === 'banger'}" data-onglet-profil="banger"><small class="op-kick">Mode</small><b>Banger</b><small>${LANCEMENT_GRATUIT ? esc(p.pseudo) : esc(nomNiveau(n)) + ' · ' + pt.total + ' pts'}</small></button>
      <button class="op-carte dj ${og === 'dj' ? 'on' : ''}" role="tab" aria-selected="${og === 'dj'}" data-onglet-profil="dj"><small class="op-kick">${MON_DJ ? (djEnAttente() ? 'Demande' : 'Mode') : 'Tu mixes ?'}</small><b>${MON_DJ ? (djEnAttente() ? 'DJ ⏳' : 'DJ') : 'Devenir DJ'}</b><small>${MON_DJ ? esc(MON_DJ.nom) + ' · ' + (djEnAttente() ? 'à valider' : LANCEMENT_GRATUIT ? 'Espace DJ' : formuleDe(MON_DJ).nom) : 'DJ Live ou DJ Pro'}</small></button></div>`;
    const accesCarte = ''; // lien « Carte mondiale en direct » retiré à la demande d'Antonio (03/12/2026)
    if (og === 'dj') h = onglets + accesCarte + `<div class="espace-dj-avant">${blocEspaceDj()}</div>
      ${banniereProfil('reglages', 'Mes réglages', 'Compte, alertes, confidentialité', esc(p.ville || 'Ville à renseigner') + ' · ' + FOURNISSEURS[state.compte.fournisseur], '⚙')}`;
    else h = onglets + accesCarte + h;
    h += banniereClub();
    $('#profil-contenu').innerHTML = h;
  }

  function clicProfil(e) {
    if (e.target.closest('[data-devenir-dj]') && state.profil && !MON_DJ) { state.djAValider = { nom: state.profil.pseudo || '', fiche: '', email: state.profil.emailContact || '' }; state.vueDj = 'creer'; renderProfil(); window.scrollTo(0, 0); const ec = $('#screen-profil'); if (ec) ec.scrollTop = 0; return true; }
    { const o = e.target.closest('[data-onglet-profil]'); if (o) { state.ongletProfil = o.dataset.ongletProfil; renderProfil(); return true; } }
    const lab = e.target.closest('#form-profil label.chip, #form-profil label.seg');
    if (lab) {
      setTimeout(() => {
        document.querySelectorAll('#form-profil label.chip, #form-profil label.seg').forEach((l) => {
          const inp = l.querySelector('input'); if (inp) l.classList.toggle('on', inp.checked);
        });
      }, 0);
      return true;
    }
    const cx = e.target.closest('[data-connexion]');
    if (cx) {
      if (cx.dataset.connexion === 'email') { state.modeEmail = true; renderProfil(); setTimeout(() => { const i = document.querySelector('#form-email input'); if (i) i.focus(); }, 0); }
      else if (cx.dataset.connexion === 'google') AUTH.google();
      return true;
    }
    if (e.target.closest('[data-lien-autre]')) { state.lienEnvoye = ''; state.modeEmail = true; renderProfil(); return true; }
    if (e.target.closest('[data-deconnecter]')) {
      AUTH.deconnecter().then(() => { state.compte = null; store.set('compte', null); state.pageProfil = null; state.profil = null; store.set('profil', null); store.set('lieuxAimes', []); // la fiche reste dans le compte, pas sur le téléphone (téléphone prêté)
       renderProfil(); toast('Tu es déconnecté. Ton compte et ta fiche t\'attendent : reconnecte-toi quand tu veux'); });
      return true;
    }
    if (e.target.closest('[data-regler-ecran]')) { if (!(window.banzicReglerEcran && window.banzicReglerEcran())) toast('Rien à régler : l\'appli est déjà en plein écran'); return true; }
    if (e.target.closest('[data-av-retirer]')) { photoLecture++; photoEnLecture = false; portraitPrepare = null; state.photoTemp = ''; majApercuAvatar(); return true; }
    if (e.target.closest('[data-plus-tard]')) { setTab('live'); toast('Tu peux créer ton compte quand tu veux, onglet Profil'); return true; }
    { const tc = e.target.closest('[data-type-compte]'); if (tc) { state.typeCompte = tc.dataset.typeCompte; store.set('typeCompte', state.typeCompte); renderProfil(); return true; } }
    { const pp = e.target.closest('[data-page-profil]'); if (pp) { state.pageProfil = pp.dataset.pageProfil; renderProfil(); window.scrollTo(0, 0); const ec = $('#screen-profil'); if (ec) ec.scrollTop = 0; return true; } }
    if (e.target.closest('[data-page-profil-retour]')) { state.pageProfil = null; renderProfil(); return true; }
    if (e.target.closest('[data-echelle]')) { state.vueEchelle = true; renderProfil(); window.scrollTo(0, 0); return true; }
    if (e.target.closest('[data-echelle-retour]')) { state.vueEchelle = false; renderProfil(); return true; }
    if (e.target.closest('[data-modifier-profil]')) { state.pageProfil = null; state.editProfil = true; renderProfil(); return true; }
    // 11/12/2026 : plus de « Partager ma fiche » : la fiche d'un Banger est privée (seuls DJ et partenaires ont une fiche publique)
    if (e.target.closest('[data-annuler-profil]')) { state.editProfil = false; renderProfil(); return true; }
    if (e.target.closest('[data-supprimer-profil]')) {
      // Confirmation dans l'appli (les fenêtres confirm() sont bloquées dans certains navigateurs et dans l'aperçu)
      const bt = e.target.closest('[data-supprimer-profil]');
      if (!bt.dataset.sur) { bt.dataset.sur = '1'; bt.textContent = 'Touche encore pour tout effacer (définitif)'; bt.classList.add('confirmer'); setTimeout(() => { if (bt.isConnected) { delete bt.dataset.sur; bt.textContent = 'Supprimer mon compte'; bt.classList.remove('confirmer'); } }, 5000); return true; }
      // Tout effacer : le compte chez Banzic (s'il existe), puis profil, profil DJ, DJ suivis, déclarations… sur le téléphone
      AUTH.supprimerCompte().then((ok) => { if (!ok) { toast('Suppression impossible pour l\'instant : réessaie ou écris à contact@banzic.com'); return; }
      try { Object.keys(localStorage).filter((k) => k.startsWith('setly.')).forEach((k) => localStorage.removeItem(k)); } catch (err) { /* */ }
      location.href = location.pathname; }); return true;
    }
    return false;
  }

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'form-signaler') {
      e.preventDefault();
      const dj = String(new FormData(e.target).get('dj') || '').trim();
      if (dj.length < 2) { $('#err-dj').hidden = false; return; }
      signaler(state.lieuOuvert, dj);
      return;
    }
    if (e.target.id === 'form-email') {
      e.preventDefault();
      const v = String(new FormData(e.target).get('email') || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { $('#err-email').hidden = false; e.target.email.focus(); return; }
      const bt = e.target.querySelector('[type=submit]'); if (bt) { bt.disabled = true; bt.textContent = 'Envoi…'; }
      AUTH.lienEmail(v).then(() => { state.lienEnvoye = v; state.modeEmail = false; renderProfil(); })
        .catch(() => { if (bt) { bt.disabled = false; bt.textContent = T('lien_recevoir'); } toast('Le lien n\'a pas pu partir : vérifie ta connexion et réessaie'); });
      return;
    }
    if (e.target.id !== 'form-profil') return;
    e.preventDefault();
    if (photoEnLecture) { toast('Préparation de la photo, réessaie dans un instant'); return; }
    const f = new FormData(e.target);
    const pseudo = String(f.get('pseudo') || '').trim();
    if (pseudo.length < 2) { $('#err-pseudo').hidden = false; e.target.pseudo.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    const ville = String(f.get('ville') || '').trim();
    if (ville.length < 2) { $('#err-ville').hidden = false; $('#champ-ville').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (!f.getAll('styles').length) { $('#err-styles').hidden = false; $('#champ-styles').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    const emailC = String(f.get('emailContact') || '').trim();
    if ((f.get('emailInfos') || f.get('alerteDj') || f.get('estDj')) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailC)) { if (f.get('estDj')) $('#err-emailc').textContent = 'Entre ton email : Banzic t\'y envoie ta fiche DJ à remplir'; $('#err-emailc').hidden = false; e.target.emailContact.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    const nouveau = !state.profil;
    state.profil = {
      pseudo, styles: f.getAll('styles'), langue: LANG, ville,
      // « Où es-tu ? » a été retiré du formulaire : on garde ce qui était déjà enregistré
      destination: 'autre', destinationAutre: ville,
      statut: (state.profil && state.profil.statut) || 'sur-place', du: (state.profil && state.profil.du) || '', au: (state.profil && state.profil.au) || '', suivies: (state.profil && state.profil.suivies) || [],
      notifs: !!f.get('notifs'), geoloc: !!f.get('geoloc'), presence: !!f.get('presence'), classement: !!f.get('classement'),
      emailInfos: !!f.get('emailInfos'), alertePepites: !!f.get('alertePepites'),
      camera: !!f.get('camera'), mouvement: !!f.get('mouvement'), stories: !!f.get('stories'), charte: !!f.get('charte'),
      alerteDj: !!f.get('alerteDj'), emailContact: emailC,
      avatar: SANS_AVATARS ? 'style:' + (f.getAll('styles')[0] || '') : f.get('avatar') || 'av:h01', photo: (portraitPrepare && portraitPrepare.original === state.photoTemp ? portraitPrepare.illustree : state.photoTemp) || ''
    };
    // La ville choisie règle la zone « autour de moi »
    { const v = (window.VILLES || []).find((x) => sansAccent(x[0]).toLowerCase() === sansAccent(ville).toLowerCase()); if (v) { state.zoneGeo = { dest: 'local', nom: v[0], approx: false }; DEST.local.centre = [v[2], v[3]]; } }
    store.set('profil', state.profil); AUTH.sauverFiche(state.profil);
    state.editProfil = false;
    renderProfil();
    const ecran = $('#screen-profil'); if (ecran) ecran.scrollTop = 0;
    // 07/12/2026 : DJ qui revendique sa fiche → il s'inscrit seulement comme Banger ; pas de fiche DJ à remplir,
    // c'est Banzic qui la lui donne après validation (demande en attente, reprise de la fiche existante)
    if (nouveau && f.get('estDj') && !MON_DJ) {
      state.djAValider = { nom: state.nomRevendique || pseudo, fiche: state.nomRevendique || '', email: emailC };
      state.vueDj = 'creer'; renderProfil(); toast('Profil Banger créé : remplis maintenant ta fiche DJ'); return;
    }
    if (nouveau && state.typeCompte === 'dj' && !MON_DJ) { state.vueDj = 'creer'; renderProfil(); toast(state.nomRevendique ? 'Profil Banger créé : remplis maintenant ta fiche DJ' : 'Étape 2 sur 2 : crée ta fiche DJ'); return; }
    toast(nouveau ? 'Bienvenue chez les Bangers, ' + pseudo + ' : te voilà ' + nomNiveau(NIVEAUX_PROFIL[niveauProfil(points().total)]) : 'Profil enregistré');
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-ville-gps]')) return;
    const champ = e.target.closest('form') && e.target.closest('form').querySelector('[name="ville"]'); if (!champ) return;
    const poser = (nom) => { champ.value = nom; document.querySelectorAll('#err-ville, #err-ville-dj').forEach((x) => { x.hidden = true; }); toast('Ville : ' + nom); };
    if (!navigator.geolocation) { poser(state.zoneGeo && state.zoneGeo.nom || 'Toulon'); return; }
    navigator.geolocation.getCurrentPosition((pos) => { const la = pos.coords.latitude, lo = pos.coords.longitude;
      const v = (window.VILLES || []).map((x) => ({ x, d: distKm([la, lo], [x[2], x[3]]) })).sort((u, w) => u.d - w.d)[0]; poser(v ? v.x[0] : 'Ma position'); },
      () => poser(state.zoneGeo && state.zoneGeo.nom || 'Toulon'), { timeout: 8000 });
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'av-fichier' && e.target.files && e.target.files[0]) {
      const lecture = ++photoLecture, formulaire = e.target.closest('#form-profil');
      photoEnLecture = true;
      photoReduite(e.target.files[0]).then((portrait) => {
        if (lecture !== photoLecture || !formulaire || !formulaire.isConnected) return;
        portraitPrepare = portrait; state.photoTemp = portrait.original; majApercuAvatar();
        toast('Photo ajoutée : enregistre ta fiche pour la garder');
      }).catch(() => { if (lecture === photoLecture) toast('Impossible de lire cette photo, essaie une autre'); })
        .finally(() => { if (lecture === photoLecture) photoEnLecture = false; });
      e.target.value = '';
    }
    if (e.target.name === 'avatar' && e.target.closest('#form-profil')) { photoLecture++; photoEnLecture = false; portraitPrepare = null; state.photoTemp = ''; majApercuAvatar(); }
  });
  const majEtatConfid = () => { const b = document.getElementById('bloc-confid'), t = document.getElementById('confid-etat'); if (!b || !t) return;
    const cs = [...b.querySelectorAll('input[type=checkbox]:not([name=toutAccepter])')], n = cs.filter((c) => !c.checked).length;
    t.textContent = n ? n + ' réglage' + (n > 1 ? 's' : '') + ' retiré' + (n > 1 ? 's' : '') : 'Tout est autorisé ✓'; };
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-confid-ouvrir]')) { const b = document.getElementById('bloc-confid'); if (b) { b.hidden = false; b.scrollTop = 0; document.documentElement.style.overflow = 'hidden'; } return; }
    if (e.target.closest('[data-confid-fermer]')) { const b = document.getElementById('bloc-confid'); if (b) b.hidden = true; document.documentElement.style.overflow = ''; majEtatConfid(); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.name === 'pseudo') $('#err-pseudo').hidden = true;
    if (e.target.name === 'styles' && $('#err-styles')) $('#err-styles').hidden = true;
    if (e.target.name === 'emailContact' && $('#err-emailc')) $('#err-emailc').hidden = true;
    { const bloc = e.target.closest && e.target.closest('#bloc-confid');
      if (bloc && e.target.type === 'checkbox') {
        const cases = [...bloc.querySelectorAll('input[type=checkbox]:not([name=toutAccepter])')], maitre = bloc.querySelector('[name=toutAccepter]');
        if (e.target === maitre) cases.forEach((c) => { c.checked = maitre.checked; }); else if (maitre) maitre.checked = cases.every((c) => c.checked);
      } }
    if (e.target.name === 'email' && $('#err-email')) $('#err-email').hidden = true;
  });

  // ---------- Recherche d'un DJ : où et quand il joue
  const sansAccent = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  // 11/12/2026 : un même DJ = une seule fiche. « Ben Böhmer (live) », « Âme (DJ set) », « Space92 », « Mousse T »
  // vont sur la fiche principale (Ben Böhmer, Âme, Space 92, Mousse T.). « DJ X » et « X » restent séparés (peuvent être deux personnes).
  const SUFFIXE_DJ = /\s*\((?:live|live pa|dj set)\)\s*$/i;
  const cleBruteDj = (s) => sansAccent(String(s || '').replace(SUFFIXE_DJ, '')).replace(/[^a-z0-9]/g, '');
  const NOMS_DJ_CHOISIS = { ibanmendoza: 'Ibán Mendoza', malandrajr: 'Malandra Jr.', mousset: 'Mousse T.', omri: 'Omri', smokeybubblinb: "Smokey Bubblin' B", space92: 'Space 92' };
  let CANON_DJ = null;
  const nomDjCanon = (nom) => {
    const brut = String(nom || '').trim(); if (!brut) return brut;
    if (!CANON_DJ) { CANON_DJ = new Map(Object.entries(NOMS_DJ_CHOISIS)); (window.DJS_INDEX || []).forEach((n) => { const c = cleBruteDj(n); if (c && !CANON_DJ.has(c) && !SUFFIXE_DJ.test(n)) CANON_DJ.set(c, n); }); }
    const c = cleBruteDj(brut);
    return CANON_DJ.get(c) || brut.replace(SUFFIXE_DJ, '').trim() || brut;
  };
  const decouperDjs = (txt) => txt.split(',').map((x) => x.trim()).filter(Boolean)
    .flatMap((x) => x.split(/\s+(?:B2B|b2b|feat\.)\s+/)).map((x) => nomDjCanon(x.trim())).filter(Boolean);
  // Les vraies soirées d'un DJ (Agenda Banzic + dates annoncées par le DJ), à partir de la journée de sortie en cours (03/12/2026)
  function soireesDuDj(nom) {
    const k = sansAccent(nomDjCanon(nom)), auj0 = jourSortie(Date.now());
    return (SUD.soirees || []).filter((x) => x.date >= auj0 && SUD.lieux[x.lieu] && !statutSoiree(x).finie
      && djsDe(x.djs).concat(decouperDjs(String(x.djs || '')), x.djBanzic || liensDjs().parId[cleSoiree(x)] || []).some((d) => sansAccent(nomDjCanon(d)) === k))
      .sort((a, b) => a.date.localeCompare(b.date) || String(a.heure || '').localeCompare(String(b.heure || ''))).map((x) => ({ ...x, l: SUD.lieux[x.lieu] }));
  }
  const djCeSoir = (nom) => soireesDuDj(nom).filter((x) => statutSoiree(x).ceSoir);
  function resumeDjCeSoir(nom) {
    const xs = soireesDuDj(nom), ce = xs.find((x) => statutSoiree(x).ceSoir);
    if (ce) return 'Ce soir · ' + esc(ce.l.nom || '') + (ce.heure ? ' · ' + esc(ce.heure) : '');
    const externe = datesExternesDj(nom, xs)[0], locale = xs[0];
    const prochaine = !locale || (externe && externe.date < locale.date) ? externe : locale;
    if (prochaine) { const dt = new Date(prochaine.date + 'T12:00:00'); return 'Prochaine date · ' + ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][dt.getDay()] + ' ' + dt.getDate() + ' ' + MOIS[dt.getMonth()] + ' · ' + esc(prochaine.l?.nom || prochaine.lieu || ''); }
    return 'Pas de date annoncée pour l’instant';
  }

  function indexDjs() {
    const m = new Map();
    const ajoute = (nom) => { nom = nomDjCanon(nom); const k = sansAccent(nom); if (!m.has(k)) m.set(k, nom); };
    passages.filter((p) => !p.inconnu).forEach((p) => decouperDjs(p.dj).forEach(ajoute));
    SAISON.lignes.forEach((r) => decouperDjs(r.djs).forEach(ajoute));
    (window.DJS_INDEX || []).forEach(ajoute);
    Object.keys(window.AGENDA_DJS || {}).forEach(ajoute); // les fiches qui ont un agenda, sans rétablir le flux Top 100
    tousDjsPro().forEach((d) => ajoute(d.nom)); // les DJ inscrits sur Banzic
    (SUD.soirees || []).forEach((x) => x.djs && djsDe(x.djs).forEach(ajoute)); // les DJ à l'affiche des soirées de l'Agenda (03/12/2026)
    return m;
  }
  let INDEX_DJ = null, NB_DATES = null;
  const nbDatesDj = () => {
    if (NB_DATES) return NB_DATES;
    NB_DATES = new Map();
    SAISON.lignes.forEach((r) => new Set(decouperDjs(r.djs).map(sansAccent)).forEach((k) => NB_DATES.set(k, (NB_DATES.get(k) || 0) + 1)));
    return NB_DATES;
  };
  const tousLesDjs = () => (INDEX_DJ = INDEX_DJ || indexDjs());

  function suggestions(q) {
    const k = sansAccent(q.trim());
    if (k.length < 2) return [];
    const res = [];
    tousLesDjs().forEach((nom, cle) => {
      const visible = nom === '¥ØU$UK€ ¥UK1MAT$U' ? 'yousuke yukimatsu' : '';
      const i = cle.indexOf(k);
      if (cle === k || visible === k) res.push({ nom, rang: -1 });
      else if (i >= 0 || (visible && visible.includes(k))) res.push({ nom, rang: i === 0 || visible.startsWith(k) ? 0 : cle.includes(' ' + k) ? 1 : 2 });
    });
    return res.sort((a, b) => a.rang - b.rang || a.nom.localeCompare(b.nom)).slice(0, 8).map((x) => x.nom);
  }

  // Lieux : par nom, par zone, ou par type (« club », « boîte », « plage », « beach »…)
  const MOTS_TYPE = { club: ['club', 'clubs', 'boite', 'boites', 'discotheque', 'nightclub'], plage: ['plage', 'plages', 'beach', 'beach club', 'beachclub', 'sunset', 'piscine', 'pool'] };
  function lieuxCherches(q) {
    const k = sansAccent(q.trim());
    if (k.length < 2) return [];
    const type = Object.keys(MOTS_TYPE).find((t) => MOTS_TYPE[t].some((m) => m.startsWith(k) || k.startsWith(m)));
    const ordre = { live: 0, bientot: 1, plustard: 2, fini: 3, ferme: 4 };
    // Uniquement les lieux de la destination choisie
    const base = state.dest === 'ibiza' ? D.lieux : Object.values(LIEUX_DEST).filter((l) => l.dest === state.dest);
    return base.filter((l) => sansAccent(l.nom).includes(k) || sansAccent(l.zone).includes(k) || (type && l.type === type))
      .sort((a, b) => (sansAccent(b.nom).startsWith(k) ? 1 : 0) - (sansAccent(a.nom).startsWith(k) ? 1 : 0)
        || (a.dest ? 1 : 0) - (b.dest ? 1 : 0) || ordre[statutLieu(a.id, state.t).code] - ordre[statutLieu(b.id, state.t).code] || a.nom.localeCompare(b.nom));
  }

  function renderSuggestions() {
    const q = $('#recherche-dj').value, box = $('#suggestions-dj');
    if (q.trim().length < 2) { box.hidden = true; $('#recherche-dj').setAttribute('aria-expanded', 'false'); return; }
    // Une seule recherche dans tout Banzic : DJ, soirées (partout, pas seulement près de toi), clubs, bars et discothèques, villes et pays
    const f = ['tout', 'soiree', 'lieu', 'dj', 'ville'].includes(state.rechFiltre) ? state.rechFiltre : 'tout';
    const k0 = sansAccent(q.trim());
    if ((f === 'tout' || f === 'soiree') && rechercheRadar !== k0) {
      rechercheRadar = k0;
      radarParRecherche(k0).then(changement => {
        if (changement && sansAccent($('#recherche-dj').value.trim()) === k0) renderSuggestions();
      }).catch(() => { if (rechercheRadar === k0) rechercheRadar = null; });
    }
    const ls = f === 'tout' || f === 'lieu' ? lieuxCherches(q) : [];
    const discos = (f === 'tout' || f === 'lieu') && k0.length >= 3 ? DISCOS.filter((c) => sansAccent(c.nom).includes(k0) || sansAccent(c.ville || '').startsWith(k0))
      .sort((a, b) => (sansAccent(b.nom).startsWith(k0) ? 1 : 0) - (sansAccent(a.nom).startsWith(k0) ? 1 : 0) || distKm(centreGeographique(), [a.lat, a.lng]) - distKm(centreGeographique(), [b.lat, b.lng])).slice(0, f === 'lieu' ? 12 : 5) : [];
    // Les clubs, bars et restos des soirées de l'Agenda (Le Makeda, Brew Pub…) : trouvables comme lieux, pas seulement par leurs soirées
    const vusLieux = new Set(discos.map((c) => sansAccent(c.nom)));
    const lieuxSud = (f === 'tout' || f === 'lieu') && k0.length >= 3 ? Object.entries(SUD.lieux).filter(([, l]) => l && l.nom && l.lat != null && !l.libertin && !l.sansFiche && sansAccent(l.nom).includes(k0))
      .filter(([, l]) => { const c = cleClub(l); if (vusLieux.has(sansAccent(l.nom)) || vusLieux.has(c)) return false; vusLieux.add(c); return true; })
      .map(([id, l]) => ({ id, l, km: distKm(centreGeographique(), [+l.lat, +l.lng]) })).sort((a, b) => a.km - b.km).slice(0, f === 'lieu' ? 12 : 5) : [];
    const djs = f === 'tout' || f === 'dj' ? suggestions(q).slice(0, f === 'dj' ? 10 : 5) : [];
    const vs = f === 'tout' || f === 'ville' ? villesCherchees(q) : [];
    const pays = (f === 'tout' || f === 'ville') && k0.length >= 3 ? codesPaysAgenda.filter((c) => sansAccent(paysAgenda.of(c) || '').startsWith(k0)).slice(0, 3) : [];
    const libertin = k0.includes('libert') || k0.includes('echangis');
    const auj0r = iso(new Date());
    const evs = (f === 'tout' || f === 'soiree') && k0.length >= 2 ? SUD.soirees.filter((x) => x.date >= auj0r && SUD.lieux[x.lieu] && (libertin || !estLibertin({ ...x, l: SUD.lieux[x.lieu] }))
      && [x.nom, x.djs, SUD.lieux[x.lieu].nom, SUD.lieux[x.lieu].ville].some((t) => t && sansAccent(t).includes(k0)))
      .sort((a, b) => a.date.localeCompare(b.date)).slice(0, f === 'soiree' ? 15 : 6) : [];
    const fests = (f === 'tout' || f === 'soiree') ? DESTS.flatMap((d) => d.evenements.filter((e) => e.url && sansAccent(e.nom).includes(k0)).map((e) => ({ e, d }))).slice(0, 4) : [];
    let h = `<div class="rech-filtres">${[['tout', 'Tout'], ['soiree', '🎉 Soirées'], ['lieu', '🪩 Clubs & bars'], ['dj', '🎧 DJ'], ['ville', '📍 Villes & pays']]
      .map(([k, l]) => `<button type="button" class="chip ${f === k ? 'on' : ''}" data-rech-filtre="${k}">${l}</button>`).join('')}</div>`;
    const vide = h;
    const blocVilles = vs.length ? `<div class="sugg-titre">Villes · ${vs.length}</div>` + vs.map((i) => {
      const v = VILLES[i];
      const pr = DESTS.filter((d) => !d.local).map((d) => ({ d, km: distKm([v[2], v[3]], d.centre) })).sort((x, y) => x.km - y.km)[0];
      const info = pr && pr.km < 80 ? 'Destination ' + esc(pr.d.nom) + ' · saison, lieux, tendance' : 'DJ déclarés et spots autour';
      return `<button class="sugg sugg-ville" role="option" data-ville="${i}"><b>📍 ${esc(v[0])}</b><small>${esc(v[1])} · ${info}</small></button>`;
    }).join('') : '';
    const blocPays = pays.length ? `<div class="sugg-titre">Pays · ${pays.length}</div>` + pays.map((c) => `<button class="sugg sugg-ville" role="option" data-sugg-pays="${c}"><b>🌍 ${esc(paysAgenda.of(c))}</b><small>Toutes les soirées du pays dans l'Agenda</small></button>`).join('') : '';
    const villeDAbord = vs.length && sansAccent(VILLES[vs[0]][0]).startsWith(sansAccent(q.trim()));
    h += blocPays;
    if (villeDAbord) h += blocVilles;
    if (ls.length) {
      h += `<div class="sugg-titre">Lieux · ${ls.length}</div>` + ls.slice(0, 8).map((l) => {
        const st = statutLieu(l.id, state.t), cur = enCours(l.id, state.t).filter((p) => !p.inconnu)[0];
        const info = l.dest ? `${moisNom(MOIS_NOW)} : ${esc(labelMois(DEST[l.dest].mois[MOIS_NOW]))}` : st.code === 'live' ? (cur ? 'Live · ' + esc(cur.dj) : 'Live') : st.label;
        return `<button class="sugg sugg-lieu" role="option" data-lieu-sugg="${l.id}">${photo(l, 'thumb', 'generic_small_square_thumb')}
          <span><b>${esc(l.nom)}</b><small>${l.type === 'plage' ? T('plage') : T('club')} · ${esc(l.zone)} · ${info}</small></span></button>`;
      }).join('');
    }
    if (discos.length) h += `<div class="sugg-titre">Clubs, bars et discothèques · ${discos.length}</div>` + discos.map((c) => {
      const km = Math.round(distKm(centreGeographique(), [c.lat, c.lng]));
      return `<button class="sugg" role="option" data-sugg-disco="${esc(c.id)}"><b>🪩 ${esc(c.nom)}</b><small>${esc(c.ville || '')}${c.ville ? ' · ' : ''}${km} km</small></button>`; }).join('');
    if (lieuxSud.length) h += (discos.length ? '' : `<div class="sugg-titre">Clubs, bars et restos · ${lieuxSud.length}</div>`) + lieuxSud.map(({ id, l, km }) =>
      `<button class="sugg" role="option" data-sugg-lieu-sud="${esc(id)}"><b>🪩 ${esc(l.nom)}</b><small>${esc(l.ville || '')}${l.ville ? ' · ' : ''}${Math.round(km)} km</small></button>`).join('');
    if (djs.length) {
      h += `<div class="sugg-titre">DJ · ${djs.length}</div>` + djs.map((nom) => {
        const info = resumeDjCeSoir(nom);
        return `<button class="sugg" role="option" data-dj="${esc(nom)}"><b>${esc(nom)}</b><small>${info}</small></button>`;
      }).join('');
    }
    if (!villeDAbord) h += blocVilles;
    if (evs.length) h += `<div class="sugg-titre">Soirées · ${evs.length}</div>` + evs.map((x) => {
      const l = SUD.lieux[x.lieu] || {}, dt = new Date(x.date + 'T12:00:00');
      return `<button class="sugg" role="option" data-sugg-soiree="${esc(x.id)}"><b>${x.type === 'festival' ? '🎪 ' : '🎉 '}${esc(x.nom)}</b><small>${['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][dt.getDay()]} ${dt.getDate()} ${MOIS[dt.getMonth()]} · ${esc(l.nom || '')}${l.ville ? ' · ' + esc(l.ville) : ''}</small></button>`;
    }).join('');
    if (fests.length) h += `<div class="sugg-titre">Festivals · ${fests.length}</div>` + fests.map(({ e, d }) =>
      `<a class="sugg" role="option" href="${e.url}" target="_blank" rel="noopener"><b>🎪 ${esc(e.nom)}</b><small>${esc(d.nom)} · ${esc(e.quand)}</small></a>`).join('');
    if (f === 'tout' || f === 'ville') {
      h += `<button type="button" class="sugg" data-ville-monde-rechercher="1" ${villesMonde.pending ? 'disabled' : ''}><b>${villesMonde.pending ? 'Recherche en cours…' : '🌍 Chercher une ville dans le monde'}</b><small>Choisis ensuite la ville et le pays · 100 km maximum</small></button>`;
      if (villesMonde.query === q.trim()) {
        h += villesMonde.rows.map((v, i) => `<button type="button" class="sugg sugg-ville" role="option" data-ville-monde-index="${i}"><b>📍 ${esc(v[0])}</b><small>${esc(v[1])} · ${esc(v[4] || '')}</small></button>`).join('');
        if (villesMonde.error) h += `<p role="status">${esc(villesMonde.error)}</p>`;
        if (villesMonde.rows.length) h += `<small>Géocodage © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · Photon</small>`;
      }
    }
    box.innerHTML = h !== vide ? h : vide + `<div class="sugg vide">${esc(T('aucun', { q }))}</div>`;
    box.hidden = false; $('#recherche-dj').setAttribute('aria-expanded', 'true');
  }
  // ---------- Recherche d'une ville dans le monde
  const VILLES = window.VILLES || [];
  const villesMonde = { query: '', rows: [], pending: false, error: '', last: 0, cache: new Map() };
  async function chercherVilleMonde() {
    const q = $('#recherche-dj').value.trim();
    if (q.length < 2 || villesMonde.pending) return;
    if (!villesMonde.cache.has(q) && Date.now() - villesMonde.last < 2000) return;
    villesMonde.query = q; villesMonde.error = ''; villesMonde.rows = [];
    if (villesMonde.cache.has(q)) { villesMonde.rows = villesMonde.cache.get(q); renderSuggestions(); return; }
    villesMonde.pending = true; villesMonde.last = Date.now(); renderSuggestions();
    try {
      // Recherche explicite seulement, sans GPS transmis ni requête à chaque frappe.
      const u = new URL('https://photon.komoot.io/api/');
      u.searchParams.set('q', q); u.searchParams.set('limit', '5'); u.searchParams.set('lang', 'fr');
      u.searchParams.append('layer', 'city'); u.searchParams.append('layer', 'locality');
      const response = await fetch(u, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error('geocoder');
      const data = await response.json();
      villesMonde.rows = (data.features || []).flatMap((f) => {
        const p = f.properties || {}, c = f.geometry && f.geometry.coordinates;
        return p.name && Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90
          ? [[p.name, p.country || p.countrycode || '', c[1], c[0], p.state || p.county || '', (p.countrycode || '').toUpperCase()]] : [];
      });
      villesMonde.cache.set(q, villesMonde.rows);
      if (!villesMonde.rows.length) villesMonde.error = 'Ville introuvable. Ajoute le pays à ta recherche.';
    } catch (e) { villesMonde.error = 'Recherche mondiale indisponible pour le moment. Réessaie ou choisis une ville proposée.'; }
    finally { villesMonde.pending = false; renderSuggestions(); }
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-ville-monde-rechercher]')) { chercherVilleMonde(); return; }
    const b = e.target.closest('[data-ville-monde-index]');
    if (b && villesMonde.query === $('#recherche-dj').value.trim()) {
      const v = villesMonde.rows[Number(b.dataset.villeMondeIndex)];
      if (v) { VILLES.push(v); allerVille(VILLES.length - 1); }
    }
  });
  function villesCherchees(q) {
    const k = sansAccent(q.trim()); if (k.length < 2) return [];
    return VILLES.map((v, i) => ({ i, n: sansAccent(v[0]), p: sansAccent(v[1]) }))
      .filter((x) => x.n.includes(k) || x.p.startsWith(k))
      .sort((a, b) => (b.n.startsWith(k) ? 2 : b.n.includes(k) ? 1 : 0) - (a.n.startsWith(k) ? 2 : a.n.includes(k) ? 1 : 0) || a.n.localeCompare(b.n))
      .slice(0, 5).map((x) => x.i);
  }
  function allerVille(i) {
    const v = VILLES[i]; if (!v) return;
    $('#suggestions-dj').hidden = true; $('#recherche-dj').value = ''; $('#recherche-dj').blur(); fermerBarre();
    // Depuis l'Agenda : seul l'Agenda se place sur la ville (la carte et le Check-in restent où ils sont)
    const paysV = v[5] || codesPaysAgenda.find(code => sansAccent(paysAgenda.of(code)) === sansAccent(v[1] || ''));
    state.agVille = { nom: v[0], c: [v[2], v[3]] }; state.agDate = null; state.radarDep = '';
    if (paysV && codesPaysAgenda.includes(paysV)) state.paysAgenda = paysV;
    if (state.tab === 'agenda') { if (state.djOuvert) fermerDj(); state.rayonIdx = RAYONS.indexOf(100); renderAgendaSud(); toast('📍 Agenda · ' + v[0] + ' · 100 km'); return; }
    if (state.djOuvert) fermerDj();
    if (map) map.closePopup();
    state.villeChoisie = true;
    state.villeRecherche = [v[2], v[3]];
    const paysVille = v[5] || codesPaysAgenda.find(code => sansAccent(paysAgenda.of(code)) === sansAccent(v[1] || ''));
    state.rayonIdx = RAYONS.indexOf(100);
    state.radarDep = '';
    state.zoneGeo = { ...zoneDe([v[2], v[3]], false, v[0]), nom: v[0] };
    state.mode = 'geo'; store.set('mode', 'geo');
    changerDest(state.zoneGeo.dest);
    if (map) map.setView([v[2], v[3]], DEST[state.zoneGeo.dest].local ? 13 : DEST[state.zoneGeo.dest].zoom);
    setTab('agenda');
    toast('📍 ' + v[0] + ' · soirées à 100 km maximum');
  }

  // Résultats de la recherche : une soirée ou un club s'ouvre dans sa fiche, un pays place l'Agenda dessus
  const fermerBarre = () => { const top = document.querySelector('.top'), t = $('#tab-cherche'); if (top) top.classList.remove('cherche'); if (t) { t.classList.remove('on'); t.setAttribute('aria-expanded', 'false'); } };
  const fermerRecherche = () => { $('#suggestions-dj').hidden = true; $('#recherche-dj').value = ''; $('#recherche-dj').blur(); fermerBarre(); if (state.djOuvert) fermerDj(); if (map) map.closePopup(); };
  document.addEventListener('click', (e) => {
    const s = e.target.closest('[data-sugg-soiree]');
    if (s) { const x = SUD.soirees.find((y) => String(y.id) === s.dataset.suggSoiree); if (!x) return; fermerRecherche(); ficheSoireeJour({ ...x, l: SUD.lieux[x.lieu] }); ouvrirFicheSoiree('s:' + x.id); return; }
    const ls = e.target.closest('[data-sugg-lieu-sud]');
    if (ls) { const l = SUD.lieux[ls.dataset.suggLieuSud]; if (!l) return; fermerRecherche(); ouvrirPageLieu({ nom: l.nom, ville: l.ville || '', lat: l.lat, lng: l.lng, gid: l.gid }); return; }
    const d = e.target.closest('[data-sugg-disco]');
    if (d) { const c = DISCOS.find((y) => String(y.id) === d.dataset.suggDisco); if (!c) return; fermerRecherche(); ficheDisco(c); ouvrirFicheSoiree('c:' + c.id); return; }
    const p = e.target.closest('[data-sugg-pays]');
    if (p) { fermerRecherche(); state.paysAgenda = p.dataset.suggPays; state.rayonIdx = RAYONS.length - 1; state.radarDep = ''; state.agVille = null; state.agDate = null;
      setTab('agenda'); toast('🌍 ' + paysAgenda.of(state.paysAgenda) + ' · toutes les soirées du pays'); return; }
    if (e.target.closest('[data-ag-ville-reset]')) { state.agVille = null; state.paysAgenda = 'FR'; state.rayonIdx = RAYONS.indexOf(state.ckRayon); renderAgendaSud(); }
  });
  function ouvrirLieuRecherche(id) {
    $('#suggestions-dj').hidden = true; $('#recherche-dj').value = ''; $('#recherche-dj').blur();
    if (state.djOuvert) fermerDj();
    if (map) map.closePopup();
    if (LIEUX_DEST[id] && LIEUX_DEST[id].dest !== state.dest) changerDest(LIEUX_DEST[id].dest);
    ouvrirLieu(id);
  }

  function ouvrirDj(nom) {
    $('#suggestions-dj').hidden = true;
    $('#recherche-dj').value = '';
    $('#recherche-dj').blur();
    state.djOuvert = nom;
    libelleRetour($('#dj-back'));
    if (state.lieuOuvert) { const sp = $('#dj-back span'); if (sp) sp.textContent = 'Retour'; }
    if (state.djLiveOuvert) { const sp = $('#dj-back span'); if (sp) sp.textContent = 'Retour aux départs'; }
    renderDj();
    BDD.chargerStatsDj(nom).then((r) => {
      if (!r || state.djOuvert !== nom) return;
      if (estFicheTestPierro(djProParNom(nom))) {
        // Les commentaires et compteurs arrivent après le lecteur : les actualiser sans couper le live.
        window.__majStatsFiche(nom);
        const commentaires = document.querySelector('#dj-body .pt-commentaires');
        if (commentaires && !commentaires.querySelector('textarea:focus')) commentaires.innerHTML = blocCommentaires(nom);
      } else if (!document.querySelector('#dj-body iframe')) renderDj();
    });
    $('#sheet-dj').classList.add('open');
    $('#sheet-dj').setAttribute('aria-hidden', 'false');
  }
  function fermerDj() {
    state.djOuvert = null;
    $('#sheet-dj').classList.remove('open');
    $('#sheet-dj').setAttribute('aria-hidden', 'true');
  }


  const DRAPEAU_PAYS = { 'France': '🇫🇷', 'Espagne': '🇪🇸', 'Portugal': '🇵🇹', 'États-Unis': '🇺🇸', 'Royaume-Uni': '🇬🇧', 'Pays-Bas': '🇳🇱', 'Émirats arabes unis': '🇦🇪',
    'Brésil': '🇧🇷', 'Italie': '🇮🇹', 'Australie': '🇦🇺', 'Arabie saoudite': '🇸🇦', 'Allemagne': '🇩🇪', 'Belgique': '🇧🇪', 'Suisse': '🇨🇭', 'Mexique': '🇲🇽', 'Grèce': '🇬🇷',
    'Canada': '🇨🇦', 'Argentine': '🇦🇷', 'Colombie': '🇨🇴', 'Afrique du Sud': '🇿🇦', 'Japon': '🇯🇵', 'Croatie': '🇭🇷', 'Malte': '🇲🇹', 'Turquie': '🇹🇷', 'Thaïlande': '🇹🇭', 'Inde': '🇮🇳', 'Chili': '🇨🇱', 'Pologne': '🇵🇱' };
  const COUL_PAYS = { 'France': ['#2A5BFF', '#E5484D'], 'Espagne': ['#E5484D', '#F2C53A'], 'Portugal': ['#2E9E4F', '#E5484D'], 'États-Unis': ['#3D5AFE', '#E5484D'],
    'Royaume-Uni': ['#2A3F9E', '#E5484D'], 'Pays-Bas': ['#E5484D', '#2A5BFF'], 'Émirats arabes unis': ['#2E9E4F', '#E5484D'], 'Brésil': ['#2E9E4F', '#F2C53A'], 'Italie': ['#2E9E4F', '#E5484D'],
    'Australie': ['#2A3F9E', '#E5484D'], 'Arabie saoudite': ['#2E9E4F', '#1E6B3A'], 'Allemagne': ['#F2C53A', '#E5484D'], 'Belgique': ['#F2C53A', '#E5484D'], 'Mexique': ['#2E9E4F', '#E5484D'], 'Grèce': ['#2A7BFF', '#9CC3FF'] };
  const coulPays = (p) => COUL_PAYS[p] || ['#3D8BFF', '#0A1F4A'];
  document.addEventListener('click', (e) => {
    const res = e.target.closest('[data-resident]'); if (res) { const t = document.querySelector('#dj-ibiza'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const b = e.target.closest('[data-pays-tournee]'); if (!b || !state.djOuvert) return;
    const p = b.dataset.paysTournee;
    state.paysTournee = p && !(state.paysTournee && state.paysTournee.pays === p) ? { dj: state.djOuvert, pays: p } : null;
    const r = b.closest('.pays-rang'), x = r ? r.scrollLeft : 0;
    renderDj();
    const r2 = document.querySelector('#sheet-dj .pays-rang'); if (r2) r2.scrollLeft = x;
  });

  // Photos des villes et pays de tournée (Wikimedia Commons, photos-villes.js) : une ville proche ou le pays à défaut
  const VILLE_ALIAS = { 'villeurbanne': 'Lyon', 'ramonville-saint-agne': 'Toulouse', 'merignac': 'Bordeaux', 'nanterre': 'Paris', 'villepinte': 'Paris', 'la seyne-sur-mer': 'Toulon', 'englos': 'Lille',
    'humanes de madrid': 'Madrid', 'pinto (madrid)': 'Madrid', 'osio sopra (bergame)': 'Bergame', 'le-mans': 'Le Mans', 'marennes-hiers-brouage': 'Biarritz', 'seignosse': 'Biarritz', 'bruz': 'Vannes' };
  const PAYS_PHOTO = { 'France': 'Paris', 'Espagne': 'Madrid', 'Portugal': 'Lisbonne', 'Brésil': 'Brésil', 'États-Unis': 'Los Angeles', 'Royaume-Uni': 'Londres', 'Pays-Bas': 'Amsterdam',
    'Émirats arabes unis': 'Dubaï', 'Italie': 'Bergame', 'Australie': 'Byron Bay', 'Arabie saoudite': 'Djeddah' };
  const _villesIdx = (() => { const m = {}; Object.keys(window.PHOTOS_VILLES || {}).forEach((v) => { m[sansAccent(v)] = v; }); return m; })();
  const photoVille = (ville, pays) => { const V = window.PHOTOS_VILLES || {}; let v = String(ville || '').trim();
    const a = VILLE_ALIAS[sansAccent(v)]; if (a) v = a; v = v.replace(/\s+\d+(e|er)$/i, '');
    const k = _villesIdx[sansAccent(v)] || _villesIdx[sansAccent(PAYS_PHOTO[pays] || '')]; return k ? V[k].f : ''; };
  const photoPays = (pays) => { const k = PAYS_PHOTO[pays]; return k && window.PHOTOS_VILLES && window.PHOTOS_VILLES[k] ? window.PHOTOS_VILLES[k].f : ''; };
  const pastilleDj = (nom) => `<span class="vc-av">${avatarDj(nom)}</span>`;

  // Carte « Résident » : le lieu d'Ibiza où il a le plus joué en 2025 (sa résidence), mise en avant en premier
  function carteResident(nom) {
    const k = sansAccent(nomDjCanon(nom)), xs = (SAISON.lignes || []).filter((r) => decouperDjs(r.djs).some((d) => sansAccent(nomDjCanon(d)) === k));
    if (!xs.length) return '';
    const c = {}; xs.forEach((r) => { c[r.lieu] = (c[r.lieu] || 0) + 1; });
    const [top, n] = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
    const ph = imgLieu(lieux[top]) || ((window.PHOTOS_LIEUX || {})[top] || {}).f || '';
    return `<button class="pays-carte resident${ph ? ' a-photo' : ''}" data-resident="1" style="--p1:#E5484D;--p2:#F2C53A${ph ? `;--photo:url('${ph}')` : ''}"><span class="res-badge">Résident</span>${pastilleDj(nom)}<span class="pays-drapeau">🇪🇸</span><b>Ibiza · ${esc(nomLieu(top))}</b><small>${n} soirée${n > 1 ? 's' : ''} · ${xs.length} dates en 2025</small></button>`;
  }

  // ---- Tournée hors Ibiza : section séparée de la partie Ibiza ----
  function blocTournee(nom, sansAgendaBanzic) {
    const T = window.TOURNEES || { djs: {} };
    const k = sansAccent(nom);
    const cle = Object.keys(T.djs).find((n) => sansAccent(n) === k);
    const q = encodeURIComponent(nom);
    const chercher = `<div class="liens-dj"><a class="lien-reseau" href="https://www.songkick.com/search?query=${q}" target="_blank" rel="noopener">Songkick</a><a class="lien-reseau" href="https://ra.co/search?query=${q}" target="_blank" rel="noopener">Resident Advisor</a></div>`;
    const titre = `<div class="section-title">Où le voir <small>sa résidence d'abord, puis ses dates pays par pays</small></div>`;
    // Dates en France, Espagne et Portugal tirées de l'agenda (soirées où il est à l'affiche)
    const PAYS_DEP = { ES: 'Espagne', PT: 'Portugal' };
    const agenda = (sansAgendaBanzic ? [] : SUD.soirees || []).filter((x) => x.djs && SUD.lieux[x.lieu] && decouperDjs(x.djs).some((n) => sansAccent(n) === k))
      .map((x) => { const l = SUD.lieux[x.lieu]; return { date: x.date, lieu: x.nom, ville: l.ville, pays: PAYS_DEP[l.dep] || 'France' }; });
    soireesDubai().filter((r) => decouperDjs(r.djs || '').some((n) => sansAccent(n) === k)).forEach((r) => agenda.push({ date: r.date, lieu: r.nomLieu, ville: 'Dubaï', pays: 'Émirats arabes unis' }));
    if (!cle && !agenda.length && djProParNom(nom)) return `<div class="section-title">Où le voir</div><p class="conseil">Pas encore de date annoncée. Suis-le pour être prévenu de ses prochaines soirées.</p>`;
    if (!cle && !agenda.length) return titre + (carteResident(nom) ? `<div class="acc-rang pays-rang">${carteResident(nom)}</div>` : '') + `<p class="conseil">Pas encore de date relevée. Pour voir où il joue :</p>` + chercher;
    const d = cle ? T.djs[cle] : { dates: [], sources: {} };
    const auj = new Date(); auj.setHours(0, 0, 0, 0);
    const toutes = d.dates.concat(agenda.filter((a) => !d.dates.some((b) => b.date === a.date && b.ville === a.ville)));
    const tousAvenir = toutes.filter((x) => !/ibiza|eivissa/i.test(x.ville) && new Date((x.fin || x.date) + 'T23:59') >= auj).sort((a, b) => a.date.localeCompare(b.date));
    const fmtT = (iso) => { const x = new Date(iso + 'T12:00'); let m; try { m = new Intl.DateTimeFormat(LANG, { month: 'short' }).format(x); } catch (e) { m = moisNom(x.getMonth()); } return `${x.getDate()} ${m}`; };
    const quand = (x) => { const j = Math.round((new Date(x.date + 'T12:00') - auj) / 86400000); return j <= 0 ? '<span class="badge b-live">En cours</span>' : j === 1 ? '<span class="badge b-soon">Demain</span>' : j <= 7 ? `<span class="badge b-soon">Dans ${j} j</span>` : ''; };
    const pays = [...new Set(tousAvenir.map((x) => x.pays))];
    let h = titre;
    if (!tousAvenir.length) return h + `<p class="conseil">Aucune date à venir relevée.</p>` + chercher;
    // Une carte par pays avec son drapeau : on touche un pays, on ne voit que ses dates
    if (state.paysTournee && (state.paysTournee.dj !== nom || !pays.includes(state.paysTournee.pays))) state.paysTournee = null;
    const choix = state.paysTournee ? state.paysTournee.pays : null;
    const avenir = choix ? tousAvenir.filter((x) => x.pays === choix) : tousAvenir;
    const photoTous = tousAvenir.map((x) => photoVille(x.ville, x.pays)).find(Boolean) || '';
    const cartePays = (p, n, prochaine, on) => { const ph = p ? photoPays(p) : photoTous; return `<button class="pays-carte${on ? ' on' : ''}${ph ? ' a-photo' : ''}" data-pays-tournee="${esc(p)}" aria-pressed="${on}" style="--p1:${p ? coulPays(p)[0] : '#3D8BFF'};--p2:${p ? coulPays(p)[1] : '#0A1F4A'}${ph ? `;--photo:url('${ph}')` : ''}">
      <span class="pays-drapeau">${p ? (DRAPEAU_PAYS[p] || '🌍') : '🌍'}</span><b>${p ? esc(p) : 'Tous les pays'}</b><small>${n} date${n > 1 ? 's' : ''}${prochaine ? ' · ' + esc(prochaine) : ''}</small></button>` };
    h += `<p class="conseil" style="margin:0 0 8px">Touche un pays pour voir ses dates.</p><div class="acc-rang pays-rang">`
      + carteResident(nom) + cartePays('', tousAvenir.length, '', !choix)
      + pays.map((p) => { const xs = tousAvenir.filter((x) => x.pays === p); return cartePays(p, xs.length, xs[0].ville, choix === p); }).join('') + '</div>';
    const jourC = (iso) => { const x = new Date(iso + 'T12:00'); return ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'][x.getDay()] + ' ' + fmtT(iso); };
    h += `<div class="tournee">` + rangCartes(avenir.map((x) => { const [c1, c2] = coulPays(x.pays), q = quand(x).replace(/<[^>]+>/g, '');
      return vCarte({ tag: 'div', c: c1, img: photoVille(x.ville, x.pays), extra: pastilleDj(nom), badge: (DRAPEAU_PAYS[x.pays] || '') + ' ' + (q || esc(x.pays)), type: jourC(x.date) + (x.fin ? ' → ' + fmtT(x.fin) : ''), nom: esc(x.lieu), lieu: esc(x.ville) + ' · ' + esc(x.pays) })
        .replace('style="--mc:' + c1 + '"', `style="--mc:${c1};--mc2:${c2}"`).replace('dc-carte vc', 'dc-carte vc date-pays'); }));
    h += `</div><div class="liens-dj tournee-src">${Object.entries(d.sources || {}).map(([n, u]) => `<a class="lien-reseau" href="${esc(u)}" target="_blank" rel="noopener">Toute sa tournée · ${esc(n)}</a>`).join('')}</div>`;
    const mj = new Date(T.maj + 'T12:00');
    h += `<p class="aide">Dates relevées le ${mj.getDate()} ${moisNom(mj.getMonth())} ${mj.getFullYear()} sur les agendas publics. Vérifie toujours auprès de la billetterie. Photos des villes : Wikimedia Commons, licences libres (auteurs cités dans photos-villes.js).</p>`;
    return h;
  }

  // Menu « Agenda » d'une fiche DJ (agenda-djs.js) : à venir à partir d'aujourd'hui, saison Ibiza 2026, dates passées
  const cleAgendaDj = (nom) => sansAccent(String(nom || '')).replace(/[.]+$/g, '').trim();
  const agendaDj = (nom) => {
    const A = window.AGENDA_DJS || {};
    const k = Object.keys(A).find((n) => cleAgendaDj(n) === cleAgendaDj(nom));
    return k ? A[k] : null;
  };
  const lireDateDj = (r) => ({ date: r[0], fin: r[1], lieu: r[2], ville: r[3], pays: r[4], titre: r[5], url: radarUrl(r[6]), heure: r[7], radarId: r[8] });
  function doublonDateDj(a, b) {
    if (a.date !== b.date) return false;
    if (a.radarId && a.radarId === b.radarId) return true;
    const norm = (x) => sansAccent(String(x || '')).replace(/[^a-z0-9]+/g, ' ').trim();
    const villeA = norm(a.ville), villeB = norm(b.ville);
    const lieuSansVille = (lieu, ville) => {
      const n = norm(lieu);
      return ville && n.endsWith(' ' + ville) ? n.slice(0, -ville.length - 1) : n;
    };
    const lieuA = lieuSansVille(a.lieu, villeA), lieuB = lieuSansVille(b.lieu, villeB);
    const titreA = norm(a.titre), titreB = norm(b.titre);
    if (a.heure && b.heure && a.heure !== b.heure && (!titreA || titreA !== titreB)) return false;
    if (villeA && villeA === villeB && lieuA && lieuA === lieuB) return true;
    if (villeA && villeA === villeB && titreA && titreA === titreB && (!lieuA || !lieuB)) return true;
    return Boolean(lieuA && lieuA === lieuB && a.url && a.url === b.url);
  }
  function datesExternesDj(nom, banzic, auj = isoAuj()) {
    const A = agendaDj(nom);
    const radar = banzic.map((x) => ({ date: x.date, lieu: x.l.nom, ville: x.l.ville, titre: x.nom,
      url: radarUrl(x.ticketUrl || x.url), heure: x.heure, radarId: x.id }));
    return (A?.avenir || []).map(lireDateDj).filter((x) => x.url && (x.fin || x.date) >= auj
      && !radar.some((b) => doublonDateDj(x, b)));
  }
  function blocAgendaDj(nom) {
    const banzic = soireesDuDj(nom);
    const A = agendaDj(nom) || (banzic.length ? { avenir: [], ibiza: [], monde: [], maj: isoAuj() } : null); if (!A) return '';
    const auj = isoAuj();
    const deBanzic = banzic.map((x) => ({ date: x.date, fin: '', lieu: x.l.nom || '', ville: x.l.ville || '', pays: x.l.dep === 'ES' ? 'Espagne' : x.l.dep === 'PT' ? 'Portugal' : x.l.country && x.l.country !== 'FR' ? x.l.country : 'France', titre: x.nom, url: '', heure: x.heure || '', fiche: enregistrerFicheAgenda(x), img: radarUrl(x.flyerUrl) }));
    const avenir = datesExternesDj(nom, banzic, auj).concat(deBanzic).sort((a, b) => a.date.localeCompare(b.date) || String(a.heure || '').localeCompare(String(b.heure || ''))), ibiza = A.ibiza.map(lireDateDj), passe = A.monde.map(lireDateDj).concat(ibiza).filter((x) => (x.fin || x.date) < auj).sort((a, b) => b.date.localeCompare(a.date));
    const ong = state.agendaDj && state.agendaDj.dj === nom ? state.agendaDj.o : 'avenir';
    const liste = ong === 'ibiza' ? ibiza : ong === 'passe' ? passe : avenir;
    const fmtJ = (iso) => { const x = new Date(iso + 'T12:00'); return ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'][x.getDay()] + ' ' + x.getDate() + ' ' + MOIS[x.getMonth()] + (x.getFullYear() !== new Date().getFullYear() ? ' ' + x.getFullYear() : ''); };
    const DEST_IMG = { Tulum: 'tulum-saison.webp', Mykonos: 'mykonos-saison.webp' };
    const img = (x) => (x.ville === 'Ibiza' ? (imgLieu(lieux[x.lieu]) || ((window.PHOTOS_LIEUX || {})[x.lieu] || {}).f) : '') || photoVille(x.ville, x.pays) || DEST_IMG[x.ville] || 'fond-platine.jpg';
    const carte = (x) => { const j = Math.round((new Date(x.date + 'T12:00') - new Date(auj + 'T12:00')) / 864e5);
      const badge = (DRAPEAU_PAYS[x.pays] || '') + ' ' + (j === 0 ? 'Ce soir' : j === 1 ? 'Demain' : j > 1 && j <= 30 ? 'Dans ' + j + ' j' : esc(x.pays));
      return vCarte({ tag: x.fiche ? 'button' : 'a', attr: x.fiche ? `type="button" data-ag-fiche="${esc(x.fiche)}"` : `href="${esc(x.url)}" target="_blank" rel="noopener"`, c: '#FF8A3D', img: x.img || img(x), extra: pastilleDj(nom), badge,
        type: fmtJ(x.date) + (x.fin ? ' → ' + fmtJ(x.fin) : '') + (x.heure ? ' · ' + x.heure : ''), nom: esc(x.ville === 'Ibiza' ? nomLieu(x.lieu) : x.lieu), lieu: esc(x.ville === 'Ibiza' ? x.titre : x.ville + ' · ' + x.pays) })
        .replace('dc-carte vc', 'dc-carte vc date-pays').replace('style="--mc:#FF8A3D"', 'style="--mc:#FF8A3D;--mc2:#B23DFF"'); };
    const b = (k, l, n) => `<button class="seg ${ong === k ? 'on' : ''}" data-agenda-dj="${k}" aria-pressed="${ong === k}">${l} <small>${n}</small></button>`;
    const mj = new Date(A.maj + 'T12:00');
    return `<div class="section-title" id="dj-agenda">Agenda <small>${avenir.length} date${avenir.length > 1 ? 's' : ''} à venir</small></div>
      <div class="segs ag-dj" role="group" aria-label="Agenda du DJ">${b('avenir', 'À venir', avenir.length)}${ibiza.length ? b('ibiza', 'Ibiza 2026', ibiza.length) : ''}${passe.length ? b('passe', 'Déjà passées', passe.length) : ''}</div>
      ${liste.length ? rangCartes(liste.map(carte)) : '<p class="conseil">Aucune date annoncée pour l\'instant.</p>'}
      <p class="aide">Les dates arrivent par le radar Banzic et par le DJ lui-même. Touche une date pour la page billets.</p>`;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-agenda-dj]'); if (!b || !state.djOuvert) return;
    state.agendaDj = { dj: state.djOuvert, o: b.dataset.agendaDj }; renderDj();
    const t = document.querySelector('#dj-agenda'); if (t) t.scrollIntoView({ block: 'start' });
  });

  // Fiche DJ : en-tête commun (DJ Pro = premium, DJ Live = normal, sinon fiche d'après les line-ups)
  const ALERTES_DJ = store.get('alertesDj', {});
  // Le casque « Banger » : le bouton pour dire qu'on aime le DJ. Un toucher : il fait deux tours rapides et un son de basse.
  const LIKES_DJ = store.get('likesDj', {});
  const baseLikes = (nom) => { if (SANS_DEMO) return 0; // test réel : plus de faux chiffres
 let g = 7; for (const ch of nom) g = (g * 31 + ch.charCodeAt(0)) >>> 0; const r = window.DJMAG2026 ? DJMAG2026.djs.findIndex((x) => sansAccent(x[0]) === sansAccent(nom)) + 1 : 0; return r ? 2000 + (101 - r) * 180 + g % 900 : 40 + g % 600; };
  // 07/12/2026 : plus de stars du Top 100 : « Les DJ Bangers qui montent » = seulement les DJ inscrits sur Banzic (validés)
  const djsBangers = () => { try { return tousDjsPro().filter((d) => !d.demo && !(d.revendication && d.revendication.statut === 'en_attente')).sort((a, b) => nbLikes(b.nom) - nbLikes(a.nom)); } catch (e) { return []; } };
  const nbLikes = (nom) => { const s = STATS_DJ[sansAccent(nom).slice(0, 40)], moi = !!LIKES_DJ[sansAccent(nom)]; return s ? Math.max(0, s.likes + (moi && !s.moiLike ? 1 : 0) - (!moi && s.moiLike ? 1 : 0)) : baseLikes(nom) + (moi ? 1 : 0); };
  const fmtLikes = (n) => n >= 10000 ? (n / 1000).toFixed(0) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',') + 'k' : String(n);
  const boutonCasque = (nom, stats) => { const on = !!LIKES_DJ[sansAccent(nom)];
    // 07/12/2026 : sur la fiche DJ, même présentation que les likes des fiches partenaires (gros chiffre, petit casque + « je bangue »)
    if (stats) return `<button class="casque-like casque-stats${on ? ' on' : ''}" data-casque="${esc(nom)}" aria-pressed="${on}" aria-label="${on ? 'Tu bangues ce DJ' : 'Je bangue ce DJ'}"><img class="cl-casque" src="banger-casque.png" alt=""><b class="cl-nb">${fmtLikes(nbLikes(nom))}</b><span class="cl-lab"><span class="cl-txt">${nbLikes(nom) > 1 ? 'bangers' : 'banger'}</span></span></button>`;
    return `<button class="casque-like${on ? ' on' : ''}" data-casque="${esc(nom)}" aria-pressed="${on}" aria-label="${on ? 'Tu aimes ce DJ' : 'J\'aime ce DJ'}"><img src="banger-casque.png" alt=""><span class="cl-nb">${fmtLikes(nbLikes(nom))}</span><span class="cl-txt">${on ? 'Tu bangues' : 'Je bangue'}</span></button>`; };
  let audioCtx = null;
  function sonBanger() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); const t = audioCtx.currentTime;
      const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(48, t + .35);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.9, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .45);
      o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + .5);
      const o2 = audioCtx.createOscillator(), g2 = audioCtx.createGain(); o2.type = 'triangle';
      o2.frequency.setValueAtTime(880, t + .05); o2.frequency.exponentialRampToValueAtTime(1760, t + .25);
      g2.gain.setValueAtTime(.0001, t + .05); g2.gain.exponentialRampToValueAtTime(.18, t + .08); g2.gain.exponentialRampToValueAtTime(.0001, t + .35);
      o2.connect(g2).connect(audioCtx.destination); o2.start(t + .05); o2.stop(t + .4);
    } catch (e) { /* pas de son possible : l'animation suffit */ }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-casque]'); if (!b) return;
    if (!AUTH.session()) { toast(invitCompte('banguer ce DJ')); setTab('profil'); return; }
    const nom = b.dataset.casque, k = sansAccent(nom), on = !LIKES_DJ[k];
    if (on) LIKES_DJ[k] = Date.now(); else delete LIKES_DJ[k]; store.set('likesDj', LIKES_DJ);
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    b.querySelector('.cl-nb').textContent = fmtLikes(nbLikes(nom)); b.querySelector('.cl-txt').textContent = b.classList.contains('casque-stats') ? (nbLikes(nom) > 1 ? 'bangers' : 'banger') : on ? 'Tu bangues' : 'Je bangue';
    if (on) { b.classList.remove('tourne'); void b.offsetWidth; b.classList.add('tourne'); sonBanger(); if (navigator.vibrate) navigator.vibrate(30); toast('Tu bangues ' + nom); BDD.envoyerInteraction(nom, 'like'); }
    else { toast('Tu ne bangues plus ' + nom); BDD.envoyerInteraction(nom, 'unlike'); } // 07/12/2026 : retirer son bang compte aussi dans la base
    { const kb = cleDjBangs(nom); DJ_BANGS[kb] = Math.max(0, (DJ_BANGS[kb] || 0) + (on ? 1 : -1)); majPastillesDj(); }
  });

  // Liens de diffusion en direct donnés par le DJ quand il se déclare (YouTube, Instagram, TikTok…)
  const liensLiveHtml = (x) => { const L = (x && x.liensLive) || {}; const ids = Object.keys(L); if (!ids.length) return '';
    return `<span class="fp-reseaux live-reseaux">${ids.map((id) => `<a class="fr-ico r-${id}" href="${esc(L[id])}" target="_blank" rel="noopener" aria-label="Le live sur ${(RESEAUX.find((r) => r.id === id) || {}).nom}">${ICO_RESEAU[id] || ''}</a>`).join('')}<em>Regarder en direct</em></span>`; };

  // ---------- Base partagée (Supabase) : ce que déclarent les DJ et les Bangers se voit sur tous les téléphones
  // Compteur de Bangers d'une soirée / d'une discothèque : la base partagée quand elle répond, sinon ce téléphone
  const BANGS_BASE = { ok: false, m: {}, moi: '' };
  function nbBangs(cle) {
    const t = store.get('bangSoireesMoi', {})[cle], moi = !!t && jourSortie(t) === jourSortie(Date.now());
    if (BANGS_BASE.ok) { const k = cle + '|' + jourSortie(Date.now()), e = BANGS_BASE.m[k], miens = BANGS_BASE.moiPar ? BANGS_BASE.moiPar[k] : BANGS_BASE.moi; return (e ? e.size : 0) + (moi && !(e && miens && e.has(miens)) ? 1 : 0); }
    return Math.max(0, Number(store.get('bangSoirees', {})[cle] || 0));
  }
  const BDD = (() => {
    const C = window.BANZIC_DB; if (!C || !C.url) return { envoyerDecl() {}, envoyerLive() {}, envoyerInteraction() {}, chargerNotifsDj() {}, chargerNotifsCom() {}, chargerStatsDj() { return Promise.resolve(null); }, publierDj() {}, envoyerSpot() {}, banguer() {}, charger() {}, bangSoiree() {}, chargerBangs() {} };
    const H = { apikey: C.cle, Authorization: 'Bearer ' + C.cle, 'Content-Type': 'application/json' };
    const req = (chemin, o) => fetch(C.url + '/rest/v1/' + chemin, Object.assign({ headers: H }, o || {})).then((r) => r.ok ? (r.status === 204 ? null : r.json().then((j) => nettoyerBase(j)).catch(() => null)) : Promise.reject(r.status));
    async function chargerCatalogue() {
      const rows = await req('nightlife_events_catalog?select=event_key,title,local_date,local_time,venue,city,market,country_code,category,source_url&order=local_date.asc,event_key.asc');
      if (!Array.isArray(rows)) return;
      const events = rows.map((row) => {
        const id = 'catalogue-' + row.event_key;
        SUD.lieux[id] = { nom: row.venue || 'Lieu à préciser', ville: row.city, country: row.country_code };
        return {
          id, lieu: id, date: row.local_date, heure: (row.local_time || '').slice(0, 5),
          nom: row.title, url: radarUrl(row.source_url), market: row.market,
          type: row.category === 'festival' ? 'festival' : 'soiree', src: 'catalogue'
        };
      });
      SUD.soirees = SUD.soirees.filter((event) => event.src !== 'catalogue').concat(events);
      INDEX_DJ = null;
      if (state.tab === 'agenda' && $('#agenda-liste')) listeAgendaSud();
    }
    const actualiserCatalogue = () => chargerCatalogue().catch(() => {});
    setTimeout(actualiserCatalogue, 800);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) actualiserCatalogue(); });
    const ms = (s) => s ? new Date(s).getTime() : 0, iso = (n) => new Date(n).toISOString();
    // 07/12/2026 : déclarations, signalements et confirmations réservés aux comptes connectés (jeton du compte au lieu de la clé publique)
    const HC = async () => { const x = AUTH.session(), tok = x ? await AUTH.jeton() : null; return x && tok ? Object.assign({}, H, { Authorization: 'Bearer ' + tok }) : null; };
    const envoyerDecl = async (x) => { if (!x || !MON_DJ) return; const l = lieuDe(x) || {}; const HU = await HC(); if (!HU) return;
      req('declarations', { method: 'POST', headers: Object.assign({ Prefer: 'return=minimal' }, HU), body: JSON.stringify({ id: x.id, dj_nom: MON_DJ.nom, dj_photo: (photoProfil() || '').startsWith('data:') ? null : photoProfil(), lieu_nom: (l.nom || x.nomLieu || 'Spot').slice(0, 60),
        lat: l.lat != null ? l.lat : x.lat, lng: l.lng != null ? l.lng : x.lng, style: (x.style || '').slice(0, 30), debut: iso(x.debut), fin: iso(x.fin), liens_live: x.liensLive || {} }) }).catch(() => toast('Hors connexion : ta déclaration reste sur ton téléphone')); };
    // Live YouTube d'un DJ : publié comme une déclaration sans position (« Live YouTube »), pour que les autres Bangers le voient dans « DJ en live »
    const envoyerLive = async (st) => { if (!st || !MON_DJ) return; const HU = await HC(); if (!HU) return;
      req('declarations', { method: 'POST', headers: Object.assign({ Prefer: 'return=minimal' }, HU), body: JSON.stringify({ id: 'live-' + sansAccent(MON_DJ.nom).replace(/[^a-z0-9]+/g, '-') + '-' + st.depuis, dj_nom: MON_DJ.nom.slice(0, 40),
        dj_photo: (photoProfil() || '').startsWith('data:') ? null : photoProfil(), lieu_nom: 'Live YouTube', lat: null, lng: null, style: ((MON_DJ.styles || [])[0] || '').slice(0, 30),
        debut: iso(st.depuis), fin: iso(st.depuis + 6 * 3600000 - 60000), liens_live: { youtube: st.url, titre: (st.titre || '').slice(0, 80) } }) })
        .then(() => true).catch(() => { toast('Hors connexion : ton live reste visible seulement sur ton téléphone'); }); };
    // Notifications des DJ : un Banger bangue un DJ (casque) ou commente sa fiche → une ligne « interactions » que le DJ reçoit dans sa cloche
    const appareil = (() => { let a = store.get('appareil', ''); if (!a) { a = 'a' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36); store.set('appareil', a); } return a; })();
    // 07/12/2026 : bangs, abonnements et commentaires des DJ réservés aux Bangers connectés ; la ligne part au nom du compte
    const envoyerInteraction = async (djNom, type, texte, extra) => { const cle = sansAccent(String(djNom || '')).trim().slice(0, 40); if (cle.length < 2) return; extra = extra || {};
      if (MON_DJ && sansAccent(MON_DJ.nom) === cle && ['like', 'unlike', 'abonne', 'desabonne'].includes(type)) return; // pas de bang ni d'abonnement à soi-même (08/12/2026 : un DJ peut répondre sur sa fiche)
      const x = AUTH.session(), tok = x ? await AUTH.jeton() : null; if (!x || !tok) return;
      fetch(C.url + '/rest/v1/interactions', { method: 'POST', headers: { apikey: C.cle, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ dj_cle: cle, dj_nom: String(extra.nom || djNom).slice(0, 40), type, ...(extra.expire ? { expire_le: new Date(extra.expire).toISOString() } : {}),
        par: ((state.profil && state.profil.pseudo) || '').slice(0, 30) || null, texte: texte ? String(texte).slice(0, 280) : null, appareil: x.id, com_id: extra.comId ? String(extra.comId).slice(0, 60) : null, en_dj: !!extra.enDj }) }).then(() => rafraichirFiche(djNom)).catch(() => rafraichirFiche(djNom)); };
    // Les chiffres d'un DJ d'après la base : Bangers (un par téléphone), abonnés (dernier choix de chaque téléphone), commentaires
    // Sécurité (07/12/2026) : la base ne montre plus l'identifiant des téléphones, seulement une empreinte propre à chaque fiche (« qui »)
    const empreinte = async (txt) => { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return ''; } };
    const statsDe = (rows, moi) => { const likes = new Set(), abo = {}, coms = [], reps = [], lk = {}; moi = moi || appareil;
      rows.slice().sort((x, y) => new Date(x.cree_le) - new Date(y.cree_le)).forEach((r) => {
        const qui = String(r.qui || r.appareil || ''); const test = r.test != null ? !!r.test : qui.startsWith('test-');
        if (!(window.BANZIC_TEST || {}).actif && test) return;
        if (r.type === 'like') likes.add(qui); else if (r.type === 'unlike') likes.delete(qui); else if (r.type === 'abonne') abo[qui] = true; else if (r.type === 'desabonne') abo[qui] = false;
        else if (r.type === 'like_com' || r.type === 'unlike_com') { if (r.com_id) (lk[r.com_id] = lk[r.com_id] || {})[qui] = r.type === 'like_com'; }
        else if (r.type === 'commentaire' || r.type === 'reponse') { const c = { id: r.id ? String(r.id) : 'b' + new Date(r.cree_le).getTime() + qui.slice(-4), base: !!r.id, auteur: r.par || 'Un Banger', dj: !!r.en_dj, texte: r.texte || '', t: new Date(r.cree_le).getTime(), likes: 0, mien: qui === moi };
          if (r.type === 'reponse') { if (r.com_id) reps.push([r.com_id, c]); } else { c.reponses = []; coms.push(c); } } });
      // 08/12/2026 : réponses rangées sous leur commentaire, likes comptés par commentaire (dernier choix de chaque compte)
      reps.forEach(([pid, c]) => { const p = coms.find((x) => x.id === pid); if (p) p.reponses.push(c); });
      const compter = (c) => { const m = lk[c.id] || {}; c.likes = Object.values(m).filter(Boolean).length; c.moiLike = !!m[moi]; };
      coms.forEach((c) => { compter(c); c.reponses.forEach(compter); });
      return { likes: likes.size, moiLike: likes.has(moi), abonnes: Object.values(abo).filter(Boolean).length, coms }; };
    const chargerStatsDj = (nom) => { const cle = sansAccent(String(nom || '')).slice(0, 40); if (cle.length < 2) return Promise.resolve(null);
      const filtre = '&dj_cle=eq.' + encodeURIComponent(cle) + '&order=cree_le.desc&limit=500';
      return Promise.all([empreinte(((AUTH.session() || {}).id || appareil) + '|' + cle), req('interactions_publiques?select=id,type,par,texte,qui,test,cree_le,com_id,en_dj' + filtre).then((r) => ({ r, neuf: true }))
        .catch(() => req('interactions?select=type,par,texte,appareil,cree_le' + filtre).then((r) => ({ r, neuf: false })))])
        .then(([moi, { r: rows, neuf }]) => { STATS_DJ[cle] = statsDe(rows || [], neuf ? moi : appareil); return rows || []; }).catch(() => null); };
    // Après un geste sur une fiche (casque, suivre), on recharge ses chiffres et on met à jour la fiche ouverte sans la redessiner (le lecteur continue)
    const rafraichirFiche = (djNom) => setTimeout(() => chargerStatsDj(djNom).then(() => { try { if (window.__majStatsFiche) window.__majStatsFiche(djNom); } catch (e) { /* */ } }), 700);
    const chargerNotifsDj = () => { if (!MON_DJ || !MON_DJ.nom) return;
      chargerStatsDj(MON_DJ.nom).then((rows) => { if (rows && window.__notifsDj) window.__notifsDj(rows.filter((r) => ['like', 'abonne', 'commentaire'].includes(r.type))); }); };
    // Publier ma fiche DJ (seul ce téléphone peut la modifier, grâce à sa clé secrète)
    const publierDj = () => { if (!MON_DJ || !MON_DJ.nom) return;
      let jeton = store.get('djJeton', ''); if (!jeton) { jeton = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join(''); store.set('djJeton', jeton); }
      const ph = photoProfil() || '';
      const profil = { styles: MON_DJ.styles || [], ville: MON_DJ.ville || '', formule: MON_DJ.formule || 'live', liens: MON_DJ.liens || {}, annonces: (MON_DJ.annonces || []).slice(-30),
        photo: ph.startsWith('data:') ? '' : ph, residence: MON_DJ.residence || null, confirmes: setsConfirmes(MON_DJ), region: MON_DJ.region || '', materiel: MON_DJ.materiel || [], materielAutre: MON_DJ.materielAutre || '', recherche: MON_DJ.recherche || null };
      req('rpc/publier_dj', { method: 'POST', body: JSON.stringify({ p_cle: sansAccent(MON_DJ.nom).slice(0, 40), p_nom: MON_DJ.nom.slice(0, 40), p_jeton: jeton, p_profil: profil }) })
        .then((ok) => { if (ok === false) toast('Ce nom de DJ est déjà pris par un autre téléphone : choisis-en un autre pour être visible de tous'); }).catch(() => {}); };
    const envoyerSpot = async (s) => { const HU = await HC(); if (!HU) return; return req('spots', { method: 'POST', headers: Object.assign({ Prefer: 'return=minimal' }, HU), body: JSON.stringify({ id: s.id, nom: (s.nom || '').slice(0, 60), type: s.type, dj: (s.dj || '').slice(0, 40), lat: s.lat, lng: s.lng,
      par: ((state.profil && state.profil.pseudo) || '').slice(0, 30), temp: s.temp, com: s.com || null }) }).catch(() => toast('Hors connexion : ton signalement reste sur ton téléphone')); };
    // Bangs sur une soirée annoncée ou une discothèque (table « bangs », voir supabase/etape3-bangs.sql) : un par téléphone et par nuit.
    // Tant que la table n'existe pas, les appels échouent sans bruit et le compteur reste celui du téléphone.
    // 07/12/2026 : bang sur place réservé aux Bangers connectés, au nom du compte (un bang par compte et par soirée)
    const bangSoiree = async (cle, dj) => { const x = AUTH.session(), tok = x ? await AUTH.jeton() : null; if (!x || !tok) return;
      return fetch(C.url + '/rest/v1/bangs', { method: 'POST', headers: { apikey: C.cle, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ cle: String(cle).slice(0, 120), appareil: x.id, dj: dj ? String(dj).slice(0, 40) : null }) }).catch(() => {}); };
    const depuisB = () => encodeURIComponent(iso(Date.now() - 24 * 3600000));
    const chargerBangs = () => req('bangs_publics?select=cle,qui&cree_le=gt.' + depuisB()).then((rows) => ({ rows, neuf: true }))
      .catch(() => req('bangs?select=cle,appareil&cree_le=gt.' + depuisB()).then((rows) => ({ rows, neuf: false }))).then(async ({ rows, neuf }) => {
      if (!Array.isArray(rows)) return; const m = {}; rows.forEach((r) => { (m[r.cle] = m[r.cle] || new Set()).add(neuf ? r.qui : r.appareil); });
      const moiPar = {}; if (neuf) await Promise.all(Object.keys(m).map(async (k) => { moiPar[k] = await empreinte(((AUTH.session() || {}).id || appareil) + '|' + k); }));
      BANGS_BASE.ok = true; BANGS_BASE.m = m; BANGS_BASE.moi = appareil; BANGS_BASE.moiPar = neuf ? moiPar : null;
      if (state.tab === 'checkin') renderCheckin(); else if (state.tab === 'map') renderMap(); }).catch(() => {});
    setTimeout(chargerBangs, 1200); setInterval(chargerBangs, 30000);
    const banguer = async (table, id, temp, com) => { const HU = await HC(); if (!HU) return; return req('rpc/banguer', { method: 'POST', headers: HU, body: JSON.stringify({ p_table: table, p_id: id, p_temp: temp == null ? null : temp, p_com: com || null }) }).catch(() => {}); };
    // Mode test : ce que publient les faux comptes (mode-test.js) reste invisible pour les vrais utilisateurs
    const T0 = window.BANZIC_TEST || { actif: false, noms: [] }, cacheTest = (nom) => !T0.actif && T0.noms.indexOf(nom) >= 0;
    let enCours = false;
    function charger() {
      if (enCours || document.hidden) return; enCours = true;
      req('djs?select=cle,nom,profil,maj').then((rows) => { DJS_ANNUAIRE.length = 0; (rows || []).filter((r) => !cacheTest(r.nom)).forEach((r) => { const p = r.profil || {};
        DJS_ANNUAIRE.push({ id: 'a:' + r.cle, nom: r.nom, styles: p.styles || [], ville: p.ville || '', formule: p.formule === 'pro' ? 'pro' : 'live', liens: p.liens || {}, annonces: p.annonces || [], photo: p.photo || '',
          residence: p.residence || null, confirmes: p.confirmes || 0, contestes: 0, expires: 0, avis: { top: 0, bien: 0, bof: 0 }, region: p.region || '', materiel: p.materiel || [], materielAutre: p.materielAutre || '', recherche: p.recherche || null }); }); INDEX_DJ = null;
        const essai = testPierro() && DJS_ANNUAIRE.find((d) => sansAccent(d.nom) === 'dj pierro');
        if (essai && !charger.pierroOuvert) { charger.pierroOuvert = true; ouvrirDj(essai.nom); }
      }).catch(() => {});
      Promise.all([req('declarations?select=*'), req('spots?select=*'), req('soirees?select=*&order=date')]).then(([ds, ss, so]) => {
        ds = ds || []; ss = ss || []; so = so || [];
        ds = ds.filter((r) => !cacheTest(r.dj_nom)); ss = ss.filter((r) => !cacheTest(r.par));
        // DJ en live
        DJS_DISTANTS.length = 0;
        const estLive = (r) => r.lat == null && r.liens_live && r.liens_live.youtube;
        ds.filter(estLive).forEach((r) => { const id = 'r:' + sansAccent(r.dj_nom); if (DJS_DISTANTS.some((d) => d.id === id)) return;
          DJS_DISTANTS.push({ id, nom: r.dj_nom, styles: r.style ? [r.style] : [], ville: '', formule: 'pro', liens: { youtube: r.liens_live.youtube }, annonces: [], photo: r.dj_photo || '', confirmes: 0, contestes: 0, expires: 0, avis: { top: 0, bien: 0, bof: 0 },
            stream: { url: r.liens_live.youtube, titre: r.liens_live.titre || 'Live de ' + r.dj_nom, depuis: ms(r.debut), vues: 0 } }); });
        ds = ds.filter((r) => !estLive(r));
        ds.forEach((r) => { const id = 'r:' + sansAccent(r.dj_nom); if (!DJS_DISTANTS.some((d) => d.id === id)) DJS_DISTANTS.push({ id, nom: r.dj_nom, styles: r.style ? [r.style] : [], ville: '', formule: 'live', liens: {}, annonces: [], photo: r.dj_photo || '', confirmes: 0, contestes: 0, expires: 0, avis: { top: 0, bien: 0, bof: 0 } }); });
        const miens = new Set(DECLS.filter((x) => x.mien).map((x) => x.id));
        DECLS = DECLS.filter((x) => x.mien || x.demo).concat(ds.filter((r) => !miens.has(r.id)).map((r) => ({ id: r.id, dj: 'r:' + sansAccent(r.dj_nom), dest: 'local', lieu: null, nomLieu: r.lieu_nom, lat: r.lat, lng: r.lng, style: r.style, debut: ms(r.debut), fin: ms(r.fin), conf: r.conf || 0, contest: 0, temp: r.temp, com: r.com, liensLive: r.liens_live || {}, distant: true })));
        DECLS.forEach((x) => { const r = ds.find((y) => y.id === x.id); if (r && x.mien) { x.conf = Math.max(x.conf || 0, r.conf || 0); if (r.temp != null) x.temp = r.temp; if (r.com) x.com = r.com; } });
        // Spots
        const sMiens = new Set(SPOTS.filter((s) => s.mien).map((s) => s.id));
        SPOTS = SPOTS.filter((s) => s.mien || s.demo).concat(ss.filter((r) => !sMiens.has(r.id)).map((r) => ({ id: r.id, dest: 'local', type: r.type || 'bar', nom: r.nom, dj: r.dj, lat: r.lat, lng: r.lng, t: ms(r.t), maj: ms(r.maj), conf: r.conf || 0, par: r.par, temp: r.temp, com: r.com, trace: [], distant: true })));
        SPOTS.forEach((s) => { const r = ss.find((y) => y.id === s.id); if (r && s.mien) { s.conf = Math.max(s.conf || 0, r.conf || 0); if (r.temp != null) s.temp = r.temp; if (r.com) s.com = r.com; } });
        // Soirées
        // Horaires écrits en texte dans la base (« 00h – 5h », « dès 20h15 », « jusqu'à 5h », « 23h30 – 05h00 ») → heures lisibles par l'appli
        const lireHeures = (t) => {
          const txt = String(t || '').toLowerCase(), hs = [...txt.matchAll(/(\d{1,2})\s*(?:h|:)\s*(\d{2})?/g)].map((m) => String(Math.min(23, +m[1])).padStart(2, '0') + ':' + (m[2] || '00'));
          if (!hs.length) return { heure: '', heureFin: '', lendemain: false };
          if (/jusqu/.test(txt) && hs.length === 1) return { heure: '', heureFin: hs[0], lendemain: false };
          const debut = hs[0], fin = hs[1] || '';
          return { heure: debut, heureFin: fin, lendemain: +debut.slice(0, 2) < 8 }; // « 00h – 5h » annoncé pour vendredi = la nuit de vendredi, après minuit
        };
        soireesDistantes = so.map((r) => { const k = 'bdd-' + r.id, hr = lireHeures(r.heure); SUD.lieux[k] = { nom: r.lieu_nom || 'Lieu', ville: r.ville || '', dep: '', lat: r.lat, lng: r.lng };
          return { id: 'bdd-' + r.id, type: r.type || 'club', date: r.date, heure: hr.heure, heureFin: hr.heureFin, debutLendemain: hr.lendemain, nom: r.nom, djs: r.djs || '', lieu: k, url: r.url || '', flyerUrl: r.flyer || '', src: 'bdd' }; }); // id unique : sinon toutes ces soirées ouvraient la même fiche
        fusionnerSoirees([]);
        INDEX_DJ = null;
        actualiserLiveTestPierro();
        try { if (state.tab === 'agenda') listeAgendaSud(); else if (state.tab === 'checkin') renderCheckin(); else if (state.tab === 'map') renderMap(); else if (state.tab === 'live' || state.tab === 'accueil') render(); } catch (e) { /* */ }
      }).catch(() => {}).finally(() => { enCours = false; });
    }
    setTimeout(charger, 800); setInterval(charger, 30000);
    // 08/12/2026 : réponses et likes reçus sur mes commentaires (DJ ou Banger), pour la cloche du profil
    const chargerNotifsCom = async () => { const x = AUTH.session(), tok = x ? await AUTH.jeton() : null; if (!x || !tok) return;
      fetch(C.url + '/rest/v1/rpc/mes_notifs_commentaires', { method: 'POST', headers: { apikey: C.cle, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: '{}' })
        .then((r) => r.ok ? r.json() : []).then((rows) => { if (Array.isArray(rows) && window.__notifsCom) window.__notifsCom(nettoyerBase(rows)); }).catch(() => {}); };
    setTimeout(chargerNotifsCom, 2000); setInterval(chargerNotifsCom, 45000);
    setTimeout(chargerNotifsDj, 1500); setInterval(chargerNotifsDj, 30000); setTimeout(publierDj, 2500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) charger(); });
    return { envoyerDecl, envoyerLive, envoyerInteraction, chargerNotifsDj, chargerNotifsCom, chargerStatsDj, publierDj, envoyerSpot, banguer, charger, bangSoiree, chargerBangs };
  })();
  // Pastille « En live » sur la fiche d'un DJ : un toucher mène là où il mixe (son live YouTube, ou sa position sur la carte)
  function badgeLiveDj(pro, live) {
    if (!pro) return '';
    if (enStream(pro) && pro.stream.url && pro.stream.url !== '#') return `<a class="fp-badge b-enlive" href="${esc(urlPropre(pro.stream.url))}" target="_blank" rel="noopener"><i class="enl-pt" aria-hidden="true"></i>En live</a>`;
    const x = (live || [])[0], l = x && lieuDe(x);
    if (l && l.lat != null) return `<button class="fp-badge b-enlive" data-live-carte="${l.lat},${l.lng}" aria-label="En live : voir où il mixe sur la carte"><i class="enl-pt" aria-hidden="true"></i>En live</button>`;
    return '<span class="fp-badge b-horslive"><i class="enl-pt" aria-hidden="true"></i>Pas en live</span>';
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-live-carte]'); if (!b) return;
    const [la, lo] = b.dataset.liveCarte.split(',').map(Number); if (isNaN(la)) return;
    if (state.djOuvert) fermerDj();
    setTab('map').then(ouvert => { if (ouvert) { map.setView([la, lo], 16); renderMap(); } });
  });
  // Met à jour les chiffres (abonnés, Bangers du casque) de la fiche ouverte sans tout redessiner
  window.__majStatsFiche = (nom) => {
    if (!state.djOuvert || sansAccent(state.djOuvert) !== sansAccent(nom)) return;
    const s = STATS_DJ[sansAccent(nom).slice(0, 40)]; if (!s) return;
    const fmt = (n) => n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',').replace(',0', '') + 'k' : n;
    document.querySelectorAll('#dj-body .fp-stat').forEach((el) => { const t = el.querySelector('small'); if (t && /abonn/.test(t.textContent)) el.querySelector('b').textContent = fmt(s.abonnes); });
    document.querySelectorAll('#dj-body [data-casque] .cl-nb').forEach((el) => { el.textContent = fmtLikes(nbLikes(nom)); });
  };
  function ficheTeteDj(nom, pro, ceSoirN, nbSaison) {
    const tier = pro ? (pro.formule === 'pro' ? 'pro' : 'live') : 'std';
    const live = pro ? DECLS.filter((x) => x.dj === pro.id && declActive(x)) : [];
    const c = pro ? credibilite(pro) : null;
    const img = avatarIllusDj(nom) || avPinDj(pro) || (pro && pro.photo) || (photoLibre(nom) && photoLibre(nom).f) || '';
    let g = 7; for (const ch of nom) g = (g * 31 + ch.charCodeAt(0)) >>> 0;
    const st0 = STATS_DJ[sansAccent(nom).slice(0, 40)];
    const abonnes = pro ? (st0 ? st0.abonnes : (pro.abonnes || (SANS_DEMO ? 0 : tier === 'pro' ? 1200 + g % 9000 : 40 + g % 400))) : 0;
    const k = (n) => n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',').replace(',0', '') + 'k' : n;
    const aVenir = soireesDuDj(nom).length;
    const sous = pro ? [pro.ville, ...(pro.residences || [])].filter(Boolean).map(esc).join(' · ') : resumeDjCeSoir(nom) + (nbSaison ? ' · ' + nbSaison + ' date' + (nbSaison > 1 ? 's' : '') + ' à Ibiza en 2025' : '');
    const styles = pro ? pro.styles : [];
    const stat = (v, t) => `<span class="fp-stat"><b>${v}</b><small>${t}</small></span>`;
    const stats = tier === 'pro' ? stat(k(abonnes), 'abonnés') + stat((pro.annonces || []).length + nbSaison, 'dates') + stat(setsConfirmes(pro), 'sets confirmés')
      : tier === 'live' ? stat(setsConfirmes(pro), 'sets confirmés') + stat(k(abonnes), 'abonnés')
      : stat(aVenir, 'date' + (aVenir > 1 ? 's' : '') + ' à venir') + stat(ceSoirN, 'ce soir') + stat(state.favs.includes(nom) ? 'Oui' : 'Non', 'tu le suis');
    const suivi = state.favs.includes(nom), al = !!ALERTES_DJ[sansAccent(nom)];
    const TOPM = window.DJMAG2026, iTop = TOPM ? TOPM.djs.findIndex((x) => sansAccent(x[0]) === sansAccent(nom)) : -1;
    const mvTop = iTop >= 0 ? ({ '+': 'En hausse', '-': 'En baisse', '=': 'Stable', 'N': 'Nouveau', 'R': 'Retour' })[TOPM.djs[iTop][1]] || '' : '';
    const medTop = iTop >= 0 ? `<button class="fp-top100 ${iTop < 10 ? 'or' : iTop < 50 ? 'argent' : 'bronze'}" data-top-info="${iTop + 1}" aria-label="Classé ${iTop + 1}e au Top 100 DJ Mag 2026"><small>TOP</small><b>${iTop + 1}</b></button>` : '';
    return `<div class="fp fp-${tier}"><div class="fp-cover"${img ? ` style="--fp-img:url('${esc(urlSure(img))}')"` : ''}><i class="fp-lasers"></i></div>
      <div class="fp-tete"><span class="fp-av">${avatarDj(nom, 'fp-photo')}${medTop}</span>
        <div class="fp-id"><div class="fp-nom">${esc(nom)}</div><div class="fp-sous">${sous}</div></div>
        ${boutonCasque(nom)}</div>
      <div class="fp-corps">
        <div class="fp-badges">${pro ? '<span class="fp-badge b-djbanger"><i class="djb-ico" aria-hidden="true"></i>DJ Banger</span>' : ''}${badgeLiveDj(pro, live)}${tier === 'pro' ? '<span class="fp-badge b-pro">DJ Pro</span>' : tier === 'live' ? '<span class="fp-badge b-live">DJ Live</span>' : '<span class="fp-badge b-std">Fiche line-ups</span>'}${iTop >= 0 ? `<span class="fp-badge b-top">Top 100 · ${iTop ? iTop + 1 + 'e' : '1er'}${mvTop ? ' · ' + mvTop : ''}</span>` : ''}${pro && pro.officiel ? '<span class="fp-badge b-off">Officiel</span>' : ''}</div>
        ${styles.length ? `<div class="fp-puces">${styles.map((x) => `<span class="fp-puce">${esc(x)}</span>`).join('')}</div>` : ''}
        ${pro && pro.residence && pro.residence.nom ? `<button type="button" class="fp-residence" data-carte-ll="${pro.residence.lat},${pro.residence.lng}"><span class="clc-pin" aria-hidden="true"></span><span><small>Résident</small><b>${esc(pro.residence.nom)}</b>${pro.residence.ville ? `<small>${esc(pro.residence.ville)}</small>` : ''}</span><em>Voir sur la carte ›</em></button>` : ''}
        ${pro ? logosReseaux(pro) : ''}
        ${live.map((x) => `<div class="fp-direct"><span class="fp-pt"></span><span><b>Mixe en ce moment</b><small>${esc(lieuDe(x).nom || 'Spot')} · depuis ${hm(x.debut)} · confirmé par ${x.conf} Banger${x.conf > 1 ? 's' : ''}</small>${liensLiveHtml(x)}</span></div>`).join('')}
        <div class="fp-stats">${stats}</div>
        <div class="fp-actions"><button class="fp-btn ${tier === 'pro' ? 'or' : 'plein'}" data-fav="${esc(nom)}">${suivi ? 'Suivi' : 'Suivre'}</button>
          <button class="fp-btn ${al ? 'on' : ''}" data-alerte-dj="${esc(nom)}">${al ? 'Alerte activée' : "M'alerter"}</button>
          ${tier === 'pro' ? `<button class="fp-btn" data-booking="${esc(nom)}">Booking</button>` : ''}</div>
      </div></div>`;
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-alerte-dj]');
    if (a) { const kk = sansAccent(a.dataset.alerteDj); if (ALERTES_DJ[kk]) delete ALERTES_DJ[kk]; else ALERTES_DJ[kk] = true; store.set('alertesDj', ALERTES_DJ);
      toast(ALERTES_DJ[kk] ? 'On te prévient dès que ' + a.dataset.alerteDj + ' joue près de toi' : 'Alerte retirée'); renderDj(); return; }
    const tp = e.target.closest('[data-top-info]');
    if (tp) { toast((tp.dataset.topInfo === '1' ? '1er' : tp.dataset.topInfo + 'e') + ' au classement Top 100 DJ Mag 2026, annoncé le 7 octobre à Ibiza'); return; }
    const b = e.target.closest('[data-booking]');
    if (b) toast('Démo : la demande de booking partira directement au DJ ou à son agent');
  });

  // Essai explicite, limité à la fiche réelle « Dj pierro ». Aucun autre profil ne change.
  const testPierro = () => new URLSearchParams(location.search).get('fiche-test') === 'dj-pierro';
  // Fiche DJ Pro à trois menus (Univers, Agenda, Mixes) : pour tous les DJ Pro (03/12/2026), plus Dj pierro en essai
  const estFicheTestPierro = (d) => !!d && (d.formule === 'pro' || (testPierro() && sansAccent(d.nom) === 'dj pierro'));
  let ongletPierro = 'univers';
  // Fiche d'un DJ pas encore inscrit sur Banzic : construite d'après ses soirées (styles, dates), à revendiquer
  function ficheDjLibre(nom) {
    const styles = [...new Set(soireesDuDj(nom).flatMap((x) => String(x.genres || '').split(/[,·/]/).map((g) => g.trim()).filter(Boolean)))].slice(0, 6);
    return { nom, id: null, ville: '', styles, bio: '', liens: {}, libre: true };
  }
  function contenuFicheTestPierro(d) {
    const nom = d.nom, liens = d.liens || {};
    const reseaux = RESEAUX.filter((r) => urlPropre(liens[r.id]));
    const lien = (r) => `<a class="pt-reseau r-${r.id}" href="${esc(urlPropre(liens[r.id]))}" target="_blank" rel="noopener">${ICO_RESEAU[r.id]}<span>${r.nom}</span></a>`;
    const univers = `${d.bio ? `<p class="pt-bio">${esc(d.bio)}</p>` : '<p class="pt-vide">Sa présentation arrive bientôt.</p>'}${d.libre ? `<div class="revendiquer"><span><b>Fiche créée d'après les line-ups</b><small>Tu es ${esc(nom)} ? Revendique ta fiche pour la gérer : photo, bio, dates, mixes et le badge ✓ Officiel.</small></span><button class="alerte" data-revendiquer="${esc(nom)}">Revendiquer</button></div>` : ''}${(d.styles || []).length ? `<div class="pt-styles">${d.styles.map((s) => `<span>${esc(s)}</span>`).join('')}</div>` : ''}${d.residence && d.residence.nom ? `<button class="fp-residence" data-carte-ll="${d.residence.lat},${d.residence.lng}"><span>Résident · ${esc(d.residence.nom)}</span><em>Voir sur la carte ›</em></button>` : ''}`;
    const agenda = blocAgendaDj(nom) + (d.libre ? '' : blocAnnonces(d, false)) + (agendaDj(nom) ? '' : blocTournee(nom, true)) || '<p class="pt-vide">Aucune date annoncée pour le moment.</p>';
    const mixes = reseaux.filter((r) => ['youtube', 'soundcloud', 'mixcloud'].includes(r.id));
    return ongletPierro === 'agenda' ? agenda : ongletPierro === 'mixes' ? `<p class="pt-vide">Les sélections de ${esc(nom)}</p><div class="pt-mixes">${mixes.map(lien).join('') || '<p class="pt-vide">Aucun mix ajouté pour le moment.</p>'}</div>` : univers;
  }
  // 03/12/2026 : la fiche DJ a exactement la page des lieux partenaires (couverture, rond central, Suivre / Revendiquer,
  // affiches et agenda), plus le petit casque des Bangers ; fond de l'accueil
  function renderPageDj(d) {
    const nom = d.nom, liens = d.liens || {}, now = Date.now();
    const sheet = $('#sheet-dj'); if (sheet) sheet.classList.add('pc-mode');
    const soirees = soireesDuDj(nom);
    const auj = isoAuj(), ailleurs = datesExternesDj(nom, soirees, auj);
    const nbDates = soirees.length + ailleurs.length + (d.libre ? 0 : annoncesAVenir(d).length);
    const ceSoir = soirees.find((x) => statutSoiree(x, now).ceSoir);
    const toutes = soirees.concat(ailleurs).sort((a, b) => a.date.localeCompare(b.date) || String(a.heure || '').localeCompare(String(b.heure || '')));
    const prochaine = ceSoir || toutes[0];
    const suivi = state.favs.includes(nom), alerte = !!ALERTES_DJ[sansAccent(nom)], vue = state.djVue || 'grille';
    const certifie = d.formule === 'pro' && d.officiel === true;
    const T = window.DJMAG2026, iTop = T ? T.djs.findIndex((x) => sansAccent(x[0]) === sansAccent(nom)) : -1;
    const styles = (d.styles || []).slice(0, 4);
    const cat = ['DJ' + (d.formule === 'pro' ? ' Pro' : ''), ...styles].join(' · ');
    const contact = urlPropre(liens.instagram || liens.soundcloud || liens.youtube || '');
    const couverture = prochaine?.l ? (radarUrl(prochaine.flyerUrl) || afficheSoiree(prochaine)) : (avatarIllusDj(nom) || 'mesdj-banniere.webp');
    const hh = (h) => String(h || '').replace(':', 'h');
    const jour = (x) => new Date(x.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
    const horaire = ceSoir ? 'Ce soir · ' + esc(ceSoir.l.nom || '') + (ceSoir.heure ? ', ' + hh(ceSoir.heure) : '')
      : prochaine ? 'Prochaine date ' + jour(prochaine) + ' · ' + esc(prochaine.l?.nom || prochaine.lieu || prochaine.ville || '') : 'Pas de date annoncée pour l’instant';
    const ville = d.ville || prochaine?.l?.ville || '';
    const carte = (x) => { const cle = enregistrerFicheAgenda(x), img = radarUrl(x.flyerUrl) || afficheSoiree(x);
      return `<button type="button" class="pc-soiree" data-ag-fiche="${esc(cle)}"><span class="pc-img"><img data-photo-accueil="${esc(img)}" data-fallback="${afficheSoiree(x)}" alt="" loading="lazy"></span><b>${esc(x.nom)}</b><small>${esc(String(x.l.nom || '').toUpperCase())}</small></button>`; };
    const ligne = (x) => { const dt = new Date(x.date + 'T12:00:00'), fiche = x.l ? enregistrerFicheAgenda(x) : '';
      const titre = x.l ? x.l.nom || x.nom : x.titre || x.lieu || '';
      const details = [['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'][dt.getDay()],
        dt.getFullYear() !== new Date(now).getFullYear() ? String(dt.getFullYear()) : '', hh(x.heure),
        !x.l && x.lieu !== titre ? x.lieu : '', x.l ? x.l.ville : x.ville].filter(Boolean).join(' · ');
      const corps = `<span class="pc-ag-date"><b>${dt.getDate()}</b><small>${esc(dt.toLocaleDateString('fr-FR', { month: 'short' }))}</small></span><span class="pc-ag-txt"><b>${esc(titre)}</b><small>${esc(details)}</small></span>`;
      return fiche ? `<button type="button" class="pc-ag" data-ag-fiche="${esc(fiche)}">${corps}</button>` : `<a class="pc-ag" href="${esc(x.url || '#')}" target="_blank" rel="noopener">${corps}</a>`; };
    const reseaux = RESEAUX.filter((r) => urlPropre(liens[r.id]));
    const ico = { grille: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>', agenda: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>' };
    const vide = '<p class="aide">Pas de date annoncée pour l’instant. Touche « Suivre » : l’appli te prévient dès qu’une date est publiée.</p>';
    const live = d.libre ? '' : contenuLiveTestPierro(d);
    $('#dj-body').innerHTML = `<div class="pc-page pc-profil pc-dj">
      <div class="pc-couv" style="--pc-couv:url('${esc(couverture)}')"><button class="pc-retour" data-dj-fermer="1" aria-label="Retour"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button><h1>${esc(nom)}</h1></div>
      <div class="pc-stats"><div><b>${nbDates}</b><span>date${nbDates > 1 ? 's' : ''}</span></div><span class="pc-logo pc-logo-dj">${avatarDj(nom)}</span><div class="pc-casque">${boutonCasque(nom, true)}</div></div>
      <p class="pc-cat">${esc(cat)}${certifie ? ' · <b>✓ Pro certifié</b>' : ''}${iTop >= 0 ? ` · <button type="button" class="pc-top" data-top-info="${iTop + 1}">Top 100 · ${iTop + 1}e</button>` : ''}</p>
      <div class="pc-boutons"><button type="button" class="pc-suivre${suivi ? ' on' : ''}" data-fav="${esc(nom)}" aria-pressed="${suivi}">${suivi ? 'Suivi' : 'Suivre'}</button>${d.libre ? `<button type="button" class="pc-revendiquer" data-revendiquer="${esc(nom)}">Revendiquer ma fiche</button>` : contact ? `<a class="pc-revendiquer" href="${esc(contact)}" target="_blank" rel="noopener">${certifie ? 'Booking' : 'Contacter'}</a>` : `<button type="button" class="pc-revendiquer" data-alerte-dj="${esc(nom)}">${alerte ? 'Alerte activée' : 'M’alerter'}</button>`}</div>
      ${d.bio ? `<p class="pc-info pc-bio"><span>${esc(d.bio)}</span></p>` : ''}
      <p class="pc-info"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>${horaire}</span></p>
      ${ville || (d.residence && d.residence.nom) ? `<p class="pc-info"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg><span>${esc([d.residence && d.residence.nom ? 'Résident · ' + d.residence.nom : '', ville].filter(Boolean).join(' · '))}</span></p>` : ''}
      ${reseaux.length ? `<div class="pc-reseaux">${reseaux.map((r) => `<a class="pc-insta" href="${esc(urlPropre(liens[r.id]))}" target="_blank" rel="noopener" aria-label="${r.nom}">${ICO_RESEAU[r.id]}</a>`).join('')}</div>` : ''}
      ${live && !/Pas de live en cours/.test(live) ? `<div class="pc-live">${live}</div>` : ''}
      <div class="pc-onglets" role="tablist">${['grille', 'agenda'].map((o) => `<button type="button" role="tab" aria-selected="${vue === o}" aria-label="${o === 'grille' ? 'Affiches' : 'Agenda'}" data-dj-vue="${o}">${ico[o]}</button>`).join('')}</div>
      ${vue === 'grille' ? (soirees.length ? `<div class="fil-cartes pc-fil"><div class="dc-flux"><div class="dc-rail">${soirees.map((x) => carteFil(x)).join('')}</div></div></div>` : toutes.length ? `<div class="pc-agenda">${toutes.map(ligne).join('')}</div>` : vide) : `<div class="pc-agenda">${toutes.map(ligne).join('') || vide}</div>`}
      ${blocActuFicheDj(nom)}
      <section class="pc-commentaires">${blocCommentaires(nom)}</section></div>`;
    $('#dj-body').querySelectorAll('[data-photo-accueil]').forEach((node) => mediasAccueil.observe(node));
    remplirAvatars($('#dj-body'));
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-dj-fermer]')) { fermerDj(); return; }
    const v = e.target.closest('[data-dj-vue]'); if (v) { state.djVue = v.dataset.djVue; renderDj(); }
  });
  function contenuLiveTestPierro(d) {
    const live = d.id ? DECLS.filter((x) => x.dj === d.id && declActive(x)) : [];
    let direct = d.libre ? '' : lecteurStream(d);
    if (!direct && live.length) direct = live.map((x) => `<div class="pt-live-actif"><b>Mixe en ce moment</b><p>${esc(lieuDe(x).nom || 'Spot')} · depuis ${hm(x.debut)}</p>${badgeLiveDj(d, [x])}${liensLiveHtml(x)}</div>`).join('');
    if (!direct) direct = '<p class="pt-vide"><i class="pt-point"></i>Pas de live en cours.</p>';
    return direct;
  }
  function actualiserLiveTestPierro() {
    const d = djProParNom(state.djOuvert || '');
    if (!estFicheTestPierro(d)) return;
    const el = document.querySelector('#dj-body .pierro-live'); if (!el) return;
    const cle = JSON.stringify([d.stream || null, enStream(d), streamPrevu(d), DECLS.filter((x) => x.dj === d.id && declActive(x)).map((x) => [x.id, x.fin, x.conf])]);
    if (!el.dataset.etatLive) { el.dataset.etatLive = cle; return; }
    if (el.dataset.etatLive === cle) return;
    el.innerHTML = '<h3 id="pt-live-titre">Live</h3>' + contenuLiveTestPierro(d); el.dataset.etatLive = cle;
  }
  function renderFicheTestPierro(d) {
    if (!document.getElementById('pierro-test-style')) {
      const css = document.createElement('link'); css.id = 'pierro-test-style'; css.rel = 'stylesheet'; css.href = 'pierro-test.css?v=2'; document.head.appendChild(css);
    }
    const nom = d.nom, liens = d.liens || {}, certifie = d.formule === 'pro' && d.officiel === true;
    const contact = urlPropre(liens.instagram || liens.soundcloud || liens.youtube || '');
    const live = d.id ? DECLS.filter((x) => x.dj === d.id && declActive(x)) : [];
    const stats = STATS_DJ[sansAccent(nom).slice(0, 40)];
    const suivi = state.favs.includes(nom), alerte = !!ALERTES_DJ[sansAccent(nom)];
    const reseaux = RESEAUX.filter((r) => urlPropre(liens[r.id]));
    const lien = (r) => `<a class="pt-reseau r-${r.id}" href="${esc(urlPropre(liens[r.id]))}" target="_blank" rel="noopener">${ICO_RESEAU[r.id]}<span>${r.nom}</span></a>`;
    const contenu = contenuFicheTestPierro(d);
    const direct = contenuLiveTestPierro(d);
    $('#dj-body').innerHTML = `<article class="pierro-test" aria-label="Fiche de ${esc(nom)}">
      <div class="pt-cover"><img src="mesdj-banniere.webp" alt="" decoding="async"><span class="pt-marque">BANZIC</span></div>
      <header class="pt-identite"><div class="pt-avatar">${avatarDj(nom)}</div><div class="pt-nom"><h2>${esc(nom)}</h2><p>${esc(d.ville || resumeDjCeSoir(nom))}</p>${(() => { const T = window.DJMAG2026, i = T ? T.djs.findIndex((x) => sansAccent(x[0]) === sansAccent(nom)) : -1; return i >= 0 ? `<button class="fp-top100 ${i < 10 ? 'or' : i < 50 ? 'argent' : 'bronze'}" data-top-info="${i + 1}" aria-label="Classé ${i + 1}e au Top 100 DJ Mag 2026"><small>TOP</small><b>${i + 1}</b></button>` : ''; })()}${certifie ? '<span class="pt-certifie" title="Validé par la communauté Bangers">✓ Pro certifié</span>' : ''}</div>${boutonCasque(nom)}</header>
      <div class="pt-actions">${d.libre ? `<button class="pt-contact" data-revendiquer="${esc(nom)}">Tu es ${esc(nom)} ? Revendique ta fiche</button>` : contact ? `<a class="pt-contact" href="${esc(contact)}" target="_blank" rel="noopener" aria-label="Contacter ${esc(nom)} sur ${liens.instagram ? 'Instagram' : liens.soundcloud ? 'SoundCloud' : 'YouTube'}">Contacter</a>` : '<button class="pt-contact" disabled>Contact non renseigné</button>'}${certifie && contact ? `<a class="pt-booking" href="${esc(contact)}" target="_blank" rel="noopener">Booking</a>` : ''}</div>
      <div class="pt-suivi"><button data-fav="${esc(nom)}">${suivi ? 'Suivi ✓' : 'Suivre +'}</button><button data-alerte-dj="${esc(nom)}">${alerte ? 'Alerte activée' : "M’alerter"}</button><span class="fp-stat"><b>${stats ? stats.abonnes : d.abonnes || 0}</b> <small>abonnés</small></span><span>${setsConfirmes(d)} sets confirmés</span></div>
      <div class="pt-onglets" role="tablist" aria-label="Découvrir ${esc(nom)}">${[['univers','Univers'],['agenda','Agenda'],['mixes','Mixes']].map(([id,txt]) => `<button type="button" role="tab" id="pt-tab-${id}" data-pierro-tab="${id}" aria-controls="pt-contenu" aria-selected="${ongletPierro === id}" tabindex="${ongletPierro === id ? 0 : -1}">${txt}</button>`).join('')}</div>
      <section class="pt-contenu" id="pt-contenu" role="tabpanel" tabindex="0" aria-labelledby="pt-tab-${ongletPierro}">${contenu}</section>
      <section class="pierro-live" aria-labelledby="pt-live-titre"><h3 id="pt-live-titre">Live</h3>${direct}</section>
      <nav class="pt-reseaux" aria-label="Les réseaux de ${esc(nom)}">${reseaux.map(lien).join('')}</nav>
      <section class="pt-commentaires" aria-label="Commentaires de la fiche">${blocCommentaires(nom)}</section>
    </article>`;
    actualiserLiveTestPierro();
    // L'avatar reste celui de la fiche (initiales si aucune photo), sans recherche d'homonyme.
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pierro-tab]');
    if (!b || !estFicheTestPierro(djProParNom(state.djOuvert || ''))) return;
    ongletPierro = b.dataset.pierroTab;
    const panel = document.getElementById('pt-contenu');
    panel.innerHTML = contenuFicheTestPierro(djProParNom(state.djOuvert));
    panel.setAttribute('aria-labelledby', 'pt-tab-' + ongletPierro);
    document.querySelectorAll('[data-pierro-tab]').forEach((t) => {
      const choisi = t.dataset.pierroTab === ongletPierro;
      t.setAttribute('aria-selected', String(choisi)); t.tabIndex = choisi ? 0 : -1;
    });
    document.getElementById('pt-tab-' + ongletPierro).focus({ preventScroll: true });
  });
  document.addEventListener('keydown', (e) => {
    if (!e.target.matches('[data-pierro-tab]') || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault(); const tabs = [...document.querySelectorAll('[data-pierro-tab]')], i = tabs.indexOf(e.target);
    tabs[e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length].click();
  });

  function renderDj() {
    const nom = state.djOuvert; if (!nom) return;
    const k = sansAccent(nom), t = state.t;
    const joue = (txt) => decouperDjs(txt).some((d) => sansAccent(d) === k);
    // Les passages de démo d'Ibiza (jeudi 1er octobre) ne comptent que dans l'espace Ibiza ; ailleurs, ce sont les vraies soirées du jour
    const ceSoir = state.dest === 'ibiza' ? passages.filter((p) => joue(p.dj)).sort((a, b) => a.d - b.d) : [];
    const ceSoirVrai = djCeSoir(nom);
    const saison = SAISON.lignes.filter((r) => joue(r.djs)).sort((a, b) => a.date.localeCompare(b.date));

    const pro = djProParNom(nom);
    // 03/12/2026 : toutes les fiches DJ ont le modèle des DJ partenaires (photo, Univers / Agenda / Mixes), inscrits ou non
    const dFiche = pro || ficheDjLibre(nom);
    if (state.djFicheVue !== nom) { state.djFicheVue = nom; ongletPierro = dFiche.bio || (dFiche.styles || []).length > 0 && !dFiche.libre ? 'univers' : 'agenda'; }
    renderPageDj(dFiche); return;
    let h = ficheTeteDj(nom, pro, ceSoir.length + ceSoirVrai.length, saison.length) + `${photoLibre(nom) && !fondAvatarDj(nom) ? `<p class="credit-photo">Photo : ${esc(photoLibre(nom).auteur || 'Wikimedia Commons')} · ${esc(photoLibre(nom).licence)} · <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(photoLibre(nom).page.replace(/ /g, '_'))}" target="_blank" rel="noopener">Wikimedia Commons</a></p>` : `<p class="credit-photo" data-credit-photo="${esc(nom)}" hidden></p>`}`;
    h += blocAgendaDj(nom);
    if (!pro) {
      h += `<div class="revendiquer"><span><b>Fiche créée d'après les line-ups officiels</b><small>Tu es ${esc(nom)} ? Revendique ta fiche pour la gérer : photo, bio, dates, et le badge ✓ Officiel.</small></span>
        <button class="alerte" data-revendiquer="${esc(nom)}">Revendiquer</button></div>`;
    }
    if (pro) {
      if (pro.formule === 'pro') h += blocLiens(pro);
      h += lecteurStream(pro);
      if (pro.formule === 'pro') h += blocAnnonces(pro, false);
      h += blocMateriel(pro) + blocRecherche(pro);
      // Crédibilité retirée de la fiche (11/11/2026)
      if (pro.mien && pro.formule !== 'pro') h += `<div class="fp-verrou"><b>Fiche DJ Pro</b> : dates annoncées à l'avance, pays de tournée, lecteur de sets, liens YouTube, SoundCloud, Instagram, TikTok et bouton Booking.</div>`;
      if (!ceSoir.length && !ceSoirVrai.length && !saison.length) { $('#dj-body').innerHTML = h + (agendaDj(nom) ? '' : blocTournee(nom, true)) + blocCommentaires(nom); remplirAvatars($('#dj-body')); return; }
    }

    { const auj = new Date(); h += `<div class="section-title">Ce soir <small>${Maj(['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][new Date(jourSortie(Date.now()) + 'T12:00:00').getDay()])} ${new Date(jourSortie(Date.now()) + 'T12:00:00').getDate()} ${MOIS[new Date(jourSortie(Date.now()) + 'T12:00:00').getMonth()]}</small></div>`; }
    if (ceSoirVrai.length) h += rangCartes(ceSoirVrai.map((x) => { const cle = enregistrerFicheAgenda(x), st = statutSoiree(x);
      return vCarte({ attr: `data-ag-fiche="${esc(cle)}"`, c: st.enCours ? '#FF3D5A' : '#FF8A3D', img: radarUrl(x.flyerUrl) || afficheSoiree(x), badge: st.enCours ? '<i></i>En cours' : esc(st.st[0]), type: esc(x.l.ville || ''), nom: esc(x.nom), lieu: esc(x.l.nom || ''), bas: [x.heure ? 'Dès ' + x.heure : 'Horaire non communiqué'] }); }));
    if (ceSoir.length) {
      ceSoir.forEach((p) => {
        const l = lieux[p.lieu];
        const statut = t >= p.f ? '<span class="badge b-off">Terminé</span>'
          : t >= p.d ? `<span class="badge b-live ${l.type}">En ce moment</span>`
          : `<span class="badge b-soon">Dans ${dans(p.d - t)}</span>`;
        h += `<button class="card ${l.type}" data-lieu="${l.id}">
          <div class="card-head"><span class="ch-g">${photo(l, 'thumb', 'generic_small_square_thumb')}<span><span class="venue">${esc(l.nom)}</span> · ${esc(p.salle)}</span></span>${statut}</div>
          <div class="dj" style="font-size:22px;margin-top:8px">${fmt(debutReel(p))} – ${p.fin}</div>
          <div class="slot">${horaire(p)} ${fiab(p)}${p.note ? ' · ' + esc(p.note) : ''}</div>
          <div class="next">Voir la soirée et l'ordre de passage</div></button>`;
      });
    } else if (!ceSoirVrai.length) {
      h += `<p class="conseil">Pas de soirée annoncée ce soir. Touche « Suivre » ou « M'alerter » : l'appli te prévient dès qu'une date est publiée.</p>`;
    }

    const notes = ceSoir.filter((p) => resumeAvis(p).total);
    if (notes.length) {
      const tot = { top: 0, bien: 0, bof: 0 };
      notes.forEach((p) => { const r = resumeAvis(p); tot.top += r.top; tot.bien += r.bien; tot.bof += r.bof; });
      const n = tot.top + tot.bien + tot.bof;
      const verdicts = notes.map((p) => resumeAvis(p).verdict).filter(Boolean);
      const v = verdicts.find((x) => x.code === 'pepite' || x.code === 'feu') || verdicts[0];
      h += `<div class="section-title">Avis du public <small>${n} avis ce soir</small></div>
        <div class="jour">${v ? `<span class="badge avis-${v.code}">${v.txt}</span>` : '<span class="badge b-est">Pas encore assez d\'avis</span>'}
          ${v && v.code === 'pepite' ? '<p class="conseil" style="margin:8px 0 0">Pas encore une tête d\'affiche, mais le public en parle : un nom à suivre.</p>' : ''}
          <div class="avis-barre"><i class="a-top" style="flex:${tot.top}"></i><i class="a-bien" style="flex:${tot.bien}"></i><i class="a-bof" style="flex:${tot.bof}"></i></div>
          <p class="avis-detail">${tot.top} à ne pas rater · ${tot.bien} sympa · ${tot.bof} bof</p></div>`;
    }

    if (saison.length) {
      const compte = (fn) => { const c = {}; saison.forEach((r) => { const x = fn(r); c[x] = (c[x] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]); };
      const lieuxTop = compte((r) => r.lieu).slice(0, 3);
      const jourTop = compte((r) => (new Date(r.date + 'T12:00:00').getDay() + 6) % 7)[0];
      const soireesTop = compte((r) => r.soiree).slice(0, 3);
      const fmtD = (d) => { const x = new Date(d + 'T12:00:00'); return `${x.getDate()} ${MOIS[x.getMonth()]}`; };
      h += `<div class="section-title" id="dj-ibiza">À Ibiza · saison 2025 <small>${saison.length} dates</small></div>
        <div class="jour">
          <p class="conseil" style="margin:0">Du <b>${fmtD(saison[0].date)}</b> au <b>${fmtD(saison[saison.length - 1].date)}</b>, surtout le <b>${JOURS_ORD[+jourTop[0]].toLowerCase()}</b> (${jourTop[1]} fois).</p>
          <div class="dj-faits">
            <span><small>Lieux</small>${lieuxTop.map(([id, n]) => `${esc(nomLieu(id))} <b>${n}</b>`).join(' · ')}</span>
            <span><small>Soirées</small>${soireesTop.map(([s, n]) => `${esc(s)} <b>${n}</b>`).join(' · ')}</span>
          </div>
        </div>
        ${rangCartes(saison.map((r) => vCarte({ attr: `data-saison-jour="${r.date}"`, c: '#E5484D', img: imgLieu(lieux[r.lieu]) || ((window.PHOTOS_LIEUX || {})[r.lieu] || {}).f || '', extra: pastilleDj(nom), badge: '🇪🇸 ' + NIVEAUX[r.niveau].court, type: fmtD(r.date) + (r.type ? ' · ' + TYPES[r.type] : ''), nom: esc(nomLieu(r.lieu)), lieu: esc(r.soiree) })
          .replace('dc-carte vc', 'dc-carte vc date-pays').replace('style="--mc:#E5484D"', 'style="--mc:#E5484D;--mc2:#F2C53A"')))}`;
    }
    if (!agendaDj(nom)) h += blocTournee(nom, true);
    h += blocCommentaires(nom);
    $('#dj-body').innerHTML = h;
    remplirAvatars($('#dj-body'));
  }

  $('#recherche-dj').addEventListener('input', renderSuggestions);
  $('#recherche-dj').addEventListener('focus', renderSuggestions);
  $('#recherche-dj').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (state.rechFiltre === 'ville') { chercherVilleMonde(); return; }
      const ls = lieuxCherches(e.target.value), s = suggestions(e.target.value);
      const k = sansAccent(e.target.value.trim());
      const vs = villesCherchees(e.target.value);
      if (vs.length && sansAccent(VILLES[vs[0]][0]) === k) allerVille(vs[0]);
      else if (ls[0] && (sansAccent(ls[0].nom).includes(k) || !s[0])) ouvrirLieuRecherche(ls[0].id);
      else if (s[0]) ouvrirDj(s[0]);
      else if (vs.length) allerVille(vs[0]);
      else chercherVilleMonde();
    }
    if (e.key === 'Escape') { $('#suggestions-dj').hidden = true; }
  });
  $('#dj-back').addEventListener('click', fermerDj);
  const ouvrirLienDj = (e) => {
    const l = e.target.closest('[data-dj-lien]'); if (!l) return;
    e.preventDefault(); e.stopPropagation();
    if (map) map.closePopup();
    if (state.djOuvert) fermerDj();
    ouvrirDj(l.dataset.djLien);
  };
  document.addEventListener('click', ouvrirLienDj, true);
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-dj-lien]')) ouvrirLienDj(e); }, true);
  document.addEventListener('click', (e) => {
    const s = e.target.closest('.sugg[data-dj]');
    if (s) { ouvrirDj(s.dataset.dj); return; }
    const rf = e.target.closest('[data-rech-filtre]');
    if (rf) { state.rechFiltre = rf.dataset.rechFiltre; renderSuggestions(); $('#recherche-dj').focus(); return; }
    const sv = e.target.closest('[data-ville]');
    if (sv) { allerVille(+sv.dataset.ville); return; }
    const sl = e.target.closest('[data-lieu-sugg]');
    if (sl) { ouvrirLieuRecherche(sl.dataset.lieuSugg); return; }
    if (!e.target.closest('.recherche')) $('#suggestions-dj').hidden = true;
    const sj = e.target.closest('[data-saison-jour]');
    if (sj) {
      fermerDj();
      state.annee = '2025'; store.set('annee', '2025'); state.vue25 = 'cal';
      state.jour25 = sj.dataset.saisonJour; state.mois25 = +sj.dataset.saisonJour.slice(5, 7) - 1;
      setTab('agenda');
      return;
    }
    if (state.djOuvert && e.target.closest('#sheet-dj [data-lieu]')) fermerDj();
    if (state.djOuvert && e.target.closest('#sheet-dj [data-fav]')) setTimeout(renderDj, 0);
  });

  // ---------- Destinations : Ibiza, Mykonos, Tulum, Miami, Dubaï
  // Chaque destination a sa saison (affluence mois par mois), ses temps forts, ses lieux et ses billetteries.
  // Seule Ibiza a des line-ups en direct dans la démo ; ailleurs, on montre la saison et les lieux.
  const DESTS = window.DESTS || [];
  const DEST = {};
  DESTS.forEach((d) => { DEST[d.id] = d; });
  const LIEUX_DEST = {};
  DESTS.forEach((d) => d.lieux.forEach((l) => { LIEUX_DEST[l.id] = { ...l, dest: d.id }; }));
  const MOIS_NOW = new Date().getMonth();
  const ABR_MOIS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const heureLocale = (tz) => { try { return new Intl.DateTimeFormat('fr-FR', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date()); } catch (e) { return fmt(state.t); } };
  const decalage = (tz) => { try { const f = (z) => new Date(new Date().toLocaleString('en-US', { timeZone: z })); const h = Math.round((f(tz) - f(Intl.DateTimeFormat().resolvedOptions().timeZone)) / 3600000); return h === 0 ? T('meme_heure') : T('decalage', { h: (h > 0 ? '+' : '−') + Math.abs(h) }); } catch (e) { return ''; } };
  const labelMois = (n) => n < 0 ? T('hors') : NIVEAUX[n].label;
  const pastilleMois = (n, petit) => n < 0 ? `<span class="niv niv-hors${petit ? ' petit' : ''}">${T('hors')}</span>` : pastille(n, petit);
  const reprise = (d, m) => { for (let i = 1; i <= 12; i++) { const k = (m + i) % 12; if (d.mois[k] >= 0) return moisNom(k); } return ''; };
  // Conseil pour l'utilisateur selon la popularité estimée du mois
  const CONSEIL_VENTE = {
    '-1': 'Hors saison : la plupart des lieux sont fermés.',
    0: 'Peu de monde : idéal pour danser à l\'aise, entrées plus faciles.',
    1: 'Du monde, surtout le week-end : réserve les grosses soirées.',
    2: 'Beaucoup de monde : prends tes billets à l\'avance.',
    3: 'Saturé : les billets partent des semaines avant, réserve tôt.'
  };
  const evenementsAVenir = (d, m) => d.evenements.slice().sort((a, b) => ((a.mois - m + 12) % 12) - ((b.mois - m + 12) % 12));
  const dansMois = (k, m) => { const x = (k - m + 12) % 12; return x === 0 ? 'ce mois-ci' : x === 1 ? 'le mois prochain' : 'dans ' + x + ' mois'; };
  const listeBillets = (d) => !d.billetterie.length ? '<p class="aide" style="margin:4px 0 12px">Les billetteries arrivent bientôt.</p>' : rangCartes(d.billetterie.map((b) => vCarte({ tag: b.url ? 'a' : 'div', attr: b.url ? `href="${b.url}" target="_blank" rel="noopener"` : '', c: '#A77BFF',
    badge: 'Billets', nom: esc(b.nom), lieu: esc(b.affil), bas: [b.url ? 'Voir les billets →' : 'Bientôt'] })).map((x) => x.replace('dc-carte vc', 'dc-carte vc vc-petite')));
  const barreAnnee = (d) => `<div class="barre-annee" aria-label="Affluence de ${esc(d.nom)} mois par mois">${d.mois.map((n, k) =>
    `<span class="ba ${n < 0 ? 'niv-hors' : 'niv-' + NIVEAUX[n].code} ${k === MOIS_NOW ? 'now' : ''}" title="${moisNom(k)} : ${labelMois(n)}"><i>${ABR_MOIS[k]}</i></span>`).join('')}</div>`;

  Object.assign(state, {
    dest: store.get('mode', 'geo') === 'ibiza' ? 'ibiza' : 'local',
    anMois: MOIS_NOW
  });

  function changerDest(id, silencieux) {
    if (!DEST[id]) return;
    state.dest = id; store.set('dest', id);
    majModeUI();
    if (map) { map.closePopup(); map.setView(DEST[id].centre, DEST[id].zoom, { animate: false }); }
    if (DEST[id].local && state.maPos && !state.villeChoisie) { DEST[id].centre = [state.maPos.lat, state.maPos.lng]; if (map) map.setView(DEST[id].centre, 14, { animate: false }); } // sans animation : sinon le zoom « 50 km » de Ma position était écrasé
    dessinerMoi();
    if (!silencieux) render();
  }


  // Carte de la destination (Ibiza, Mykonos, Tulum, Miami, Dubaï…) : contour de l'île quand on l'a, lieux à leur vraie place.
  // Un appui ouvre la grande carte sur cette destination.
  const CONTOURS = {
    ibiza: [[1.52,39.115],[1.44,39.095],[1.38,39.06],[1.30,39.015],[1.295,38.985],[1.24,38.975],[1.215,38.958],[1.232,38.94],[1.215,38.912],[1.218,38.89],[1.28,38.862],[1.32,38.864],[1.385,38.838],[1.405,38.858],[1.41,38.885],[1.445,38.905],[1.465,38.92],[1.53,38.95],[1.545,38.98],[1.585,39.0],[1.595,39.025],[1.59,39.075],[1.555,39.1]],
    mykonos: [[25.32,37.45],[25.33,37.47],[25.36,37.49],[25.40,37.50],[25.44,37.48],[25.46,37.46],[25.47,37.44],[25.43,37.41],[25.39,37.40],[25.35,37.40],[25.32,37.42]]
  };
  // Grande carte illustrée d'Ibiza : île néon, quartiers, Es Vedrà, clubs et plages numérotés (touche un lieu pour sa fiche)
  const ILE_IBIZA = [[1.611,39.087],[1.575,39.112],[1.52,39.118],[1.47,39.105],[1.43,39.09],[1.39,39.068],[1.35,39.045],[1.33,39.035],[1.295,39.01],[1.292,38.993],[1.302,38.976],[1.275,38.968],[1.24,38.966],[1.215,38.955],[1.228,38.945],[1.212,38.925],[1.216,38.9],[1.245,38.878],[1.275,38.862],[1.31,38.858],[1.35,38.85],[1.385,38.836],[1.402,38.85],[1.405,38.872],[1.418,38.888],[1.44,38.9],[1.452,38.905],[1.47,38.918],[1.5,38.93],[1.535,38.948],[1.556,38.97],[1.585,38.99],[1.6,39.02],[1.615,39.05]];
  // Carte illustrée d'Ibiza (visuel fourni par Antonio) : repères placés à la main sur l'illustration, en % de l'image.
  // Catégories : club (discothèques), plage (beach clubs), bar (sunset et bars musicaux), pool (pool clubs et autres lieux musicaux)
  const CAT_IBIZA = { club: ['Clubs', '#FF4FA3'], plage: ['Beach clubs', '#3DD6C6'], bar: ['Bars', '#F2B53A'], pool: ['Pool clubs', '#8B7BFF'] };
  const REPERES_IBIZA = []; // vidé le 11/11/2026 : les vrais lieux arriveront par le radar
  // Fiches des lieux d'Ibiza ajoutés sur la carte (démo : descriptions courtes, horaires indicatifs à vérifier)
  const FICHES_IBIZA = {
    'Nassau Beach Club': "Beach club chic de Playa d'en Bossa : transats, cuisine méditerranéenne et DJ house au coucher du soleil.",
    'Tanit Beach': "Restaurant de plage à Playa d'en Bossa, ambiance lounge et musique house en journée.",
    'Coco Beach': "Beach club familial et festif à Playa d'en Bossa, transats, cocktails et DJ l'après-midi.",
    'Seahorse Ibiza': "Beach club d'hôtel à Playa d'en Bossa, piscine face à la mer et sets deep house.",
    'Cala Bassa Beach Club': "Beach club sous les pins dans la crique de Cala Bassa, eau turquoise et musique chill.",
    'Cotton Beach Club': "Beach club perché sur la falaise de Cala Tarida, vue sur le coucher du soleil.",
    'Experimental Beach': "Chiringuito branché vers Ses Salines, cocktails signature et DJ au sunset.",
    'Nikki Beach': "Beach club glamour à Santa Eulària, piscine, champagne et DJ house le week-end.",
    'Aiyanna': "Restaurant de plage bohème à Cala Nova, cuisine bio et ambiance détente.",
    'Amante': "Restaurant de plage romantique à Sol d'en Serra, terrasse sur la falaise et musique douce.",
    'Elements': "Beach club de la baie de Benirràs, connue pour ses tambours au coucher du soleil.",
    'El Chiringuito': "Restaurant de plage à Es Cavallet, dans le parc naturel de Ses Salines.",
    'Kumharas': "Bar sunset de la baie de Sant Antoni, ambiance hippie, concerts et DJ au coucher du soleil.",
    'Hostal La Torre': "Terrasse sur les rochers de Cap Negret, l'un des couchers de soleil les plus calmes de l'île.",
    'Las Dalias': "Marché hippie mythique de Sant Carles, avec bar, concerts et soirées.",
    "Murphy's Ibiza": "Pub irlandais de Playa d'en Bossa, sport à l'écran, before et after des clubs.",
    'Tigre Morado': "Bar à cocktails et salle de concerts dans le port d'Eivissa, DJ et live jusque tard.",
    'Bam-Bu-Ku': "Bar lounge de Sant Antoni, décor asiatique, cocktails et DJ house.",
    'NoHo Ibiza': "Pool club de Playa d'en Bossa, piscine, transats et DJ l'après-midi.",
    'Zazú Ibiza': "Pool club et restaurant de Playa d'en Bossa, ambiance festive au bord de la piscine.",
    'The Beach, Unexpected Ibiza': "Beach club d'hôtel à Playa d'en Bossa, pool parties et DJ en journée.",
    'El Silencio': "Restaurant de plage à Cala Molí, ambiance bohème chic, DJ au coucher du soleil."
  };
  const HORAIRES_CAT = { plage: '10h – 00h (saison)', bar: '17h – 03h', pool: '11h – 21h (saison)', club: '23h – 06h', event: 'selon l\'événement' };
  const NOM_CAT = { plage: 'Beach club', bar: 'Bar', pool: 'Pool club', club: 'Club', event: 'Grandes soirées' };
  const cleX = (n) => 'x-' + n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  // Carte illustrée de Dubaï (visuel fourni par Antonio) : les repères tombent sur les points dessinés de l'illustration
  const CAT_DUBAI = { club: ['Clubs', '#FF4FA3'], plage: ['Beach clubs', '#3DD6C6'], event: ['Grandes soirées', '#F2B53A'] };
  const REPERES_DUBAI = []; // vidé le 11/11/2026 : les vrais lieux arriveront par le radar
  const FICHES_DUBAI = {
    'White Beach': "Beach club de l'Atlantis The Palm, piscines face au golfe et DJ house l'après-midi.",
    'BCH:CLB': 'Beach club sur la Palm Jumeirah, ambiance festive et DJ au coucher du soleil.',
    'Coca-Cola Arena': 'La grande salle de Dubaï pour les concerts et les grosses soirées électroniques.',
    'Zero Gravity': 'Beach club de Dubai Marina, piscine, plage et soirées DJ jusque tard.',
    'Armani/Privé': "Club chic de l'hôtel Armani, au pied de la Burj Khalifa, DJ house et hip-hop.",
    'Barasti': 'Bar de plage mythique de Dubai Marina, sunset, concerts et DJ.',
    'Sky 2.0': 'Club en plein air de Dubai Design District, gros DJ et shows lumière.',
    'BLU Dubai': 'Club de Downtown, hip-hop, R&B et DJ invités.',
    'Soho Garden': 'Grand complexe de Meydan avec plusieurs salles, dont HIVE et CODE : techno et house.',
    'Ushuaïa Dubai Harbour Experience': "La version dubaïote d'Ushuaïa : grandes soirées électroniques en plein air.",
    'Bohemia Beach Club': 'Beach club de la Palm Jumeirah, DJ au coucher du soleil.',
    'Playa Pacha': 'Le beach club de Pacha sur la Palm Jumeirah, soirées Pacha ICONS.',
    'Be Beach': 'Beach club de Dubai Harbour, transats, piscine et événements DJ.',
    'The Penthouse': 'Rooftop club de la Palm Jumeirah, soirées house et DJ internationaux.',
    'Cavo Dubai': 'Rooftop de Dubai Marina, DJ et soirées plus régulières.'
  };
  const LIEUX_IBIZA_PLUS = {};
  REPERES_IBIZA.forEach((r) => { if (!r[0]) { const id = cleX(r[4]); LIEUX_IBIZA_PLUS[id] = { id, nom: r[4], zone: r[5], cat: r[1], type: r[1] === 'plage' ? 'plage' : 'club', ville: 'Ibiza' }; } });
  REPERES_DUBAI.forEach((r) => { const id = cleX(r[4]); LIEUX_IBIZA_PLUS[id] = { id, nom: r[4], zone: r[5], cat: r[1], type: r[1] === 'plage' ? 'plage' : 'club', ville: 'Dubaï' }; });
  // Clubs et beach bars de chaque destination, avec logo (ibiza-lieux.js, dest-lieux.js) : encarts filtrables en haut de la page destination
  const ORDRE_CATS = ['Clubs', 'Beach clubs', 'Pool clubs', 'Bars de plage', 'Sunset bars', 'Rooftops', 'Bars & restos festifs'];
  const ALIAS_ENCARTS_SAISONS = {
    ibiza: { 'dc10': ['dc 10', 'dc 10 ibiza'], 'chinois ibiza': ['club chinois', 'club chinois ibiza'] },
    miami: {
      'm2': ['club m2 miami'], 'the dirty rabbit': ['the dirty rabbit wynwood'],
      'mad club': ['mad club wynwood'], 'el patio': ['el patio wynwood'], 'astra': ['astra rooftop'],
      'moxy south beach': ['moxy miami south beach'], 'mango s tropical cafe': ['mango s tropical cafe south beach']
    },
    tulum: { 'mia beach club': ['mia beach club and resort'] },
    'santa-catarina': { 'john bull': ['john bull floripa'] }
  };
  const LIEUX_LOGOS = Object.assign({ ibiza: window.IBIZA_LIEUX || [] }, window.DEST_LIEUX || {});
  const IBZ_CAT_FICHE = { 'Clubs': 'club', 'Beach clubs': 'plage', 'Pool clubs': 'pool' };
  Object.entries(LIEUX_LOGOS).forEach(([dest, liste]) => liste.forEach((v) => { const id = cleX(v.n); if (!LIEUX_IBIZA_PLUS[id]) LIEUX_IBIZA_PLUS[id] = { id, nom: v.n, zone: v.s, cat: IBZ_CAT_FICHE[v.c] || 'bar', type: v.c === 'Beach clubs' ? 'plage' : 'club', ville: DEST[dest] ? DEST[dest].nom : 'Ibiza', gmaps: v.g || '', site: v.w || '', statut: v.f || '' }; }));
  const ibz = { dest: '', q: '', cats: [], zone: '', filtres: false }; // 08/12/2026 : plusieurs types de lieux cochables à la fois
  const sansAccentIbz = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const lieuxLogos = () => LIEUX_LOGOS[state.dest] || [];
  function grilleLogosIbiza(avenir = soireesAVenirSaison(state.dest)) {
    const q = sansAccentIbz(ibz.q.trim());
    const adulte = /libert|18\+|echangis/.test(q); // les lieux réservés aux adultes n'apparaissent que si on les cherche
    const liste = lieuxLogos().filter((v) => (!v.a18 || adulte) && (!ibz.cats.length || ibz.cats.includes(v.c)) && (!ibz.zone || v.z === ibz.zone) && (!q || sansAccentIbz(v.n + ' ' + v.s).includes(q)));
    const nbSoireesLieu = (v) => avenir.filter(({ l }) => nomLieuCorrespond(l.nom, v.n, state.dest)).length;
    const visuelIbz = (v) => { const p = (window.PHOTOS_LIEUX || {})[cleX(v.n)]; return p && /photos-lieux\/ibiza\//.test(p.f) ? p.f : ''; };
    const tuiles = liste.map((v) => { const vis = visuelIbz(v), k = nbSoireesLieu(v), compteur = k ? `${k} soirée${k > 1 ? 's' : ''} à venir` : '0 soirée annoncée'; return `<button type="button" class="ibz-tuile${vis ? ' ibz-avec-visuel' : ''}" data-lieu="${cleX(v.n)}" aria-label="${esc(v.n)}, ${esc(v.s)}, ${compteur}">
        ${vis ? `<span class="ibz-logo ibz-visuel"><img src="${vis}" alt="" loading="lazy"></span>` : `<span class="ibz-logo">${v.logo ? `<img src="${v.logo}" alt="" loading="lazy" class="ibz-${v.m || 'white'}">` : `<i class="ibz-ini">${esc(v.ini)}</i>`}</span>`}
        <b>${esc(v.n)}</b><small class="ibz-nb${k ? ' ibz-nb-actif' : ''}">${compteur}</small>${v.f ? `<em class="ibz-ferme">${/temporaire/i.test(v.f) ? 'Fermé pour l’instant' : 'Fermé'}</em>` : ''}${v.a18 ? '<em class="ibz-ferme">18+</em>' : ''}</button>`; }).join('');
    return { n: liste.length, html: tuiles || '<p class="ibz-vide">Aucun lieu ne correspond. Essaie une autre zone ou un autre type.</p>' };
  }
  function puceIbz(attr, val, label, on) { return `<button type="button" class="ibz-puce${on ? ' on' : ''}" ${attr}="${esc(val)}" aria-pressed="${on}">${esc(label)}</button>`; }
  function blocLogosIbiza() {
    const tous = lieuxLogos().filter((v) => !v.a18); if (!tous.length) return '';
    if (ibz.dest !== state.dest) { ibz.dest = state.dest; ibz.q = ''; ibz.cats = []; ibz.zone = ''; ibz.filtres = false; }
    // 09/12/2026 : nombre de soirées à venir par type de lieu (clubs, beach clubs, pool clubs, bars de plage, sunset bars, rooftops, bars & restos festifs)
    const avenir = soireesAVenirSaison(state.dest);
    const nbSoireesCat = (c) => avenir.filter(({ l }) => tous.some((v) => v.c === c && nomLieuCorrespond(l.nom, v.n, state.dest))).length;
    const cats = ORDRE_CATS.filter((c) => tous.some((v) => v.c === c)), zones = [...new Set(tous.map((v) => v.z))];
    const g = grilleLogosIbiza(avenir), filtre = ibz.q || ibz.cats.length || ibz.zone, nomDest = DEST[state.dest] ? DEST[state.dest].nom : '';
    // Pages Saisons allégées (01/12/2026) : titre + bouton « Filtres » sur une ligne, comme l'Agenda ; recherche, type et zone dans le menu replié
    const nbFiltresIbz = (ibz.q ? 1 : 0) + ibz.cats.length + (ibz.zone ? 1 : 0);
    return `<section class="ibz-bloc" aria-labelledby="ibz-titre">
      <div class="ibz-haut"><h3 id="ibz-titre" class="ibz-titre">Clubs &amp; beach bars</h3><button type="button" class="ibz-filtres" data-ibz-filtres aria-controls="ibz-panneau" aria-expanded="${!!ibz.filtres}">Filtres${nbFiltresIbz ? ' · ' + nbFiltresIbz : ''}</button></div>
      <div class="ibz-panneau" id="ibz-panneau"${ibz.filtres ? '' : ' hidden'}>
      ${zones.length > 1 ? `<label class="ibz-ligne">Zone <select id="ibz-zone"><option value="">Partout</option>${zones.map((z) => `<option value="${esc(z)}"${ibz.zone === z ? ' selected' : ''}>${esc(z)}</option>`).join('')}</select></label>` : ''}
      <label class="ibz-ligne">Nom <input type="search" id="ibz-q" placeholder="Club, plage…" value="${esc(ibz.q)}" autocomplete="off"></label>
      <div class="ibz-types" role="group" aria-label="Type de lieu"><button type="button" data-ibz-cat="" aria-pressed="${!ibz.cats.length}">Tous les lieux</button>${cats.map((c) => { const k = nbSoireesCat(c); return `<button type="button" data-ibz-cat="${esc(c)}" aria-pressed="${ibz.cats.includes(c)}">${esc(c)}${k ? ` · ${k} soirée${k > 1 ? 's' : ''}` : ''}</button>`; }).join('')}</div>
      ${filtre ? '<div class="ibz-compte"><span><b id="ibz-n">' + g.n + '</b> lieux</span><button type="button" class="ibz-reset" data-ibz-reset>Tout effacer</button></div>' : ''}
      </div>
      <div class="ibz-grille" id="ibz-grille">${g.html}</div>
    </section>`;
  }
  function majBlocIbiza(garderFocus) {
    const bloc = document.querySelector('.ibz-bloc'); if (!bloc) return;
    if (garderFocus) { const g = grilleLogosIbiza(); $('#ibz-grille').innerHTML = g.html; const n = $('#ibz-n'); if (n) n.textContent = g.n; return; }
    const tmp = document.createElement('div'); tmp.innerHTML = blocLogosIbiza(); bloc.replaceWith(tmp.firstElementChild);
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-ibz-filtres]')) { ibz.filtres = !ibz.filtres; majBlocIbiza(false); return; }
    const c = e.target.closest('[data-ibz-cat]'), z = e.target.closest('[data-ibz-zone]'), r = e.target.closest('[data-ibz-reset]');
    if (!c && !z && !r) return;
    if (c) { const k = c.dataset.ibzCat; ibz.cats = !k ? [] : ibz.cats.includes(k) ? ibz.cats.filter((x) => x !== k) : ibz.cats.concat(k); }
    if (z) ibz.zone = z.dataset.ibzZone === ibz.zone ? '' : z.dataset.ibzZone;
    if (r) { ibz.q = ''; ibz.cats = []; ibz.zone = ''; }
    majBlocIbiza(false);
  });
  document.addEventListener('input', (e) => { if (e.target.id !== 'ibz-q') return; ibz.q = e.target.value; majBlocIbiza(true); });
  document.addEventListener('change', (e) => { if (e.target.id !== 'ibz-zone') return; ibz.zone = e.target.value; majBlocIbiza(false); });
  function renderSheetIbizaPlus(l) {
    $('#sheet-status').innerHTML = l.statut ? `<span class="badge b-off">${esc(l.statut)}</span>` : '<span class="badge b-est">DJ à confirmer</span>';
    const q = l.nom + ' ' + (l.ville === 'Dubaï' ? 'Dubai' : 'Ibiza') + ' ' + (l.zone || '');
    $('#sheet-body').innerHTML = `<div class="hero">${photo(l, 'hero-img')}</div><h2>${esc(l.nom)}</h2>
      <div class="meta">${NOM_CAT[l.cat]} · ${esc(l.zone)} · ${l.ville}</div>
      <div class="event"><div class="event-title">${esc(FICHES_IBIZA[l.nom] || FICHES_DUBAI[l.nom] || NOM_CAT[l.cat] + ' à ' + l.zone + '.')}</div>
        <div class="event-sub">Horaires habituels : ${HORAIRES_CAT[l.cat]}</div></div>
      <p class="conseil">Les DJ de ce lieu ne sont pas encore annoncés dans Banzic. Le lieu et ses DJ pourront publier leurs dates eux-mêmes.</p>
      <p class="demo-note">Fiche de démonstration : description et horaires indicatifs, à vérifier avant d'y aller.</p>`;
    $('#sheet-actions').innerHTML = `
      <a class="btn-ghost" href="${esc(l.gmaps || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q))}" target="_blank" rel="noopener">Itinéraire</a>
      <a class="btn-main" href="${esc(l.site || 'https://www.google.com/search?q=' + encodeURIComponent(q + ' soirée'))}" target="_blank" rel="noopener">${l.site ? 'Site du lieu' : 'Voir ses soirées'}</a>`;
  }
  const CARTES_ILLUS = { ibiza: { nom: "Carte d'Ibiza", img: 'ibiza-plan.jpg', cats: () => CAT_IBIZA, reps: () => REPERES_IBIZA }, dubai: { nom: 'Carte de Dubaï', img: 'dubai-plan.jpg', cats: () => CAT_DUBAI, reps: () => REPERES_DUBAI } };
  function carteIbizaGrande(dest) {
    const cfg = CARTES_ILLUS[dest || 'ibiza'], CAT_IBIZA = cfg.cats();
    const t = state.t, idx = dest === 'dubai' ? {} : Object.fromEntries(D.lieux.map((l) => [l.id, l]));
    const reps = cfg.reps().filter((r) => !r[0] || idx[r[0]]).map((r) => { const l = r[0] ? idx[r[0]] : null;
      return { id: r[0], cat: r[1], x: r[2], y: r[3], nom: l ? l.nom.replace(/\s*·.*$/, '').replace('Playa Soleil', 'Playa Soleil') : r[4], zone: l ? l.zone : r[5], st: l ? statutLieu(l.id, t).code : '' }; });
    reps.sort((a, b) => a.y - b.y || a.x - b.x); reps.forEach((r, i) => { r.n = i + 1; });
    const coul = (r) => r.st === 'ferme' ? '#5A6378' : CAT_IBIZA[r.cat][1];
    const attr = (r) => `data-lieu="${r.id || cleX(r.nom)}"`;
    const TYPE_ART = { club: 'club', plage: 'plage', bar: 'bar', pool: 'rooftop', event: 'club' };
    const visuel = (r) => r.id ? imgLieu(idx[r.id]) : ((window.PHOTOS_LIEUX || {})[cleX(r.nom)] || {}).f || artLieu({ nom: r.nom, type: TYPE_ART[r.cat] });
    const stTxt = (r) => r.st === 'live' ? 'En live' : r.st === 'ferme' ? 'Fermé' : r.st === 'bientot' ? 'Bientôt' : '';
    const pins = reps.map((r) => `<button class="ci-pin${r.st === 'live' ? ' on' : ''}" data-cat="${r.cat}" data-ci-pin="${r.n}" data-ci-id="${r.id || cleX(r.nom)}" data-ci-nom="${esc(r.nom)}" data-ci-zone="${esc(r.zone || '')}" data-ci-img="${esc(visuel(r))}" data-ci-cat="${esc(CAT_IBIZA[r.cat][0])}" data-ci-st="${stTxt(r)}" style="left:${r.x}%;top:${r.y}%;--c:${coul(r)}" aria-label="${r.n}. ${esc(r.nom)}">${r.n}</button>`).join('');
    const statutTxt = (r) => r.st === 'live' ? '<em class="ci-live">Live</em>' : r.st === 'ferme' ? '<em class="ci-ferme">Fermé</em>' : '';
    const legende = Object.keys(CAT_IBIZA).map((c) => { const rs = reps.filter((r) => r.cat === c);
      return `<div class="ci-groupe" data-cat="${c}"><h3 style="--c:${CAT_IBIZA[c][1]}">${CAT_IBIZA[c][0]} <small>${rs.length}</small></h3><div class="ci-rang">` + rs.map((r) => `<button class="ci-carte" ${attr(r)} style="--c:${CAT_IBIZA[c][1]}"><span class="ci-carte-img" style="background-image:url('${visuel(r)}')"><i style="--c:${coul(r)}">${r.n}</i>${statutTxt(r)}</span><b>${esc(r.nom)}</b><small>${esc(r.zone || '')}</small></button>`).join('') + '</div></div>'; }).join('');
    const menu = [['tout', 'Tout', reps.length, '#C9CFDD'], ...Object.entries(CAT_IBIZA).map(([k, [n, c]]) => [k, n, reps.filter((r) => r.cat === k).length, c])]
      .map(([k, n, nb, c]) => `<button class="ci-f${k === 'tout' ? ' on' : ''}" data-ci-f="${k}" style="--c:${c}">${n} <small>${nb}</small></button>`).join('');
    const vivants = reps.filter((r) => r.st === 'live').length;
    return `<section class="ci" data-f="tout"><div class="ci-tete"><div><h2>${cfg.nom}</h2><small>${reps.length} lieux${dest === 'dubai' ? ' · clubs, beach clubs et grandes soirées' : ' · ' + vivants + ' en live maintenant'}</small></div><button class="ci-ouvrir" data-tab="map">Plein écran</button></div>
      <div class="ci-menu">${menu}</div>
      <div class="ci-art"><img class="ci-img" src="${cfg.img}" alt="${cfg.nom}">${pins}<div class="ci-bulle" hidden></div></div>
      </section>`;
  }
  // Bulle d'aperçu : au survol (souris) ou en posant / glissant le doigt sur les repères, une mini-fiche apparaît
  function bulleCarte(pin) {
    const art = pin.closest('.ci-art'), b = art.querySelector('.ci-bulle'); if (!b) return;
    if (b.dataset.pour === pin.dataset.ciPin && !b.hidden) return;
    art.querySelectorAll('.ci-pin.actif').forEach((x) => x.classList.remove('actif')); pin.classList.add('actif');
    const d = pin.dataset, cible = `data-lieu="${d.ciId}"`;
    b.innerHTML = `<button class="ci-bulle-in" ${cible}><span class="ci-bulle-img" style="background-image:url('${d.ciImg}')">${d.ciSt ? `<em class="${d.ciSt === 'En live' ? 'ci-live' : 'ci-ferme'}">${d.ciSt}</em>` : ''}</span>
      <span class="ci-bulle-txt"><small style="color:${getComputedStyle(pin).getPropertyValue('--c')}">${d.ciCat}</small><b>${d.ciNom}</b><span>${d.ciZone}</span><i>Voir la fiche ›</i></span></button>`;
    b.dataset.pour = d.ciPin; b.hidden = false;
    const W = art.clientWidth, H = art.clientHeight, x = pin.offsetLeft, y = pin.offsetTop, bw = b.offsetWidth, bh = b.offsetHeight;
    const gauche = Math.max(6, Math.min(W - bw - 6, x - bw / 2)), haut = y - bh - 18 >= 6 ? y - bh - 18 : Math.min(H - bh - 6, y + 18);
    b.style.left = gauche + 'px'; b.style.top = haut + 'px';
    b.style.setProperty('--fx', Math.max(14, Math.min(bw - 14, x - gauche)) + 'px'); b.classList.toggle('dessous', haut > y);
  }
  const cacherBulle = (art) => { const b = art && art.querySelector('.ci-bulle'); if (b) { b.hidden = true; b.dataset.pour = ''; } art && art.querySelectorAll('.ci-pin.actif').forEach((x) => x.classList.remove('actif')); };
  document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const pin = e.target.closest('.ci-pin'); if (pin) bulleCarte(pin); });
  document.addEventListener('pointerdown', (e) => { const pin = e.target.closest('.ci-pin'); if (pin) { pin.dataset.deja = pin.classList.contains('actif') ? '1' : ''; bulleCarte(pin); try { pin.releasePointerCapture(e.pointerId); } catch (err) { /* */ } } });
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || !e.buttons) return;
    const el = document.elementFromPoint(e.clientX, e.clientY), pin = el && el.closest('.ci-pin');
    if (pin) bulleCarte(pin);
  });
  document.addEventListener('click', (e) => {
    const pinC = e.target.closest('.ci-pin'); if (pinC) { e.stopPropagation(); if (pinC.dataset.deja) ouvrirLieu(pinC.dataset.ciId); return; }
    const art = e.target.closest('.ci-art'); if (art) setTimeout(() => cacherBulle(art), 0);
  }, true);
  document.addEventListener('click', (e) => {
    const f = e.target.closest('[data-ci-f]');
    if (f) { const sec = f.closest('.ci'); sec.dataset.f = f.dataset.ciF; sec.querySelectorAll('.ci-f').forEach((b) => b.classList.toggle('on', b === f)); return; }
    const r = e.target.closest('[data-repere]'); if (r) toast(r.dataset.repere);
  });
  function carteDest(d) {
    const ibiza = d.id === 'ibiza', t = state.t;
    const ls = (ibiza ? D.lieux : Object.values(LIEUX_DEST).filter((l) => l.dest === d.id)).filter((l) => l.lat != null);
    if (!ls.length) return '';
    const W = 340, H = 190, cont = CONTOURS[d.id] || null;
    const pts = ls.map((l) => [l.lng, l.lat]).concat(cont || []);
    let x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
    const k = Math.cos(((y0 + y1) / 2) * Math.PI / 180), padX = (x1 - x0) * .12 + .004, padY = (y1 - y0) * .14 + .004;
    x0 -= padX; x1 += padX; y0 -= padY; y1 += padY;
    const sc = Math.min(W / ((x1 - x0) * k), H / (y1 - y0)), ox = (W - (x1 - x0) * k * sc) / 2, oy = (H - (y1 - y0) * sc) / 2;
    const P = (lo, la) => [ox + (lo - x0) * k * sc, oy + (y1 - la) * sc];
    const ile = cont ? `<path d="M${cont.map((c) => P(c[0], c[1]).map((v) => v.toFixed(1)).join(' ')).join(' L')} Z" fill="#16233F" stroke="#3DD6C6" stroke-opacity=".45" stroke-width="1.2" stroke-linejoin="round"/>` : '';
    const st = (l) => ibiza ? statutLieu(l.id, t).code : 'saison';
    const coul = (l) => { const c = st(l); return c === 'live' ? (l.type === 'plage' ? '#3DD6C6' : '#FF8A3D') : c === 'bientot' ? '#F2B53A' : c === 'saison' ? (l.type === 'plage' ? '#3DD6C6' : '#FF8A3D') : '#5A6378'; };
    const vivants = ls.filter((l) => st(l) === 'live');
    const noms = (ibiza ? vivants : ls).slice(0, 7);
    const pins = ls.map((l) => { const [x, y] = P(l.lng, l.lat), on = st(l) === 'live';
      return (on ? `<circle class="mm-pulse" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="${coul(l)}" opacity=".35"/>` : '') + `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${on ? 4.6 : 3.4}" fill="${coul(l)}" stroke="#0A0F22" stroke-width="1.2"/>`; }).join('');
    const poses = [];
    const etiq = noms.map((l) => { const [x, y] = P(l.lng, l.lat); if (poses.some(([a, b]) => Math.abs(a - x) < 60 && Math.abs(b - y) < 11)) return ''; poses.push([x, y]); return `<text x="${(x + 7).toFixed(1)}" y="${(y + 3).toFixed(1)}" font-size="8.5" font-weight="700" fill="#E9ECF4" paint-order="stroke" stroke="#0A0F22" stroke-width="2.6">${esc(l.nom.replace(/\s*·.*$/, '').slice(0, 16))}</text>`; }).join('');
    const svg = `<svg class="dc-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><radialGradient id="mer-${d.id}" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="#0E2147"/><stop offset="1" stop-color="#070C1C"/></radialGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#mer-${d.id})"/>${ile}${pins}${etiq}</svg>`;
    const badge = ibiza ? `<span class="acc-badge"><i></i>${vivants.length} lieu${vivants.length > 1 ? 'x' : ''} en live</span>` : `<span class="acc-badge or">${ls.length} lieux</span>`;
    return `<button class="dest-carte" data-tab="map" aria-label="Ouvrir la carte de ${esc(d.nom)}"><span class="dest-carte-art">${svg}${badge}<span class="mm-ouvrir">Ouvrir la carte</span></span>
      <span class="dest-carte-txt"><b>Carte ${/^[AEIOUYÉ]/i.test(d.nom) ? "d'" : 'de '}${esc(d.nom)}</b><small>${ibiza ? 'Clubs et plages · orange : club en live · turquoise : plage en live · gris : fermé' : 'Clubs et beach clubs de la saison'}</small></span></button>`;
  }

  // Carte « Agenda » de la destination : les 12 mois colorés selon l'affluence, un appui ouvre l'agenda complet
  function carteAgendaDest(d) {
    if (!d || d.local || !d.mois) return '';
    const COUL = ['#3FBF7F', '#F59E2E', '#E5484D', '#0A0A0F'];
    const mois = d.mois.map((n, k) => `<span class="ag-m${k === MOIS_NOW ? ' now' : ''}" style="background:${n < 0 ? 'rgba(255,255,255,.06)' : COUL[n]}"><i>${ABR_MOIS[k]}</i></span>`).join('');
    return `<button class="dest-agenda" data-dest-agenda="${d.id}"><span class="dest-agenda-tete"><b>Agenda ${/^[AEIOUYÉ]/i.test(d.nom) ? "d'" : 'de '}${esc(d.nom)}</b><span class="mm-ouvrir">Ouvrir l'agenda</span></span>
      <span class="dest-agenda-mois">${mois}</span>
      <small>Toute l'année · prévisions · calendrier jour par jour · tendances · vert : peu de monde · rouge : beaucoup · noir : saturé</small></button>`;
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-dest-agenda]'); if (!b) return; state.dest = b.dataset.destAgenda; state.annee = 'annee'; store.set('annee', 'annee'); state.retourAgenda = b.dataset.destAgenda; setTab('agenda'); });
  // Bouton « Retour » en haut de l'agenda quand on y arrive depuis la page d'une destination
  (() => {
    const scr = document.getElementById('screen-agenda'); if (!scr) return;
    const poser = () => {
      if (!state.retourAgenda || state.tab !== 'agenda' || scr.querySelector('.retour-ag')) return;
      const d = DEST[state.retourAgenda]; if (!d) return;
      scr.insertAdjacentHTML('afterbegin', `<button class="retour-ag" data-retour-ag="1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>Retour à ${esc(d.nom)}</button>`);
    };
    new MutationObserver(poser).observe(scr, { childList: true });
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-retour-ag]')) { const id = state.retourAgenda; state.retourAgenda = null; state.dest = id; state.vueAcc = 'liste'; setTab('live'); return; }
      if (e.target.closest('nav [data-tab]')) state.retourAgenda = null;
    });
  })();

  // Agenda réel de Dubaï (agenda-dubai.js) : à partir d'aujourd'hui, date réelle du téléphone
  const AG_DXB = window.AGENDA_DUBAI || { lieux: {}, soirees: [] };
  const isoAuj = () => { const x = new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const soireesDubai = () => AG_DXB.soirees.filter((r) => r[0] >= isoAuj()).map(([date, heure, lieu, titre, djs, url]) => ({ date, heure, lieu, titre, djs, url, nomLieu: AG_DXB.lieux[lieu] || lieu }));
  function blocAgendaDubai() {
    const xs = soireesDubai(); if (!xs.length) return '';
    const auj = isoAuj(), fmtJ = (iso) => { const x = new Date(iso + 'T12:00'); return ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'][x.getDay()] + ' ' + x.getDate() + ' ' + MOIS[x.getMonth()]; };
    const img = (r) => ((window.PHOTOS_LIEUX || {})[r.lieu] || {}).f || ((window.PHOTOS_VILLES || {})['Dubaï'] || {}).f || '';
    const carte = (r) => { const dj = (r.djs || '').split(/,| b2b /i)[0].trim(); const j = Math.round((new Date(r.date + 'T12:00') - new Date(auj + 'T12:00')) / 86400000);
      return vCarte({ tag: 'a', attr: `href="${esc(r.url)}" target="_blank" rel="noopener"`, c: '#FF8A3D', img: img(r), extra: dj && fondAvatarDj(dj) ? pastilleDj(dj) : '',
        badge: j === 0 ? 'Ce soir' : j === 1 ? 'Demain' : j <= 7 ? 'Dans ' + j + ' j' : '🇦🇪 Dubaï', type: fmtJ(r.date) + (r.heure ? ' · ' + r.heure : ''), nom: esc(r.djs || r.titre), lieu: esc(r.nomLieu), bas: ['Billets →'] })
        .replace('dc-carte vc', 'dc-carte vc date-pays').replace('style="--mc:#FF8A3D"', 'style="--mc:#FF8A3D;--mc2:#B23DFF"'); };
    const ceSoir = xs.filter((r) => r.date === auj), semaine = xs.filter((r) => r.date > auj && r.date <= new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)), apres = xs.filter((r) => !ceSoir.includes(r) && !semaine.includes(r));
    let h = '';
    h += `<div class="section-title">Ce soir à Dubaï <small>${fmtJ(auj)}</small></div>` + (ceSoir.length ? rangCartes(ceSoir.map(carte)) : `<p class="conseil">Pas de soirée annoncée ce soir. La prochaine : <b>${esc(xs[0].djs || xs[0].titre)}</b>, ${fmtJ(xs[0].date)} à ${esc(xs[0].nomLieu)}.</p>`);
    if (semaine.length) h += `<div class="section-title">Cette semaine <small>${semaine.length} soirées</small></div>` + rangCartes(semaine.map(carte));
    if (apres.length) h += `<div class="section-title">Plus tard <small>jusqu'au ${fmtJ(xs[xs.length - 1].date)}</small></div>` + rangCartes(apres.map(carte));
    return h + `<p class="aide">Agenda réel relevé le ${new Date(AG_DXB.maj + 'T12:00').getDate()} ${MOIS[new Date(AG_DXB.maj + 'T12:00').getMonth()]} sur Platinumlist et Resident Advisor. Vérifie toujours sur la page billets.</p>`;
  }

  // Bandeau d'actualité des pages saison (Ibiza, Dubaï, Miami…) : sets en cours, line-ups confirmés, DJ déclarés, spots, soirées du jour
  function filDest(jourSeulement = false) {
    const d = DEST[state.dest]; if (!d) return '';
    const kmL = (la, lo) => d.local && la != null ? ' · ' + (distKm(d.centre, [la, lo]) < 1 ? '< 1' : Math.round(distKm(d.centre, [la, lo]))) + ' km' : '';
    const dur = (m) => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? String(m % 60).padStart(2, '0') : '') : m + ' min';
    const item = (k, tag, attr, nom, l1, l2, visO) => { const vis = visO != null ? visO : k === 'spot' ? '' : visFil(nom); return `<button class="fil-item k-${k}${vis ? ' a-vis' : ''}" ${attr}>${vis}<span class="fil-l1"><em class="fil-tag ${k}">${tag}</em><b>${esc(nom)}</b>${l1 ? `<span class="fil-t">${l1}</span>` : ''}</span><span class="fil-l2">${l2.filter(Boolean).map((x) => `<span${x[1] ? ` class="${x[1]}"` : ''}>${x[0]}</span>`).join('')}</span></button>`; };
    const xs = [];
    if (!jourSeulement && d.id === 'ibiza') {
      const t = state.t;
      passages.filter((p) => !p.inconnu && t >= p.d && t < p.f).sort((a, b) => (b.confirmations || 0) - (a.confirmations || 0)).forEach((p) => { const l = lieux[p.lieu], ok = !!p.constate;
        xs.push(item(ok ? 'live' : 'decl', ok ? 'Live' : 'Line-up', `data-lieu="${l.id}"`, p.dj, 'encore ' + dur(p.f - t), [[esc(l.nom) + (p.salle ? ' · ' + esc(p.salle) : '')], ok ? ['confirmé par ' + (p.confirmations || 1) + ' Banger' + ((p.confirmations || 1) > 1 ? 's' : '') + ' à ' + p.constate, 'fil-ok'] : ['line-up annoncé, pas encore confirmé', 'fil-att']], visFil(p.dj, ok ? (p.confirmations || 1) : 0, ''))); });
      passages.filter((p) => !p.inconnu && p.d > t && p.d - t <= 120).sort((a, b) => a.d - b.d).slice(0, 6).forEach((p) => { const l = lieux[p.lieu];
        xs.push(item('decl', 'Bientôt', `data-lieu="${l.id}"`, p.dj, 'à ' + p.debut, [[esc(l.nom) + (p.salle ? ' · ' + esc(p.salle) : '')], ['dans ' + dur(p.d - t)]], visFil(p.dj, 0, ''))); });
    }
    (jourSeulement ? DECLS.filter((x) => declDuJour(x) && djDe(x) && (() => { const l = lieuDe(x); return l && dansZoneCarte(l.lat, l.lng); })()) : declsVisibles()).forEach((x) => { const dj = djDe(x), l = lieuDe(x) || {}, ok = declConfirmee(x), m = Math.round((x.fin - Date.now()) / 60000);
      xs.push(item(ok ? 'live' : 'decl', ok ? 'Live' : 'Déclaré', `data-dj-pro="${esc(dj.nom)}"`, dj.nom, m > 0 ? 'encore ' + dur(m) : 'se termine', [[esc(l.nom || 'Spot') + kmL(l.lat, l.lng)], ok ? [x.conf + ' Bangers confirment', 'fil-ok'] : ['pas encore confirmé', 'fil-att']], visFil(dj.nom, x.conf || 0, `data-decl-ok="${x.id}"`))); });
    (jourSeulement ? SPOTS.filter((s) => spotActif(s) && (spotPublic(s) || s.mien) && dansZoneCarte(s.lat, s.lng)) : spotsVisibles().filter(spotPublic)).forEach((sp) => { const n = sp.note || 0, c = sp.conf || 0, v = n >= 4 && c >= 3 ? ['Ça vaut le coup', 'top'] : n >= 3 || c >= 2 ? ['Sympa', 'bien'] : ['À vérifier', 'bof'];
      xs.push(item('spot', 'Spot', `data-spot-voir="${sp.id}"`, sp.nom || TYPES_SPOT[sp.type] || 'Spot', `<span class="fil-vaut v-${v[1]}">${v[0]}</span>`, [[esc(sp.dj || 'DJ inconnu') + kmL(sp.lat, sp.lng)], ['signalé à ' + hm(sp.t || sp.maj) + ' par @' + esc(sp.par || 'un Banger')]], visSpotC(sp))); });
    const auj = isoAuj();
    if (!jourSeulement && d.id === 'dubai') soireesDubai().filter((r) => r.date === auj).forEach((r) => { const dj = (r.djs || '').split(/,| b2b /i)[0].trim();
      xs.push(item('decl', 'Ce soir', `data-dj-pro="${esc(dj || r.titre)}"`, dj || r.titre, r.heure ? 'à ' + esc(r.heure) : '', [[esc(r.nomLieu)], [esc(r.titre)], [r.djs ? 'line-up annoncé' : 'line-up non communiqué', 'fil-att']], visFil(dj || r.titre, 0, ''))); });
    if (!jourSeulement) {
    // Agendas du Top 100 : les DJ qui passent dans cette destination dans les 7 jours
    const villes = { dubai: ['dubai', 'dubaï'], miami: ['miami', 'miami beach'], mykonos: ['mykonos', 'mýkonos'], tulum: ['tulum'], phuket: ['phuket', 'patong', 'kamala', 'choeng thale', 'tambon choeng thale'], ibiza: ['ibiza', 'sant antoni de portmany', 'sant josep de sa talaia', 'eivissa'], 'santa-catarina': ['florianopolis', 'camboriu', 'balneario camboriu', 'itajai', 'jurere', 'garopaba', 'itapema'] }[d.id] || [];
    const fin7 = iso(new Date(Date.now() + 7 * 86400000));
    Object.entries(window.AGENDA_DJS || {}).forEach(([nom, o]) => (o.avenir || []).forEach((r) => { if (r[0] >= auj && r[0] <= fin7 && villes.includes(sansAccent(String(r[3] || '')).toLowerCase())) {
      const j = Math.round((new Date(r[0] + 'T12:00') - new Date(auj + 'T12:00')) / 86400000);
      xs.push(item('decl', j === 0 ? 'Ce soir' : 'Cette semaine', `data-dj-pro="${esc(nom)}"`, nom, j === 0 ? (r[7] ? 'à ' + esc(r[7]) : 'ce soir') : j === 1 ? 'demain' : 'dans ' + j + ' jours', [[esc(r[2])], [r[5] && r[5] !== r[2] ? esc(r[5]) : ''], ['date annoncée par le DJ', 'fil-att']], visFil(nom, 0, ''))); } }));
    // Les lieux de la destination (clubs, pool parties, bars, beach clubs)
    const lsD = (d.id === 'ibiza' ? D.lieux : Object.values(LIEUX_DEST).filter((l) => l.dest === d.id)).filter((l) => l.lat != null)
      .map((l) => ({ l, k: distKm(d.centre, [l.lat, l.lng]) })).sort((u, v) => u.k - v.k).slice(0, 24);
    const kmClub = (k) => d.local ? (k < 1 ? '< 1 km' : Math.round(k) + ' km') : '';
    lsD.forEach(({ l, k }) => xs.push(filClub(l, kmClub(k))));
    } else {
      soireesCarteJour().forEach((x) => xs.push(item('decl', 'Aujourd’hui', radarUrl(x.url) ? `data-soiree-jour="${esc(x.id)}"` : '', x.nom, x.heure ? 'à ' + esc(x.heure) : 'horaire non communiqué', [[esc(x.l.nom) + kmL(x.l.lat, x.l.lng)], [x.djs ? esc(x.djs) : 'Soirée · avec ou sans DJ']], '')));
    }
    if (!xs.length) return '';
    const lot = xs.slice(0, 60), sep = '<span class="fil-sep" aria-hidden="true"></span>';
    return `<div class="fil-infos fil-dest" aria-label="Fil d'actualité ${esc(d.nom)}"><div class="fil-fenetre"><div class="fil-piste">${lot.join(sep)}${sep}<span class="fil-copie" aria-hidden="true">${lot.join(sep)}${sep}</span></div></div></div>`;
  }

  // ---- Check-in : le tableau des départs façon aéroport, autour de moi (10 à 100 km).
  // Chaque ligne garde le bandeau tel quel ; au-dessus, la bande aéroport : heure, porte (le lieu), statut.
  // Rayon réglable par une barre de 5 à 100 km (100 km par défaut), gardé sur le téléphone
  const CK_RAYONS = [5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100];
  // 19/12/2026 (demande de Pierre) : après 100 km, un dernier cran « Toute la France » dans le Check-in, qui vaut aussi pour la carte
  const CK_FRANCE = 1e4, CK_CRANS = [...CK_RAYONS, CK_FRANCE];
  const ckRayonTxt = (r) => r >= CK_FRANCE ? 'Toute la France' : r + ' km';
  state.ckRayon = CK_CRANS.includes(store.get('ckRayon', 100)) ? store.get('ckRayon', 100) : 100;
  store.set('ckRayon', state.ckRayon); // une ancienne préférence (500 ou 1 000 km) est corrigée une fois pour toutes
  // La barre de progression avance toute seule : le Check-in se redessine chaque minute quand il est affiché
  setInterval(() => { if (state.tab === 'checkin' && !document.hidden) { try { renderCheckin(); } catch (e) { /* */ } } }, 60000);
  // ---- Fiche d'une soirée (Check-in) : tout le bandeau ouvre une page avec le lieu et le line-up en grand
  const CK_FICHES = {};
  const djsDe = (txt) => String(txt || '').split(/,| b2b | & | \/ | x /i).map((x) => nomDjCanon(x.trim())).filter((x) => x.length > 1);
  const MODE_TEST = /[?&]test=1/.test(location.search);
  let testsAjoutes = false;
  // Mode test (?test=1 dans l'adresse) : 3 soirées fictives autour de toi, pour essayer le Check-in et la fiche soirée
  function ajouterSoireesTest(c) {
    if (testsAjoutes || !c) return; testsAjoutes = true;
    const auj = iso(new Date()), h = (min) => { const x = new Date(Date.now() + min * 60000); return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); };
    [['test-club', 'Le Club Test', 0.004, 0.006, 'Boîte de nuit · adresse de test', 'club', 'Soirée TEST · Opening', -60, 'Peggy Gou, Solomun b2b Âme, Charlotte de Witte'],
     ['test-bar', 'Bar Test Plage', -0.006, 0.003, 'Bar de plage · adresse de test', 'club', 'Sunset TEST', 40, 'Black Coffee, Keinemusik'],
     ['test-resto', 'Resto Festif Test', 0.002, -0.008, 'Restaurant musique live · adresse de test', 'club', 'Dîner DJ set TEST', 180, 'Martin Garrix']]
      .forEach(([id, nom, dla, dlo, adr, type, titre, min, djs]) => {
        SUD.lieux[id] = { nom, lat: c[0] + dla, lng: c[1] + dlo, adresse: adr, ville: '' };
        SUD.soirees.push({ id: 'soiree-' + id, nom: titre, date: auj, heure: h(min), djs, lieu: id, type, test: true });
      });
    // Pour que le test ressemble au vrai : les 3 soirées sont placées dans de vrais lieux Google autour de toi (avec leur photo)
    lieuxGoogle(c[0], c[1], 3000).then((gs) => { if (!gs.length) return;
      ['test-club', 'test-bar', 'test-resto'].forEach((id, i) => { const g = gs[i]; if (!g) return;
        Object.assign(SUD.lieux[id], { nom: g.nom, lat: g.lat, lng: g.lng, adresse: g.lib + (g.zone ? ' · ' + g.zone : ''), gid: g.gid }); if (g.photo) G_PHOTOS[g.gid] = g.photo; });
      if (state.tab === 'checkin') renderCheckin(); else if (state.tab === 'map') renderMap(); });
  }
  // Fiches pour la grande carte (mêmes fiches que le Check-in, sans limite de rayon)
  const durTxt = (m) => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? String(m % 60).padStart(2, '0') : '') : m + ' min';
  const kmDeMoi = (la, lo) => la == null ? null : distKm(centreGeographique(), [la, lo]);
  function enregistrerFicheAgenda(x) {
    // Une carte garde sa fiche même si le Check-in ou la carte générale actualise ses propres fiches.
    const cle = 'agenda:' + encodeURIComponent(JSON.stringify([x.src, x.id, x.date, x.heure, x.lieu, x.nom]));
    ficheSoireeJour(x, cle);
    return cle;
  }
  // Statut d'une soirée, le même partout (accueil, Check-in, carte, Agenda, recherche, Mes soirées) — 03/12/2026.
  // Journée de sortie : elle change à 8 h du matin (à 1 h, la soirée d'hier soir est encore « aujourd'hui »).
  function statutSoiree(x, now = Date.now()) {
    const h = horairesCheckin(x), jours = joursCheckin(now), auj = jours[0];
    const avant = h.debut != null ? (h.debut - now) / 60000 : null;
    const dt = new Date(x.date + 'T12:00:00'), jourTxt = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][dt.getDay()] + ' ' + dt.getDate() + ' ' + MOIS[dt.getMonth()];
    const nomJour = x.date === jours[1] ? 'Demain' : x.date === jours[2] ? 'Après-demain' : Maj(jourTxt);
    const commence = h.debut != null && h.debut <= now, finie = h.fin <= now;
    const ceSoir = x.date === auj || (x.date < auj && commence && !finie);
    const st = finie ? ['Terminé', 'gris'] : !ceSoir && x.date > auj ? [nomJour, 'gris'] : avant == null ? ['Ce soir', 'bleu']
      : avant > 120 ? ['À l\'heure', 'bleu'] : avant > 15 ? ['Embarquement', 'or'] : avant > 0 ? ['Dernier appel', 'rouge'] : ['En cours', 'vert'];
    const quand = finie ? 'terminée' : !ceSoir && x.date > auj ? nomJour.toLowerCase() + (x.heure ? ' à ' + x.heure : '')
      : avant != null && avant > 0 ? 'commence dans ' + durTxt(Math.round(avant)) : x.heure ? 'depuis ' + x.heure : 'ce soir';
    // « Je suis sur place » : de 30 min avant l'ouverture jusqu'à la fermeture (sans heure : toute la soirée du jour)
    const surPlacePossible = ceSoir && !finie && (h.debut == null || h.debut - now <= 30 * 60000);
    return { h, st, quand, ceSoir, finie, enCours: commence && !finie, surPlacePossible, auj };
  }
  // Une seule fiche soirée pour tout Banzic : tous les écrans passent par ici (03/12/2026)
  function ficheSoireeJour(x, cle = 's:' + x.id) {
    const l = x.l || SUD.lieux[x.lieu] || {}, s = statutSoiree(x);
    const ticket = radarUrl(x.ticketUrl), info = radarUrl(x.url || (SUD.sources || {})[x.src]);
    const djB = x.djBanzic || liensDjs().parId[cleSoiree(x)] || [], deja = djsDe(x.djs).map(sansAccent);
    return CK_FICHES[cle] = { titre: x.nom, sous: [x.genres, prixFil(x), x.scheduleNote].filter(Boolean).join(' · '),
      tag: ({ club: 'Club', festival: 'Festival', concert: 'Concert', bar: 'Bar', restaurant: 'Resto' })[x.type] || 'Soirée', st: s.st, heure: x.heure || '', quand: s.quand,
      date: x.date, dateFin: x.dateFin || '', heureFin: x.heureFin || '', debutMs: s.h.debut, finMs: s.h.fin, finEstimee: !x.heureFin,
      affiche: radarUrl(x.flyerUrl) || (x.src === 'club' && MON_CLUB && MON_CLUB.logo) || '', billets: ticket, source: x.sourceName || '',
      lieu: { nom: l.nom, adresse: l.adresse || l.ville || '', ville: l.ville || '', lat: l.lat, lng: l.lng, gid: l.gid }, km: kmDeMoi(l.lat, l.lng),
      djs: djsDe(x.djs).concat(djB.filter((d) => !deja.includes(sansAccent(d)))), djBanzic: djB, auj: s.ceSoir, surPlace: s.surPlacePossible, url: ticket || info, test: x.test,
      officiel: x.src === 'club', logo: x.src === 'club' && MON_CLUB ? MON_CLUB.logo : '', id: x.id, prix: prixFil(x), genres: x.genres || '', description: x.description || x.scheduleNote || '', type: x.type || '' };
  }
  function ficheDeclCarte(xs) {
    const x = xs[0], l = lieuDe(x) || {}, ok = xs.some(declConfirmee), now = Date.now(), avant = (x.debut - now) / 60000, reste = (x.fin - now) / 60000;
    return CK_FICHES['d:' + x.id] = { titre: xs.length > 1 ? l.nom || 'Spot' : (djDe(x) || {}).nom, sous: xs.length > 1 ? xs.length + ' DJ déclarés ici' : 'Set de ' + (djDe(x) || {}).nom, tag: ok ? 'Live' : 'Déclaré',
      st: avant > 0 ? ['À l\'heure', 'bleu'] : ok ? ['En cours', 'vert'] : ['Annoncé', 'orange'], heure: hm(x.debut) + ' → ' + hm(x.fin),
      quand: avant > 0 ? 'commence dans ' + durTxt(Math.round(avant)) : reste > 0 ? 'encore ' + durTxt(Math.round(reste)) : 'se termine',
      lieu: { nom: l.nom || 'Spot', adresse: l.adresse || l.zone || '', lat: l.lat, lng: l.lng, gid: l.gid || x.gid }, km: kmDeMoi(l.lat, l.lng),
      djs: xs.map((y) => (djDe(y) || {}).nom).filter(Boolean), temp: x.temp, com: x.com, conf: ok ? x.conf : 0 };
  }
  function ficheSpotCarte(sp) {
    return CK_FICHES['p:' + sp.id] = { titre: sp.nom || TYPES_SPOT[sp.type] || 'Spot', sous: 'Signalé par @' + (sp.par || 'un Banger'), tag: 'Spot', st: ['Signalé', 'violet'], heure: hm(sp.t || sp.maj), quand: 'signalé ' + ilYa(sp.maj || sp.t),
      lieu: { nom: sp.nom || TYPES_SPOT[sp.type] || 'Spot', adresse: '', lat: sp.lat, lng: sp.lng, gid: sp.gid }, km: kmDeMoi(sp.lat, sp.lng), djs: sp.dj ? [sp.dj] : [], temp: sp.temp, com: sp.com, conf: sp.conf || 0 };
  }
  // Toucher un point de la carte : une bulle grandit, avec la photo Google du lieu et le DJ qui mixe. Toucher la bulle ouvre la fiche.
  // Toucher un point de la carte : un encart néon s'ouvre en bas (organisateur, flyer, date, heure, prix, DJ). Toucher l'encart ouvre la fiche.
  let bullePt = null;
  const MOIS_ENCART = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], JOURS_ENCART = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const dateEncart = (d) => { if (!/^\d{4}-\d{2}-\d{2}/.test(d || '')) return ''; const x = new Date(d.slice(0, 10) + 'T12:00:00'); return JOURS_ENCART[x.getDay()] + ' ' + x.getDate() + ' ' + MOIS_ENCART[x.getMonth()]; };
  function fermerEncartCarte() { const e = $('#bz-encart'); if (e) e.hidden = true; bullePt = null; }
  function ouvrirBulleCarte(cle, ll) {
    const f = CK_FICHES[cle]; if (!f || !map) return;
    const l = f.lieu || {}, djs = (f.djs || []).slice(0, 4), orga = f.logo || '';
    const flyer = f.affiche || '', titre = f.titre || l.nom || '';
    const genre = (f.genres || '').split(/[,·/]/)[0].trim() || f.tag || 'Soirée';
    const heure = f.heure ? f.heure + (f.heureFin ? ' – ' + f.heureFin : '') : 'Horaire à confirmer';
    const prix = f.prix || (f.club ? '' : '');
    let e = $('#bz-encart');
    if (!e) { e = document.createElement('div'); e.id = 'bz-encart'; e.className = 'bz-encart'; e.hidden = true; $('#screen-map').appendChild(e); }
    e.innerHTML = `<div class="bze-tete"><span class="bze-orga" data-bze-orga="1">${orga ? `<img src="${esc(orga)}" alt="" referrerpolicy="no-referrer">` : `<b>${esc(initialesOrga(l.nom || titre))}</b>`}</span>
        <span class="bze-pilule"><b>${esc(l.nom || titre)}</b><small>${f.club ? 'Club' : 'Organisateur'}</small></span></div>
      <button type="button" class="bze-fermer" data-bze-fermer="1" aria-label="Fermer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
      <button type="button" class="bze-corps" data-bulle-fiche="${esc(cle)}" aria-label="Voir la soirée ${esc(titre)}">
        <span class="bze-flyer" data-bcb-photo="1">${flyer ? `<img src="${esc(flyer)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span class="bze-st ck-st ck-st-${esc(f.st ? f.st[1] : 'bleu')}"><i></i>${esc(f.st ? f.st[0] : '')}</span></span>
        <span class="bze-txt"><span class="bze-sur">${esc(genre)}</span>${dateEncart(f.date) ? `<span class="bze-sur">${esc(dateEncart(f.date))}</span>` : ''}
          <b class="bze-titre">${esc(titre)}</b>
          <span class="bze-info">${esc(heure)}${prix ? ` · <b>${esc(prix)}</b>` : ''}</span>
          ${djs.length ? `<span class="bze-djs">${djs.map((n) => `<span class="bze-dj">${avatarDj(n, 'bze-av')}<em>${esc(n)}</em></span>`).join('')}${(f.djs || []).length > 4 ? `<span class="bze-plus">+${f.djs.length - 4}</span>` : ''}</span>` : ''}
          <span class="bze-voir">${f.club ? 'Voir le club' : 'Voir la soirée'} ›</span></span>
      </button>`;
    e.hidden = false; bullePt = cle;
    // Pas de logo d'organisateur ou de flyer : la photo Google du lieu prend la place
    if ((!orga || !flyer) && (l.gid || l.nom)) (l.gid ? Promise.resolve(l.gid) : gidPour(l)).then((gid) => { if (!gid) return; l.gid = gid; return photoGoogle(gid).then((p) => {
      if (!p || bullePt !== cle) return; const url = gPhotoUrl(p, 520);
      const o = e.querySelector('[data-bze-orga]'); if (!orga && o) o.innerHTML = `<img src="${url}" alt="">`;
      const z = e.querySelector('[data-bcb-photo]'); if (!flyer && z) { z.style.backgroundImage = `url("${url}")`; z.classList.add('a-photo'); } }); }).catch(() => {});
  }
  document.addEventListener('click', (ev) => { if (ev.target.closest('[data-bze-fermer]')) fermerEncartCarte(); });
  window.__bulleCarte = ouvrirBulleCarte;
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-club-revendiquer]'); if (!b) return; const f = CK_FICHES[b.dataset.clubRevendiquer];
    ouvrirEspaceClub(f && f.lieu ? { id: b.dataset.clubRevendiquer, nom: f.lieu.nom, ville: f.lieu.adresse || '', lat: f.lieu.lat, lng: f.lieu.lng } : null); });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-espace-club]')) ouvrirEspaceClub(null); });
  // Agenda : toute la bannière d'une soirée ouvre sa fiche (les boutons Billets / Infos gardent leur lien)
  document.addEventListener('click', (e) => { const z = e.target.closest('[data-ag-fiche]'); if (!z || e.target.closest('a')) return; e.preventDefault(); ouvrirFicheSoiree(z.dataset.agFiche); });
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-bulle-fiche]'); if (!b) return; e.preventDefault(); const k = b.dataset.bulleFiche; fermerEncartCarte(); ouvrirFicheSoiree(k); });
  // ================= Espace club : revendiquer sa discothèque, choisir un forfait, remplir sa fiche =================
  // Démo : tout reste sur ce téléphone (store 'monClub') ; plus tard, base partagée + paiement.
  const FORFAITS_CLUB = {
    gratuit: { nom: 'Gratuit', prix: '0 €', an: '0 €', aide: 'Le club sur la carte et dans le Check-in, avec ses horaires OpenStreetMap ou estimés.', plus: [] },
    officiel: { nom: 'Club Officiel', prix: '29 €/mois', an: '290 €/an', aide: 'Votre vitrine : vrais horaires, logo, photos, soirées et line-ups, badge « Club officiel ».', plus: ['Vrais horaires et jours d’ouverture', 'Logo, photos et flyers', 'Vos soirées et line-ups dans le Check-in, l’agenda et la carte', 'Badge « Club officiel »'] },
    premium: { nom: 'Club Premium', prix: '79 €/mois', an: '790 €/an', aide: 'Tout Club Officiel, et la pub dans votre zone.', plus: ['Tout le forfait Club Officiel', 'En tête du Check-in dans votre zone (marqué « Sponsorisé »)', 'Notifications aux Bangers proches pour vos soirées (4 par mois)', 'Bulle mise en avant sur la carte et statistiques de vues'] }
  };
  const JOURS_CLUB = [[1, 'Lundi'], [2, 'Mardi'], [3, 'Mercredi'], [4, 'Jeudi'], [5, 'Vendredi'], [6, 'Samedi'], [0, 'Dimanche']];
  let MON_CLUB = store.get('monClub', null), clubBrouillon = null, clubPeriode = 'mois';
  function banniereClub() {
    return `<button class="ech-banniere club-banniere" data-espace-club="1"><span class="ech-med cb-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="7"/><path d="M5 13h14M12 6v14M7 9c3 1.5 7 1.5 10 0M7 17c3-1.5 7-1.5 10 0M12 2v4"/></svg></span>
      <span class="ech-txt"><small>${MON_CLUB ? 'Espace club' : 'Vous gérez un club ?'}</small><b>${MON_CLUB ? esc(MON_CLUB.lieu.nom) : 'Revendiquer mon lieu'}</b><span>${MON_CLUB ? FORFAITS_CLUB[MON_CLUB.forfait].nom + ' · ' + esc(MON_CLUB.statut) : 'Votre fiche, votre logo, vos soirées'}</span></span>
      <svg class="ech-fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  }
  function ouvrirEspaceClub(lieu) {
    const scr = $('#screen-club'); if (!scr) return;
    if (!MON_CLUB) clubBrouillon = { lieu: lieu || (clubBrouillon && clubBrouillon.lieu) || null, forfait: (clubBrouillon && clubBrouillon.forfait) || 'officiel' };
    renderEspaceClub();
    document.querySelectorAll('.app > .screen').forEach((x) => { x.hidden = x !== scr; }); scr.hidden = false; scr.scrollTop = 0;
  }
  const retourClub = `<div class="sf-haut"><button type="button" class="sf-retour" data-soiree-fermer="1" aria-label="Retour"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Retour</button></div>`;
  function cartesForfaits(choisi) {
    return `<div class="ec-periode" role="group" aria-label="Paiement"><button type="button" data-club-periode="mois" aria-pressed="${clubPeriode === 'mois'}">Au mois</button><button type="button" data-club-periode="an" aria-pressed="${clubPeriode === 'an'}">À l'année <small>2 mois offerts</small></button></div>
      <div class="ec-forfaits">${Object.entries(FORFAITS_CLUB).map(([k, f]) => `<button type="button" class="ec-forfait f-${k}${choisi === k ? ' on' : ''}" data-club-forfait="${k}">
        <span class="ecf-tete"><b>${f.nom}</b><em>${clubPeriode === 'an' ? f.an : f.prix}</em></span><small>${f.aide}</small>${f.plus.length ? `<ul>${f.plus.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</button>`).join('')}</div>`;
  }
  function renderEspaceClub() {
    const scr = $('#screen-club'); if (!scr) return;
    if (!MON_CLUB) {
      const b = clubBrouillon || { lieu: null, forfait: 'officiel' };
      scr.innerHTML = retourClub + `<form id="form-club" class="profil-form ec" novalidate>
        <div class="ec-titre"><small>Espace club</small><h2>Revendiquer mon lieu</h2><p>Votre club est déjà sur Banzic. Revendiquez sa fiche pour y mettre votre logo, vos vrais horaires et vos soirées.</p></div>
        <div class="ps-etape">1 · Votre club</div>
        ${choixLieuHtml('club', 'Cherchez votre club', 'dans la liste Banzic, ou « Autour de moi »', b.lieu)}
        <button type="button" class="ec-google" data-club-google="1">Pas dans la liste ? Chercher sur Google Maps</button>
        <div class="ec-google-res" id="ec-google-res"></div>
        <div class="ps-etape">2 · Vous</div>
        <label class="champ"><span>Votre nom</span><input class="search" name="nom" maxlength="40" autocomplete="name" required></label>
        <label class="champ"><span>Votre rôle</span><select class="search" name="role"><option>Gérant ou gérante</option><option>Propriétaire</option><option>Directeur ou directrice artistique</option><option>Responsable communication</option><option>Autre</option></select></label>
        <label class="champ"><span>E-mail professionnel</span><input class="search" type="email" name="email" maxlength="80" autocomplete="email" required></label>
        <label class="champ"><span>Téléphone</span><input class="search" type="tel" name="tel" maxlength="20" autocomplete="tel"></label>
        <label class="champ"><span>Site ou Instagram du club <small class="aide">pour vérifier que c'est bien vous</small></span><input class="search" name="preuve" maxlength="120" inputmode="url" placeholder="https://… ou @nomduclub"></label>
        <p class="erreur" id="err-club" hidden></p>
        <div class="ps-etape">3 · Votre forfait</div>
        <div id="ec-forfaits">${cartesForfaits(b.forfait)}</div>
        <button type="submit" class="btn-plein">Revendiquer ce lieu</button>
        <p class="aide">Démo : pas de paiement pour l'instant. Votre demande est vérifiée avant que la fiche passe « Club officiel ».</p></form>`;
      return;
    }
    const c = MON_CLUB, h = c.horaires || {};
    scr.innerHTML = retourClub + `<div class="ec">
      <div class="ec-titre"><small>Espace club · ${FORFAITS_CLUB[c.forfait].nom}</small><h2>${esc(c.lieu.nom)}</h2><p><span class="ec-statut">${esc(c.statut)}</span> ${esc(c.lieu.ville || '')}</p></div>
      <form id="form-club-fiche" class="profil-form" novalidate>
        <div class="ps-etape">Votre logo</div>
        <div class="ec-logo"><span class="ecl-rond">${c.logo ? `<img src="${c.logo}" alt="Logo du club">` : '<small>Logo</small>'}</span><label class="ec-btn">Choisir une image<input type="file" accept="image/*" data-club-logo="1" hidden></label></div>
        <div class="ps-etape">Vos horaires d'ouverture</div>
        <div class="ec-horaires">${JOURS_CLUB.map(([j, nom]) => { const x = h[j] || null; return `<div class="ech-ligne"><label class="ech-jour"><input type="checkbox" name="ouvert${j}"${x ? ' checked' : ''}> ${nom}</label>
          <input class="search" type="time" name="debut${j}" value="${x ? x.debut : '23:30'}" aria-label="${nom} ouverture"><span>→</span><input class="search" type="time" name="fin${j}" value="${x ? x.fin : '05:00'}" aria-label="${nom} fermeture"></div>`; }).join('')}</div>
        <div class="ps-etape">Annoncer une soirée</div>
        <label class="champ"><span>Nom de la soirée</span><input class="search" name="sNom" maxlength="60" placeholder="Opening, Techno Night…"></label>
        <div class="ec-2"><label class="champ"><span>Date</span><input class="search" type="date" name="sDate" min="${iso(new Date())}" value="${iso(new Date())}"></label><label class="champ"><span>Début *</span><input class="search" type="time" name="sHeure" value="23:30" required></label><label class="champ"><span>Fin *</span><input class="search" type="time" name="sFin" value="05:00" required></label></div>
        <label class="champ"><span>Line-up <small class="aide">séparez les DJ par des virgules</small></span><input class="search" name="sDjs" maxlength="160" placeholder="DJ A, DJ B b2b DJ C"></label>
        ${(c.soirees || []).filter((x) => x.date >= iso(new Date())).length ? `<div class="ec-soirees">${c.soirees.filter((x) => x.date >= iso(new Date())).map((x, i) => `<div class="ecs"><b>${esc(x.nom)}</b><small>${esc(x.date)} · ${esc(x.heure)}${x.djs ? ' · ' + esc(x.djs) : ''}</small><button type="button" class="clc-x" data-club-soiree-suppr="${esc(x.id)}">Retirer</button></div>`).join('')}</div>` : ''}
        <button type="submit" class="btn-plein">Enregistrer ma fiche</button>
      </form>
      <div class="ps-etape">Votre forfait</div><div id="ec-forfaits">${cartesForfaits(c.forfait)}</div>
      <button type="button" class="alerte" data-club-quitter="1">Ne plus gérer ce club</button>
      <p class="aide">Démo : la fiche est enregistrée sur ce téléphone. Les Bangers la verront quand la base partagée des clubs sera branchée.</p></div>`;
  }
  // Chercher le club sur Google Maps (seulement l'identifiant Google est gardé ; le reste, c'est le club qui le renseigne)
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-club-google]')) {
      const f = $('#form-club'), q = f && f.querySelector('.cl-q').value.trim(), z = $('#ec-google-res'); if (!z) return;
      if (!q || q.length < 2) { z.innerHTML = '<p class="aide">Tapez d’abord le nom du club dans la case au-dessus.</p>'; return; }
      if (!GKEY) { z.innerHTML = '<p class="aide">Recherche Google indisponible.</p>'; return; }
      z.innerHTML = '<p class="aide">Je cherche sur Google Maps…</p>';
      const c = state.maPos ? [state.maPos.lat, state.maPos.lng] : centreGeographique();
      fetch('https://places.googleapis.com/v1/places:searchText', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': GKEY, 'X-Goog-FieldMask': 'places.id,places.displayName,places.shortFormattedAddress,places.location' },
        body: JSON.stringify({ textQuery: q, maxResultCount: 5, languageCode: 'fr', locationBias: { circle: { center: { latitude: c[0], longitude: c[1] }, radius: 50000 } } }) })
        .then((r) => r.ok ? r.json() : {}).then((j) => { const ps = j.places || []; z.__ps = ps;
          z.innerHTML = ps.length ? ps.map((p, i) => `<button type="button" class="cl-item" data-club-gp="${i}"><span class="clc-pin" aria-hidden="true"></span><span class="clc-txt"><b>${esc((p.displayName || {}).text || '')}</b><small>${esc(p.shortFormattedAddress || '')} · Google Maps</small></span></button>`).join('') : '<p class="aide">Rien trouvé sur Google Maps.</p>'; })
        .catch(() => { z.innerHTML = '<p class="aide">Recherche Google indisponible.</p>'; });
      return;
    }
    const g = e.target.closest('[data-club-gp]');
    if (g) { const z = $('#ec-google-res'), p = (z.__ps || [])[+g.dataset.clubGp]; if (!p) return;
      const box = document.querySelector('#form-club [data-choix-lieu]'), v = { id: 'g:' + p.id, gid: p.id, nom: (p.displayName || {}).text || '', ville: p.shortFormattedAddress || '', lat: p.location.latitude, lng: p.location.longitude };
      box.querySelector('input[type=hidden]').value = JSON.stringify(v); const ch = box.querySelector('.cl-choisi'); ch.innerHTML = clChoisiHtml(v); ch.hidden = false; z.innerHTML = ''; return; }
    const fp = e.target.closest('[data-club-forfait]');
    if (fp) { if (MON_CLUB) { MON_CLUB.forfait = fp.dataset.clubForfait; store.set('monClub', MON_CLUB); toast('Forfait choisi : ' + FORFAITS_CLUB[MON_CLUB.forfait].nom + ' (démo, sans paiement)'); }
      else { const f = $('#form-club'); clubBrouillon = { ...(clubBrouillon || {}), forfait: fp.dataset.clubForfait, lieu: f ? lieuDe_json(f.querySelector('[name=clubLieu]').value) : null }; }
      $('#ec-forfaits').innerHTML = cartesForfaits(MON_CLUB ? MON_CLUB.forfait : clubBrouillon.forfait); return; }
    const pe = e.target.closest('[data-club-periode]');
    if (pe) { clubPeriode = pe.dataset.clubPeriode; $('#ec-forfaits').innerHTML = cartesForfaits(MON_CLUB ? MON_CLUB.forfait : (clubBrouillon || {}).forfait); return; }
    const sp = e.target.closest('[data-club-soiree-suppr]');
    if (sp && MON_CLUB) { MON_CLUB.soirees = (MON_CLUB.soirees || []).filter((x) => x.id !== sp.dataset.clubSoireeSuppr); store.set('monClub', MON_CLUB); appliquerMonClub(); renderEspaceClub(); return; }
    if (e.target.closest('[data-club-quitter]')) { if (e.target.dataset.sur !== '1') { e.target.dataset.sur = '1'; e.target.textContent = 'Toucher encore pour confirmer'; return; }
      MON_CLUB = null; store.set('monClub', null); clubBrouillon = null; toast('Vous ne gérez plus ce club'); setTab('profil'); }
  });
  document.addEventListener('change', (e) => {
    if (!e.target.matches('[data-club-logo]') || !MON_CLUB) return;
    const fi = e.target.files && e.target.files[0]; if (!fi) return;
    const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 320 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = img.width * k; cv.height = img.height * k;
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); MON_CLUB.logo = cv.toDataURL('image/png'); store.set('monClub', MON_CLUB); renderEspaceClub(); }; img.src = r.result; }; r.readAsDataURL(fi);
  });
  document.addEventListener('submit', (e) => {
    if (e.target.id === 'form-club') {
      e.preventDefault(); const f = new FormData(e.target), lieu = lieuDe_json(f.get('clubLieu')), err = $('#err-club');
      const manque = !lieu ? 'Choisissez votre club' : String(f.get('nom') || '').trim().length < 2 ? 'Indiquez votre nom' : !/^\S+@\S+\.\S+$/.test(String(f.get('email') || '')) ? 'Indiquez un e-mail valide' : '';
      if (manque) { err.textContent = manque; err.hidden = false; err.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      MON_CLUB = { lieu, forfait: (clubBrouillon && clubBrouillon.forfait) || 'officiel', contact: { nom: String(f.get('nom')).trim(), role: f.get('role'), email: String(f.get('email')).trim(), tel: String(f.get('tel') || '').trim(), preuve: String(f.get('preuve') || '').trim() },
        statut: 'En vérification', depuis: Date.now(), horaires: {}, soirees: [], logo: '' };
      store.set('monClub', MON_CLUB); clubBrouillon = null; renderEspaceClub(); $('#screen-club').scrollTop = 0; toast('Demande envoyée : votre fiche club est prête à remplir'); return;
    }
    if (e.target.id === 'form-club-fiche' && MON_CLUB) {
      e.preventDefault(); const f = new FormData(e.target), hor = {};
      JOURS_CLUB.forEach(([j]) => { if (f.get('ouvert' + j)) hor[j] = { debut: f.get('debut' + j) || '23:30', fin: f.get('fin' + j) || '05:00' }; });
      MON_CLUB.horaires = hor;
      const sNom = String(f.get('sNom') || '').trim();
      if (sNom && (!f.get('sHeure') || !f.get('sFin'))) { toast('Indique l’heure de début et l’heure de fin de la soirée'); return; }
      if (sNom) (MON_CLUB.soirees = MON_CLUB.soirees || []).push({ id: 'club-' + Date.now(), nom: sNom, date: f.get('sDate') || iso(new Date()), heure: f.get('sHeure'), heureFin: f.get('sFin'), djs: String(f.get('sDjs') || '').trim() });
      store.set('monClub', MON_CLUB); appliquerMonClub(); renderEspaceClub(); toast('Fiche du club enregistrée'); return;
    }
  });
  // La fiche du club revendiqué s'applique dans l'appli : ses horaires (format OpenStreetMap), ses soirées dans le Check-in, l'agenda et la carte
  const clubOfficiel = (la, lo) => MON_CLUB && MON_CLUB.lieu && Math.abs(MON_CLUB.lieu.lat - la) < 0.0014 && Math.abs(MON_CLUB.lieu.lng - lo) < 0.0019 ? MON_CLUB : null;
  function appliquerMonClub() {
    if (!MON_CLUB || !MON_CLUB.lieu) return;
    const L = MON_CLUB.lieu, ab = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    const oh = Object.entries(MON_CLUB.horaires || {}).map(([j, x]) => ab[j] + ' ' + x.debut + '-' + x.fin).join('; ');
    const d = (window.DISCOTHEQUES || []).find((c) => Math.abs(c[2] - L.lat) < 0.0014 && Math.abs(c[3] - L.lng) < 0.0019);
    if (d && Object.keys(MON_CLUB.horaires || {}).length) { d[6] = oh; d[1] = L.nom || d[1]; }
    const idL = 'monclub'; SUD.lieux[idL] = { nom: L.nom, lat: +L.lat, lng: +L.lng, ville: L.ville || '', adresse: L.ville || '', gid: L.gid };
    SUD.soirees = SUD.soirees.filter((x) => !String(x.id).startsWith('club-')).concat((MON_CLUB.soirees || []).map((x) => ({ id: x.id, nom: x.nom, date: x.date, heure: x.heure, heureFin: x.heureFin || ((MON_CLUB.horaires || {})[new Date(x.date + 'T12:00:00').getDay()] || {}).fin || '05:00', djs: x.djs, lieu: idL, type: 'club', src: 'club' })));
  }
  let CK_OUVERTE = null;

  // Flyer reviews reuse the same evening/venue/line-up sheet as Check-in.
  window.BANZIC_OPEN_FLYER_REVIEW = (record) => {
    const clean = v => sansAccent(String(v || '')).toLowerCase().replace(/[^a-z0-9]/g, '');
    const matched = Object.values(SUD.lieux).find(l => clean(l.nom) === clean(record.venue) && clean(record.venue).length > 3);
    const venue = { ...(matched || {}), nom: record.venue || 'Lieu à confirmer', adresse: record.address || (matched && matched.adresse) || '', ville: record.city || (matched && matched.ville) || '' };
    const key = 'flyer-review:' + record.slug, venueKey = 'flyer-review-lieu:' + record.slug;
    const lineups = {
      'raw-unit':['FLVØ','Aku','Kali','AL Zon','CRD'],
      'pier-teaki':['Keytone','Alexander R.'],
      fastlane:['Durdenhauer','Westfall','LEBØ','Danjou','Lady Raver'],
      claptone:['Claptone'], jamiroquai:['Jamiroquai'],
      'naho-banger':['ØZEN','DewinLeax'], paul:['Paul Kalkbrenner'],
      'naho-favela':['ØZEN','DEZZE'], maro:['Markus Music']
    };
    CK_FICHES[venueKey] = { titre: venue.nom, sous: venue.ville, tag: 'Lieu', club: true, review: true, test: true, st: ['Lieu de la soirée','bleu'], lieu: venue, djs: [], source: record.source || 'Capture fournie ; lieu à confirmer' };
    CK_FICHES[key] = {
      titre: record.title, sous: [record.styles,record.price].filter(Boolean).join(' · '),
      tag: 'Soirée', st: ['Fiche d’essai','bleu'], quand: record.date, heure: '',
      affiche: 'img/review-flyers/flyer-' + record.n + '.jpg',
      lieu: venue, lieuCle: venueKey, djs: lineups[record.slug] || [], review: true, test: true,
      url: record.source || '', source: record.status,
      reviewDetails: record, km: matched && Number.isFinite(matched.lat) ? kmDeMoi(matched.lat,matched.lng) : null
    };
    ouvrirFicheSoiree(key);
  };

  // Fiche d'un lieu (discothèque, club officiel, lieu d'une soirée) → la page lieu unique
  const infoDeFiche = (f) => { const l = f.lieu || {};
    return { nom: l.nom || f.titre, ville: l.ville || l.adresse || '', lat: l.lat, lng: l.lng, gid: l.gid, site: f.club ? f.url : '', source: f.club ? f.source : '', officiel: !!f.officiel, logo: f.logo || '',
      disco: f.tag === 'Discothèque', libertin: f.tag === 'Club libertin',
      horaire: f.club && Number.isFinite(f.finMs) ? { debutMs: f.debutMs, finMs: f.finMs, estime: !!f.finEstimee, osm: /OpenStreetMap/.test(f.source || '') } : null }; };
  function ouvrirFicheSoiree(cle) {
    const f = CK_FICHES[cle]; if (!f) return;
    if (f.club && !f.review) { ouvrirPageLieu(infoDeFiche(f)); return; }
    CK_OUVERTE = cle;
    const scr = $('#screen-soiree'); if (!scr) return;
    state.pageLieuOuverte = null;
    const l = f.lieu || {};
    if (!f.club && l.nom && !f.lieuCle) {
      const venueKey = 'linked-venue:' + sansAccent([l.nom,l.adresse].join('|')).toLowerCase();
      CK_FICHES[venueKey] = { titre:l.nom, sous:l.ville || l.adresse || '', tag:'Lieu', club:true, review:!!f.review, test:!!f.test, st:['Lieu de la soirée','bleu'], lieu:l, djs:[], source:f.review ? f.source || '' : '' };
      f.lieuCle = venueKey;
    }
    const gm = l.gid ? gMapsUrl(l.gid) : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([l.nom, l.adresse].filter(Boolean).join(' ') || (l.lat + ',' + l.lng));
    const destination = l.lat != null && l.lng != null ? l.lat + ',' + l.lng : [l.nom, l.adresse].filter(Boolean).join(' ');
    const waze = 'https://waze.com/ul?q=' + encodeURIComponent(destination) + '&navigate=yes';
    const apple = 'https://maps.apple.com/?daddr=' + encodeURIComponent(destination);
    const fK = (x) => x == null ? '' : x < 1 ? '< 1 km' : Math.round(x) + ' km';
    // Chronologie : la même que dans le Check-in. Une fermeture non annoncée est marquée « estimée » (03/12/2026).
    const msDeF = (d, hh) => { if (!d || !hh) return NaN; const [H, M] = hh.split(':').map(Number); const x = new Date(d + 'T00:00:00'); x.setHours(H, M, 0, 0); return x.getTime(); };
    const debutChrono = Number.isFinite(f.debutMs) ? f.debutMs : msDeF(f.date, f.heure);
    let finChrono = Number.isFinite(f.finMs) ? f.finMs : msDeF(f.dateFin || f.date, f.heureFin);
    if (Number.isFinite(finChrono) && Number.isFinite(debutChrono) && finChrono <= debutChrono && !f.dateFin) finChrono += 86400000;
    const chronoValide = Number.isFinite(debutChrono) && Number.isFinite(finChrono) && finChrono > debutChrono;
    const chronoPct = chronoValide ? Math.max(0, Math.min(100, (Date.now() - debutChrono) / (finChrono - debutChrono) * 100)) : 0;
    const hhF = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    const etatChrono = !chronoValide ? '' : Date.now() < debutChrono ? 'À VENIR' : Date.now() >= finChrono ? 'TERMINÉE' : f.club ? 'OUVERT' : f.tag === 'DJ set' ? 'DJ SET EN COURS' : 'SOIRÉE EN COURS';
    const chronoHtml = chronoValide
      ? `<div class="sf-bandeau-horaire" data-sf-chrono="1" data-debut="${debutChrono}" data-fin="${finChrono}" style="padding:10px 14px;margin:10px 0;border-radius:12px;background:rgba(128,128,145,.12)"><div style="display:flex;justify-content:space-between;gap:10px;font-size:13px"><b>${etatChrono}</b><span data-sf-chrono-statut>${Date.now() < debutChrono ? 'commence dans ' + durTxt(Math.round((debutChrono - Date.now()) / 60000)) : Date.now() >= finChrono ? '' : Math.round(chronoPct) + ' %'}</span></div><div style="height:5px;background:rgba(150,150,160,.28);border-radius:5px;overflow:hidden;margin:8px 0"><div data-sf-chrono-bar style="height:100%;width:${chronoPct.toFixed(1)}%;background:linear-gradient(90deg,#ffad5c,#fa4f8c)"></div></div><div style="display:flex;justify-content:space-between;font-size:12px"><span>${hhF(debutChrono)} · Ouverture${f.debutEstime ? ' estimée' : ''}</span><span>${hhF(finChrono)} · Fermeture${f.finEstimee ? ' estimée' : ''}</span></div></div>`
      : `<div class="sf-bandeau-horaire" style="padding:10px 14px;margin:10px 0;border-radius:12px;background:rgba(128,128,145,.12);font-size:12px">Début : ${f.heure ? esc(f.heure) : 'non communiqué'} · Fin : ${f.heureFin ? esc(f.heureFin) : 'non communiquée'}</div>`;
    // Fiche flyer façon « événement » (modèle d'Antonio, 03/12/2026) : grande affiche, actions, date, j'y vais, lieu, prix, line-up, tags, organisateur
    const ico = {
      retour: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>', menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/></svg>',
      coeur: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>', partage: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l7 7-7 7M21 12H9a6 6 0 0 0-6 6"/></svg>',
      cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>', pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
      ticket: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V6h16v2a2 2 0 0 0 0 4v2a2 2 0 0 0 0 4v2H4v-2a2 2 0 0 0 0-4V12a2 2 0 0 0 0-4z" transform="rotate(-30 12 12)"/></svg>' };
    const aime = f.id ? aimees().includes(f.id) : false, garde = f.id ? mesSoirees().includes(f.id) : false;
    const jourD = f.date ? new Date(f.date + 'T12:00:00') : null;
    const dateTxt = jourD ? Maj(jourD.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })) : 'Date à confirmer';
    const plageTxt = chronoValide ? hhF(debutChrono) + ' – ' + hhF(finChrono) + (f.finEstimee ? ' (fin estimée)' : '') : f.heure ? 'Dès ' + f.heure : 'Horaires non communiqués';
    const etatTxt = !chronoValide ? '' : Date.now() < debutChrono ? 'Commence dans ' + durTxt(Math.round((debutChrono - Date.now()) / 60000)) : Date.now() >= finChrono ? 'Terminée' : 'En cours · ' + Math.round(chronoPct) + ' %';
    const tags = [f.tag, ...String(f.genres || '').split(/[,·/]/)].map((t) => String(t || '').trim()).filter(Boolean).filter((t, k, a) => a.findIndex((u) => sansAccent(u) === sansAccent(t)) === k).slice(0, 8);
    const desc = String(f.description || '').trim();
    const cleLieu = l.nom && !l.sansFiche ? cleClub({ nom: l.nom, ville: l.ville || l.adresse || '' }) : '', suitLieu = cleLieu && clubsSuivis().includes(cleLieu);
    scr.innerHTML = `<div class="fx">
      <div class="fx-media">${f.affiche ? `<img src="${esc(f.affiche)}" alt="Affiche — ${esc(f.titre)}" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('fx-sans');this.remove()">` : ''}${f.affiche ? '' : `<span class="fx-media-titre">${esc(f.titre)}</span>`}
        <button type="button" class="fx-rond fx-retour" data-soiree-fermer="1" aria-label="Retour">${ico.retour}</button>
        <button type="button" class="fx-rond fx-menu" data-fx-menu="1" aria-label="Plus d'options" aria-expanded="false">${ico.menu}</button>
        <div class="fx-menu-liste" hidden><button type="button" data-fx-partage="1">Partager la soirée</button>${l.lat != null ? `<button type="button" data-soiree-carte="${cle}">Voir sur la carte</button>` : ''}${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${f.billets ? 'Billets' : 'Page de la soirée'}</a>` : ''}</div>
        <span class="fx-statut ck-st ck-st-${f.st[1]}"><i></i>${esc(f.st[0])}</span>${f.test ? '<span class="sf-test fx-test">Mode test</span>' : ''}</div>
      <div class="sf-tete fx-tete"><h1 class="fx-titre">${esc(f.titre)}</h1></div>
      <div class="fx-actions">${f.id ? `<button type="button" class="fx-ico${aime ? ' on' : ''}" data-fp-aime="${esc(f.id)}" aria-pressed="${aime}" aria-label="J'aime cette soirée">${ico.coeur}<span class="fp-nb">${aime ? 1 : ''}</span></button>` : ''}<span class="fx-esp"></span><button type="button" class="fx-ico" data-fx-partage="1" aria-label="Partager la soirée">${ico.partage}</button></div>
      ${desc ? `<p class="fx-desc" data-fx-desc="1">${esc(desc)}</p>${desc.length > 140 ? '<button type="button" class="fx-plus" data-fx-plus="1">Voir plus</button>' : ''}` : ''}
      <hr class="fx-sep">
      <div class="fx-label">${ico.cal}<span>Date de la soirée</span></div>
      <div class="fx-date"><b>${esc(dateTxt)}</b><span>${esc(plageTxt)}</span>${etatTxt ? `<small>${esc(etatTxt)}</small>` : ''}${chronoValide && Date.now() >= debutChrono && Date.now() < finChrono ? `<i class="fx-barre"><i style="width:${chronoPct.toFixed(1)}%"></i></i>` : ''}</div>
      ${f.id ? `<div class="fx-going"><span class="fx-interets">${ICO_INTERET}${garde ? 'Tu es intéressé : rappel le jour J' : nbInterets(f.id) ? txtInterets(nbInterets(f.id)) : 'Sois le premier intéressé'}</span><button type="button" class="fx-going-btn${garde ? ' on' : ''}" data-garder="${esc(f.id)}" data-lib-on="✓ Intéressé" data-lib-off="Ça m'intéresse" aria-pressed="${garde}"><span>${garde ? '✓ Intéressé' : 'Ça m\'intéresse'}</span></button></div>` : ''}
      ${f.surPlace && !f.club ? `<button type="button" class="fx-banger" data-sf-banger="1">${f.djs && f.djs.length ? 'Je suis sur place : confirmer qui joue' : 'Je suis sur place : signaler qui joue'}</button>` : ''}
      <hr class="fx-sep">
      <div class="fx-ligne">${ico.pin}<div>${f.lieuCle ? `<button type="button" class="fx-lien" data-linked-venue="${esc(f.lieuCle)}">${esc(l.nom || 'Lieu')}</button>` : `<b>${esc(l.nom || 'Lieu à confirmer')}</b>`}<small>${esc([l.adresse, f.km != null ? 'à ' + fK(f.km) + ' de toi' : ''].filter(Boolean).join(' · '))}</small>
        <div class="sf-actions fx-mini">${l.lat != null ? `<button type="button" class="fx-pastille" data-soiree-carte="${cle}">Voir sur la carte</button>` : ''}<button type="button" class="fx-pastille" data-sf-route-toggle="1" aria-expanded="false">Itinéraire ▾</button></div>
        <div class="sf-route-options fx-mini" hidden><a class="fx-pastille" data-sf-gm="1" href="${gm}" target="_blank" rel="noopener">Google Maps</a><a class="fx-pastille" href="${waze}" target="_blank" rel="noopener">Waze</a><a class="fx-pastille" href="${apple}" target="_blank" rel="noopener">Plans Apple</a></div></div></div>
      <div class="fx-ligne">${ico.ticket}<div>${f.prix ? `<b>${esc(f.prix)}</b>` : '<span class="fx-gris">Prix non communiqué</span>'}${f.billets ? `<a class="fx-pastille fx-billets" href="${esc(f.billets)}" target="_blank" rel="noopener noreferrer">Billets</a>` : ''}</div></div>
      <hr class="fx-sep">
      <div class="fx-label fx-or">Line-up</div>
      ${f.djs && f.djs.length ? `<div class="fx-lineup">${f.djs.map((n) => `<button type="button" class="fx-dj" data-dj-pro="${esc(n)}"><span class="sf-av">${avatarDj(n)}</span><b>${esc(n)}${(f.djBanzic || []).some((d) => sansAccent(d) === sansAccent(n)) ? '<small>Annoncé par le DJ</small>' : ''}</b><span aria-hidden="true">›</span></button>`).join('')}</div>` : '<p class="fx-gris">Line-up non communiqué pour l’instant.</p>'}
      ${tags.length ? `<div class="fx-label fx-or">Catégories &amp; tags</div><div class="fx-tags">${tags.map((t, k) => `<span class="fx-tag${k ? '' : ' fx-tag-type'}">${k ? '<i></i>' : ''}${esc(t)}</span>`).join('')}</div>` : ''}
      ${l.nom ? `<div class="fx-label fx-or">Organisateur</div><div class="fx-orga"><span class="fx-orga-logo">${f.logo ? `<img src="${esc(f.logo)}" alt="">` : monogramme(l.nom)}</span><button type="button" class="fx-orga-nom"${f.lieuCle ? ` data-linked-venue="${esc(f.lieuCle)}"` : ''}><b>${esc(l.nom)}</b><small>${esc(l.ville || l.adresse || 'Lieu')}${f.officiel ? ' · Club officiel' : ''}</small></button>${cleLieu ? `<button type="button" class="fx-suivre${suitLieu ? ' on' : ''}" data-fx-suivre="${esc(cleLieu)}">${suitLieu ? 'Suivi' : 'Suivre'}</button>` : ''}</div>` : ''}
      ${blocComsSoiree(cle, f, finChrono)}
      ${f.source ? `<p class="aide sf-source">Source : ${esc(f.source)}</p>` : ''}
      <div class="sf-photo" data-sf-photo="1" hidden></div></div>`;
    scr.querySelectorAll('[data-fx-partage]').forEach((b) => b.addEventListener('click', () => { const t = f.titre + ' — sur Banzic', u = location.origin + location.pathname; if (navigator.share) navigator.share({ title: t, url: u }).catch(() => {}); else { navigator.clipboard && navigator.clipboard.writeText(t + ' ' + u); toast('Lien copié'); } }));
    const mb = scr.querySelector('[data-fx-menu]'), ml = scr.querySelector('.fx-menu-liste');
    if (mb && ml) mb.addEventListener('click', () => { ml.hidden = !ml.hidden; mb.setAttribute('aria-expanded', String(!ml.hidden)); });
    const pl = scr.querySelector('[data-fx-plus]'); if (pl) pl.addEventListener('click', () => { scr.querySelector('[data-fx-desc]').classList.add('ouvert'); pl.remove(); });
    const sv = scr.querySelector('[data-fx-suivre]'); if (sv) sv.addEventListener('click', () => { const k = sv.dataset.fxSuivre, li = clubsSuivis(), on = !li.includes(k); store.set('clubsSuivis', on ? li.concat(k) : li.filter((x) => x !== k)); sv.classList.toggle('on', on); sv.textContent = on ? 'Suivi' : 'Suivre'; toast(on ? 'Tu suis ce lieu : ses soirées passent en premier dans tes suggestions' : 'Tu ne suis plus ce lieu'); });
    scr.querySelectorAll('[data-garder]').forEach((b) => b.addEventListener('click', () => setTimeout(() => { const t = scr.querySelector('.fx-going > span'); if (t && f.id) t.textContent = mesSoirees().includes(f.id) ? 'Tu y vas : rappel le jour J' : 'Sois le premier à y aller'; }, 0)));
    if (f.reviewDetails) {
      const r = f.reviewDetails, details = document.createElement('div'); details.className = 'sf-bloc';
      details.innerHTML = '<div class="sf-titre">Informations de l’annonce</div>' + [['Date',r.date],['Horaires',r.time],['Organisation',r.organizer],['Contact / réservation',r.contact],['Prix',r.price]].map(([name,value]) => '<p><b>' + esc(name) + '</b> : ' + esc(value || 'Non communiqué') + '</p>').join('') + (r.note ? '<p class="aide">' + esc(r.note) + '</p>' : '');
      scr.querySelector('.sf-tete').after(details);
    }
    if (f.review) {
      if (!Number.isFinite(l.lat) || !Number.isFinite(l.lng)) { const mapButton = scr.querySelector('[data-soiree-carte]'); if(mapButton) mapButton.remove(); }
      if (!l.adresse) scr.querySelector('.sf-actions')?.remove();
      scr.querySelector('.sf-revendiquer')?.remove();
    }
    const routeBtn = scr.querySelector('[data-sf-route-toggle]'), routeOptions = scr.querySelector('.sf-route-options');
    if (routeOptions) { routeOptions.hidden = true; routeOptions.style.display = 'none'; }
    if (routeBtn && routeOptions) routeBtn.addEventListener('click', () => { routeOptions.hidden = !routeOptions.hidden; routeOptions.style.display = routeOptions.hidden ? 'none' : 'flex'; routeBtn.setAttribute('aria-expanded', String(!routeOptions.hidden)); });
    // la photo Google du lieu arrive après (seulement si le lieu vient de Google Maps)
    const ph = scr.querySelector('[data-sf-photo]');
    (l.gid ? Promise.resolve(l.gid) : gidPour(l)).then((gid) => { if (!gid) return; l.gid = gid;
      const a = scr.querySelector('[data-sf-gm]'); if (a) a.href = gMapsUrl(gid);
      return photoGoogle(gid).then((p) => { if (ph && p && CK_OUVERTE === cle) ph.innerHTML = ficheGoogle(p, gid).replace(/<a class="g-lien"[^]*$/, ''); }); });
    document.querySelectorAll('.app > .screen').forEach((x) => { x.hidden = x !== scr; });
    scr.hidden = false; scr.scrollTop = 0;
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-soiree-fermer]')) { setTab(state.tab); revenirOuJetais(state.tab); return; }
    const linkedVenue = e.target.closest('[data-linked-venue]'); if (linkedVenue) { ouvrirFicheSoiree(linkedVenue.dataset.linkedVenue); return; }
    const vc = e.target.closest('[data-soiree-carte]');
    if (vc) { const f = CK_FICHES[vc.dataset.soireeCarte]; if (!f || f.lieu.lat == null) return; setTab('map').then(ouvert => { if (ouvert) map.setView([f.lieu.lat, f.lieu.lng], 16); }); return; }
    const z = e.target.closest('[data-ck-fiche]'); if (!z || !z.closest('#screen-checkin')) return;
    if (e.target.closest('[data-dj-pro], [data-decl-ok], .ck-dj')) return; // une case du line-up ouvre la fiche du DJ
    e.preventDefault(); ouvrirFicheSoiree(z.dataset.ckFiche);
  });
  // Trois dates civiles, sans décalage lors du changement d’heure.
  // La journée de sortie change à 8 h du matin (01/12/2026) : à 2 h du matin, la soirée en cours est encore celle « d'aujourd'hui »,
  // et « demain » est la nuit qui suit ; à 8 h, le Check-in passe à la journée suivante.
  const HEURE_NOUVEAU_JOUR = 8;
  const jourSortie = (ms) => iso(new Date(ms - HEURE_NOUVEAU_JOUR * 3600000));
  function joursCheckin(now = Date.now()) {
    const base = new Date(now - HEURE_NOUVEAU_JOUR * 3600000); base.setHours(0, 0, 0, 0);
    return [0, 1, 2].map((n) => { const d = new Date(base); d.setDate(d.getDate() + n); return iso(d); });
  }
  function horairesCheckin(x) {
    const estClub = x.type === 'club';
    // Horaires de référence d'une discothèque uniquement quand l'établissement
    // n'a pas communiqué les siens ; ce sont des estimations, pas des heures officielles.
    const heureDebut = x.heure || (estClub ? '23:30' : '');
    // Fin inconnue : la soirée reste dans le Check-in jusqu'à 8 h du matin (01/12/2026)
    const heureFin = x.heureFin || '';
    let debut = heureDebut ? new Date(x.date + 'T' + heureDebut).getTime() : null;
    if (debut != null && x.debutLendemain) debut += 86400000; // soirée annoncée « 00h – 5h » : commence après minuit, la nuit de sa date
    if (debut != null && !Number.isFinite(debut)) debut = null;
    let fin = heureFin ? new Date((x.dateFin || x.date) + 'T' + heureFin).getTime() : NaN;
    if (Number.isFinite(fin) && debut != null && fin <= debut && !x.dateFin) { const d = new Date(fin); d.setDate(d.getDate() + 1); fin = d.getTime(); }
    if (!Number.isFinite(fin)) { const d = new Date(x.date + 'T08:00:00'); d.setDate(d.getDate() + 1); fin = d.getTime(); }
    return { debut, fin, heureDebut, heureFin, estime: estClub && (!x.heure || !x.heureFin) };
  }
  function soireeCheckinVisible(x, now = Date.now(), zoneCarte = false) {
    const jours = joursCheckin(now), h = horairesCheckin(x);
    return h.fin > now && (zoneCarte ? x.date === jours[0] : jours.includes(x.date) || (x.date < jours[0] && h.debut <= now));
  }
  function datesAfficheesCheckin(now) {
    // 11/12/2026 : les volets Aujourd'hui / Demain / Après-demain changent à 8 h du matin, pas à minuit
    // (à 2 h, « Aujourd'hui » est encore la nuit en cours et « Demain » la nuit qui suit).
    return joursCheckin(now);
  }
  function annoncesCheckin(soirees, lieux, now, zoneCarte = false) {
    if (zoneCarte) return soirees.filter(x => lieux[x.lieu] && x.heure && x.heureFin && soireeCheckinVisible(x, now, true));
    const jours = datesAfficheesCheckin(now);
    return soirees.filter(x => {
      if (!lieux[x.lieu]) return false;
      const h = horairesCheckin(x);
      // 11/12/2026 : une soirée de la nuit en cours reste affichée (« Terminé ») jusqu'à 8 h du matin, même finie
      return jours.includes(x.date) || (h.fin > now && x.date < jours[0] && h.debut <= now);
    });
  }
  function lignesAgendaCheckin(lignes, jours) {
    // Les horaires d'ouverture alimentent la Carte, jamais les départs annoncés de l'Agenda.
    // 11/12/2026 : une soirée de la veille encore en cours (jusqu'à 8 h du matin si la fin n'est pas annoncée) reste dans « Aujourd'hui »,
    // et les lieux bangués / signalés par les Bangers ce soir ont aussi leur ligne
    return lignes.filter(o => o.signale || (o.annonceAgenda && (jours.includes(o.ev.date) || o.ev.date < jours[0])));
  }
  function jourLigneCheckin(ligne, aujourdHui, now) {
    // Une date annoncée reste dans sa journée : un début à 02 h ne la fait pas glisser au jour précédent.
    const date = ligne.ev?.date || jourSortie(ligne.t || now);
    return date <= aujourdHui || (ligne.t && ligne.t <= now) ? aujourdHui : date;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (state.tab === 'checkin') renderCheckin();
    else if (state.tab === 'agenda') radarPourAgenda();
  });
  setInterval(() => { if (!document.hidden && state.tab === 'agenda') radarPourAgenda(); }, 60_000);
  let filtreTypeCheckin = 'tous';
  // Ville d'un lieu sans adresse (beaucoup de discothèques OpenStreetMap) : celle du lieu connu le plus proche, à moins de 8 km
  const _villeCache = {};
  function villeProche(la, lo) {
    const k = la + ',' + lo; if (k in _villeCache) return _villeCache[k];
    let best = '', bd = 8;
    Object.values(SUD.lieux).forEach((l) => { if (!l.ville || l.approx) return; const d = distKm([la, lo], [l.lat, l.lng]); if (d < bd) { bd = d; best = l.ville; } });
    return (_villeCache[k] = best);
  }
  const typeCheckin = (x, l) => {
    if (soireeAdulte(x)) return 'libertin';
    const s = [x.type, x.genres, l && l.nom, ...(l && Array.isArray(l.categories) ? l.categories : [])].join(' ').toLowerCase();
    if (/festival/.test(s)) return 'festival';
    if (/concert|live music|musique live/.test(s)) return 'concert';
    if (/bar|pub|afterwork|festif|lounge/.test(s)) return 'bar';
    if (/club|discoth[eè]que|nightclub|bo[iî]te/.test(s)) return 'club';
    return 'soiree';
  };
  const nomsFiltresCheckin = { tous: 'Toutes', club: 'Discothèques / clubs', bar: 'Bars festifs', libertin: '18+ Libertins', festival: 'Festivals', concert: 'Concerts', soiree: 'Autres soirées' };
  function resumeDepartsCheckin(lignes) {
    if (!lignes.length) return 'Aucune soirée annoncée';
    const libelles = {
      club: ['club', 'clubs'], bar: ['bar festif', 'bars festifs'],
      libertin: ['club 18+', 'clubs 18+'], festival: ['festival', 'festivals'],
      concert: ['concert', 'concerts'], soiree: ['autre soirée', 'autres soirées']
    };
    const types = new Map();
    let house = 0;
    for (const ligne of lignes) {
      types.set(ligne.categorie, (types.get(ligne.categorie) || 0) + 1);
      const event = ligne.ev || {};
      if (/\bhouse\b/i.test([event.genres, event.nom].join(' '))) house++;
    }
    const resume = [...types].sort((a, b) => b[1] - a[1]).map(([type, nombre]) => {
      const noms = libelles[type] || libelles.soiree;
      return `${nombre} ${noms[nombre === 1 ? 0 : 1]}`;
    });
    if (house) resume.push(`dont ${house} house`);
    return resume.join(' · ');
  }
  // Banger stories publiées (24 h) : la liste est tenue par story.js ; on compte celles faites à moins de 150 m d'un lieu
  function storiesPres(gp) {
    if (!gp || gp.lat == null || gp.lng == null) return 0;
    let xs = []; try { xs = JSON.parse(localStorage.getItem('setly.stories')) || []; } catch (e) { return 0; }
    const lim = Date.now() - 24 * 3600000;
    return xs.filter((x) => x.t > lim && distKm([+gp.lat, +gp.lng], [x.lat, x.lng]) <= 0.15).length;
  }
  // 18/12/2026 : sans compte, un appui sur un élément verrouillé du Check-in ouvre l'inscription
  document.addEventListener('click', (e) => {
    const v = e.target.closest('[data-ck-inscription]'); if (!v) return;
    e.preventDefault(); e.stopPropagation();
    toast('Inscris-toi pour voir quel DJ joue et les stories : c’est gratuit');
    setTab('profil');
  }, true);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ck-stories]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const [lat, lng] = b.dataset.ckStories.split(',').map(Number);
    if (window.BzStory) window.BzStory.voir({ lat, lng, titre: b.dataset.titre, fiche: b.dataset.fiche });
  }, true);
  document.addEventListener('keydown', (e) => { const b = e.target.closest && e.target.closest('[data-ck-stories]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); b.click(); } }, true);
  // « Toute la France » : le pays du lieu quand on le connaît, sinon la France métropolitaine et la Corse sur la carte
  function enFranceCk(l, la, lo) {
    const pays = l && (l.country || (/^[A-Z]{2}$/.test(l.dep || '') ? l.dep : ''));
    if (pays) return pays === 'FR';
    return Number.isFinite(+la) && Number.isFinite(+lo) && +la >= 41.3 && +la <= 51.2 && +lo >= -5.3 && +lo <= 9.7;
  }
  // Ce que le Check-in charge : un cercle autour de moi, ou toutes les zones de France
  function critereRadarCheckin(c, dates) {
    return state.ckRayon >= CK_FRANCE ? { country: 'FR', dates } : radarAutour(c, Math.min(100, state.ckRayon || 100), dates);
  }
  function reglerRayonCheckin(rayon) {
    if (rayon >= CK_FRANCE) { state.ckRayon = CK_FRANCE; store.set('ckRayon', CK_FRANCE); return; }
    partagerRayonCheckin(rayon);
  }
  function renderCheckin(lignesSeules, zoneCarte = false, compteursSeuls = false) {
    const box = $('#screen-checkin'); if (!box && !lignesSeules) return;
    // Check-in : toujours autour de la vraie position GPS du Banger, 100 km maximum (03/12/2026), ou toute la France (19/12/2026).
    // Une ville cherchée ou une destination (Miami, Ibiza…) ne déplace pas le Check-in.
    const gps = state.maPos ? [state.maPos.lat, state.maPos.lng] : null;
    const france = state.ckRayon >= CK_FRANCE;
    const r = france ? CK_FRANCE : Math.min(100, state.ckRayon || 100), c = gps || centreGeographique(), now = Date.now();
    const dansRayonCk = (d, l, la, lo) => france ? enFranceCk(l, la, lo) : d <= r;
    // Position fraîche à chaque ouverture du Check-in (plus de 2 min : on redemande au téléphone)
    if (gps && !zoneCarte && !lignesSeules && !compteursSeuls && state.tab === 'checkin' && now - (state.maPos.t || 0) > 120000 && now - (renderCheckin.relance || 0) > 60000) { renderCheckin.relance = now; localiser(false); }
    if (!gps && !zoneCarte) {
      state.ckTotalCount = 0; const cpt = document.getElementById('nav-checkin-count'); if (cpt) cpt.textContent = '';
      if (lignesSeules || compteursSeuls || !box) return;
      if (!renderCheckin.demande) { renderCheckin.demande = true; localiser(false); }
      box.innerHTML = `<div class="ck-entete"><div class="ck-tete"><div><h2>Check-in</h2></div></div></div>
        <div class="empty" style="margin:24px 4px;text-align:center"><p><b>Où es-tu ?</b></p><p class="aide">Le Check-in montre les soirées à 100 km maximum autour de toi. Autorise la position de ton téléphone pour les voir.</p>
        <button type="button" class="btn-plein" data-ck-gps="1" style="margin-top:12px">📍 Me localiser</button></div>`;
      return;
    }
    const km = (la, lo) => la == null || lo == null ? Infinity : distKm(c, [la, lo]), fK = (x) => x < 1 ? '< 1 km' : Math.round(x) + ' km';
    const dur = (m) => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? String(m % 60).padStart(2, '0') : '') : m + ' min';
    const aujCarte = joursCheckin(now)[0];
    const jours = zoneCarte ? joursCheckin(now) : datesAfficheesCheckin(now), [auj, dem, apres] = jours;
    const dateVeille = (date) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() - 1); return iso(d); };
    const veilleCk = dateVeille(auj), veilleCarte = dateVeille(aujCarte);
    if (state.tab === 'checkin' && !lignesSeules && !zoneCarte && !compteursSeuls) {
      actualiserRadar(critereRadarCheckin(c, [veilleCk, ...jours]), 'checkin');
    }
    const nomJour = (date) => date === dem ? 'Demain' : date === apres ? 'Après-demain' : 'Aujourd’hui';
    const titreJour = (date) => date === dem ? 'Départs de demain' : date === apres ? 'Départs d’après-demain' : 'Départs d’aujourd’hui';
    const clJour = (date) => date === dem ? 'j-demain' : date === apres ? 'j-apres' : 'j-auj';
    const msDe = (date, hh) => { if (!hh) return null; const [H, M] = hh.split(':').map(Number); const x = new Date(date + 'T00:00:00'); x.setHours(H, M, 0, 0); return x.getTime(); };
    const L = [];
    const ligne = (o) => L.push(o);
    if (MODE_TEST) ajouterSoireesTest(c);
    // Les validations individuelles des BANGERS ne créent plus de bandeaux Check-in.
    // Seules les soirées annoncées alimentent ce tableau ; les compteurs restent sur leurs fiches.
    // L'Agenda et le Check-in se nourrissent aussi des dates annoncées par les DJ BANZIC avec un lieu connu.
    const annoncees = zoneCarte ? SUD.soirees : SUD.soirees.concat(liensDjs().extra);
    annoncesCheckin(annoncees, SUD.lieux, now, zoneCarte).forEach((x) => {
      const l = SUD.lieux[x.lieu], d = km(l.lat, l.lng); if (zoneCarte ? !dansZoneCarte(l.lat, l.lng) : !dansRayonCk(d, l, l.lat, l.lng)) return;
      const { debut: deb, fin } = horairesCheckin(x), avant = x.heure && deb ? (deb - now) / 60000 : null, dj = String(x.djs || '').split(/,| b2b | & /i)[0].trim();
      const sx = statutSoiree(x, now);
      if (sx.finie) return;
      const fiche = ficheSoireeJour({ ...x, l }), lineup = fiche.djs;
      const st = x.date > auj ? [nomJour(x.date), 'gris'] : x.heure ? sx.st : ['Horaire à confirmer', 'gris'];
      const horaire = x.heure && x.heureFin ? x.heure + ' → ' + x.heureFin :
        x.heure ? 'Heure de fin non communiquée' : x.heureFin ? 'Fin à ' + x.heureFin + ' · Début non communiqué' : 'Horaires non communiqués';
      ligne({ img: radarUrl(x.flyerUrl) || (x.src === 'club' && MON_CLUB && MON_CLUB.logo) || '', gp: { nom: l.nom, adresse: l.ville || '', lat: l.lat, lng: l.lng }, festif: x.type === 'bar' && /^(Karaoké|Blind test|Afterwork|Apéro musical)$/.test(x.genres || '') ? x.genres : '',
        ev: { ...x, l }, annonceAgenda: x.src !== 'catalogue', ville: l.ville || villeProche(l.lat, l.lng), categorie: typeCheckin(x, l), adulte: soireeAdulte(x), fin, lieuId: x.lieu, fiche: 's:' + x.id, djs: lineup, lieuPin: pinLieu({ nom: l.nom, style: x.type }), km: d, t: x.heure && deb || msDe(x.date, '23:59'), heure: x.heure || '--:--', progressionConnue: !!(x.heure && x.heureFin), porte: l.nom, st, k: 'decl', tag: fiche.tag, attr: `data-ck-fiche="s:${x.id}"`, nom: x.nom,
        l1: (x.src === 'club' ? '<span class="ck-officiel">Club officiel</span> ' : '') + (x.date > auj ? nomJour(x.date).toLowerCase() + (x.heure ? ' à ' + x.heure : '') : avant != null && avant > 0 ? 'dans ' + dur(Math.round(avant)) : x.heure ? 'depuis ' + x.heure : ''),
        l2: [[esc(l.nom) + ' · ' + fK(d)], [horaire, 'fil-att'], [lineup.length ? 'line-up annoncé' : 'line-up non communiqué', 'fil-att']], vol: dj });
    });
    // Discothèques ouvertes ce soir (toutes, automatiquement) : vrais horaires Google Maps quand on les a, sinon 23 h 30 - 8 h estimés.
    // Une discothèque qui a déjà une soirée annoncée ce soir n'apparaît pas deux fois ; fermée ce soir d'après Google : pas affichée.
    if (!lignesSeules && !zoneCarte) (window.DISCOTHEQUES || []).forEach(([id, nom, la, lo, ville, site, oh]) => {
      const d = km(la, lo); if (!dansRayonCk(d, null, la, lo)) return;
      if (SUD.soirees.some((ev) => (ev.date === aujCarte || ev.date === veilleCarte) && SUD.lieux[ev.lieu] && distKm([la, lo], [SUD.lieux[ev.lieu].lat, SUD.lieux[ev.lieu].lng]) < 0.15 && soireeCheckinVisible(ev, now, false))) return;
      const cle = { nom, adresse: ville || '', lat: la, lng: lo }, gid = G_IDS[cleLieuG(cle)];
      let choix = null;
      for (const date of [veilleCarte, aujCarte]) {
        const h = horaireOSM(oh, date); if (h === false) continue; // horaires OpenStreetMap (gratuits) ; fermé ce soir : pas affiché
        if (!h) continue; // 03/12/2026 : sans horaires connus (début et fin), pas de Check-in
        const hd = h ? h.debut : '23:30', hf = h ? h.fin : '08:00', deb = msDe(date, hd) + (h && h.lendemain ? 864e5 : 0); let fin = msDe(date, hf) + (h && h.lendemain ? 864e5 : 0); if (fin <= deb) fin += 864e5;
        if (fin > now) { choix = { date, hd, hf, deb, fin, estime: !h }; break; }
      }
      if (!choix) return;
      const avant = (choix.deb - now) / 60000, st = avant > 120 ? ['À l\'heure', 'bleu'] : avant > 15 ? ['Embarquement', 'or'] : avant > 0 ? ['Dernier appel', 'rouge'] : ['Ouvert', 'vert'];
      const plage = choix.hd + ' → ' + choix.hf + (choix.estime ? ' · estimé' : '');
      const off = clubOfficiel(la, lo);
      CK_FICHES['c:' + id] = { officiel: !!off, logo: off ? off.logo : '', titre: nom, sous: off && !choix.estime ? 'Horaires du club : ' + choix.hd + ' → ' + choix.hf : choix.estime ? 'Horaires estimés : 23 h 30 → 8 h' : 'Horaires OpenStreetMap : ' + choix.hd + ' → ' + choix.hf, tag: 'Discothèque', st, date: choix.date, heure: choix.hd, heureFin: choix.hf, debutMs: choix.deb, finMs: choix.fin, debutEstime: choix.estime, finEstimee: choix.estime,
        quand: avant > 0 ? 'ouvre dans ' + dur(Math.round(avant)) : 'ouvert jusqu’à ' + choix.hf, lieu: { nom, adresse: ville || '', lat: la, lng: lo, gid }, km: d, djs: [], url: site || '', club: true, source: 'OpenStreetMap (© contributeurs OpenStreetMap)' + '' };
      ligne({ signale: nbBangs('c:' + id) > 0, ville: ville || villeProche(la, lo), ev: { id: 'c:' + id, type: 'club', nom, genres: '', l: { nom, lat: la, lng: lo, ville } }, gp: cle, img: off && off.logo ? off.logo : '', categorie: 'club', fin: choix.fin, fiche: 'c:' + id, djs: [], km: d, t: Math.max(choix.deb, msDe(aujCarte, '00:00')), heure: choix.hd, porte: nom, st, k: 'decl', tag: 'Discothèque', attr: `data-ck-fiche="c:${id}"`, nom,
        l1: (off ? '<span class="ck-officiel">Club officiel</span> ' : '') + (avant > 0 ? 'ouvre dans ' + dur(Math.round(avant)) + ' · ' + plage : 'ouvert jusqu’à ' + choix.hf + (choix.estime ? ' · estimé' : '')), l2: [[(ville || villeProche(la, lo) ? esc(ville || villeProche(la, lo)) + ' · ' : '') + fK(d)]] });
    });
    // Clubs libertins (OpenStreetMap, amenity=swingerclub) : réservés aux plus de 18 ans ; horaires OpenStreetMap, sinon 22 h → 8 h estimés
    if (!lignesSeules && !zoneCarte) (window.CLUBS_LIBERTINS || []).forEach(([id, nom, la, lo, ville, site, oh]) => {
      const d = km(la, lo); if (!dansRayonCk(d, null, la, lo)) return;
      if (SUD.soirees.some((ev) => (ev.date === aujCarte || ev.date === veilleCarte) && SUD.lieux[ev.lieu] && distKm([la, lo], [SUD.lieux[ev.lieu].lat, SUD.lieux[ev.lieu].lng]) < 0.15 && soireeCheckinVisible(ev, now, false))) return;
      let choix = null;
      for (const date of [veilleCarte, aujCarte]) {
        const h = horaireOSM(oh, date); if (h === false) continue;
        if (!h) continue; // sans horaires connus, pas de Check-in
        const hd = h ? h.debut : '22:00', hf = h ? h.fin : '08:00', deb = msDe(date, hd) + (h && h.lendemain ? 864e5 : 0); let fin = msDe(date, hf) + (h && h.lendemain ? 864e5 : 0); if (fin <= deb) fin += 864e5;
        if (fin > now) { choix = { date, hd, hf, deb, fin, estime: !h }; break; }
      }
      if (!choix) return;
      const avant = (choix.deb - now) / 60000, st = avant > 120 ? ['À l\'heure', 'bleu'] : avant > 15 ? ['Embarquement', 'or'] : avant > 0 ? ['Dernier appel', 'rouge'] : ['Ouvert', 'vert'];
      const plage = choix.hd + ' → ' + choix.hf + (choix.estime ? ' · à confirmer' : ''), cle = { nom, adresse: ville || '', lat: la, lng: lo };
      CK_FICHES['l:' + id] = { titre: nom, sous: 'Club libertin · réservé aux plus de 18 ans · ' + (choix.estime ? 'horaires à confirmer auprès du club' : 'horaires OpenStreetMap : ' + choix.hd + ' → ' + choix.hf), tag: 'Club libertin', st, date: choix.date, heure: choix.hd, heureFin: choix.hf, debutMs: choix.deb, finMs: choix.fin, debutEstime: choix.estime, finEstimee: choix.estime,
        quand: avant > 0 ? 'ouvre dans ' + dur(Math.round(avant)) : 'ouvert jusqu’à ' + choix.hf, lieu: { nom, adresse: ville || '', lat: la, lng: lo, gid: G_IDS[cleLieuG(cle)] }, km: d, djs: [], url: site || '', club: true, source: 'OpenStreetMap (© contributeurs OpenStreetMap)' };
      ligne({ ville: ville || villeProche(la, lo), ev: { id: 'l:' + id, type: 'club', libertin: true, nom, genres: '', l: { nom, lat: la, lng: lo, ville, libertin: true } }, gp: cle, categorie: 'libertin', adulte: true, fin: choix.fin, fiche: 'l:' + id, djs: [], km: d, t: Math.max(choix.deb, msDe(aujCarte, '00:00')), heure: choix.hd, porte: nom, st, k: 'decl', tag: 'Club', attr: `data-ck-fiche="l:${id}"`, nom,
        l1: avant > 0 ? 'ouvre dans ' + dur(Math.round(avant)) + ' · ' + plage : 'ouvert jusqu’à ' + choix.hf + (choix.estime ? ' · à confirmer' : ''), l2: [[(ville || villeProche(la, lo) ? esc(ville || villeProche(la, lo)) + ' · ' : '') + fK(d)]] });
    });
    // 11/12/2026 : les soirées signalées par les Bangers (bouton BANGER, « il y a une soirée ici ») reviennent dans le Check-in,
    // jusqu'à 8 h du matin, avec leur compteur 1/3 → validé à 3. Pas de doublon avec une soirée annoncée ou une discothèque déjà listée.
    if (!lignesSeules && !zoneCarte) { let spots = []; try { spots = SPOTS; } catch (e) { /* pas encore chargés */ }
      spots.filter((s) => !s.demo && s.lat != null && jourSortie(s.maj || s.t) === jourSortie(now) && (spotPublic(s) || s.mien || spotProche(s))).forEach((s) => {
        const d = km(s.lat, s.lng); if (!dansRayonCk(d, null, s.lat, s.lng)) return;
        // Règle du 11/12/2026 : 3 h sans nouveau bang → la soirée est fermée. Validée (3 Bangers) avec des stories : elle reste « Fermée » jusqu'à 8 h ; sinon elle part.
        const fermee = !spotActif(s); if (fermee && !(spotPublic(s) && storiesPres({ lat: s.lat, lng: s.lng }) > 0)) return;
        if (L.some((o) => (o.signale || o.annonceAgenda) && o.gp && o.gp.lat != null && distKm([s.lat, s.lng], [+o.gp.lat, +o.gp.lng]) < 0.15)) return;
        ficheSpotCarte(s); const nom = s.nom || TYPES_SPOT[s.type] || 'Soirée signalée', ville = villeProche(s.lat, s.lng);
        ligne({ signale: true, sp: s, nbBang: Math.min(99, (s.conf || 0) + 1), ville, ev: { id: 'p:' + s.id, type: s.type, nom, genres: '', l: { nom, lat: s.lat, lng: s.lng, ville } }, gp: { nom, adresse: ville || '', lat: s.lat, lng: s.lng }, categorie: s.type === 'club' ? 'club' : s.type === 'bar' ? 'bar' : 'soiree',
          fiche: 'p:' + s.id, djs: s.dj ? [s.dj] : [], km: d, t: s.t || s.maj, heure: hm(s.t || s.maj), progressionConnue: false, porte: nom, st: fermee ? ['Fermée', 'gris'] : ['Signalé', 'violet'], k: fermee ? 'spot-ferme' : 'spot', tag: 'Signalée par un Banger', attr: `data-ck-fiche="p:${s.id}"`, nom,
          l1: fermee ? 'soirée fermée · stories visibles jusqu’à 8 h' : 'signalée ' + ilYa(s.t || s.maj) + (s.dj ? (AUTH.session() ? ' · ' + esc(s.dj) + ' aux platines' : ' · 🔒 DJ identifié') : ''), l2: [[(ville ? esc(ville) + ' · ' : '') + fK(d)]] });
        });
    }
    // D'abord ce qui est en live en ce moment (DJ en cours, dernier appel, spots signalés), puis le reste ; dans chaque groupe, du plus proche au plus loin
    const enLive = (o) => o.k === 'spot' || o.k === 'live' || o.st[1] === 'vert';
    // Ordre : ce qui est en live d'abord, et parmi eux celui qui se termine le plus tôt ; puis les départs à venir, par heure de fin estimée (début + 5 h si on ne la connaît pas)
    const finDe = (o) => o.fin || (o.t || 0) + 5 * 3600000;
    // Ordre de commencement : ce qui commence (ou a commencé) le plus tôt en premier ; à heure égale, le plus proche
    L.sort((a, b) => (a.t || 0) - (b.t || 0) || a.km - b.km);
    const vis = (nom) => nom ? visFil(nom) : '';
    const rangee = (o) => { const nbSoiree = o.nbBang != null ? o.nbBang : o.fiche ? nbBangs(o.fiche) : 0;
      // Badge Bangers : sur une soirée annoncée en cours, ou dès qu'un Banger a bangué ici (plus de « 0 Banger » clignotant sur toutes les discothèques)
      // 09/12/2026 : le compteur BANGERS sur toutes les lignes du Check-in (soirées, discothèques, clubs), même à 0/3
      const montrerBang = !!o.fiche;
      // 18/12/2026 : tant que la soirée n'a pas commencé, le compteur « à confirmer » ne clignote pas
      const pasCommencee = Number.isFinite(o.t) && o.t > Date.now();
      const statutBang = montrerBang ? `<span class="bz-ck-bang ${nbSoiree < SEUIL_BANGERS ? 'bz-ck-bang-attente' + (pasCommencee ? ' bz-ck-bang-avant' : '') : 'bz-ck-bang-valide'}">${nbSoiree < SEUIL_BANGERS ? `${nbSoiree}/${SEUIL_BANGERS} BANGERS · À CONFIRMER` : `${nbSoiree} BANGERS · VALIDÉ`}</span>` : '';
      // Banger stories validées dans ce lieu (dernières 24 h) : un badge à toucher, qui ouvre l'encart des stories
      // 18/12/2026 : sans compte, on voit les soirées en direct, mais pas quel DJ joue ni les stories (« Inscris-toi pour… »)
      const invite = !AUTH.session();
      const nbSt = storiesPres(o.gp), statutStory = nbSt ? `<span class="bz-ck-story" role="button" tabindex="0" data-ck-stories="${esc(o.gp.lat + ',' + o.gp.lng)}" data-titre="${esc(o.nom)}" data-fiche="${esc(o.fiche || '')}" aria-label="Voir les ${nbSt} Banger stories de ${esc(o.nom)}"><i aria-hidden="true">▶</i>${nbSt} BANGER STOR${nbSt > 1 ? 'IES' : 'Y'} · VALIDÉE${nbSt > 1 ? 'S' : ''}</span>` : '';
      const statutStoryV = invite && nbSt ? `<span class="bz-ck-story ck-verrou-story" role="button" tabindex="0" data-ck-inscription="stories" aria-label="Inscris-toi pour voir les ${nbSt} Banger stories"><i aria-hidden="true">🔒</i>${nbSt} BANGER STOR${nbSt > 1 ? 'IES' : 'Y'}</span>` : statutStory;
      // Check-in : plus de pin animé à gauche (bandeau plus fin) ; on le garde dans le bandeau défilant de l'accueil
      const v = !lignesSeules ? '' : o.lieuPin ? `<span class="fil-vis fil-dj fil-pinbox"><img class="fil-pin fil-lieu" src="${o.lieuPin}" alt="">${casqueConf(nbSoiree || BANG_LIEU[o.lieuId] || 0)}</span>` : o.k === 'spot' ? (o.sp ? visSpotC(o.sp) : '') : o.vol ? visFil(o.vol, o.conf || 0, o.act || '') : '';
      // Tout ce qui est en live tourne : le DJ qui joue (son rond), le spot signalé (son épingle)
      const tourne = o.k === 'spot' || o.k === 'live' || o.st[1] === 'vert';
      // Tout le bandeau devient une barre de progression : du début du set (0 %) jusqu'à la fin (100 %)
      const deb0 = o.t || 0, fin0 = finDe(o), prog = o.progressionConnue !== false && deb0 && now >= deb0 ? Math.min(100, Math.round((now - deb0) / Math.max(1, fin0 - deb0) * 100)) : 0;
      const ferme = prog && prog < 100 && fin0 - now <= 30 * 60000; // dernière demi-heure : « En cours de fermeture »
      const puces = invite ? (!lignesSeules && o.djs && o.djs.length ? `<button type="button" class="ck-verrou" data-ck-inscription="dj"><span aria-hidden="true">🔒</span>Inscris-toi pour voir quel DJ joue</button>` : '') : !lignesSeules && o.djs && o.djs.length ? `<div class="ck-lineup"><small>Line-up</small>${o.djs.slice(0, 8).map((n) => `<button type="button" class="ck-dj ck-dj-carte" data-dj-pro="${esc(n)}"><span class="ck-dj-av">${avatarDj(n)}</span><b>${esc(n)}</b></button>`).join('')}${o.djs.length > 8 ? `<span class="ck-dj plus">+${o.djs.length - 8}</span>` : ''}</div>` : '';
      return `<div ${o.fiche ? `data-ck-fiche="${o.fiche}" ` : ''}class="ck-ligne ck-${o.st[1]}${tourne ? ' ck-tourne' : ''}${prog ? ' ck-prog' : ''}${prog >= 100 ? ' ck-fini' : ''}${ferme ? ' ck-ferme' : ''}${o.photo ? ' a-photo' : ''}" style="--prog:${prog}%;--ph:${Math.round(42 - prog * 0.42)}">${prog ? `<i class="ck-barre" aria-hidden="true"></i><span class="ck-pct" title="Avancement du set">${prog >= 100 ? 'Terminé' : ferme ? 'En cours de fermeture' : prog + ' %'}</span>` : ''}${o.photo ? `<img class="fil-photo" src="${o.photo}" alt="Photo de la soirée">` : ''}
        <div class="ck-bande"><span class="ck-h">${flap(o.heure, 5)}</span><span class="ck-porte"><small>Porte</small>${esc(o.porte)}</span><span class="ck-st ck-st-${o.st[1]}"><i></i>${esc(o.st[0])}</span></div>
        <button class="fil-item k-${o.k}${v ? ' a-vis' : ''}" ${o.attr}>${v}<span class="fil-l1">${o.pub ? logoLive() : ''}<em class="fil-tag ${o.k}">${o.tag}</em>${o.festif ? `<span class="ck-festif">${esc(o.festif)}</span>` : ''}${o.adulte ? '<span class="bz-ck-18" aria-label="Club libertin, réservé aux plus de 18 ans" style="display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:7px;background:#b91c1c;color:#fff;font-weight:800;font-size:12px;line-height:1.2;white-space:nowrap;box-shadow:0 1px 5px #0005">CLUB LIBERTIN · 18+</span>' : ''}<b>${esc(o.nom)}</b>${!lignesSeules && o.ville ? `<span class="ck-ville"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>${esc(String(o.ville).replace(/ arrondissement$/i, ""))}</span>` : ''}${statutBang}${statutStoryV}${o.l1 ? `<span class="fil-t">${o.l1}</span>` : ''}</span><span class="fil-l2">${o.l2.filter((x) => x && x[0]).map((x) => `<span${x[1] ? ` class="${x[1]}"` : ''}>${x[0]}</span>`).join('')}</span>${!lignesSeules && (o.img || o.gp) ? `<span class="ck-vignette${o.img ? ' ok' : ' ck-gp'}" data-gp="${esc(JSON.stringify(o.gp || {}))}" aria-hidden="true">${o.img ? `<img src="${esc(o.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="const z=this.parentNode;this.remove();z.classList.remove('ok');z.classList.add('ck-gp');window.__photosCheckin&&window.__photosCheckin()">` : ''}</span>` : ''}</button>${puces}</div>`; };
    const i = CK_CRANS.indexOf(r);
    if (lignesSeules) return (zoneCarte ? L : lignesAgendaCheckin(L, jours)).map(rangee);
    const filtrees = L.filter(o => passeFamilles(o.ev, 'ck'));
    const visibles = zoneCarte ? filtrees : lignesAgendaCheckin(filtrees, jours);
    if (!zoneCarte) {
      // Les repères et le compteur de la Carte gardent leur périmètre existant.
      const todayRows = filtrees.filter(o => o.progressionConnue !== false && o.ev?.src !== 'dj'
        && (jourSortie(o.t || now) <= aujCarte || (o.t && o.t <= now)));
      state.ckTodayRows = todayRows.flatMap(row => {
        const loc = row.gp;
        if (!loc || loc.lat == null || loc.lng == null || String(loc.lat).trim() === '' || String(loc.lng).trim() === '') return [];
        const lat = Number(loc.lat), lng = Number(loc.lng);
        return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
          ? [{ ...row, point: [lat, lng] }] : [];
      });
      state.ckTodayCount = state.ckTodayRows.length;
      state.ckTotalCount = visibles.length;
      const counter = document.getElementById('nav-checkin-count');
      if (counter) { counter.textContent = state.ckTotalCount; counter.closest('button').setAttribute('aria-label', 'Check-in : ' + state.ckTotalCount + ' départs aujourd’hui, demain et après-demain' + (france ? ' dans toute la France' : ' à ' + r + ' km')); }
      majCompteurCarte();
    }
    if (compteursSeuls) return;
    const joursOuverts = new Set([...box.querySelectorAll('details[data-ck-jour][open]')].map(jour => jour.dataset.ckJour));
    const resumeActif = document.activeElement?.closest('summary')?.parentElement?.dataset.ckJour;
    const barreFiltres = touchesFamilles('ck');
    const ckSel = selectionMusicale.ck, nbFiltres = ckSel.familles.size + (ckSel.club ? 1 : 0), filtresOuverts = !!state.ckFiltresOuverts;
    box.innerHTML = `<div class="ck-entete"><div class="ck-tete"><div><h2>Check-in</h2></div><span class="ck-horloge">${flap(hm(now), 5)}</span></div>
      <div class="ck-ligne-outils"><small class="ck-sous">📍 <span id="ck-adresse">${esc(adresseGps(c[0], c[1]) || villeProche(c[0], c[1]) || 'Ta position')}</span> · ${ckRayonTxt(r)} · ${visibles.length} départ${visibles.length === 1 ? '' : 's'} <button type="button" class="ck-relocaliser" data-ck-gps="1" aria-label="Actualiser ma position">↻</button></small>
        <span class="ck-outils"><button type="button" class="ck-btn-filtres${nbFiltres ? ' actif' : ''}" data-ck-panneau="filtres" aria-controls="ck-pan-filtres" aria-expanded="${filtresOuverts}">Filtres${nbFiltres ? ' · ' + nbFiltres : ''}</button></span></div>
      <div class="ck-panneau" id="ck-pan-filtres"${filtresOuverts ? '' : ' hidden'}><div class="ck-rayon"><div class="ckr-tete"><span>Distance</span><b id="ckr-val">${ckRayonTxt(r)}</b></div>
        <input type="range" id="fader-ck" min="0" max="${CK_CRANS.length - 1}" step="1" value="${Math.max(0, i)}" style="--pct:${Math.max(0, i) / (CK_CRANS.length - 1) * 100}%" aria-label="Distance autour de toi : ${ckRayonTxt(r)}">
        <div class="ckr-bornes"><span>5 km · au plus près</span><span>Toute la France</span></div></div>${barreFiltres}</div></div>
      ${AUTH.session() ? '' : `<button type="button" class="ck-invite" data-ck-inscription="bandeau"><span class="ck-invite-ico" aria-hidden="true">🔒</span><span><b>Inscris-toi pour voir quel DJ joue</b><small>et les stories des Bangers en direct. Gratuit, en un toucher avec Google ou ton e-mail.</small></span></button>`}
      <div class="ck-legende"><span class="ck-st ck-st-or"><i></i>Embarquement</span><span>moins de 2 h</span><span class="ck-st ck-st-rouge"><i></i>Dernier appel</span><span>moins de 15 min</span></div>
      ${jours.map((date) => {
        const lignes = visibles.filter(o => jourLigneCheckin(o, auj, now) === date);
        const compteur = `${lignes.length} départ${lignes.length === 1 ? '' : 's'}`;
        const dateLongue = new Date(date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
        const infos = `<span class="cjb-info"><b>${dateLongue}</b><small>${compteur}</small></span>`;
        const liste = lignes.length ? `<div class="ck-liste">${lignes.map(rangee).join('')}</div>` : `<p class="empty">Aucune soirée répertoriée ${france ? 'en France' : `à moins de ${r} km`} pour cette journée.</p>`;
        if (date === auj) return `<section class="ck-jour ${clJour(date)}"><h3 class="ck-jour-bandeau"><span class="cjb-nom">${titreJour(date)}</span>${infos}</h3>${liste}</section>`;
        return `<details class="ck-jour ${clJour(date)}" data-ck-jour="${date}"${joursOuverts.has(date) ? ' open' : ''}>
          <summary class="ck-jour-bandeau"><span class="cjb-apercu"><span class="cjb-nom">${titreJour(date)}</span><span class="cjb-resume">${resumeDepartsCheckin(lignes)}</span></span>${infos}<span class="cjb-chevron" aria-hidden="true"></span></summary>
          ${liste}
        </details>`;
      }).join('')}<p class="aide">Mise à jour automatique. Les horaires manquants sont signalés. Sans heure de fin publiée, la soirée reste affichée jusqu’à 8 h du matin.</p>`;
    if (resumeActif) box.querySelector(`details[data-ck-jour="${resumeActif}"] > summary`)?.focus({ preventScroll: true });
    setTimeout(() => window.__photosCheckin && window.__photosCheckin(), 0);
  }
  document.addEventListener('toggle', (e) => {
    if (e.target.matches('details[data-ck-jour][open]')) window.__photosCheckin?.();
  }, true);
  document.addEventListener('click', (e) => { if (e.target.closest('[data-ck-gps]')) localiser(true); });
  // Adresse de la position GPS (OpenStreetMap, gratuit), affichée en haut du Check-in
  const ADR_GPS = {};
  function adresseGps(lat, lng) {
    const k = lat.toFixed(3) + ',' + lng.toFixed(3);
    if (k in ADR_GPS) return ADR_GPS[k];
    ADR_GPS[k] = '';
    fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&accept-language=fr&lat=' + lat + '&lon=' + lng).then((r) => r.ok ? r.json() : null).then((j) => {
      const a = j && j.address; if (!a) return;
      const rue = [a.house_number, a.road || a.pedestrian || a.square].filter(Boolean).join(' ');
      ADR_GPS[k] = [rue, a.village || a.town || a.city || a.municipality].filter(Boolean).join(', ');
      const el = document.getElementById('ck-adresse'); if (el && ADR_GPS[k]) el.textContent = ADR_GPS[k];
    }).catch(() => {});
    return '';
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#ck-hyeres')) return;
    state.villeChoisie = true;
    state.villeRecherche = [43.1205, 6.1286];
    state.zoneGeo = { ...zoneDe([43.1205, 6.1286], false, 'Hyères'), nom: 'Hyères' };
    state.ckRayon = 20;
    renderCheckin();
  });
  document.addEventListener('click', (e) => {
    const bouton = e.target.closest('[data-ck-panneau="filtres"]');
    if (!bouton) return;
    state.ckFiltresOuverts = !state.ckFiltresOuverts;
    bouton.setAttribute('aria-expanded', String(state.ckFiltresOuverts));
    $('#ck-pan-filtres').hidden = !state.ckFiltresOuverts;
  });
  const reglerCk = (j) => { reglerRayonCheckin(CK_CRANS[Math.max(0, Math.min(CK_CRANS.length - 1, j))]); renderCheckin(); };
  document.addEventListener('change', (e) => { if (e.target.id === 'fader-ck') reglerCk(+e.target.value); });
  document.addEventListener('input', (e) => { if (e.target.id === 'fader-ck') { const j = +e.target.value; reglerRayonCheckin(CK_CRANS[j]); renderCheckin(true); e.target.style.setProperty('--pct', j / (CK_CRANS.length - 1) * 100 + '%'); document.querySelectorAll('[data-ck-rayon]').forEach((s, k) => s.classList.toggle('on', k === j)); const v = document.getElementById('ckr-val'); if (v) v.textContent = ckRayonTxt(CK_CRANS[j]); } });
  document.addEventListener('click', (e) => { const g = e.target.closest('[data-ck-rayon]'); if (g) reglerCk(+g.dataset.ckRayon); });

  // Photos des saisons fournies le 02/12/2026 (Miami ajoutée ensuite)
  const FOND_DEST = { ibiza: 'ibiza-saison.webp', mykonos: 'mykonos-saison.webp', tulum: 'tulum-saison.webp', miami: 'miami-saison.webp', dubai: 'dubai-saison.webp', phuket: 'phuket-saison.webp', 'santa-catarina': 'santa-catarina-saison.webp' };

  function renderDestLive() {
    const d = DEST[state.dest], m = MOIS_NOW, n = d.mois[m];
    if (!d.local) actualiserRadarSaison(d.id);
    if (d.local) {
      const coin = Object.values(LIEUX_DEST).filter((l) => l.dest === 'local').map((l) => ({ l, km: distKm(DEST.local.centre, [l.lat, l.lng]) })).filter((x) => x.km <= 60).sort((x, y) => x.km - y.km);
      const xs = blocDecls() + blocSpots() + (coin.length ? `<div class="section-title">Clubs du coin <small>${coin.length} · DJ à confirmer</small></div>` + rangCartes(coin.map(({ l, km }) =>
        vCarte({ attr: `data-lieu="${l.id}"`, c: '#3D8BFF', img: imgLieu(l), badge: (km < 1 ? '< 1' : Math.round(km)) + ' km', type: esc((l.style || 'Club').split(/[,·:]/)[0].trim()), nom: esc(l.nom), lieu: esc(l.zone.split('·')[0].trim()), bas: [l.saison ? 'Ouvert ' + esc(l.saison) : 'DJ à confirmer'] }))) : '');
      $('#live-list').innerHTML = `<div class="dest-tete"><div><small class="heure-loc">${esc(state.zoneGeo.nom)}${state.zoneGeo.approx ? ' · position de démo' : ''}</small><small>Les DJ qui mixent près de toi, déclarés par eux-mêmes et confirmés par les Bangers</small></div></div>`
        + (xs || '<div class="empty">Aucun DJ déclaré autour de toi pour l\'instant.</div>')
        + `<p class="demo-note">Partout hors des grandes destinations (Toulon, Marseille, Lyon…), l'appli montre les DJ qui se déclarent avec un profil DJ et les spots signalés par les Bangers. Démo : la carte est centrée sur Toulon si ta position n'est pas disponible.</p>`;
      return;
    }

    let h = `${FOND_DEST[d.id] ? `<div class="dest-banniere" style="background-image:url('${FOND_DEST[d.id]}');background-position:center"></div>` : ''}<div class="dest-tete"><div><h2>${esc(d.nom)}</h2><small>${esc(d.pays)} · ${T('saison')} : ${esc(d.saison)}</small>${d.zones ? `<small>${d.zones.map(esc).join(' · ')}</small>` : ''}</div>${pastilleMois(n)}</div>
      ${filDest()}
      <p class="conseil"><b>${Maj(moisNom(m))}</b> : ${esc(d.notes[m] || (n < 0 ? 'hors saison.' : labelMois(n) + '.'))}${n < 0 ? ` ${T('reprise', { m: '<b>' + reprise(d, m) + '</b>' })}.` : ''}</p>`;
    h += blocLogosIbiza();
    // Les agendas sont réservés aux fiches des établissements.
    h += blocDecls() + blocSpots();
    const coulNiv = (k) => k < 0 ? '#5A6378' : ['#3FBF7F', '#F59E2E', '#E5484D', '#8A5CFF'][k];
    if (evenementsAVenir(d, m).length) h += `<div class="section-title">${T('temps_forts')}</div>` + rangCartes(evenementsAVenir(d, m).map((e) => vCarte({ tag: e.url ? 'a' : 'div', attr: e.url ? `href="${e.url}" target="_blank" rel="noopener"` : '', img: (photoVille(d.nom, '') || FOND_DEST[d.id] || '').split('?')[0],
      c: coulNiv(d.mois[e.mois]), badge: d.mois[e.mois] < 0 ? T('hors') : NIVEAUX[d.mois[e.mois]].court, type: esc(e.quand), nom: esc(e.nom), bas: [dansMois(e.mois, m), e.url ? 'Billets →' : ''] })));
    const grp = (titre, liste) => liste.length ? `<div class="section-title">${titre} <small>${liste.length}</small></div>` + rangCartes(liste.map((l) =>
      vCarte({ attr: `data-lieu="${l.id}"`, c: COUL_TYPE_LIEU[l.type] || '#FF8A3D', img: imgLieu(l), badge: n < 0 ? T('hors') : NIVEAUX[n].court, type: l.type === 'plage' ? 'Beach club' : 'Club', nom: esc(l.nom), lieu: esc(l.zone), bas: [T('lineup_bientot')] }))) : '';
    const ls = Object.values(LIEUX_DEST).filter((l) => l.dest === d.id);
    h += grp(T('clubs'), ls.filter((l) => l.type === 'club')) + grp(T('plages'), ls.filter((l) => l.type === 'plage'));
    if (d.billetterie.length) h += `<div class="section-title">${T('billets')}</div>${listeBillets(d)}`;
    $('#live-list').innerHTML = h;
  }

  function renderGalerieDest() {
    const d = DEST[state.dest], n = d.mois[MOIS_NOW];
    const ls = Object.values(LIEUX_DEST).filter((l) => l.dest === d.id);
    const grp = (titre, liste) => liste.length ? `<div class="section-title">${titre} <small>${liste.length}</small></div><div class="galerie">` + liste.map((l) =>
      `<button class="g-lieu" data-lieu="${l.id}">${photo(l, 'g-img')}<span class="g-info"><b>${esc(l.nom)}</b><small>${esc(l.zone)}</small>${pastilleMois(n, true)}</span></button>`).join('') + '</div>' : '';
    $('#galerie-lieux').innerHTML = grp(T('clubs'), ls.filter((l) => l.type === 'club')) + grp(T('plages'), ls.filter((l) => l.type === 'plage')) +
      `<p class="demo-note">Photos : sites des lieux, Discotech, Techno Airlines, Platinumlist, pour la démo. Pour l'appli publique, il faudra les photos des lieux partenaires, avec leur accord. Pour remplacer une photo, dépose la tienne dans le dossier photos/ (nom du fichier = identifiant du lieu, ex. ${ls[0] ? ls[0].id : 'lieu'}.jpg).</p>`;
  }

  function marqueursDest() {
    const d = DEST[state.dest], n = d.mois[MOIS_NOW];
    Object.values(LIEUX_DEST).filter((l) => l.dest === d.id).forEach((l) => {
      const m = L.marker([l.lat, l.lng], { icon: iconeLieu(l, false, n < 0) }); m.__lieu = l.id;
      m.bindPopup(d.local
        ? entreeBulle({ k: 'club', lieu: esc(l.zone), etat: 'Club', tete: '<span class="pb-ico club">♪</span>', t: l.nom, heure: esc((l.style || 'Club').split(/[,·:]/)[0].trim()), bang: '<span>Pas encore de DJ annoncé · <b>bangue</b> si ça joue</span>', actions: `<div class="pb-actions"><button class="pb-btn plein" data-lieu="${l.id}">${T('voir_lieu')}</button></div>` })
        : `${photo(l, 'pop-photo')}<div class="pop-venue">${esc(l.nom)}</div><div class="pop-slot">${l.type === 'plage' ? T('plage') : T('club')} · ${esc(l.zone)}</div>
        <div class="pop-slot" style="margin-top:4px">${moisNom(MOIS_NOW)} : ${labelMois(n)}</div><button class="pop-btn" data-lieu="${l.id}">${T('voir_lieu')}</button>`);
      if (d.local) { m.options.className = ''; }
      m.addTo(layer);
    });
  }

  function renderSheetDest(l) {
    const d = DEST[l.dest], m = MOIS_NOW, n = d.mois[m];
    if (d.local) {
      $('#sheet-status').innerHTML = '<span class="badge b-est">DJ à confirmer</span>';
      const lieuQ = l.nom + ' ' + l.zone.split(' · ')[0];
      $('#sheet-body').innerHTML = `<div class="hero">${photo(l, 'hero-img')}${creditLieu(l)}</div><h2>${esc(l.nom)}</h2>
        <div class="meta">Club · ${esc(l.zone)}${l.dep ? ' · ' + l.dep : ''}</div>
        <div class="event"><div class="event-title">${esc(l.style || 'Club')}</div><div class="event-sub">${l.saison ? 'Ouvert ' + esc(l.saison) + '. ' : ''}Les DJ de ce club ne sont pas encore annoncés dans Banzic.</div></div>
        <p class="conseil">Tu sais qui mixe ici ? Les DJ et le club pourront annoncer leurs dates eux-mêmes avec un profil DJ. En attendant, regarde les réseaux du club avant d'y aller.</p>
        ${l.approx ? '<p class="demo-note">Position sur la carte approximative. Horaires et ouverture à vérifier.</p>' : ''}`;
      $('#sheet-actions').innerHTML = `
        <a class="btn-ghost" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lieuQ)}" target="_blank" rel="noopener">Itinéraire</a>
        <a class="btn-main" href="https://www.google.com/search?q=${encodeURIComponent(lieuQ + ' soirée')}" target="_blank" rel="noopener">Voir ses soirées</a>`;
      return;
    }
    $('#sheet-status').innerHTML = pastilleMois(n, true);
    let h = `<div class="hero">${photo(l, 'hero-img')}${creditLieu(l)}</div><h2>${esc(l.nom)}</h2>
      <div class="meta">${l.type === 'plage' ? 'Beach club' : 'Club'} · ${esc(l.zone)} · ${esc(d.nom)}</div>
      <div class="event"><div class="event-title">Line-up pas encore suivi ici</div><div class="event-sub">${esc(d.nom)} arrive dans l'appli : saison ${esc(d.saison)}.</div></div>
      <p class="conseil"><b>${Maj(moisNom(m))}</b> : ${esc(d.notes[m] || labelMois(n) + '.')}${n < 0 ? ` ${T('reprise', { m: '<b>' + reprise(d, m) + '</b>' })}.` : ''}</p>
      <div class="section-title">${T('tendance_mois')}</div>${barreAnnee(d)}
      <div class="section-title">${T('billets')}</div>${listeBillets(d)}`;
    $('#sheet-body').innerHTML = h;
    const b = d.billetterie.find((x) => x.url);
    $('#sheet-actions').innerHTML = `
      <a class="btn-ghost" href="https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}" target="_blank" rel="noopener">Itinéraire</a>
      <a class="btn-main" href="${b ? b.url : 'https://www.google.com/search?q=' + encodeURIComponent(l.nom + ' ' + d.nom + ' tickets')}" target="_blank" rel="noopener">${n < 0 ? 'Voir les billets' : 'Prendre mon billet'}</a>`;
  }

  // Agenda « Toute l'année » : où il y a du monde chaque mois, donc où vendre des billets
  function renderAnnee() {
    const d = DEST[state.dest], m = state.anMois, n = d.mois[m];
    if (d.local) { renderAgendaSud(); return; }
    let h = toggleAnnee() + `<div class="section-title">${T('tendance_mois')} <small>${esc(d.nom)}</small></div>
      <div class="legende">${NIVEAUX.map((x) => `<span><i class="niv-dot niv-${x.code}"></i>${x.label}</span>`).join('')}<span><i class="niv-dot niv-hors"></i>${T('hors')}</span></div>
      <div class="barre-annee grande" role="group" aria-label="${esc(d.nom)}">${d.mois.map((v, k) =>
        `<button class="ba ${v < 0 ? 'niv-hors' : 'niv-' + NIVEAUX[v].code} ${k === MOIS_NOW ? 'now' : ''} ${k === m ? 'sel' : ''}" data-an="${d.id}|${k}" aria-pressed="${k === m}" aria-label="${moisNom(k)} : ${labelMois(v)}"><i>${ABR_MOIS[k]}</i></button>`).join('')}</div>`;
    const evs = d.evenements.filter((e) => e.mois === m);
    h += `<div class="jour">
      <div class="jour-top"><div><div class="jour-titre">${esc(d.nom)} · ${moisNom(m)}</div><div class="jour-ev">${T('saison')} : ${esc(d.saison)}</div></div>${pastilleMois(n)}</div>
      <p class="conseil">${d.notes[m] ? esc(d.notes[m]) + ' ' : ''}${CONSEIL_VENTE[n]}${n < 0 ? ' ' + T('reprise', { m: '<b>' + reprise(d, m) + '</b>' }) + '.' : ''}</p>
      ${evs.length ? evs.map((e) => `<div class="mini"><span><span class="venue">${esc(e.nom)}</span><br><small>${esc(e.quand)}</small></span>${e.url ? `<a class="badge b-soon" href="${e.url}" target="_blank" rel="noopener">${T('billets')}</a>` : ''}</div>`).join('') : ''}
    </div>`;
    const avenir = evenementsAVenir(d, MOIS_NOW);
    h += `<div class="section-title">${T('temps_forts')}</div>` + (avenir.length ? '' : '<p class="aide" style="margin:4px 0 12px">Les temps forts arrivent bientôt.</p>') + avenir.map((e) => `<button class="mini" data-an="${d.id}|${e.mois}">
      <span><span class="venue">${esc(e.nom)}</span><br><small>${esc(e.quand)} · ${dansMois(e.mois, MOIS_NOW)}</small></span>${pastilleMois(d.mois[e.mois], true)}</button>`).join('');
    h += `<div class="section-title">${T('billets')}</div>${listeBillets(d)}`;
    h += `<p class="demo-note">Popularité estimée : une tendance du nombre de gens attendus, tirée de sources publiques (offices de tourisme, guides, presse, calendriers des festivals), pas une mesure. Elle sera affinée avec les données de l'appli.</p>`;
    $('#screen-agenda').innerHTML = h;
  }
  // ---------- Agenda « Autour de moi » : soirées relevées dans le Var, les Alpes-Maritimes et les Bouches-du-Rhône
  const SUD = window.AGENDA_SUD || { lieux: {}, sources: {}, soirees: [] };
  const RADAR = { departments: {}, coverage: {} };
  const zonesRadar = window.BANZIC_RADAR_ZONES, zonesIntegrees = new Set(), lieuxRadarIntegres = new Set();
  let soireesAvantSupabase = new Map(), soireesAvantRadar = new WeakMap(), soireesDistantes = [], radarLocal;
  let fileRadar = Promise.resolve();
  function chargerRadar(critere) {
    const prochaine = fileRadar.then(() => chargerRadarLot(critere));
    fileRadar = prochaine.catch(() => {});
    return prochaine;
  }
  function fusionnerSoirees(annonces) {
    const base = SUD.soirees.flatMap(x => x.src === 'bdd' ? [] : [soireesAvantSupabase.get(x) || x]);
    const locales = annonces.length ? window.BANZIC_AGENDA_MATCH.mergeFeeds(base, annonces, SUD.lieux) : { events: base, originals: [] };
    for (const [fusionnee, originale] of locales.originals) soireesAvantRadar.set(fusionnee, soireesAvantRadar.get(originale) || originale);
    const fusion = window.BANZIC_AGENDA_MATCH.mergeFeeds(locales.events, soireesDistantes, SUD.lieux);
    SUD.soirees = fusion.events;
    soireesAvantSupabase = fusion.originals;
    SUD.soirees.forEach(normaliserSoiree);
    INDEX_DJ = null;
  }
  // Infos écrites seulement dans le texte de la source (« DJ résidents : A, B · ouvert de 17 h à 1 h ») :
  // on les range dans les vrais champs, pour que la fiche, le Check-in et la carte disent la même chose (03/12/2026)
  function normaliserSoiree(x) {
    if (!x || x.__norm) return; x.__norm = true;
    const note = String(x.scheduleNote || '');
    if (!String(x.djs || '').trim()) {
      const m = note.match(/(?:DJ\s+)?r[ée]sidents?(?:\s+du\s+[^:·]+)?\s*:\s*([^·]+)/i);
      if (m) x.djs = m[1].trim();
    }
    const hh = (h, mn) => String(Math.min(23, +h)).padStart(2, '0') + ':' + String(mn || '00').padStart(2, '0');
    const o = note.match(/ouvert\s+de\s+(\d{1,2})\s*h\s*(\d{2})?\s*à\s*(\d{1,2})\s*h\s*(\d{2})?/i);
    if (o) { if (!x.heure) x.heure = hh(o[1], o[2]); if (!x.heureFin) x.heureFin = hh(o[3], o[4]); }
  }
  async function chargerRadarLot(critere) {
    if (location.protocol === 'file:') {
      if (radarLocal) { await radarLocal; return false; }
      radarLocal = chargerRessource(fichierRadarLocal).catch(error => { radarLocal = null; throw error; });
      await radarLocal;
      const data = window.AGENDA_RADAR;
      Object.assign(RADAR, data);
      Object.assign(SUD.lieux, data.lieux);
      Object.assign(SUD.sources, data.sources);
      fusionnerSoirees(data.soirees);
      return true;
    }
    const data = await zonesRadar.index();
    const premiere = !RADAR.maj, versionChangee = !premiere && data.maj !== RADAR.maj;
    const selection = zonesRadar.select(data.index, critere);
    // Les identifiants de lieu sont attribués par le build : ne jamais mélanger deux générations de zones.
    const ids = new Set(selection.map(z => z.id));
    const zones = versionChangee ? data.index.filter(z => ids.has(z.id) || zonesIntegrees.has(z.id))
      : selection.filter(z => !zonesIntegrees.has(z.id));
    const resultats = await zonesRadar.load(zones);
    if (versionChangee && resultats.some(result => !result.data)) return false; // l’ancienne version reste cohérente, nouvelle tentative au prochain passage
    if (versionChangee) {
      SUD.soirees = SUD.soirees.flatMap(x => {
        if (x.src === 'bdd') return [];
        const sansDistant = soireesAvantSupabase.get(x) || x;
        const original = soireesAvantRadar.get(sansDistant) || sansDistant;
        return lieuxRadarIntegres.has(original.lieu) ? [] : [original];
      });
      for (const id of lieuxRadarIntegres) delete SUD.lieux[id];
      lieuxRadarIntegres.clear();
      zonesIntegrees.clear();
      soireesAvantRadar = new WeakMap();
      soireesAvantSupabase = new Map();
    }
    if (premiere || versionChangee) {
      Object.assign(RADAR, data);
      Object.assign(SUD.sources, data.sources);
    }
    const annonces = [];
    let changement = premiere || versionChangee;
    for (const { zone, data: lot } of resultats) {
      if (!lot || zonesIntegrees.has(zone.id)) continue;
      zonesIntegrees.add(zone.id);
      for (const id of Object.keys(lot.lieux)) lieuxRadarIntegres.add(id);
      Object.assign(SUD.lieux, lot.lieux);
      annonces.push(...lot.soirees);
      changement = true;
    }
    if (annonces.length || versionChangee) fusionnerSoirees(annonces);
    if (resultats.some(result => !result.data) && !changement) throw new Error('Zone radar indisponible');
    return changement;
  }
  function actualiserRadar(critere, tab, contextualiser) {
    chargerRadar(critere).then(changement => {
      if (changement && state.tab === tab && (!contextualiser || contextualiser())) {
        if (tab === 'map' && map) renderMap();
        else if (tab === 'agenda') {
          const departements = $('#radar-departement');
          if (!$('#agenda-liste') || $('#agenda-etat-radar')?.dataset.maj !== (RADAR.maj || '') || (departements && departements.options.length === 1)) renderAgenda();
          else listeAgendaSud();
        }
        else if (tab === 'checkin') renderCheckin();
      }
    }).catch(error => console.warn('Radar', error));
  }
  function radarAutour(centre, km, dates) {
    return { bounds: zonesRadar.circle(centre, km), dates };
  }
  function radarPourAgenda() {
    const rayon = RAYONS[state.rayonIdx];
    const critere = state.radarDep ? { country: 'FR', dep: state.radarDep } :
      rayon >= FRANCE_KM ? { country: state.paysAgenda } : radarAutour(centreAgenda(), rayon);
    actualiserRadar(critere, 'agenda');
  }
  function radarPourCarte() {
    if (!map || state.tab !== 'map') return;
    const b = map.getBounds(), now = Date.now();
    actualiserRadar({ bounds: { minLat: b.getSouth(), maxLat: b.getNorth(), minLng: b.getWest(), maxLng: b.getEast() },
      dates: [iso(new Date(now)), iso(new Date(now - 86400000))] }, 'map');
  }
  let rechercheRadar;
  function radarParRecherche(texte, ids, dateExacte) {
    const date = iso(new Date());
    const critere = row => ids ? ids.has(String(row[1])) && (!dateExacte || row[2] === dateExacte) : row[2] >= date && sansAccent(row[3]).includes(texte);
    const trouver = location.protocol === 'file:' ? Promise.resolve([]) : zonesRadar.search().then(index => [...new Set(index.filter(critere).map(row => row[0]))]);
    return trouver.then(zones => chargerRadar({ ids: zones }));
  }
  appliquerMonClub(); // la fiche du club revendiqué (horaires, soirées) passe par-dessus les données publiques
  const radarUrl = (value) => { try { if (/^img\/(clubs|flyers|review-flyers)\/[\w.-]+$/.test(String(value || ''))) return value; const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch (e) { return ''; } };
  function centreGeographique() {
    if (state.villeChoisie && state.villeRecherche) return state.villeRecherche;
    return state.maPos ? [state.maPos.lat, state.maPos.lng] : DEST.local.centre;
  }
  function dansZoneCarte(lat, lng) {
    if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    const bounds = map.getBounds();
    // Garde les repères visibles lorsque la carte passe le méridien ±180°.
    const longitude = lng + 360 * Math.round((bounds.getCenter().lng - lng) / 360);
    return bounds.contains([lat, longitude]);
  }
  function soireesCarteJour() {
    const auj = iso(new Date());
    return SUD.soirees.filter((x) => SUD.lieux[x.lieu] && (x.date === auj || (x.date < auj && soireeEnCoursCarte(x))))
      .map((x) => ({ ...x, l: SUD.lieux[x.lieu] }))
      .filter((x) => dansZoneCarte(x.l.lat, x.l.lng));
  }
  // Discothèques de France (OpenStreetMap, © les contributeurs OpenStreetMap, licence ODbL) : toujours sur la carte, en bleu néon.
  // Toucher un club : la bulle avec sa photo Google, puis sa fiche. Le club pourra revendiquer sa fiche pour annoncer ses soirées.
  const DISCOS = (window.DISCOTHEQUES || []).map(([id, nom, lat, lng, ville, site, oh]) => ({ id, nom, lat, lng, ville, site, oh }));
  // Prochaine ouverture d'une discothèque : horaires OpenStreetMap, sinon 23 h 30 → 8 h estimés les nuits de sortie (même règle que le Check-in)
  function ouvertureDisco(oh, now = Date.now()) {
    const base = new Date(now - HEURE_NOUVEAU_JOUR * 3600000); base.setHours(0, 0, 0, 0);
    for (let n = -1; n <= 7; n++) { const d = new Date(base); d.setDate(d.getDate() + n); const date = iso(d);
      const h = horaireOSM(oh, date); if (h === false) continue; if (!h && !nuitDeSortie(date)) continue;
      const hd = h ? h.debut : '23:30', hf = h ? h.fin : '08:00', at = (hh) => { const [H, M] = hh.split(':').map(Number); const x = new Date(date + 'T00:00:00'); x.setHours(H, M, 0, 0); return x.getTime() + (h && h.lendemain ? 864e5 : 0); };
      const deb = at(hd); let fin = at(hf); if (fin <= deb) fin += 864e5;
      if (fin > now) return { date, hd, hf, deb, fin, estime: !h }; }
    return null;
  }
  function ficheDisco(c) {
    const off = clubOfficiel(c.lat, c.lng), o = ouvertureDisco(c.oh);
    return CK_FICHES['c:' + c.id] = { officiel: !!off, logo: off ? off.logo : '', titre: c.nom, sous: c.ville || '', tag: 'Discothèque', st: ['Discothèque', 'bleu'], heure: o ? o.hd : '', heureFin: o ? o.hf : '', date: o ? o.date : '',
      debutMs: o ? o.deb : null, finMs: o ? o.fin : null, finEstimee: o ? o.estime : true, quand: '', lieu: { nom: c.nom, adresse: c.ville || '', ville: c.ville || '', lat: c.lat, lng: c.lng }, km: kmDeMoi(c.lat, c.lng),
      djs: [], url: c.site || '', siteClub: !!c.site, club: true, source: 'OpenStreetMap (© contributeurs OpenStreetMap)' };
  }
  let ICONE_DISCO = null;
  function marqueursDiscotheques() {
    if (!DISCOS.length || map.getZoom() < 9) return; // de loin, on ne charge pas les 1 000 clubs de France
    ICONE_DISCO = ICONE_DISCO || L.divIcon({ className: 'disco-pin', iconSize: [18, 18], iconAnchor: [9, 9], html: '<i></i>' });
    const b = map.getBounds();
    const soirees = new Set((state.ckTodayRows || []).map(row => row.fiche));
    DISCOS.forEach((c) => { if (soirees.has('c:' + c.id) || !b.contains([c.lat, c.lng])) return;
      const adulte = lieuAdulte(c);
      const icone = adulte ? L.divIcon({ className: 'bz-disco-adulte', iconSize: [26, 26], iconAnchor: [13, 13], html: '<span>18+</span>' }) : ICONE_DISCO;
      const m = L.marker([c.lat, c.lng], { icon: icone, zIndexOffset: 100, title: c.nom + (adulte ? ' · 18+' : '') }).bindPopup('');
      ficheDisco(c); m.__fiche = 'c:' + c.id; m.addTo(layer); });
  }
  // Repère de soirée : vinyle animé, compteur BANGERS au centre, badge 18+ si applicable.
  // Registre des établissements adultes du Var : pas de soirées inventées.
  const ADULTES_83 = ['La Chrysalide','Le 2mil3','Le Calistria','Le Klub','Crazy Lib','Le Rainbow','Eros Cruise','Le Boudoir Club','L Hysteria Club','L Antre Nous','Le Wapiti','Fasylove','L Intimiste','La Dolce Vita','Le Lipstick','Le 2003','2003'];
  const cleAdulte = (v) => sansAccent(String(v || '').toLowerCase()).replace(/[^a-z0-9]/g,'');
  function lieuAdulte(l) {
    if (!l) return false;
    if (Number(l.ageMin) >= 18 || (Array.isArray(l.categories) && l.categories.some(c => /libertin|adult/i.test(c)))) return true;
    const nom = cleAdulte(l.nom || l.name || '');
    return !!nom && ADULTES_83.some(n => { const ref = cleAdulte(n); return nom === ref || (ref.length >= 5 && (nom.includes(ref) || ref.includes(nom) && nom.length >= 5)); });
  }
  function soireeAdulte(x) {
    return Number(x.ageMin) >= 18 || lieuAdulte(x.l || SUD.lieux[x.lieu]) || /libertin|adult.only|18\\+/i.test([x.restriction,x.nom,x.genres].join(' '));
  }
  function compteurSoiree(x) {
    return nbBangs('s:' + x.id);
  }
  // Nombre de soirées qui tournent en ce moment (celles que la carte montre) : c'est le compteur de l'onglet Carte
  function nbEnCoursCarte() {
    return (state.ckTodayRows || []).filter(row => { const f = CK_FICHES[row.fiche] || {}; return soireeEnCoursCarte({ ...row.ev, nom: row.nom, date: f.date, heure: f.heure, heureFin: f.heureFin, l: row.gp }); }).length;
  }
  function majCompteurCarte() {
    const c = document.getElementById('nav-map-count'); if (!c) return;
    const n = nbEnCoursCarte();
    c.textContent = n; c.setAttribute('font-size', n > 99 ? '6' : '8');
    c.closest('button').classList.toggle('nav-has-live', n > 0);
    c.closest('button').setAttribute('aria-label', 'Carte : ' + n + ' soirée' + (n > 1 ? 's' : '') + ' en cours autour de toi');
  }
  setInterval(() => { try { majCompteurCarte(); } catch (e) { /* */ } }, 60000);
  function soireeEnCoursCarte(x) {
    if (x && typeof x.__enCours === 'boolean') return x.__enCours; // même règle que le Check-in : commencé et pas encore fini
    const h = horairesCheckin(x);
    return h.debut != null && Date.now() >= h.debut && Date.now() < h.fin;
  }
  // Visuel au centre du vinyle : le flyer de la soirée, sinon le logo du lieu (club officiel ou visuel connu)
  function visuelVinyle(x) {
    const l = x.l || SUD.lieux[x.lieu] || {}, off = l.lat != null ? clubOfficiel(l.lat, l.lng) : null;
    return radarUrl(x.flyerUrl) || radarUrl(l.visuel) || (off && radarUrl(off.logo)) || '';
  }
  // Carte : point GPS violet néon, avec dedans la photo de l'organisateur (logo du club, visuel du lieu, sinon le flyer)
  function photoOrga(x) {
    const l = x.l || SUD.lieux[x.lieu] || {}, off = l.lat != null ? clubOfficiel(l.lat, l.lng) : null;
    return (off && radarUrl(off.logo)) || radarUrl(l.visuel) || radarUrl(x.flyerUrl) || '';
  }
  const initialesOrga = (t) => String(t || '?').replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).slice(0, 2).map((m) => m[0]).join('').toUpperCase() || '?';
  // Onde de choc au sol retirée (03/12/2026, demande d'Antonio) : on remet ici le HTML de l'onde pour la réactiver
  const ONDE_PIN = '';
  function iconePinSoiree(x) {
    const n = compteurSoiree(x), adulte = soireeAdulte(x), img = photoOrga(x), l = x.l || SUD.lieux[x.lieu] || {};
    const tete = img ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:'${esc(initialesOrga(l.nom || x.nom))}'}))">` : `<b>${esc(initialesOrga(l.nom || x.nom))}</b>`;
    return L.divIcon({
      className: 'bz-pin-gps' + (soireeEnCoursCarte(x) ? ' bz-pin-live' : ''), iconSize: [46, 56], iconAnchor: [23, 56],
      html: `${soireeEnCoursCarte(x) ? ONDE_PIN : ''}<span class="bz-pin-goutte" aria-hidden="true"></span><span class="bz-pin-photo">${tete}</span><span class="bz-pin-compte ${n < 3 ? 'bz-vinyle-attente' : 'bz-vinyle-valide'}" title="${n < 3 ? 'BANGER à confirmer' : 'BANGER confirmé · validé'}">${n}</span>${adulte ? '<span class="bz-vinyle-adulte">18+</span>' : ''}`
    });
  }
  function iconeVinyle(x) {
    const n = compteurSoiree(x), adulte = soireeAdulte(x), img = visuelVinyle(x);
    const centre = img
      ? `<img class="bz-vinyle-img" src="${esc(img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()"><span class="bz-vinyle-compte ${n < 3 ? 'bz-vinyle-attente' : 'bz-vinyle-valide'}" title="${n < 3 ? 'BANGER à confirmer' : 'BANGER confirmé · validé'}">${n}</span>`
      : `<span class="bz-vinyle-centre ${n < 3 ? 'bz-vinyle-attente' : 'bz-vinyle-valide'}" title="${n < 3 ? 'BANGER à confirmer' : 'BANGER confirmé · validé'}">${n}</span>`;
    return L.divIcon({
      className: 'bz-vinyle-marker bz-vinyle-petit' + (img ? ' bz-vinyle-avec-img' : '') + (soireeEnCoursCarte(x) ? ' bz-vinyle-en-cours' : ''), iconSize: [38, 38], iconAnchor: [19, 19],
      html: `<span class="bz-vinyle-disque" aria-hidden="true">${centre}</span>${adulte ? '<span class="bz-vinyle-adulte">18+</span>' : ''}`
    });
  }
  // Reserve a separate touch target for each event, even at one address.
  function positionVinyle(origin, occupied, size) {
    const libre = p => occupied.every(q => Math.abs(p.x - q.x) >= 42 || Math.abs(p.y - q.y) >= 42);
    if (libre(origin)) return origin;
    const visible = p => p.x >= 20 && p.x <= size.x - 20 && p.y >= 20 && p.y <= size.y - 20;
    let fallback;
    for (let ring = 1; ; ring++) {
      for (let i = 0; i < 8 * ring; i++) {
        const angle = i * Math.PI / (4 * ring);
        const p = origin.add([Math.round(44 * ring * Math.cos(angle)), Math.round(44 * ring * Math.sin(angle))]);
        if (!libre(p)) continue;
        if (!visible(origin) || visible(p)) return p;
        fallback = fallback || p;
      }
      if (fallback && ring * 44 > Math.hypot(size.x, size.y)) return fallback;
    }
  }
  // Carte : seulement les soirées EN COURS (elles apparaissent à leur heure de début, disparaissent à leur fin ; les suivantes sont dans le Check-in).
  // Les vinyles qui se chevauchent sont réunis en un seul (pastille « N soirées ») ; le toucher zoome dessus.
  // De très près, ceux qui restent collés (même adresse) sont écartés, avec un petit trait vers leur vraie place.
  // La carte montre exactement les « Départs d'aujourd'hui » du Check-in (soirées et discothèques ouvertes), tant qu'ils ne sont pas finis (01/12/2026)
  // Les dates d'agenda sont locales au lieu. Les sets déclarés ont déjà des horodatages absolus.
  const FUSEAUX_RADAR = {
    AD: 'Europe/Andorra', AL: 'Europe/Tirane', AE: 'Asia/Dubai', AT: 'Europe/Vienna',
    BE: 'Europe/Brussels', BG: 'Europe/Sofia', BR: 'America/Sao_Paulo', CH: 'Europe/Zurich',
    CO: 'America/Bogota', DE: 'Europe/Berlin', DK: 'Europe/Copenhagen', EG: 'Africa/Cairo',
    ES: 'Europe/Madrid', FR: 'Europe/Paris', GB: 'Europe/London', GR: 'Europe/Athens',
    IT: 'Europe/Rome', LU: 'Europe/Luxembourg', MA: 'Africa/Casablanca', PT: 'Europe/Lisbon',
    TH: 'Asia/Bangkok', TZ: 'Africa/Dar_es_Salaam', ZA: 'Africa/Johannesburg',
    GP: 'America/Guadeloupe', MQ: 'America/Martinique', GF: 'America/Cayenne',
    RE: 'Indian/Reunion', YT: 'Indian/Mayotte', NC: 'Pacific/Noumea', PF: 'Pacific/Tahiti'
  };
  const FUSEAUX_OUTREMER = {
    '971': 'America/Guadeloupe', '972': 'America/Martinique', '973': 'America/Cayenne',
    '974': 'Indian/Reunion', '975': 'America/Miquelon', '976': 'Indian/Mayotte',
    '977': 'America/St_Barthelemy', '978': 'America/Marigot', '988': 'Pacific/Noumea'
  };
  function fuseauSoireeMonde(x, l) {
    if (x.timezone || l.timezone) return x.timezone || l.timezone;
    const pays = l.country || x.country, { lat, lng } = l;
    if (pays === 'FR' && FUSEAUX_OUTREMER[l.dep]) return FUSEAUX_OUTREMER[l.dep];
    if (pays === 'ES' && lat >= 27 && lat <= 30 && lng < -13) return 'Atlantic/Canary';
    if (pays === 'PT' && lng < -24) return 'Atlantic/Azores';
    if (pays === 'PT' && lng < -15) return 'Atlantic/Madeira';
    if (pays === 'MX' && lat >= 17 && lat <= 23 && lng >= -89.5) return 'America/Cancun';
    if (pays === 'US' && lat >= 24 && lat <= 31 && lng >= -83 && lng <= -79) return 'America/New_York';
    if (!pays && lat >= 41 && lat <= 52 && lng >= -5 && lng <= 9 && x.src === 'bdd') return 'Europe/Paris';
    return FUSEAUX_RADAR[pays];
  }
  const JOURS_CARTE_MONDE = [['En cours', 'vert'], ['Demain', 'demain'], ['Après-demain', 'apres']];
  const datesRadarMonde = (now) => [-2, -1, 0, 1, 2, 3].map((j) => new Date(now + j * 86400000).toISOString().slice(0, 10));
  function jourSoireeMonde(x, plage, locale) {
    if (!Number.isFinite(locale)) return null;
    if (plage && plage.debut <= locale && locale < plage.fin) return 0;
    const date = plage?.debut ?? Date.parse(x.date + 'T00:00:00Z');
    const ecart = Math.floor(date / 86400000) - Math.floor(locale / 86400000);
    return ecart === 1 || ecart === 2 ? ecart : null;
  }
  function plageSoireeMonde(x) {
    if (!/^\d{2}:\d{2}$/.test(x.heure || '')) return null;
    const debut = Date.parse(x.date + 'T' + x.heure + ':00Z') + (x.debutLendemain ? 86400000 : 0);
    const finAnnoncee = Date.parse((x.dateFin || x.date) + 'T' + x.heureFin + ':00Z');
    const estime = !Number.isFinite(finAnnoncee);
    let fin = estime ? Date.parse(x.date + 'T08:00:00Z') + 86400000 : finAnnoncee;
    if (!estime && !x.dateFin && Number.isFinite(debut)) {
      while (fin <= debut) fin += 86400000;
    }
    return Number.isFinite(debut) && fin > debut ? { debut, fin, estime } : null;
  }
  function lignesCarteMonde(now) {
    const heures = new Map(), lignes = [];
    for (const x of SUD.soirees) {
      const l = SUD.lieux[x.lieu];
      if (!l || x.test || !Number.isFinite(l.lat) || !Number.isFinite(l.lng) || Math.abs(l.lat) > 90 || Math.abs(l.lng) > 180) continue;
      const plage = plageSoireeMonde(x), fuseau = fuseauSoireeMonde(x, l);
      if (!fuseau) continue;
      if (!heures.has(fuseau)) {
        let locale = NaN;
        try {
          const format = new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
          const p = Object.fromEntries(format.formatToParts(now).map(({ type, value }) => [type, value]));
          locale = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
        } catch { /* Fuseau absent du navigateur ou invalide dans la source. */ }
        heures.set(fuseau, locale);
      }
      const jourMonde = jourSoireeMonde(x, plage, heures.get(fuseau));
      if (jourMonde === null) continue;
      const enCours = jourMonde === 0;
      const [libelle, couleur] = JOURS_CARTE_MONDE[jourMonde];
      const fiche = 'monde:' + x.id;
      const f = ficheSoireeJour({ ...x, l }, fiche);
      f.st = [libelle, enCours ? 'vert' : 'bleu'];
      f.quand = x.heure ? (enCours && plage.estime ? 'Fin estimée · heure locale' : 'Horaire local') : 'Horaire à confirmer';
      f.heure = x.heure ? x.heure + (x.heureFin ? ' → ' + x.heureFin : '') : '';
      f.auj = enCours;
      const lng = l.lng + 360 * Math.round((map.getCenter().lng - l.lng) / 360);
      lignes.push({ fiche, ev: x, gp: l, nom: x.nom, point: [l.lat, lng], jourMonde, couleur, __enCours: enCours });
    }
    return lignes;
  }
  let chargementMonde, mondeEtat = 'chargement';
  function actualiserCarteMonde(now) {
    if (chargementMonde) return;
    chargementMonde = chargerRadar({ dates: datesRadarMonde(now) }).then(changement => {
      const rafraichir = changement || mondeEtat !== 'pret';
      mondeEtat = 'pret';
      if (rafraichir && state.tab === 'map' && state.carteMonde) renderMap();
    }).catch(() => {
      const rafraichir = mondeEtat !== 'erreur';
      mondeEtat = 'erreur';
      if (rafraichir && state.tab === 'map' && state.carteMonde) renderMap();
    }).finally(() => { chargementMonde = null; });
  }
  function lignesCarte() {
    const now = Date.now();
    return (state.ckTodayRows || []).filter((row) => row.fiche && !(Number.isFinite(row.fin) && row.fin <= now));
  }
  function marqueursRadar(lignes = lignesCarte()) {
    const size = map.getSize(), proche = map.getZoom() >= 16;
    const rows = lignes.map(row => {
      const f = CK_FICHES[row.fiche];
      const now = Date.now(), enCours = row.__enCours ?? !!(row.t && row.t <= now && (!Number.isFinite(row.fin) || row.fin > now));
      return { row, f: f || {}, x: { ...row.ev, nom: row.nom, date: (f && f.date) || row.ev.date, heure: (f && f.heure) || row.ev.heure, heureFin: (f && f.heureFin) || row.ev.heureFin, l: row.gp, __enCours: enCours }, p: map.latLngToContainerPoint(row.point) };
    });
    const groupes = [];
    rows.forEach(o => { const g = groupes.find(g => Math.abs(g[0].p.x - o.p.x) < 40 && Math.abs(g[0].p.y - o.p.y) < 40); if (g) g.push(o); else groupes.push([o]); });
    const occupied = [];
    const poser = (o, ecarter) => {
      const origin = o.p, pos = ecarter ? positionVinyle(origin, occupied, size) : origin;
      occupied.push(pos);
      const icon = iconePinSoiree(o.x);
      if (o.row.couleur) icon.options.className += ' carte-monde-' + o.row.couleur;
      if (!pos.equals(origin)) {
        icon.options.iconAnchor = [23 + origin.x - pos.x, 56 + origin.y - pos.y];
        L.polyline([o.row.point, map.containerPointToLatLng(pos)], { interactive: false, color: '#3dd6c6', weight: 1.5, opacity: .7 }).addTo(layer);
      }
      const statut = JOURS_CARTE_MONDE[o.row.jourMonde]?.[0];
      const titre = statut ? o.x.nom + ' · ' + statut : o.x.nom;
      const marker = L.marker(o.row.point, { icon, title: titre, alt: titre, zIndexOffset: 1000 });
      marker.bindPopup('<div class="pop-venue">' + esc(o.x.nom) + '</div><div class="pop-slot">' + esc(o.f.sous || '') + '</div>');
      marker.__fiche = o.row.fiche;
      // Sur ordinateur, passer la souris sur le vinyle ouvre l'encart de la soirée, comme un appui
      marker.on('mouseover', function () { if (window.__bulleCarte && matchMedia('(hover: hover)').matches) window.__bulleCarte(this.__fiche, this.getLatLng()); });
      marker.addTo(layer);
    };
    groupes.forEach(g => {
      if (g.length === 1 || proche) { g.forEach(o => poser(o, g.length > 1)); return; }
      const pts = g.map(o => o.row.point), lat = pts.reduce((s, q) => s + q[0], 0) / pts.length, lng = pts.reduce((s, q) => s + q[1], 0) / pts.length;
      const icon = L.divIcon({ className: 'bz-pin-gps bz-pin-groupe' + (g.some((o) => soireeEnCoursCarte(o.x)) ? ' bz-pin-live' : ''), iconSize: [46, 56], iconAnchor: [23, 56],
        html: `${g.some((o) => soireeEnCoursCarte(o.x)) ? ONDE_PIN : ''}<span class="bz-pin-goutte" aria-hidden="true"></span><span class="bz-pin-photo"><b>${g.length}</b></span><span class="bz-pin-nb">${g.length} soirées</span>` });
      const m = L.marker([lat, lng], { icon, title: g.length + ' soirées ici', alt: g.length + ' soirées', zIndexOffset: 1100 });
      m.on('click', () => { const b = L.latLngBounds(pts); if (b.getNorthEast().equals(b.getSouthWest())) map.setView(b.getCenter(), Math.max(map.getZoom() + 3, 16)); else map.fitBounds(b, { padding: [60, 60], maxZoom: 17 }); });
      m.addTo(layer);
    });
  }
  function marqueursRadarAncien() {
    soireesCarteJour().forEach((x) => {
      const marker = L.marker([x.l.lat, x.l.lng], { icon: iconeVinyle(x), title: x.nom + ' · aujourd’hui' });
      const url = radarUrl(x.ticketUrl || x.url);
      const n = compteurSoiree(x), adulte = soireeAdulte(x);
      marker.bindPopup(`<div class="pop-venue">${esc(x.nom)} ${adulte ? '<span class="bz-pop-18">18+</span>' : ''}</div><div class="pop-slot">${esc(x.l.nom)} · ${x.heure ? esc(x.heure) : 'Horaire non communiqué'} · Soirée annoncée aujourd’hui</div><div class="bz-pop-bangers">● ${n} BANGER${n > 1 ? 'S' : ''} ${n < 3 ? 'À CONFIRMER' : 'CONFIRMÉS · VALIDÉ'}</div>${x.djs ? `<div class="pop-dj">${esc(x.djs)}</div>` : ''}${url ? `<a class="pop-btn" data-soiree-jour="${esc(x.id)}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Infos sur la soirée</a>` : ''}`);
      ficheSoireeJour(x); marker.__fiche = 's:' + x.id;
      marker.addTo(layer);
    });
  }
  document.addEventListener('click', (e) => {
    const bouton = e.target.closest('[data-soiree-jour]'); if (!bouton) return;
    const x = soireesCarteJour().find((row) => row.id === bouton.dataset.soireeJour);
    const url = x && radarUrl(x.ticketUrl || x.url); if (url) window.open(url, '_blank', 'noopener,noreferrer');
  });


  const NOMS_DEP = { '13': 'Bouches-du-Rhône', '83': 'Var', '06': 'Alpes-Maritimes', '75': 'Paris', '77': 'Seine-et-Marne', '92': 'Hauts-de-Seine', '93': 'Seine-Saint-Denis',
    '69': 'Rhône', '42': 'Loire', '38': 'Isère', '74': 'Haute-Savoie', '39': 'Jura', '68': 'Haut-Rhin', '59': 'Nord', '62': 'Pas-de-Calais', '33': 'Gironde',
    '31': 'Haute-Garonne', '34': 'Hérault', '44': 'Loire-Atlantique', '35': 'Ille-et-Vilaine' };
  // Agenda autour de moi : un fader façon table de mixage règle le rayon (10 → 100 km) autour de ma position
  // Dernier cran : toute la France (soirées des lieux français uniquement, sans limite de distance)
  const FRANCE_KM = 1e4, RAYONS = [...CK_RAYONS, FRANCE_KM];
  const paysAgenda = new Intl.DisplayNames(['fr'], {type: 'region'});
  const codesPaysAgenda = 'AW AF AO AI AX AL AD AE AR AM AS AQ TF AG AU AT AZ BI BE BJ BQ BF BD BG BH BS BA BL BY BZ BM BO BR BB BN BT BV BW CF CA CC CH CL CN CI CM CD CG CK CO KM CV CR CU CW CX KY CY CZ DE DJ DM DK DO DZ EC EG ER EH ES EE ET FI FJ FK FR FO FM GA GB GE GG GH GI GN GP GM GW GQ GR GD GL GT GF GU GY HK HM HN HR HT HU ID IM IN IO IE IR IQ IS IL IT JM JE JO JP KZ KE KG KH KI KN KR KW LA LB LR LY LC LI LK LS LT LU LV MO MF MA MC MD MG MV MX MH MK ML MT MM ME MN MP MZ MR MS MQ MU MW MY YT NA NC NE NF NG NI NU NL NO NP NR NZ OM PK PA PN PE PH PW PG PL PR KP PT PY PS PF QA RE RO RU RW SA SD SN SG GS SH SJ SB SL SV SM SO PM RS SS ST SR SK SI SE SZ SX SC SY TC TD TG TH TJ TK TM TL TO TT TN TR TV TW TZ UG UA UM UY US UZ VA VC VE VG VI VN VU WF WS YE ZA ZM ZW'.split(' ').sort((a,b) => paysAgenda.of(a).localeCompare(paysAgenda.of(b), 'fr'));
  state.paysAgenda = 'FR';
  const kmTxt = (r) => r >= FRANCE_KM ? paysAgenda.of(state.paysAgenda) : r + ' km';
  function dansRayonAg(x, r) {
    const country = x.l?.country || (/^[A-Z]{2}$/.test(x.l?.dep) ? x.l.dep : 'FR');
    if (r >= FRANCE_KM) return country === state.paysAgenda;
    if (x.src === 'catalogue') {
      if (!state.agVille || country !== state.paysAgenda) return false;
      const city = sansAccent(state.agVille.nom).toLowerCase();
      return [x.l.ville, x.market].some((name) => sansAccent(name).toLowerCase() === city);
    }
    return x.km <= r;
  }
  // 8 pads façon platine : 1re rangée le type de soirée, 2e rangée le moment (et mes DJ favoris)
  // Petits logos des pads (dessinés en trait, aux couleurs de chaque pad)
  const ICO_PAD = {
    tout: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    avecdj: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
    club: '<circle cx="12" cy="13" r="7"/><path d="M5 13h14M12 6v14M7 9c3 1.5 7 1.5 10 0M7 17c3-1.5 7-1.5 10 0M12 2v4"/>',
    libertin: '<circle cx="12" cy="12" r="10" fill="#fff" stroke="#FF3B3B" stroke-width="2.6"/><text x="12" y="15.4" text-anchor="middle" font-size="9" font-weight="900" fill="#111" stroke="none" font-family="Arial, sans-serif">-18</text>',
    festival: '<path d="M3 20 12 5l9 15z"/><path d="M12 5V2l4 1.5L12 5M9 20l3-5 3 5"/>',
    concert: '<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>',
    bar: '<path d="M4 4h16l-8 9z"/><path d="M12 13v7M8 20h8M15 7l3-4"/>',
    weekend: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    mesdj: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'
  };
  const icoPad = (k) => `<svg class="pad-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO_PAD[k] || ''}</svg>`;
  // Styles musicaux : familles reconnues dans les genres et le nom de la soirée (une soirée peut en avoir plusieurs)
  const STYLES_AG = [
    ['electro', 'Électro et dance', /\b(?:house|techno|hardtechno|minimal|trance|psytrance|dnb|d&b|drum\s*(?:and|&|n)\s*bass|dubstep|bass music|garage|edm|big room|hardstyle|hardcore|hard\s?groove|(?:hard\s)?bounce|nu[\s-]?disco|electro|electronica|dance)\b/],
    ['urbain', 'Urbain', /\b(?:rap|hip[\s-]?hop|trap|drill|r\s*(?:&|and|n)\s*b|afrobeats?|amapiano|dancehall|reggaeton|latino urbain|baile funk|funk bresilien)\b/],
    ['groove', 'Groove et soul', /\b(?:funk|soul|disco|jazz|boogie)\b/],
    ['festif', 'Généraliste et festif', /\b(?:generaliste|open[\s-]format|annees\s+(?:80|90|2000)|(?:80|90|2000)['’]?s|pop|variete|hits|commercial|latino?(?! urbain)|salsa|bachata|kizomba|samba|reggae|dub|rock|indie|alternative)\b/],
    ['ambiance', 'Ambiance', /\b(?:lounge|chill(?:out)?|sunset|balearic|downtempo|ambient)\b/]
  ];
  const _stylesCache = {};
  function stylesDe(x) {
    if (_stylesCache[x.id]) return _stylesCache[x.id];
    const t = sansAccent(String(x.genres || '') + ' ' + x.nom).toLowerCase();
    return (_stylesCache[x.id] = STYLES_AG.filter(([key, , re]) => {
      let genres = t;
      if (key === 'groove') genres = genres.replace(/baile funk|funk bresilien|nu[\s-]?disco/g, '');
      if (key === 'electro') genres = genres.replace(/dance[\s-]+pop/g, '');
      return re.test(genres);
    }).map(([k]) => k));
  }
  const selectionMusicale = {
    ag: { familles: new Set(), club: false },
    ck: { familles: new Set(), club: false }
  };
  const symboles = {electro: '⚡', urbain: '🎤', groove: '🎷', festif: '🎉', ambiance: '🌅'};
  function passeFamilles(x, ctx) {
    const { familles, club } = selectionMusicale[ctx];
    if (Boolean(x && estLibertin(x)) !== club) return false;
    return !familles.size || !!x && stylesDe(x).some(k => familles.has(k));
  }
  function touchesFamilles(ctx) {
    const { familles, club } = selectionMusicale[ctx];
    const touches = STYLES_AG.map(([k, nom]) => `<button type="button" class="pad${familles.has(k) ? ' on' : ''}" style="--pc:#78BBFC" data-famille="${ctx}|${k}" aria-pressed="${familles.has(k)}"><span aria-hidden="true">${symboles[k]}</span><span class="pad-nom">${nom}</span></button>`).join('');
    return `<div class="pads" role="group" aria-label="Familles musicales">${touches}</div><button type="button" class="sous-chip${club ? ' on' : ''}" data-famille="${ctx}|club" aria-pressed="${club}">Club 🔞</button>`;
  }
  document.addEventListener('click', e => {
    const bouton = e.target.closest('[data-famille]');
    if (!bouton) return;
    const [ctx, k] = bouton.dataset.famille.split('|');
    const sel = selectionMusicale[ctx];
    if (k === 'club') sel.club = !sel.club;
    else if (sel.familles.has(k)) sel.familles.delete(k);
    else sel.familles.add(k);
    if (ctx === 'ck') renderCheckin();
    else { state.sudTypes = []; state.agJours = 7; listeAgendaSud(); }
  });
  // Club libertin : réservé aux plus de 18 ans (repéré au nom du lieu ou de la soirée)
  const estLibertin = (x) => !!(x.libertin || Number(x.ageMin) >= 18 || (x.l && (x.l.libertin || (x.l.categories || []).includes('libertin')))) || /libertin|échangis|echangis|\bswing/i.test((x.nom || '') + ' ' + ((x.l || SUD.lieux[x.lieu] || {}).nom || ''));
  const auJour = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  function finWeekend() { const d = new Date(), j = d.getDay(); d.setDate(d.getDate() + (j === 0 ? 0 : 7 - j)); return iso(d); }
  function debutWeekend() { const d = new Date(), j = d.getDay(); if (j >= 5 || j === 0) return iso(d); d.setDate(d.getDate() + (5 - j)); return iso(d); }
  const PAD_TEST = {
    'type|club': (x) => (x.type || 'club') === 'club' && !estLibertin(x), 'type|libertin': (x) => estLibertin(x), 'type|festival': (x) => x.type === 'festival', 'type|concert': (x) => x.type === 'concert',
    'type|bar': (x) => /^(bar|restaurant|soiree)$/.test(x.type || '') && !estLibertin(x), 'type|tout': () => true,
    'quand|weekend': (x) => x.date >= debutWeekend() && x.date <= finWeekend(), 'quand|semaine': (x) => x.date < auJour(7),
    'mesdj|oui': (x) => !!x.djs && state.favs.some((f) => sansAccent(x.djs).includes(sansAccent(f)))
  };
  // Une seule préférence de distance locale ; un pays entier ou une ville de voyage ne déplace pas le Check-in GPS.
  const ancienRayonAgenda = [10, 20, 30, 50, 100, FRANCE_KM][store.get('rayonIdx', null)];
  const rayonAgendaSauve = store.get('rayonAgendaKm', ancienRayonAgenda || state.ckRayon);
  state.rayonIdx = RAYONS.includes(rayonAgendaSauve) ? RAYONS.indexOf(rayonAgendaSauve) : RAYONS.indexOf(state.ckRayon);
  if (state.ckRayon < FRANCE_KM && CK_RAYONS.includes(RAYONS[state.rayonIdx])) partagerRayonCheckin(RAYONS[state.rayonIdx]);
  function partagerRayonCheckin(rayon) {
    if (!CK_RAYONS.includes(rayon)) return;
    state.ckRayon = rayon;
    store.set('ckRayon', rayon);
    if (!state.agVille && !state.radarDep && RAYONS[state.rayonIdx] < FRANCE_KM) {
      state.rayonIdx = RAYONS.indexOf(rayon);
      store.set('rayonAgendaKm', rayon);
    }
  }
  // L'Agenda ne suit que ta vraie position (GPS), jamais la ville choisie sur la carte ou dans le Check-in, et ne la change pas non plus
  function centreAgenda() { return state.agVille ? state.agVille.c : state.maPos ? [state.maPos.lat, state.maPos.lng] : DEST.local.centre; }
  // ---------- Dates annoncées par les DJ Banzic
  // Une date sur une soirée qui existe déjà (même jour, même lieu) est reliée à cette soirée : le DJ s'ajoute à son line-up, sans doublon.
  // Sinon, si le lieu est connu, la date devient une soirée de l'Agenda. Dans tous les cas elle reste sur la fiche du DJ.
  const normNom = (t) => sansAccent(String(t || '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const memeLieu = (a, b) => { const x = normNom(a), y = normNom(b); return x.length > 1 && y.length > 1 && (x === y || x.includes(y) || y.includes(x)); };
  const cleSoiree = (x) => x.id != null ? String(x.id) : x.date + '|' + x.lieu + '|' + x.nom;
  function soireeExistante(date, lieu) {
    return SUD.soirees.find((x) => x.date === date && x.src !== 'dj' && SUD.lieux[x.lieu] && memeLieu(SUD.lieux[x.lieu].nom, lieu)) || null;
  }
  function lieuConnu(nom) { const k = Object.keys(SUD.lieux || {}).find((id) => memeLieu(SUD.lieux[id].nom, nom) && SUD.lieux[id].lat != null); return k || null; }
  function datesDjsBanzic() {
    const out = [], vus = new Set(), auj = iso(new Date());
    const ajoute = (d) => (d && d.annonces || []).forEach((a) => { if (!a || !a.date || a.date < auj) return; const k = sansAccent(d.nom) + '|' + a.date + '|' + normNom(a.lieu); if (vus.has(k)) return; vus.add(k); out.push({ ...a, dj: d.nom }); });
    try { ajoute(MON_DJ); } catch (e) { /* */ }
    DJS_ANNUAIRE.forEach(ajoute);
    return out;
  }
  let _liensDj = { cle: '', parId: {}, extra: [] };
  function liensDjs() {
    const ds = datesDjsBanzic(), cle = ds.map((a) => a.dj + a.date + a.lieu).join('|') + '#' + SUD.soirees.length;
    if (cle === _liensDj.cle) return _liensDj;
    const parId = {}, extra = {};
    ds.forEach((a) => { const x = soireeExistante(a.date, a.lieu);
      if (x) { const k = cleSoiree(x); (parId[k] = parId[k] || []).push(a.dj); return; }
      const l = lieuConnu(a.lieu); if (!l) return;
      const id = 'dj-' + sansAccent(a.dj).replace(/[^a-z0-9]+/g, '-') + '-' + a.date + '-' + l;
      if (extra[id]) return;
      extra[id] = { id, date: a.date, heure: a.heure || '', heureFin: a.heureFin || '', nom: a.texte || 'Soirée avec ' + a.dj, djs: a.dj, lieu: l, type: 'club', src: 'dj', url: a.billet || '', djBanzic: [a.dj] }; });
    return (_liensDj = { cle, parId, extra: Object.values(extra) });
  }
  function soireesAvecKm(centre = centreGeographique()) {
    const auj = iso(new Date()), lk = liensDjs();
    return SUD.soirees.concat(lk.extra).filter((x) => x.date >= auj && SUD.lieux[x.lieu])
      .map((x) => { const n = lk.parId[cleSoiree(x)]; if (n) { const deja = djsDe(x.djs).map(sansAccent); x = { ...x, djs: djsDe(x.djs).concat(n.filter((d) => !deja.includes(sansAccent(d)))).join(', '), djBanzic: n }; }
        return { ...x, l: SUD.lieux[x.lieu], km: distKm(centre, [SUD.lieux[x.lieu].lat, SUD.lieux[x.lieu].lng]) }; })
      .sort((a, b) => a.date.localeCompare(b.date) || a.km - b.km);
  }
  let chargementDossierAgenda;
  function renderAgendaSud() {
    // Petits textes retirés de l'Agenda (01/12/2026) : plus de liste « Soirées du dossier », ni « Sources et Radar », ni note « Sources : … »
    radarPourAgenda();
    const r = RAYONS[state.rayonIdx];
    $('#screen-agenda').innerHTML = `<div class="fader-module ag-entete">
        <div class="ag-haut"><div class="ag-titre-bloc"><h2>Agenda</h2><span class="ag-sous-titre"><span id="ag-total" role="status"></span> · <span id="ag-zone-rayon">${esc(kmTxt(r))}</span></span></div><div class="ag-outils">
          <button type="button" data-ag-panneau="calendrier" aria-controls="ag-calendrier" aria-expanded="${agendaPanneau === 'calendrier'}">Calendrier</button>
          <button type="button" data-ag-panneau="filtres" aria-controls="ag-filtres" aria-expanded="${agendaPanneau === 'filtres'}">Filtres</button>
        </div></div>
        <div id="ag-calendrier" class="ag-panneau"${agendaPanneau === 'calendrier' ? '' : ' hidden' }><label>Choisir une date <input type="date" id="ag-choisir-date" min="${auJour(0)}" value="${esc(state.agDate || '')}"></label></div>
        <div id="ag-cal-zone"></div>
        <div id="ag-zone" class="ag-zone ag-panneau ag-dans-filtres"${agendaPanneau === 'filtres' ? '' : ' hidden'}>
        ${state.agVille || state.paysAgenda !== 'FR' ? '<button type="button" class="ag-retour-moi" data-ag-ville-reset="1">Autour de moi</button>' : ''}
        ${state.paysAgenda === 'FR' ? `<label class="radar-dep">Zone <select id="radar-departement"><option value="">${state.agVille ? 'Autour de ' + esc(state.agVille.nom) : 'Autour de moi'}</option>${Object.entries(RADAR.departments).sort(([a], [b]) => Number(a.replace('2A', '20.1').replace('2B', '20.2')) - Number(b.replace('2A', '20.1').replace('2B', '20.2'))).map(([code, nom]) => `<option value="${esc(code)}" ${state.radarDep === code ? 'selected' : ''}>${esc(code)} · ${esc(nom)}</option>`).join('')}</select></label>` : ''}
        <label>Rayon <select id="ag-rayon">
          ${RAYONS.map((km, index) => (km < FRANCE_KM || index === state.rayonIdx) ? `<option value="${index}"${index === state.rayonIdx ? ' selected' : ''}>${esc(kmTxt(km))}</option>` : '').join('')}
        </select></label>
        </div>
        <div id="ag-filtres" class="ag-panneau"${agendaPanneau === 'filtres' ? '' : ' hidden'}></div>
      </div>
      <div id="agenda-liste"></div>
      <span hidden id="agenda-etat-radar" data-maj="${esc(RADAR.maj || '')}"></span>`;
    listeAgendaSud();
  }
  let agendaPanneau = '';
  document.addEventListener('click', (e) => {
    const bouton = e.target.closest('#screen-agenda [data-ag-panneau]');
    if (!bouton) return;
    const choix = bouton.dataset.agPanneau;
    agendaPanneau = agendaPanneau === choix ? '' : choix;
    listeAgendaSud();
  });
  let agendaPosition = 0;
  let agendaJourSelectionne = null;
  let agendaSoireesDuJour = [];

  function datesAgenda(soirees, jourActif) {
    const dates = new Set(Array.from({ length: 7 }, (_, i) => auJour(i)));
    soirees.forEach(x => dates.add(x.date));
    if (jourActif) dates.add(jourActif);
    const format = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });
    const datesTriees = [...dates].sort();
    return `<div class="ag-date-rail" role="group" aria-label="Dates de l’agenda">${datesTriees.map(date => {
      const dt = new Date(date + 'T12:00:00');
      return `<button type="button" data-agcal-j="${esc(date)}" aria-pressed="${date === jourActif}" aria-label="${esc(dt.toLocaleDateString('fr-FR', { dateStyle: 'full' }))}"><span>${esc(format.format(dt).replace('.', ''))}</span><strong>${String(dt.getDate()).padStart(2, '0')}</strong></button>`;
    }).join('')}</div>`;
  }

  // Bouton sur le flyer : « Banger » ; une fois appuyé (soirée gardée), il devient « Intéressé »
  function agendaInteresse(x) {
    const garde = mesSoirees().includes(x.id);
    return `<button type="button" class="ag-interesse ag-bang${garde ? ' on' : ''}" data-garder="${esc(x.id)}" aria-pressed="${garde}" aria-label="${garde ? 'Intéressé : retirer de mes soirées' : 'Garder cette soirée dans mes soirées'}">${ICO_GARDE}<span>${garde ? 'Intéressé' : 'Garder'}</span></button>`;
  }

  // Agenda : on fait glisser les flyers du jour de gauche à droite (format Instagram 4:5), le bouton Banger est sur chaque flyer
  function agendaCarrousel(liste) {
    agendaPosition = Math.min(agendaPosition, Math.max(0, liste.length - 1));
    const total = liste.length;
    if (!total) return '';
    setTimeout(() => { const rail = $('#ag-rail'), cible = rail && rail.children[agendaPosition]; if (cible) rail.scrollLeft = cible.offsetLeft - rail.offsetLeft; }, 0);
    return `<div class="ag-rail" id="ag-rail" tabindex="0" aria-label="Soirées du jour : faire glisser vers la gauche pour la suivante">${liste.map((x, i) => `<div class="ag-slide" data-ag-i="${i}">${carteAgenda(x, false)}${agendaInteresse(x)}</div>`).join('')}</div>
      ${total > 1 ? `<p class="ag-position" role="status">${agendaPosition + 1} / ${total}</p>` : ''}`;
  }
  // Suit le flyer visible quand on fait glisser, pour garder la position et le compteur « 1 / 3 »
  document.addEventListener('scroll', (e) => {
    const rail = e.target; if (!rail || rail.id !== 'ag-rail') return;
    const i = Math.round(rail.scrollLeft / Math.max(1, rail.clientWidth + 12));
    if (i === agendaPosition) return;
    agendaPosition = Math.max(0, Math.min(rail.children.length - 1, i));
    const p = $('#ag-carrousel-jour .ag-position'); if (p) p.textContent = (agendaPosition + 1) + ' / ' + rail.children.length;
  }, true);

  document.addEventListener('click', (e) => {
    const bouton = e.target.closest('#agenda-liste [data-ag-pas]');
    if (!bouton || !agendaJourSelectionne || state.agGardees) return;
    agendaPosition += Number(bouton.dataset.agPas);
    const resultat = $('#ag-carrousel-jour');
    if (!resultat) return;
    resultat.innerHTML = agendaCarrousel(agendaSoireesDuJour);
    photosAgenda();
    const suivant = $('#agenda-liste [data-ag-pas="' + bouton.dataset.agPas + '"]:not(:disabled)');
    (suivant || $('#agenda-liste .ag-interesse'))?.focus({ preventScroll: true });
  });

  // Depuis la page d'une soirée : ouvrir le panneau BANGER (« Qui est aux platines ? »)
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#tab-plus, #btn-spot, [data-sf-banger]') || AUTH.session()) return;
    e.preventDefault(); e.stopImmediatePropagation(); toast(invitCompte('banguer et filmer ta story')); setTab('profil');
  }, true);
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-sf-banger]')) return; const r = document.querySelector('#screen-soiree [data-soiree-fermer]'); if (r) r.click(); setTimeout(() => { const b = document.getElementById('tab-plus') || document.getElementById('btn-spot'); if (b) b.click(); }, 50); });
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-ag-toutes]')) {
      state.agGardees = false;
      state.agJours = 7;
      listeAgendaSud();
    }
    const jour = e.target.closest('#ag-cal-zone [data-agcal-j]');
    if (jour) choisirJourAgenda(jour.dataset.agcalJ);
    if (e.target.closest('#ag-filtres [data-ag-style]')) {
      const bouton = e.target.closest('[data-ag-style]');
      const famille = bouton.dataset.agStyle;
      const selection = selectionMusicale.ag.familles;
      const dejaChoisie = selection.has(famille);
      selection.clear();
      if (famille && !dejaChoisie) selection.add(famille);
      state.sudTypes = [];
      agendaPosition = 0;
      listeAgendaSud();
      $('#ag-filtres [data-ag-style="' + famille + '"]')?.focus({ preventScroll: true });
    }
  });

  function choisirJourAgenda(date) {
    state.agDate = date;
    if (agendaPanneau === 'calendrier') agendaPanneau = '';
    agendaPosition = 0;
    listeAgendaSud();
    $('#ag-cal-zone [aria-pressed="true"]')?.focus({ preventScroll: true });
  }
  function listeAgendaSud() {
    const auj0 = iso(new Date());
    if (state.agDate && state.agDate < auj0) state.agDate = null;
    const r = RAYONS[state.rayonIdx], dansZone = (x) => state.radarDep ? x.l.dep === state.radarDep : dansRayonAg(x, r), toutesLoin = soireesAvecKm(centreAgenda()).filter((x) => x.date >= auj0 && dansZone(x));
    const garde = mesSoirees(), toutesG = soireesAvecKm(centreAgenda()).filter((x) => garde.includes(x.id));
    const types = state.sudTypes || [];
    const passeFiltres = x => passeFamilles(x, 'ag') && (!types.length || types.some(k => PAD_TEST['type|' + k]?.(x))) && (!state.agDjBanzic || !!(x.djBanzic && x.djBanzic.length));
    const resultatsCalendrier = toutesLoin.filter(passeFiltres);
    const dateCarrousel = state.agGardees ? null : state.agDate || resultatsCalendrier[0]?.date || auj0;
    const liste = state.agGardees ? toutesG.filter(passeFiltres) : resultatsCalendrier.filter(x => x.date === dateCarrousel);
    const dateRailGauche = $('.ag-date-rail')?.scrollLeft;
    { const z = $('#ag-cal-zone'); if (z) z.innerHTML = state.agGardees ? `<div class="ag-cal-barre"><span class="ag-cal-btn choisi">${ICO_BANG}<span>Mes soirées gardées (${toutesG.length})</span></span><button type="button" class="ag-cal-x" data-ag-toutes="1">Tout l’agenda</button></div>` : datesAgenda(resultatsCalendrier, dateCarrousel); }
    const railDates = $('.ag-date-rail');
    if (railDates) {
      if (dateRailGauche != null) railDates.scrollLeft = dateRailGauche;
      const selection = railDates.querySelector('[aria-pressed="true"]');
      if (selection) {
        const rail = railDates.getBoundingClientRect(), bouton = selection.getBoundingClientRect();
        if (bouton.left < rail.left || bouton.right > rail.right) railDates.scrollLeft += bouton.left - rail.left;
      }
    }
    if (dateCarrousel !== agendaJourSelectionne) {
      agendaJourSelectionne = dateCarrousel;
      agendaPosition = 0;
    }
    const total = $('#ag-total');
    if (total) total.textContent = liste.length + (liste.length === 1 ? ' soirée' : ' soirées');
    const dateAgenda = $('#ag-choisir-date');
    if (dateAgenda) dateAgenda.value = dateCarrousel || '';
    for (const bouton of document.querySelectorAll('#screen-agenda [data-ag-panneau]')) {
      const ouvert = bouton.dataset.agPanneau === agendaPanneau;
      bouton.setAttribute('aria-expanded', ouvert);
      const panneau = document.getElementById(bouton.getAttribute('aria-controls'));
      if (panneau) panneau.hidden = !ouvert;
    }
    // La distance est dans le menu Filtres : elle s'ouvre et se ferme avec lui
    const zoneFiltres = $('#ag-zone'); if (zoneFiltres) zoneFiltres.hidden = agendaPanneau !== 'filtres';
    const filtres = $('#ag-filtres');
    const { familles, club } = selectionMusicale.ag;
    if (filtres && !filtres.hasChildNodes()) {
      filtres.innerHTML = `<div class="ag-styles" role="group" aria-label="Styles">${[['', 'Tous les styles'], ...STYLES_AG].map(([cle, nom]) => `<button type="button" data-ag-style="${cle}">${nom}</button>`).join('')}</div>
        <label><input type="checkbox" id="ag-club"> Club 18+</label>
        <label><input type="checkbox" id="ag-dj-banzic"> Dates des DJ BANZIC</label>`;
    }
    if (filtres) {
      for (const bouton of filtres.querySelectorAll('[data-ag-style]')) {
        bouton.setAttribute('aria-pressed', bouton.dataset.agStyle ? familles.has(bouton.dataset.agStyle) : !familles.size);
      }
      $('#ag-club').checked = club;
      $('#ag-dj-banzic').checked = !!state.agDjBanzic;
    }
    const boutonFiltres = $('#screen-agenda [data-ag-panneau="filtres"]');
    if (boutonFiltres) {
      const actives = familles.size + Number(club) + Number(!!state.agDjBanzic);
      boutonFiltres.textContent = actives ? 'Filtres · ' + actives : 'Filtres';
    }
    const rayonResume = $('#ag-zone-rayon');
    if (rayonResume) {
      const zone = state.radarDep ? 'Dépt. ' + state.radarDep : state.agVille?.nom;
      const rayon = r >= FRANCE_KM ? paysAgenda.of(state.paysAgenda) : 'À ' + r + ' km';
      rayonResume.textContent = zone ? zone + ' · ' + rayon : rayon;
    }
    agendaSoireesDuJour = dateCarrousel ? liste : [];
    let h = '';
    if (liste.length) {
      // 03/12/2026 : les soirées défilent de haut en bas, avec exactement les cartes du fil de l'accueil
      h = `<section class="fil-cartes ag-fil" aria-label="Soirées"><div class="dc-flux"><div class="dc-rail">${liste.map((x) => carteFil(x.l ? x : { ...x, l: SUD.lieux[x.lieu] || {} })).join('')}</div></div></section>`;
    } else {
      h = `<div class="empty">${state.agGardees ? 'Aucune soirée gardée avec ces filtres.' : 'Aucune soirée pour cette date et ces filtres.'}</div>`;
    }
    $('#agenda-liste').innerHTML = h;
    photosAgenda();
    $('#agenda-liste').querySelectorAll('[data-photo-accueil]').forEach((node) => mediasAccueil.observe(node));

  }
  document.addEventListener('change', (e) => {
    const champ = e.target;
    switch (champ.id) {
      case 'radar-departement':
        state.radarDep = champ.value;
        radarPourAgenda();
        break;
      case 'ag-rayon':
        if (RAYONS[Number(champ.value)] == null) return;
        state.rayonIdx = Number(champ.value);
        if (!state.agVille && !state.radarDep) {
          store.set('rayonAgendaKm', RAYONS[state.rayonIdx]);
          partagerRayonCheckin(RAYONS[state.rayonIdx]);
        }
        radarPourAgenda();
        break;
      case 'ag-choisir-date':
        if (champ.value && champ.validity.valid) choisirJourAgenda(champ.value);
        return;
      case 'ag-club':
        selectionMusicale.ag.club = champ.checked;
        break;
      case 'ag-dj-banzic':
        state.agDjBanzic = champ.checked;
        break;
      case 'radar-avec-dj':
        state.sudAvecDj = champ.checked;
        break;
      default:
        return;
    }
    agendaPosition = 0;
    listeAgendaSud();
  });
  // Affiche inventée pour une soirée (style jeu vidéo néon, aucun flyer repris) : ciel, soleil rayé, silhouette, titre en gros
  const _affCache = {};
  function afficheSoiree(x) {
    if (x.demo) return x.flyerUrl;
    const cle = x.date + x.nom; if (_affCache[cle]) return _affCache[cle];
    let g = 11; for (const ch of cle) g = (g * 31 + ch.charCodeAt(0)) >>> 0;
    const r = () => { g = (g * 1103515245 + 12345) >>> 0; return g / 4294967296; };
    const txt = (x.genres || '') + ' ' + x.nom;
    const pal = /hard|tek|core|acid|rave|mental/i.test(txt) ? ['#12021F', '#FF2D55', '#FF9F0A'] : /afro|amapiano|shatta|bouyon|zouk|dancehall|baile|latin|reggaeton|salsa/i.test(txt) ? ['#1A0A00', '#FF6B00', '#FFD60A']
      : /rap|hip hop|trap|r&b/i.test(txt) ? ['#050A1E', '#7B2FFF', '#00E5FF'] : /disco|funk|pop/i.test(txt) ? ['#1E0016', '#FF3DB8', '#FFC93D'] : /trance|melodic|progressive/i.test(txt) ? ['#000B1E', '#0A84FF', '#64D2FF'] : ['#07001A', '#B23DFF', '#FF4FA3'];
    const decor = Math.floor(r() * 3), incl = (r() * 8 - 4).toFixed(1);
    const mots = x.nom.replace(/\s*[@|].*$/, '').replace(/[^\p{L}\p{N}' &-]/gu, ' ').toUpperCase().split(/\s+/).filter(Boolean);
    const lignes = []; let l = '';
    for (const m of mots) { if ((l + ' ' + m).trim().length > 10 && l) { lignes.push(l); l = m; } else l = (l + ' ' + m).trim(); if (lignes.length === 3) break; }
    if (l && lignes.length < 3) lignes.push(l);
    if (lignes.length) lignes[lignes.length - 1] = lignes[lignes.length - 1].replace(/(\s+(BY|X|×|DE|DU|LA|LE|LES|&|-|AU|À|W\/|AND|THE|IN))+$/u, '');
    const esc2 = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const fs = lignes.some((t) => t.length > 8) ? 16 : 19, n = lignes.length;
    const bH = 12 + n * (fs + 1), bY = 150 - bH, dy = bY + 4 - 118;
    const raies = [0, 1, 2, 3].map((i) => `<rect x="24" y="${66 + i * 8}" width="72" height="${2 + i}" fill="${pal[0]}"/>`).join('');
    const sil = decor === 0 ? `<path d="M0 118 L0 98 L12 98 L12 88 L24 88 L24 100 L36 100 L36 80 L48 80 L48 96 L60 96 L60 86 L72 86 L72 74 L84 74 L84 100 L98 100 L98 90 L120 90 L120 118Z" fill="${pal[0]}"/>`
      : decor === 1 ? `<path d="M30 118 Q33 90 40 70" stroke="${pal[0]}" stroke-width="4" fill="none"/><path d="M40 70 q-16 -2 -24 8 M40 70 q-12 -10 -24 -6 M40 70 q4 -14 16 -16 M40 70 q14 -4 22 6 M40 70 q10 6 12 18" stroke="${pal[0]}" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="0" y="108" width="120" height="10" fill="${pal[0]}"/>`
      : `<path d="M0 118 L0 104 Q30 96 60 104 T120 102 L120 118Z" fill="${pal[0]}"/><path d="M78 104 L84 66 L90 104Z" fill="${pal[0]}"/><circle cx="84" cy="64" r="5" fill="${pal[0]}"/>`;
    const tl = lignes.map((t, i) => `<text x="60" y="${bY + 4 + (i + 1) * (fs + 1)}" text-anchor="middle" font-family="Impact, 'Arial Black', 'Helvetica Neue', sans-serif" font-weight="900" font-size="${fs}" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke" letter-spacing="-0.5" textLength="${Math.min(108, t.length * fs * 0.62)}" lengthAdjust="spacingAndGlyphs">${esc2(t)}</text>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 160"><defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset=".55" stop-color="${pal[1]}"/><stop offset="1" stop-color="${pal[2]}"/></linearGradient><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6A8"/><stop offset="1" stop-color="${pal[2]}"/></linearGradient></defs>
<rect width="120" height="160" fill="url(#c)"/><g transform="translate(0 ${Math.min(0, dy + 10)})"><circle cx="60" cy="74" r="32" fill="url(#s)"/>${raies}</g><g transform="translate(0 ${dy})">${sil}</g>
<g transform="rotate(${incl} 60 ${bY + bH / 2})"><rect x="-10" y="${bY}" width="140" height="${bH}" fill="${pal[1]}" opacity=".94"/>${tl}</g>
${x.djs ? (() => { const d = x.djs.toUpperCase().replace(/[^\p{L}\p{N}' &+,.-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 34); return `<rect x="3" y="22" width="114" height="15" fill="#000" opacity=".82"/><text x="60" y="33" text-anchor="middle" font-family="Impact, 'Arial Black', sans-serif" font-weight="900" font-size="9" fill="#FFD60A" textLength="${Math.min(108, d.length * 5.6)}" lengthAdjust="spacingAndGlyphs">${esc2(d)}</text>`; })() : ''}<rect x="3" y="3" width="114" height="154" fill="none" stroke="#000" stroke-width="3"/><text x="9" y="17" font-family="Arial, sans-serif" font-weight="800" font-size="9" fill="#fff" stroke="#000" stroke-width="2" paint-order="stroke">${(x.date.slice(8) + '.' + x.date.slice(5, 7))}</text></svg>`;
    return (_affCache[cle] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  }
  // Couleur de chaque type = celle de sa touche en haut
  const TYPE_COUL = { soiree: '#C9CFDD', club: '#3D8BFF', festival: '#FF8A3D', concert: '#F2C53A', bar: '#3DD6C6', restaurant: '#FF4FA3' };
  const TYPE_NOM = { soiree: 'Soirée', club: 'Club', festival: 'Festival', concert: 'Concert', bar: 'Bar', restaurant: 'Resto' };
  // Une soirée de l'agenda en grande carte : l'affiche en haut, puis le nom, le lieu, la date et l'heure, le prix et les styles
  // Pas d'affiche pour la soirée : on met la photo Google Maps du lieu (chargée seulement quand la carte arrive à l'écran)
  // Toutes les cartes sans affiche reçoivent la photo du lieu, l'une après l'autre ; une photo déjà trouvée revient tout de suite
  const photoLieuFaite = (z, p) => { const u = gPhotoUrl(p, 800), img = z.querySelector('img'); if (!img || z.classList.contains('agc-photo-lieu')) return;
    img.onerror = null; img.referrerPolicy = 'strict-origin-when-cross-origin'; img.removeAttribute('referrerpolicy'); img.src = u; img.alt = 'Photo du lieu'; z.style.setProperty('--aff', `url("${u}")`); z.classList.add('agc-photo-lieu');
    z.insertAdjacentHTML('beforeend', `<span class="agc-credit">Le lieu · ${gAuteur(p) ? esc(gAuteur(p).displayName || '') + ' · ' : ''}Google Maps</span>`); };
  let filePhotos = Promise.resolve();
  function photosAgenda() {
    if (!GKEY) return;
    const vus = new Set();
    document.querySelectorAll('.agc-visuel.agc-gp:not(.agc-photo-lieu)').forEach((z) => {
      let l = null; try { l = JSON.parse(z.dataset.gp); } catch (e) { return; }
      const cle = cleLieuG(l), gid = G_IDS[cle];
      if (gid && G_PHOTOS[gid]) { photoLieuFaite(z, G_PHOTOS[gid]); return; }
      if (gid === null || vus.has(cle)) return; vus.add(cle);
      filePhotos = filePhotos.then(() => gidPour(l)).then((g) => g && photoGoogle(g)).then((p) => { if (!p) return;
        document.querySelectorAll('.agc-visuel.agc-gp:not(.agc-photo-lieu)').forEach((y) => { try { if (cleLieuG(JSON.parse(y.dataset.gp)) === cle) photoLieuFaite(y, p); } catch (e) { /* */ } }); }).catch(() => {});
    });
  }
  window.__photosAgenda = photosAgenda;
  // Check-in : une vignette par bandeau, l'affiche de la soirée ou, à défaut, la photo Google Maps du lieu
  function photosCheckin() {
    if (!GKEY) return;
    document.querySelectorAll('.ck-vignette.ck-gp:not(.ok)').forEach((z) => {
      if (z.closest('details[data-ck-jour]:not([open])')) return;
      let l = null; try { l = JSON.parse(z.dataset.gp); } catch (e) { return; } if (!l || !l.nom) return;
      const pose = (p) => { if (!p) return; z.style.backgroundImage = `url("${gPhotoUrl(p, 300)}")`; z.classList.add('ok'); };
      const gid = G_IDS[cleLieuG(l)]; if (gid && G_PHOTOS[gid]) { pose(G_PHOTOS[gid]); return; } if (gid === null) return;
      filePhotos = filePhotos.then(() => gidPour(l)).then((g) => g && photoGoogle(g)).then(pose).catch(() => {});
    });
  }
  window.__photosCheckin = photosCheckin;
  // Horaires d'ouverture OpenStreetMap (opening_hours), gratuits : « Fr-Sa 23:30-05:00 », « Th,Fr,Sa 23:00-06:00; PH off », « 24/7 »…
  // Renvoie { debut, fin } pour le soir de la date, false si le club est fermé ce soir-là, null si on ne sait pas (horaires estimés)
  const JOURS_OSM = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const MOIS_OSM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // Les plages d'ouverture d'un jour donné (undefined : rien n'en parle ; [] : fermé)
  function plagesOSM(t, d) {
    const jour = d.getDay(), mois = d.getMonth(); let res, avecJours = false;
    for (let regle of t.split(';').map((x) => x.trim()).filter(Boolean)) {
      if (/^(PH|SH)\b/.test(regle)) continue;
      const mm = regle.match(/^((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:-(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?(?:,(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:-(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?)*)\s+(.*)$/);
      if (mm) { const ok = mm[1].split(',').some((p) => { const [a, b] = p.split('-').map((x) => MOIS_OSM.indexOf(x)); return b == null ? a === mois : (a <= b ? mois >= a && mois <= b : mois >= a || mois <= b); }); if (!ok) continue; regle = mm[2]; }
      const m = regle.match(/^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?,?)+)?\s*(.*)$/); if (!m) continue;
      if (m[1]) { avecJours = true; if (!m[1].split(',').filter(Boolean).some((p) => { const [a, b] = p.split('-').map((x) => JOURS_OSM.indexOf(x)); return b == null ? a === jour : (a <= b ? jour >= a && jour <= b : jour >= a || jour <= b); })) continue; }
      const corps = m[2].trim();
      if (/^(off|closed)$/i.test(corps)) { res = []; continue; }
      const pl = [...corps.matchAll(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\+?/g)].map((x) => ({ debut: x[1].padStart(2, '0') + ':' + x[2], fin: (x[3] === '24' ? '00' : x[3].padStart(2, '0')) + ':' + x[4], h: +x[1] }));
      if (pl.length) res = pl;
    }
    return { plages: res, avecJours };
  }
  // Jours fériés en France (fixes + Pâques, Ascension, Pentecôte) ; une « nuit de sortie » = vendredi, samedi ou veille de jour férié
  const _feries = {};
  function joursFeries(an) {
    if (_feries[an]) return _feries[an];
    const a = an % 19, b = Math.floor(an / 100), c = an % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), hh = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - hh - k) % 7, m = Math.floor((a + 11 * hh + 22 * l) / 451);
    const paques = new Date(an, Math.floor((hh + l - 7 * m + 114) / 31) - 1, ((hh + l - 7 * m + 114) % 31) + 1, 12), plus = (n) => iso(new Date(paques.getTime() + n * 864e5));
    return (_feries[an] = new Set(['01-01', '05-01', '05-08', '07-14', '08-15', '11-01', '11-11', '12-25'].map((x) => an + '-' + x).concat([plus(1), plus(39), plus(50)])));
  }
  function nuitDeSortie(date) {
    const d = new Date(date + 'T12:00:00'), lendemain = iso(new Date(d.getTime() + 864e5));
    return d.getDay() === 5 || d.getDay() === 6 || joursFeries(+lendemain.slice(0, 4)).has(lendemain);
  }
  function horaireOSM(oh, date) {
    const t = String(oh || '').trim(); if (!t) return null;
    if (/^24\/7$/.test(t)) return { debut: '00:00', fin: '23:59' };
    if (/^(off|closed)$/i.test(t)) return false;
    const d = new Date(date + 'T12:00:00'), d2 = new Date(d.getTime() + 864e5);
    const a = plagesOSM(t, d), b = plagesOSM(t, d2);
    const soir = (a.plages || []).find((p) => p.h >= 17); if (soir) return { debut: soir.debut, fin: soir.fin };
    // « Sa 00:00-06:00 » : c'est la nuit de vendredi à samedi, donc le soir de la veille
    const nuit = (b.plages || []).find((p) => p.h < 6); if (nuit) return { debut: nuit.debut, fin: nuit.fin, lendemain: true };
    if (a.plages && a.plages.length) return false; // ouvert seulement en journée ce jour-là
    return a.plages || a.avecJours ? false : null;
  }
  const MOIS_CRT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  function carteAgenda(x, avecInteret = true) {
    const cle = enregistrerFicheAgenda(x);
    const dt = new Date(x.date + 'T12:00:00'), aff = radarUrl(x.flyerUrl) || afficheSoiree(x);
    const pays = x.l.country && x.l.country !== 'FR' ? paysAgenda.of(x.l.country) : '';
    // Type de lieu : discothèque (si le lieu est dans notre liste des discothèques), club libertin, karaoké, blind test…, sinon le type de la soirée
    const disco = (window.DISCOTHEQUES || []).find((c) => Math.abs(c[2] - x.l.lat) < 0.0014 && Math.abs(c[3] - x.l.lng) < 0.0019);
    const type = x.type === 'bar' && /^(Karaoké|Blind test|Afterwork|Apéro musical)$/.test(x.genres || '') ? esc(x.genres)
      : estLibertin(x) ? 'Club libertin' : disco && (x.type || 'club') === 'club' ? 'Discothèque' : TYPE_NOM[x.type || 'club'];
    // Ambiance musicale : les genres annoncés (house, techno, rap…), sans les mentions techniques
    const genres = [...new Set(String(x.genres || '').split(/,|·|\//).map((g) => g.trim()).filter((g) => g && g.length <= 28 && STYLES_AG.some(([, , re]) => re.test(sansAccent(g).toLowerCase())) && !/annonc|dès|des \d|midi/i.test(g)))];
    // Heures : début annoncé ; fin annoncée, sinon celle du lieu (site du lieu, OpenStreetMap), sinon 5 h estimée pour un club
    const hh = (t) => t === '23:59' || t === '00:00' ? 'minuit' : t ? t.replace(/^(\d):/, '0$1:').replace(':', 'h') : '';
    const mNote = /à (\d{1,2}) ?h ?(\d{2})?/.exec(String(x.scheduleNote || '').replace(/^.*ouvert de/i, '')), osm = disco && disco[6] && typeof horaireOSM === 'function' ? horaireOSM(disco[6], new Date(x.date + 'T12:00:00')) : null;
    const mOuv = /ouvert de (\d{1,2}) ?h ?(\d{2})?/i.exec(String(x.scheduleNote || '')), debut = x.heure || (osm && osm.debut) || (mOuv ? String(mOuv[1]).padStart(2, '0') + ':' + (mOuv[2] || '00') : '') || '', finAnn = x.heureFin || (mNote ? String(mNote[1]).padStart(2, '0') + ':' + (mNote[2] || '00') : '') || (osm && osm.fin) || '';
    const fin = finAnn || '08:00', finEst = !finAnn;
    const horaire = debut ? hh(debut) + (fin ? ' → ' + hh(fin) + (finEst ? ' <small>(fin estimée)</small>' : '') : '') : fin ? 'jusqu’à ' + hh(fin) : '';
    const jour = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'][dt.getDay()] + ' ' + dt.getDate() + ' ' + dt.toLocaleDateString('fr-FR', { month: 'long' });
    return `<div class="ag-carte agc-h" data-ag-fiche="${esc(cle)}" role="button" tabindex="0" aria-label="Voir la soirée ${esc(x.nom)}">
      <div class="agc-visuel${x.flyerUrl ? '' : ' agc-gp'}${/^img\/clubs\//.test(aff) ? ' agc-logo' : ''}" data-gp="${esc(JSON.stringify({ nom: x.l.nom, adresse: x.l.ville || '', lat: x.l.lat, lng: x.l.lng }))}" style="--aff:url('${esc(aff).replace(/'/g, '%27')}')"><img src="${esc(aff)}" data-fallback="${x.l.visuel || afficheSoiree(x)}" onerror="this.onerror=null;this.src=this.dataset.fallback;this.parentNode.style.setProperty('--aff','none');this.parentNode.classList.add('agc-gp');window.__photosAgenda&&window.__photosAgenda()" alt="${x.flyerUrl ? esc('Affiche — ' + x.nom) : 'Visuel BANZIC'}" loading="lazy" referrerpolicy="no-referrer">
        ${estLibertin(x) ? '<span class="moins18 agc-18" title="Interdit aux moins de 18 ans">-18</span>' : ''}</div>
      <div class="agc-txt"><span class="agc-date">${esc(jour)}</span><b class="agc-nom">${esc(x.nom)}</b>
        <span class="agc-ville"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>${esc([x.l.nom, x.l.ville].filter((nom, idx, lieux) => nom && lieux.indexOf(nom) === idx).join(', '))}${pays ? ' · ' + pays : ''}</span>
        <span class="agc-meta">${type}${horaire ? ' · ' + horaire : ''}${Number.isFinite(x.km) ? ' · ' + (x.km < 1 ? 'À moins de 1 km' : 'À ' + Math.round(x.km) + ' km') : ''}</span>
        ${genres.length ? `<span class="agc-styles">${genres.slice(0, 3).map((g) => `<i>${esc(g)}</i>`).join('')}${genres.length > 3 ? `<i>+${genres.length - 3}</i>` : ''}</span>` : ''}
        ${x.djs ? `<span class="agc-lineup"><i>Line-up</i>${esc(x.djs)}</span>` : ''}</div></div>${avecInteret ? `<div class="ag-commandes ag-commandes-seules">${agendaInteresse(x)}</div>` : ''}`;
  }
  // Une ligne de l'agenda
  function ligneSud(x) {
      const dt = new Date(x.date + 'T12:00:00');
      const wd = (dt.getDay() + 6) % 7, infoUrl = radarUrl(x.url || SUD.sources[x.src]), ticketUrl = radarUrl(x.ticketUrl), url = ticketUrl || infoUrl;
      const cle = enregistrerFicheAgenda(x);
      return `<div class="sud-soiree ${x.gros ? 'gros' : ''}" data-ag-fiche="${esc(cle)}" role="button" tabindex="0" aria-label="Voir la soirée ${esc(x.nom)}">
        <div class="sud-date" style="--tc:${TYPE_COUL[x.type || 'club']}"><b>${dt.getDate()}</b><small>${JOURS[wd]}</small><i>${TYPE_NOM[x.type || 'club']}</i></div>
        <img class="sud-affiche" src="${esc(radarUrl(x.flyerUrl) || afficheSoiree(x))}" data-fallback="${afficheSoiree(x)}" onerror="this.onerror=null;this.src=this.dataset.fallback" alt="${x.flyerUrl ? esc('Affiche — ' + x.nom) : 'Visuel BANZIC — affiche non fournie'}" style="object-fit:contain" loading="lazy" referrerpolicy="no-referrer">
        <div class="sud-info"><span class="venue">${estLibertin(x) ? '<span class="moins18" title="Interdit aux moins de 18 ans" aria-label="Interdit aux moins de 18 ans">-18</span>' : ''}${esc(x.nom)}</span>
          ${x.djs ? `<small>Line-up : ${esc(x.djs)}</small>` : `<small>${x.djSet ? 'DJ annoncé · nom non communiqué' : 'Programmation non communiquée'}</small>`}${x.scheduleNote ? `<small>${esc(x.scheduleNote)}</small>` : ''}${x.genres ? `<small class="sud-genres">${esc(x.genres)}</small>` : ''}
          <small class="sud-lieu">${esc(x.l.nom)} · ${esc(x.l.ville)}${x.l.approx ? ' · Position approximative' : ''}${x.heure ? ' · ' + esc(x.heure.replace(':', 'h')) : ''}${x.prix ? ' · ' + esc(x.prix) : ''} ${x.l.country && x.l.country !== 'FR' ? ' · ' + esc(paysAgenda.of(x.l.country)) : /^(\d{2,3}|2[AB])$/.test(x.l.dep) ? ' · <span class="sud-dep">' + x.l.dep + '</span>' : ''}</small>${x.sourceName ? `<small class="sud-source">Source : ${esc(x.sourceName)}${x.sourceUpdatedAt ? ' · mise à jour ' + esc(x.sourceUpdatedAt.slice(0, 10)) : ''}${radarUrl(x.sourceLicense) ? ` · <a href="${esc(radarUrl(x.sourceLicense))}" target="_blank" rel="noopener noreferrer">Licence ouverte</a>` : ''}</small>` : ''}</div>
        ${url ? `<a class="badge b-soon" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${ticketUrl ? 'Billets' : 'Infos'}</a>` : ''}
      </div>`;
  }
  function clicAnnee(e) {
    const c = e.target.closest('[data-an]');
    if (c) { const [id, k] = c.dataset.an.split('|'); state.anMois = +k; if (id !== state.dest) changerDest(id); else renderAnnee(); return true; }
    const r = e.target.closest('[data-dest-an]');
    if (r) { changerDest(r.dataset.destAn); return true; }
    return false;
  }

  // ---------- Ibiza en haut de la pyramide, partout ailleurs la géoposition décide.
  // « Ibiza » est toujours accessible d'un toucher. « Autour de moi » prend la position du téléphone :
  // près de Mykonos, Tulum, Miami ou Dubaï, on voit cette destination ; ailleurs (Toulon, Marseille…),
  // les DJ déclarés et les spots signalés autour de soi. Démo : ?pos=mykonos|tulum|miami|dubai|toulon|ibiza
  const POS_DEMO = { ibiza: [38.95, 1.42], mykonos: [37.44, 25.35], tulum: [20.17, -87.46], miami: [25.79, -80.15], dubai: [25.10, 55.17], phuket: [7.89, 98.30], toulon: [43.1242, 5.928] };
  const distKm = (a, b) => { const r = Math.PI / 180, dlat = (b[0] - a[0]) * r, dlng = (b[1] - a[1]) * r, h = Math.sin(dlat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dlng / 2) ** 2; return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h)))); };
  state.mode = store.get('mode', 'geo');
  state.zoneGeo = { dest: 'local', nom: 'Toulon', approx: true };
  // La ville du profil règle la zone « autour de moi » au démarrage (le GPS, s'il répond, la remplace)
  try { const pv = state.profil && state.profil.ville && (window.VILLES || []).find((x) => sansAccent(x[0]).toLowerCase() === sansAccent(state.profil.ville).toLowerCase()); if (pv) { state.zoneGeo = { dest: 'local', nom: pv[0], approx: false }; DEST.local.centre = [pv[2], pv[3]]; } } catch (e) { /* pas de ville */ }
  function zoneDe(pos, approx, nomVille) {
    const proche = DESTS.filter((d) => !d.local && !d.selectionManuelle).map((d) => ({ d, km: distKm(pos, d.centre) })).sort((a, b) => a.km - b.km)[0];
    if (proche && proche.km < 80) return { dest: proche.d.id, nom: proche.d.nom, approx };
    DEST.local.centre = pos;
    return { dest: 'local', nom: nomVille || 'près de toi', approx };
  }
  // Destinations du monde sous le logo : Ibiza en premier, puis les autres. Le point dit si c'est la saison ce mois-ci.
  const DRAPEAUX = { ibiza: '🇪🇸', mykonos: '🇬🇷', tulum: '🇲🇽', miami: '🇺🇸', dubai: '🇦🇪', phuket: '🇹🇭', 'santa-catarina': '🇧🇷' };
  // Menu « … saison » : Ibiza en tête, un toucher déroule les autres saisons de DJ
  function majDestLigne() {
    const z = $('#dest-ligne'); if (!z) return;
    const actif = state.mode !== 'geo' && DEST[state.dest] && !DEST[state.dest].local ? DEST[state.dest] : null, aff = actif || DEST.ibiza;
    const html = `<button class="dest-menu-btn ${actif ? 'on' : ''}" id="dest-menu-btn" aria-expanded="${!!state.menuDest}" aria-controls="dest-menu">
        <span class="dp-drapeau" aria-hidden="true">${DRAPEAUX[aff.id]}</span><b>${esc(aff.nom)} saison</b>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
      <div class="dest-menu" id="dest-menu" ${state.menuDest ? '' : 'hidden'} role="menu">
        ${DESTS.filter((d) => !d.local).map((d) => `<button class="dm-ligne ${aff.id === d.id ? 'on' : ''}" role="menuitem" data-dest-puce="${d.id}">
          <span class="dp-drapeau" aria-hidden="true">${DRAPEAUX[d.id] || '🌍'}</span><span class="dm-nom"><b>${esc(d.nom)} saison</b><small>${esc(d.saison)}</small></span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`).join('')}
      </div>`;    if (z._html !== html) { z._html = html; z.innerHTML = html; } // pas de redessin inutile (le menu ne clignote pas)
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('#dest-menu-btn')) { state.menuDest = !state.menuDest; majDestLigne(); return; }
    if (state.menuDest && !e.target.closest('#dest-menu')) { state.menuDest = false; majDestLigne(); }
  });
  function choisirDestMonde(id) {
    if (!DEST[id]) return;
    state.mode = id === 'ibiza' ? 'ibiza' : 'monde'; store.set('mode', state.mode);
    changerDest(id);
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-dest-puce]'); if (b) { state.menuDest = false; state.vueAcc = 'liste'; store.set('vueAcc', 'liste'); choisirDestMonde(b.dataset.destPuce); setTab('live'); window.scrollTo(0, 0); const sc = $('#screen-live'); if (sc) sc.scrollTop = 0; } });
  function majModeUI() {
    majDestLigne();
    document.querySelectorAll('[data-mode]').forEach((b) => { const on = b.dataset.mode === state.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const z = $('#mode-zone'); if (z) z.textContent = state.zoneGeo.nom + (state.zoneGeo.approx ? ' (démo)' : '');
  }
  function choisirMode(mode) {
    // « Autour de moi » après une ville cherchée : on revient à la vraie position du téléphone
    if (mode === 'geo' && state.villeChoisie) { state.villeChoisie = false; state.mode = 'geo'; store.set('mode', 'geo'); state.zoneGeo = { dest: 'local', nom: 'près de toi', approx: false }; localiser(); return; }
    state.mode = mode; store.set('mode', mode);
    changerDest(mode === 'ibiza' ? 'ibiza' : state.zoneGeo.dest);
    if (mode === 'geo') localiser(true);
  }
  function localiser(force) {
    const demo = new URLSearchParams(location.search).get('pos');
    if (demo && POS_DEMO[demo]) { state.zoneGeo = zoneDe(POS_DEMO[demo], true, demo === 'toulon' ? 'Toulon' : null); if (state.mode === 'geo') changerDest(state.zoneGeo.dest); else majModeUI(); return; }
    if (state.mode === 'geo' && !force) changerDest(state.zoneGeo.dest);
    if (!navigator.geolocation) { if (force) toast('Ton téléphone ne donne pas sa position à cette page'); return; }
    if (force) toast('Je te localise…');
    navigator.geolocation.getCurrentPosition((p) => {
      const lat = p.coords.latitude, lng = p.coords.longitude;
      state.maPos = { lat, lng, acc: p.coords.accuracy, t: Date.now() };
      if (state.tab === 'checkin') renderCheckin();
      if (state.villeChoisie) { dessinerMoi(); return; }
      state.zoneGeo = zoneDe([lat, lng], false, villeProche(lat, lng));
      if (state.mode === 'geo') {
        changerDest(state.zoneGeo.dest);
        if (map && DEST[state.zoneGeo.dest].local) map.fitBounds(L.latLng(lat, lng).toBounds(100000), { animate: false }); // « Ma position » : 50 km autour de toi
      } else majModeUI();
      dessinerMoi();
      if (map && state.tab === 'map' && !state.carteMonde) { map.fitBounds(L.latLng(lat, lng).toBounds(100000), { animate: false }); renderMap(); } // 50 km autour de toi
      if (force) toast('📍 ' + (state.zoneGeo.dest === 'local' ? 'Te voilà : ' + state.zoneGeo.nom : 'Destination ' + DEST[state.zoneGeo.dest].nom));
    }, (err) => {
      if (!force) return;
      toast(err && err.code === 1
        ? 'Position refusée. Autorise-la : Réglages › Confidentialité › Service de localisation › Safari, puis réessaie.'
        : 'Position introuvable pour l\'instant. Réessaie dans un moment.');
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: force ? 0 : 60000 });
  }
  document.addEventListener('click', (e) => { const m = e.target.closest('[data-mode]'); if (m) choisirMode(m.dataset.mode); });

  // ---------- Spots signalés : un DJ hors des lieux répertoriés (bar du port, terrasse, bateau, rue…)
  // Le spot est créé à la position du téléphone, visible tout de suite pour son auteur, public après
  // 2 confirmations de personnes à proximité, et il s'efface 3 h après la dernière confirmation.
  // Un bateau bouge : chaque confirmation met à jour sa position.
  const TYPES_SPOT = { club: 'Discothèque', bar: 'Bar', resto: 'Restaurant', plage: 'Plage', rooftop: 'Rooftop', bateau: 'Bateau', rue: 'Rue · place' };
  const DUREE_SPOT = 3 * 3600 * 1000, SEUIL_SPOT = 2;
  // Test réel : la démo est coupée par défaut ; ?demo=1 dans l'adresse la remet
  const SANS_DEMO = !/[?&]demo=1/.test(location.search);
  const SPOTS_DEMO = () => {
    const now = Date.now();
    if (SANS_DEMO) return [];
    return [
      { id: 'demo-port', demo: true, dest: 'ibiza', type: 'bar', nom: 'Terrasse du port', dj: 'DJ local, house', lat: 38.9107, lng: 1.4372, t: now - 50 * 60000, maj: now - 12 * 60000, conf: 4, par: 'ibz_nights' },
      { id: 'demo-bateau', demo: true, dest: 'ibiza', type: 'bateau', nom: 'Catamaran sunset', dj: '', lat: 38.9185, lng: 1.4565, t: now - 35 * 60000, maj: now - 6 * 60000, conf: 2, par: 'sunset.lover',
        trace: [[38.9095, 1.4460], [38.9140, 1.4520]] },
      { id: 'demo-mourillon', demo: true, dest: 'local', type: 'plage', nom: 'Plage du Mourillon', dj: 'DJ Sunny, house', lat: 43.1068, lng: 5.9448, t: now - 40 * 60000, maj: now - 9 * 60000, conf: 5, note: 4, par: 'lea_83' },
      { id: 'demo-rooftop', demo: true, dest: 'local', type: 'rooftop', nom: 'Rooftop du centre', dj: '', lat: 43.1242, lng: 5.9292, t: now - 25 * 60000, maj: now - 4 * 60000, conf: 3, note: 5, par: 'max.tln' }
    ];
  };
  let SPOTS = store.get('spots', []).concat(SPOTS_DEMO());
  const sauverSpots = () => store.set('spots', SPOTS.filter((s) => !s.demo));
  // Un signalement est actif 3 h après son dernier bang (11/12/2026 : validé à 3 Bangers + stories → reste « Fermée » dans le Check-in jusqu'à 8 h)
  const spotActif = (s) => Date.now() - s.maj < DUREE_SPOT;
  const spotPublic = (s) => s.conf >= SEUIL_SPOT;
  // Un signalement pas encore validé se voit aussi par les Bangers à moins de 2 km : ce sont eux qui peuvent le confirmer sur place
  const spotProche = (s) => !!(state.maPos && Date.now() - state.maPos.t < 600000 && distKm([state.maPos.lat, state.maPos.lng], [s.lat, s.lng]) <= 2);
  const spotsConfirmes = () => store.get('spotsConfirmes', {});
  const spotsVisibles = () => SPOTS.filter((s) => s.dest === state.dest && spotActif(s) && (spotPublic(s) || s.mien || spotProche(s)));
  const ilYa = (ms) => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'à l\'instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.floor(m / 60)} h` : `il y a ${Math.floor(m / 1440)} j`; };
  const iconeSpot = (s) => djInconnu(s) ? L.divIcon({ className: 'pin-dj pin-inconnu', iconSize: [44, 48], iconAnchor: [22, 47], html: `<img src="${PIN_INCONNU}" alt="">` }) : L.divIcon({ className: 'pin-lieu pin-spot', iconSize: [44, 48], iconAnchor: [22, 47], html: `<img src="${pinSpot(s)}" alt="">` }) || L.divIcon({ className: 'spot-pin' + (s.type === 'bateau' ? ' bateau' : '') + (spotPublic(s) ? '' : ' attente'), iconSize: [30, 30], iconAnchor: [15, 15],
    html: s.type === 'bateau'
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17h18l-2 3H5z"/><path d="M12 3v11M12 4l6 9h-6"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7"/></svg>' });

  function popupSpot(s) {
    const n = s.note || 0, c = s.conf || 0, v = n >= 4 && c >= 3 ? ['Ça vaut le coup', 'top'] : n >= 3 || c >= 2 ? ['Sympa', 'bien'] : ['À vérifier', 'bof'];
    return entreeBulle({ k: 'spot', lieu: esc(s.nom || TYPES_SPOT[s.type]), etat: 'Spot', tete: `<span class="pb-ico spot">${TYPES_SPOT[s.type].slice(0, 1)}</span>`, t: s.dj || 'DJ inconnu',
      heure: `Signalé à ${hm(s.t)} par @${esc(s.par || 'un Banger')}`,
      bang: spotPublic(s) ? `${tetesBangers(c + 1, s.id)}<span><b>${c + 1} Bangers</b> y sont${n ? ' · ' + '★'.repeat(n) : ''}</span><span class="pb-vaut ${v[1]}">${v[0]}</span>` : `<span><b>${s.mien ? 'Ton signalement' : 'À confirmer'}</b> · en attente ${Math.min(c, SEUIL_SPOT) + 1}/${SEUIL_SPOT + 1} Bangers${s.mien ? '' : ' · tu y es ? confirme'}</span>`,
      actions: `${s.gid ? `<div class="g-bulle" data-gphoto="${esc(s.gid)}"></div>` : ''}<div class="pb-actions"><button class="pb-btn plein" data-spot-ok="${s.id}">${s.type === 'bateau' ? 'Je suis à bord' : 'J\'y suis : il joue'}</button></div>${s.mien && !spotPublic(s) ? `<button class="lien-demo" data-spot-autre="${s.id}">Démo : un autre utilisateur confirme</button>` : ''}` });
  }
  function marqueursSpots() {
    SPOTS.filter((s) => spotActif(s) && (spotPublic(s) || s.mien || spotProche(s)) && dansZoneCarte(s.lat, s.lng)).forEach((s) => {
      if (s.type === 'bateau' && s.trace && s.trace.length) {
        L.polyline(s.trace.concat([[s.lat, s.lng]]), { color: '#B58CFF', weight: 2, dashArray: '4 6', opacity: .8 }).addTo(layer);
      }
      const m = L.marker([s.lat, s.lng], { icon: iconeSpot(s), zIndexOffset: 500 }).bindPopup(popupSpot(s), OPT_BULLE);
      ficheSpotCarte(s); m.__fiche = 'p:' + s.id; m.addTo(layer);
    });
  }
  function blocSpots() {
    const ss = spotsVisibles().sort((a, b) => b.maj - a.maj);
    if (!ss.length) return '';
    return `<div class="section-title">Signalés par les Bangers <small>hors des lieux répertoriés</small></div><div class="acc-rang dc-rang">` + ss.map((s) => `<button class="dc-carte dc-spot" data-spot-voir="${s.id}">
      <span class="dc-art"><span class="dc-badge">${spotPublic(s) ? (s.type === 'bateau' ? 'En mer' : 'Signalé') : 'En attente'}</span>
        <span class="dc-type">${esc(TYPES_SPOT[s.type] || 'Spot')}</span><b class="dc-nom">${esc(s.dj || 'DJ inconnu')}</b><span class="dc-lieu">${esc(s.nom || TYPES_SPOT[s.type] || '')}</span></span>
      <span class="dc-bas"><small>Signalé ${ilYa(s.maj)}${s.note ? ' · ' + s.note + '/5' : ''}</small><small>${spotPublic(s) ? 'Confirmé par ' + s.conf : 'À confirmer'}</small></span></button>`).join('') + '</div>';
  }

  // Signaler : la position est prise automatiquement. Si on est dans un lieu connu (moins de 150 m),
  // il est proposé d'office : il ne reste qu'à taper le nom du DJ. Sinon, on choisit juste le type d'endroit.
  let posSpot = null;
  const lieuxIci = () => state.dest === 'ibiza' ? D.lieux : Object.values(LIEUX_DEST).filter((l) => l.dest === state.dest);
  // Tous les lieux publics référencés (clubs, beach clubs, bars, restos de l'appli et de l'agenda), pour « Un DJ joue ici »
  function lieuxPublics() {
    const xs = [];
    D.lieux.forEach((l) => l.lat != null && xs.push({ id: l.id, nom: l.nom, lat: l.lat, lng: l.lng, type: l.type, zone: l.zone, src: 'ibiza', dest: 'ibiza' }));
    Object.values(LIEUX_DEST).forEach((l) => l.lat != null && xs.push({ id: l.id, nom: l.nom, lat: l.lat, lng: l.lng, type: l.type, zone: l.zone || '', style: l.style, src: 'dest', dest: l.dest }));
    // Type d'un lieu de l'Agenda d'après ses soirées (bar, resto, salle de concert…), pour une étiquette juste dans la liste Banger
    const typeSoirees = {}; (SUD.soirees || []).forEach((x) => { if (!typeSoirees[x.lieu]) typeSoirees[x.lieu] = x.type; });
    const LIB_TYPE = { club: ['club', 'Club'], bar: ['bar', 'Bar'], restaurant: ['bar', 'Restaurant'], concert: ['club', 'Salle de concert'], festival: ['club', 'Festival'] };
    Object.entries(SUD.lieux || {}).forEach(([id, l]) => { if (l.lat == null) return; const t = LIB_TYPE[typeSoirees[id]] || ['club', 'Lieu de soirée'];
      xs.push({ id, nom: l.nom, lat: l.lat, lng: l.lng, type: t[0], genre: t[0], lib: t[1], zone: l.ville || '', src: 'sud', dest: 'local' }); });
    DISCOS.forEach((c) => xs.push({ id: 'c:' + c.id, nom: c.nom, lat: c.lat, lng: c.lng, type: 'club', genre: 'club', lib: 'Discothèque', zone: c.ville || '', src: 'osm', dest: 'local' }));
    // Un même lieu peut venir de l'Agenda et de la liste des discothèques (« La Chrysalide » / « Chrysalide ») : un seul exemplaire, à 3 km près
    const nomCourt = (n) => sansAccent(String(n || '')).toLowerCase().replace(/^(le|la|les|l')\s*|\b(club|discotheque|bar)\b/g, '').replace(/[^a-z0-9]/g, '');
    const gardes = []; return xs.filter((l) => { const k = nomCourt(l.nom);
      if (gardes.some((g) => g.k === k && distKm([g.lat, g.lng], [l.lat, l.lng]) < 3)) return false; gardes.push({ k, lat: l.lat, lng: l.lng }); return true; });
  }
  // Rayon : 100 m autour de la vraie position GPS ; 1,5 km en démo (sans GPS, position = centre de la carte)
  const rayonSpot = () => 0.03; // 30 m autour du lieu pour valider une story ou une soirée (08/12/2026)
  // Lieux publics réels autour (OpenStreetMap, gratuit, sans clé) : bars, restos, cafés, boîtes, beach clubs
  const OSM_TYPES = { nightclub: ['club', 'Club'], bar: ['bar', 'Bar'], pub: ['bar', 'Pub'], biergarten: ['bar', 'Bar'], restaurant: ['bar', 'Restaurant'], cafe: ['bar', 'Café'], fast_food: ['bar', 'Snack'], beach_resort: ['beach', 'Beach club'], dance: ['club', 'Salle de danse'] };
  const avecDelai = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
  // 1) Nominatim (OpenStreetMap) : recherche par type de lieu dans un petit carré autour de toi ; 2) Overpass en secours
  async function lieuxOsm(lat, lng, metres) {
    const d = metres / 111000, dl = d / Math.cos(lat * Math.PI / 180), xs = [];
    for (const k of ['bar', 'pub', 'restaurant', 'nightclub', 'cafe']) {
      try { const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&amenity=${k}&viewbox=${lng - dl},${lat + d},${lng + dl},${lat - d}&bounded=1&limit=40&accept-language=fr`, { signal: avecDelai(7000) });
        if (r.ok) (await r.json()).forEach((x) => { if (!x.name) return; const ty = OSM_TYPES[x.type] || OSM_TYPES[k] || ['bar', 'Lieu'];
          xs.push({ id: 'osm-' + x.osm_type + x.osm_id, nom: x.name, lat: +x.lat, lng: +x.lon, type: ty[0] === 'club' ? 'club' : 'bar', genre: ty[0], lib: ty[1],
            zone: String(x.display_name || '').split(',').slice(1, 3).join(',').trim(), src: 'osm', dest: state.dest === 'ibiza' ? 'ibiza' : 'local' }); });
      } catch (e) { /* on continue avec le type suivant */ }
    }
    if (xs.length) return xs;
    const q = `[out:json][timeout:10];(nwr(around:${metres},${lat},${lng})[amenity~"^(bar|pub|restaurant|nightclub|cafe|biergarten|fast_food)$"][name];nwr(around:${metres},${lat},${lng})[leisure~"^(beach_resort|dance)$"][name];);out center tags 40;`;
    try { const r = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(q), { signal: avecDelai(8000) }); const j = r.ok ? await r.json() : { elements: [] };
      return (j.elements || []).map((x) => { const t = x.tags || {}, k = t.amenity || t.leisure, ty = OSM_TYPES[k] || ['bar', 'Lieu'];
        const la = x.lat != null ? x.lat : x.center && x.center.lat, lo = x.lon != null ? x.lon : x.center && x.center.lon;
        return la == null ? null : { id: 'osm-' + x.type + x.id, nom: t.name, lat: la, lng: lo, type: ty[0] === 'beach' ? 'plage' : ty[0] === 'club' ? 'club' : 'bar', genre: ty[0], lib: ty[1],
          zone: [t['addr:street'], t['addr:city']].filter(Boolean).join(', '), src: 'osm', dest: state.dest === 'ibiza' ? 'ibiza' : 'local' }; }).filter(Boolean);
    } catch (e) { return []; }
  }
  // Google Places (essai) : boîtes, bars, pubs, karaokés ; les restaurants seulement s'ils ont de la musique live.
  // On ne garde que l'identifiant Google du lieu ; la photo est redemandée à Google à chaque affichage, avec le nom de l'auteur.
  const GKEY = (window.BANZIC_GOOGLE || {}).cle;
  const G_NUIT = { night_club: ['club', 'Boîte de nuit'], dance_hall: ['club', 'Salle de danse'], bar: ['bar', 'Bar'], pub: ['bar', 'Pub'], wine_bar: ['bar', 'Bar à vin'], cocktail_bar: ['bar', 'Bar à cocktails'],
    lounge_bar: ['bar', 'Lounge'], karaoke: ['bar', 'Karaoké'], brewpub: ['bar', 'Brasserie'], bar_and_grill: ['bar', 'Bar'] };
  const gPhotoUrl = (ph, w) => ph && GKEY ? `https://places.googleapis.com/v1/${ph.name}/media?maxWidthPx=${w || 480}&key=${GKEY}` : '';
  const gAuteur = (ph) => ((ph && ph.authorAttributions) || [])[0] || null;
  const gMapsUrl = (gid) => 'https://www.google.com/maps/place/?q=place_id:' + encodeURIComponent(gid);
  async function lieuxGoogle(lat, lng, metres) {
    if (!GKEY) return [];
    try {
      const r = await fetch('https://places.googleapis.com/v1/places:searchNearby', { method: 'POST', signal: avecDelai(8000),
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': GKEY, 'X-Goog-FieldMask': 'places.id,places.displayName,places.primaryType,places.location,places.photos,places.liveMusic,places.shortFormattedAddress' },
        body: JSON.stringify({ includedTypes: ['night_club', 'bar', 'pub', 'wine_bar', 'karaoke', 'dance_hall', 'restaurant'], maxResultCount: 20, rankPreference: 'DISTANCE', languageCode: 'fr',
          locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius: Math.min(50000, Math.max(100, metres)) } } }) });
      if (!r.ok) return [];
      const j = await r.json();
      return (j.places || []).map((p) => {
        const nuit = G_NUIT[p.primaryType]; if (!nuit && p.liveMusic !== true) return null;
        const ty = nuit || ['bar', 'Musique live'];
        return { id: 'g-' + p.id, gid: p.id, nom: (p.displayName || {}).text || 'Lieu', lat: p.location.latitude, lng: p.location.longitude, type: ty[0] === 'club' ? 'club' : 'bar', genre: ty[0],
          lib: ty[1] + (nuit && p.liveMusic ? ' · musique live' : ''), zone: p.shortFormattedAddress || '', src: 'google', dest: state.dest === 'ibiza' ? 'ibiza' : 'local', photo: (p.photos || [])[0] || null };
      }).filter(Boolean);
    } catch (e) { return []; }
  }
  // Photo Google d'un lieu déjà choisi : gardée seulement le temps de la session, jamais enregistrée
  const G_PHOTOS = {};
  async function photoGoogle(gid) {
    if (!GKEY || !gid) return null;
    if (G_PHOTOS[gid] !== undefined) return G_PHOTOS[gid];
    try { const r = await fetch('https://places.googleapis.com/v1/places/' + encodeURIComponent(gid), { headers: { 'X-Goog-Api-Key': GKEY, 'X-Goog-FieldMask': 'photos' } });
      const j = r.ok ? await r.json() : {}; return (G_PHOTOS[gid] = (j.photos || [])[0] || null); } catch (e) { return null; }
  }
  // Retrouver un lieu dans Google Maps par son nom (et sa position) : on ne garde que son identifiant Google
  const G_IDS = store.get('gids', {});
  const cleLieuG = (l) => sansAccent(l.nom || '').toLowerCase() + '|' + (l.lat != null ? (+l.lat).toFixed(3) + ',' + (+l.lng).toFixed(3) : '');
  async function gidPour(l) {
    if (!GKEY || !l || !l.nom) return null;
    const cle = cleLieuG(l);
    if (G_IDS[cle] !== undefined) return G_IDS[cle];
    try {
      const corps = { textQuery: [l.nom, l.adresse].filter(Boolean).join(' '), maxResultCount: 3, languageCode: 'fr' };
      if (l.lat != null) corps.locationBias = { circle: { center: { latitude: +l.lat, longitude: +l.lng }, radius: 2000 } };
      const r = await fetch('https://places.googleapis.com/v1/places:searchText', { method: 'POST', signal: avecDelai(8000),
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': GKEY, 'X-Goog-FieldMask': 'places.id,places.location,places.photos' }, body: JSON.stringify(corps) });
      if (!r.ok) return null;
      const p = ((await r.json()).places || []).find((x) => l.lat == null || distKm([+l.lat, +l.lng], [x.location.latitude, x.location.longitude]) < 0.4);
      if (p && G_PHOTOS[p.id] === undefined) G_PHOTOS[p.id] = (p.photos || [])[0] || null;
      G_IDS[cle] = p ? p.id : null; store.set('gids', G_IDS);
      return G_IDS[cle];
    } catch (e) { return null; }
  }
  const ficheGoogle = (ph, gid) => !gid ? '' : (ph ? `<figure class="g-photo"><img src="${gPhotoUrl(ph)}" alt="" loading="lazy"><figcaption><span>Photo${gAuteur(ph) ? ' : <a href="' + esc(gAuteur(ph).uri || '#') + '" target="_blank" rel="noopener">' + esc(gAuteur(ph).displayName || '') + '</a>' : ''}</span><span class="g-marque">Google Maps</span></figcaption></figure>` : '')
    + `<a class="g-lien" href="${gMapsUrl(gid)}" target="_blank" rel="noopener">Voir sur Google Maps</a>`;
  // Dans une bulle de la carte : la photo arrive quand la bulle s'ouvre
  function remplirPhotosGoogle(el) {
    (el ? el.querySelectorAll('[data-gphoto]') : []).forEach((z) => { if (z.dataset.ok) return; z.dataset.ok = 1; photoGoogle(z.dataset.gphoto).then((ph) => { z.innerHTML = ficheGoogle(ph, z.dataset.gphoto); }); });
  }
  function formSpot() {
    photoSpot = '';
    $('#panel-spot').innerHTML = '<div class="ps-titre"><b>BANGER</b><button type="button" class="ps-x" data-spot-fermer="1" aria-label="Fermer">×</button></div><p class="aide">Je cherche ta position…</p>';
    $('#panel-spot').hidden = false;
    positionSpot((lat, lng, src) => {
      const R = rayonSpot(src), fm = (km) => km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1).replace('.', ',') + ' km';
      const banzic = lieuxPublics().map((l) => ({ l, km: distKm([lat, lng], [l.lat, l.lng]) })).filter((o) => o.km <= R);
      const dessiner = (proches, cherche) => {
        proches = proches.sort((a, b) => a.km - b.km).slice(0, 25);
        const auto = proches[0] && proches[0].km < 0.05 ? proches[0].l : null;
        posSpot = { lat, lng, src, connu: (posSpot && posSpot.connu && proches.some((o) => o.l === posSpot.connu)) ? posSpot.connu : auto, proches };
        const lib = (l) => l.lib || ({ club: 'Club', pool: 'Pool party', bar: 'Bar', beach: 'Beach club' })[typeLieu(l)];
        const liste = proches.length ? proches.map(({ l, km }, i) => `<button type="button" class="ps-lieu${posSpot.connu === l ? ' on' : ''}" data-ps-lieu="${i}"><img src="${l.genre ? 'pins-lieux/' + l.genre + '.png' : pinLieu(l)}" alt=""><span><b>${esc(l.nom)}</b><small>${esc(lib(l))}${l.zone ? ' · ' + esc(String(l.zone).split('·')[0].trim()) : ''} · ${fm(km)}</small></span></button>`).join('')
          + (cherche ? '<p class="aide ps-cherche">Je cherche d\'autres lieux autour…</p>' : '')
          : cherche ? '<p class="aide ps-cherche">Je cherche les bars, restos et clubs autour de toi…</p>'
          : `<div class="ps-refus"><b>Aucun lieu public à moins de ${Math.round(R * 1000)} m</b><small>On ne peut banguer que dans un lieu public : club, bar, restaurant, beach club. Pas chez un particulier.</small></div>`;
        const deja = $('#form-spot');
        const html = `<button type="button" class="ps-ou ps-ou-btn" data-ps-ou="1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>
            <span id="ps-ou-txt">${posSpot.connu ? `Tu es à : <b>${esc(posSpot.connu.nom)}</b>` : proches.length ? '<b>Où es-tu ?</b> Choisis le lieu' : cherche ? '<b>Je cherche…</b>' : '<b>Lieu introuvable</b>'}</span><small>${proches.length} lieu${proches.length > 1 ? 'x' : ''} à ${Math.round(R * 1000) >= 1000 ? fm(R) : Math.round(R * 1000) + ' m'}</small></button>
          <div class="ps-lieux" id="ps-lieux"${posSpot.connu ? ' hidden' : ''}>${liste}</div>
          <div class="ps-gfiche" id="ps-gfiche">${posSpot.connu && posSpot.connu.gid ? ficheGoogle(posSpot.connu.photo, posSpot.connu.gid) : ''}</div>`;
        if (deja) { $('#ps-zone').innerHTML = html; deja.querySelector('.ps-suite').hidden = !proches.length; majDjIci(); return; }
        $('#panel-spot').innerHTML = `<form id="form-spot" novalidate>
          <div class="ps-titre"><b>BANGER</b><button type="button" class="ps-x" data-spot-fermer="1" aria-label="Fermer">×</button></div>
          <div class="ps-etape">1 · Le lieu</div>
          <div id="ps-zone">${html}</div>
          <div class="ps-suite"${proches.length ? '' : ' hidden'}>
          <div class="ps-etape">2 · Le DJ</div>
          <div class="ps-dj-ici" hidden></div>
          <div class="ps-soiree-ici" hidden></div>
          <div class="ps-dj-cartes">
            <button type="button" class="ps-dj-carte" data-ps-dj="connu" style="--pc:#FF8A3D"><i aria-hidden="true"></i><b>Je connais le DJ</b><small>J'écris son nom</small></button>
            <button type="button" class="ps-dj-carte" data-ps-dj="inconnu" style="--pc:#8A93AB"><i aria-hidden="true"></i><b>DJ inconnu</b><small>Je ne sais pas qui joue</small></button>
          </div>
          <input class="search ps-dj-champ" name="dj" maxlength="40" list="liste-djs-spot" placeholder="Nom du DJ" autocomplete="off" hidden>
          <datalist id="liste-djs-spot">${[...tousLesDjs().values()].slice(0, 300).map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
          <div class="ps-etape">3 · L'ambiance</div>
          <div class="ps-thermo"><span class="pst-titre">Quelle température ?</span>
            <div class="pst-rail"><input type="range" name="temp" min="0" max="2" step="1" value="1" aria-label="Température de la soirée" aria-valuetext="Moyen"></div>
            <div class="pst-labels"><span data-pst="0">Froid</span><span data-pst="1">Moyen</span><span data-pst="2">Chaud</span></div></div>
          <div class="ps-etape">4 · Un commentaire <small>(si tu veux)</small></div>
          <label class="ps-com"><span class="pst-titre">Un mot sur la soirée</span>
            <input class="search" name="com" maxlength="80" placeholder="Gros son, ça bouge bien…" autocomplete="off">
            <small class="aide">Éphémère : il s'efface à la fin du set, quand la barre de progression arrive au bout.</small></label>
          <p class="bz-bang-aide">↑ Appuie sur le gros bouton BANGER pour confirmer ta présence</p><button type="submit" class="bz-bang-submit-cache">Confirmer ma présence</button></div>
          <button type="button" class="alerte ps-retour" data-spot-fermer="1">← Annuler</button>
          <p class="aide">Seulement dans un lieu public (bar, resto, club, beach club). Lieux : Banzic, Google Maps et OpenStreetMap. Visible tout de suite pour toi ; validé pour tous quand 3 Bangers sur place l'auront confirmé.</p>
        </form>`;
        majDjIci();
      };
      posSpot = null;
      dessiner(banzic.slice(), true);
      lieuxGoogle(lat, lng, Math.round(R * 1000)).then((g) => g.length ? g : lieuxOsm(lat, lng, Math.round(R * 1000))).then((osm) => {
        const tous = banzic.slice();
        osm.forEach((l) => { const km = distKm([lat, lng], [l.lat, l.lng]); if (km > R) return; if (tous.some((o) => sansAccent(o.l.nom).toLowerCase() === sansAccent(l.nom).toLowerCase() && o.km < .3)) return; tous.push({ l, km }); });
        if ($('#panel-spot') && !$('#panel-spot').hidden) dessiner(tous, false);
      });
    });
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-ps-ou]')) { const l = $('#ps-lieux'); if (l) l.hidden = !l.hidden; return; }
    const b = e.target.closest('[data-ps-lieu]'); if (!b || !posSpot) return;
    const o = posSpot.proches[+b.dataset.psLieu]; if (!o) return;
    posSpot.connu = o.l;
    document.querySelectorAll('.ps-lieu').forEach((x) => x.classList.toggle('on', x === b));
    $('#ps-ou-txt').innerHTML = `Tu es à : <b>${esc(o.l.nom)}</b>`;
    { const z = $('#ps-gfiche'); if (z) z.innerHTML = o.l.gid ? ficheGoogle(o.l.photo, o.l.gid) : ''; }
    majDjIci();
    setTimeout(() => { const l = $('#ps-lieux'); if (l) l.hidden = true; }, 250);
  });
  // Note en vinyles : les vinyles jusqu'à celui touché s'allument
  const NOTE_MOTS = ['', 'Bof', 'Moyen', 'Bien', 'Top', 'Très bien'];
  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-ps-dj]'); if (!c) return;
    document.querySelectorAll('#form-spot .ps-dj-carte').forEach((x) => x.classList.toggle('on', x === c));
    const champ = document.querySelector('#form-spot .ps-dj-champ'); if (!champ) return;
    if (c.dataset.psDj === 'connu') { champ.hidden = false; champ.focus(); } else { champ.value = ''; champ.hidden = true; }
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ps-lineup]'); if (!b) return;
    document.querySelectorAll('#form-spot .psi-dj').forEach((x) => x.classList.toggle('on', x === b));
    const ch = document.querySelector('#form-spot .ps-dj-champ'); if (ch) ch.value = b.dataset.psLineup;
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-ps-nom]')) return; const c = document.querySelector('#form-spot .ps-nom-champ'); if (c) { c.hidden = false; c.focus(); } });
  document.addEventListener('change', (e) => {
    if (!e.target.matches('input[name=note]') || !e.target.closest('.ps-vinyles')) return;
    const n = +e.target.value, fm = e.target.closest('form');
    fm.querySelectorAll('.ps-vinyle').forEach((v, i) => v.classList.toggle('on', i < n));
    const t = fm.querySelector('.ps-note-txt'); if (t) t.textContent = '· ' + NOTE_MOTS[n];
    const b = fm.querySelector('.nd-envoyer'); if (b) b.disabled = false;
  });
  function positionSpot(cb) {
    const c = map.getCenter(), d = DEST[state.dest];
    const repli = () => (state.maPos && Date.now() - state.maPos.t < 120000) ? cb(state.maPos.lat, state.maPos.lng, 'gps') : cb(c.lat, c.lng, 'centre');
    if (!navigator.geolocation) return repli();
    navigator.geolocation.getCurrentPosition((p) => {
      const loin = Math.abs(p.coords.latitude - d.centre[0]) > .5 || Math.abs(p.coords.longitude - d.centre[1]) > .5;
      state.maPos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() }; dessinerMoi();
      cb(p.coords.latitude, p.coords.longitude, 'gps'); // toujours la vraie position si le téléphone la donne
    }, repli, { timeout: 5000, maximumAge: 60000 });
  }
  // Un DJ déjà déclaré à ce lieu (à moins de 80 m) ? Il est reconnu : on confirme simplement, sans « Je connais / DJ inconnu »
  const spotIci = (l) => !l || l.lat == null ? null : SPOTS.find((s) => !s.mien && spotActif(s) && s.type !== 'bateau' && (distKm([+l.lat, +l.lng], [s.lat, s.lng]) < 0.08 || (posSpot && posSpot.src === 'gps' && distKm([posSpot.lat, posSpot.lng], [s.lat, s.lng]) < 0.08))) || null;
  const declIci = (l) => !l ? null : DECLS.find((x) => declActive(x) && (() => { const ll = lieuDe(x); return ll && ll.lat != null && distKm([l.lat, l.lng], [ll.lat, ll.lng]) < 0.08; })()) || null;
  // Une soirée annoncée en ce moment dans ce lieu (même endroit, à 150 m près) : on la montre, avec son line-up à toucher
  const soireeIci = (l) => !l || l.lat == null ? null : SUD.soirees.find((ev) => { const ll = SUD.lieux[ev.lieu];
    return ll && ll.lat != null && distKm([+l.lat, +l.lng], [ll.lat, ll.lng]) <= 0.15 && soireeCheckinVisible(ev, Date.now(), false) && ev.date <= iso(new Date()); }) || null;
  function majDjIci() {
    const f = $('#form-spot'); if (!f || !posSpot) return;
    const sv = !declIci(posSpot.connu) && soireeIci(posSpot.connu), zs = f.querySelector('.ps-soiree-ici');
    if (zs) {
      const lu = sv ? djsDe(sv.djs) : [];
      zs.hidden = !sv;
      zs.innerHTML = !sv ? '' : `<div class="psi-tete"><small>Ce soir ici</small><b>${esc(sv.nom)}</b></div>`
        + (lu.length ? `<p class="psi-q">Qui est aux platines en ce moment ?</p><div class="psi-djs">${lu.map((n) => `<button type="button" class="psi-dj" data-ps-lineup="${esc(n)}"><span class="psi-av">${avatarDj(n)}</span><b>${esc(n)}</b></button>`).join('')}
          <button type="button" class="psi-dj psi-inconnu" data-ps-lineup=""><span class="psi-av psi-av-inconnu" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/><path d="M10.6 6.6a1.6 1.6 0 1 1 2.2 1.5c-.5.2-.8.6-.8 1.1"/><circle cx="12" cy="11.3" r=".3" fill="currentColor"/></svg></span><b>DJ inconnu</b></button></div>` : '');
      const c = f.querySelector('.ps-dj-cartes'), ch = f.querySelector('.ps-dj-champ');
      if (sv && lu.length) { c.hidden = true; ch.hidden = true; ch.value = ''; return; }
    }
    const x = declIci(posSpot.connu), d = x && djDe(x), z = f.querySelector('.ps-dj-ici'), c = f.querySelector('.ps-dj-cartes'), ch = f.querySelector('.ps-dj-champ');
    if (x && d) { z.hidden = false; z.innerHTML = `<span class="pdi-av">${avatarDj(d.nom)}</span><span><small>Déjà annoncé ici</small><b>${esc(d.nom)} joue ici</b></span>`; c.hidden = true; ch.hidden = true; f.querySelector('[type=submit]').textContent = 'Confirmer ma présence'; }
    else { z.hidden = true; c.hidden = false; f.querySelector('[type=submit]').textContent = 'Confirmer ma présence'; }
    const sp = !x && spotIci(posSpot.connu);
    if (sp) { z.hidden = false; z.innerHTML = `<span class="pdi-av">${avatarDj(sp.dj || '?')}</span><span><small>Déjà signalé ici par @${esc(sp.par || 'un Banger')} · ${spotPublic(sp) ? 'validé' : 'en attente ' + (Math.min(sp.conf || 0, SEUIL_SPOT) + 1) + '/' + (SEUIL_SPOT + 1) + ' Bangers'}</small><b>${esc(sp.dj || 'DJ inconnu')} joue ici</b></span>`; c.hidden = true; ch.hidden = true; f.querySelector('[type=submit]').textContent = 'Je confirme, j\'y suis'; }
  }
  let photoSpot = '';
  document.addEventListener('change', (e) => {
    if (e.target.name === 'temp' && e.target.closest('#form-spot')) { const v = +e.target.value; e.target.setAttribute('aria-valuetext', ['Froid', 'Moyen', 'Chaud'][v]); e.target.closest('.ps-thermo').dataset.v = v; return; }
    if (!e.target.matches('[data-ps-photo]')) return;
    const fi = e.target.files && e.target.files[0]; if (!fi) return;
    const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => {
      const k = Math.min(1, 720 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); photoSpot = c.toDataURL('image/jpeg', .72);
      const cad = $('#psp-cadre'); if (cad) cad.innerHTML = `<img src="${photoSpot}" alt="">`; }; img.src = r.result; }; r.readAsDataURL(fi);
  });
  document.addEventListener('input', (e) => { if (e.target.name === 'temp' && e.target.closest('#form-spot')) e.target.closest('.ps-thermo').dataset.v = e.target.value; });
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'form-spot') return;
    e.preventDefault();
    const fd = new FormData(e.target);
    validerBang({ dj: String(fd.get('dj') || '').trim(), note: fd.get('note') ? +fd.get('note') : null, temp: fd.get('temp'), com: fd.get('com'), nom: fd.get('nom'), type: fd.get('type') });
  });
  // Valider un bang (formulaire BANGER ou story BANGER) : mêmes règles, mêmes compteurs. Renvoie false si refusé.
  function validerBang(o) {
    if (!AUTH.session()) { toast(invitCompte('banguer une soirée')); setTab('profil'); return false; }
    const f = { get: (k) => (o[k] == null ? null : o[k]) }, dj = String(o.dj || '').trim(), note = o.note || null;
    const { lat, lng, src, connu } = posSpot || {};
    if (!connu) { toast('Choisis d\'abord le lieu public où tu es : on ne bangue pas chez un particulier'); const l = $('#ps-lieux'); if (l) l.hidden = false; return false; }
    if (src !== 'gps' || !Number.isFinite(Number(connu.lat)) || !Number.isFinite(Number(connu.lng)) || distKm([lat, lng], [Number(connu.lat), Number(connu.lng)]) > rayonSpot()) {
      toast('Active le GPS et rapproche-toi du lieu pour confirmer ta présence.'); return false;
    }
    $('#panel-spot').hidden = true;
    { const x = declIci(connu); if (x) { x.conf = (x.conf || 0) + 1; const com = String(f.get('com') || '').trim().slice(0, 80), tp = f.get('temp') != null ? +f.get('temp') : 1;
      (x.avisSoir = x.avisSoir || []).push({ temp: tp, com, t: Date.now() }); x.temp = tp; if (com) x.com = com; sauverDecls(); BDD.banguer('declarations', x.id, tp, com);
      BANG_LIEU[connu.id] = (BANG_LIEU[connu.id] || 0) + 1; store.set('bangLieu', BANG_LIEU); renderMap(); toast('Banguérisé : tu confirmes que ' + ((djDe(x) || {}).nom || 'le DJ') + ' joue ici'); return; } }
    // Quelqu'un a déjà signalé ce lieu : on confirme son signalement (une seule fois par téléphone), sans en créer un deuxième
    { const sp = spotIci(connu); if (sp) { const deja = spotsConfirmes();
      if (deja[sp.id]) { toast('Tu as déjà confirmé ce signalement'); return; }
      deja[sp.id] = Date.now(); store.set('spotsConfirmes', deja);
      const tp = f.get('temp') != null ? +f.get('temp') : null, com = String(f.get('com') || '').trim().slice(0, 80);
      sp.conf = (sp.conf || 0) + 1; sp.maj = Date.now(); sauverSpots(); BDD.banguer('spots', sp.id, tp, com || null);
      renderMap(); toast(spotPublic(sp) ? 'Banguérisé : soirée validée, elle est visible par tous' : 'Merci : ' + (Math.min(sp.conf, SEUIL_SPOT) + 1) + '/' + (SEUIL_SPOT + 1) + ' Bangers, encore ' + (SEUIL_SPOT - sp.conf) + ' pour la valider'); return; } }
    // Un bang sur une soirée déjà annoncée alimente son compteur, sans créer
    // une nouvelle ligne « Spot » dans le Check-in.
    const soireeDuLieu = soireeIci(connu);
    if (soireeDuLieu) {
      const key = 's:' + soireeDuLieu.id;
      const votes = store.get('bangSoireesMoi', {});
      if (votes[key]) { toast('Tu as déjà bangué cette soirée'); renderCheckin(); return; }
      votes[key] = Date.now();
      store.set('bangSoireesMoi', votes);
      const counts = store.get('bangSoirees', {});
      counts[key] = (counts[key] || 0) + 1;
      store.set('bangSoirees', counts);
      BDD.bangSoiree(key + '|' + jourSortie(Date.now()), dj); setTimeout(BDD.chargerBangs, 800);
      if (dj) { const pl = store.get('auxPlatines', {}); pl[key] = { nom: dj, t: Date.now() }; store.set('auxPlatines', pl); } // le DJ touché dans le line-up
      sonBanger();
      renderCheckin();
      toast('Bang ajouté à ' + soireeDuLieu.nom + (dj ? ' · ' + dj + ' aux platines' : '') + ' · compteur mis à jour');
      return;
    }
    // Bang dans une discothèque sans soirée annoncée : il compte pour son bandeau du Check-in (« BANGERS À CONFIRMER »)
    { const cl = (window.DISCOTHEQUES || []).find((c) => distKm([+connu.lat, +connu.lng], [c[2], c[3]]) < 0.15);
      if (cl) { const key = 'c:' + cl[0], votes = store.get('bangSoireesMoi', {});
        if (!votes[key] || Date.now() - votes[key] > 12 * 3600000) { votes[key] = Date.now(); store.set('bangSoireesMoi', votes); const counts = store.get('bangSoirees', {}); counts[key] = (counts[key] || 0) + 1; store.set('bangSoirees', counts); BDD.bangSoiree(key + '|' + jourSortie(Date.now()), dj); } } }
    if (connu.src === 'ibiza' && lieux[connu.id]) { signaler(connu.id, dj || 'DJ inconnu'); renderMap(); return; }
    const s = { id: 'sp' + Date.now(), dest: (connu && connu.dest) || state.dest, type: connu ? (connu.type === 'plage' ? 'plage' : connu.genre === 'bar' ? 'bar' : 'club') : (f.get('type') || 'bar'),
      nom: connu ? connu.nom : String(f.get('nom') || '').trim(), dj, lat: connu ? connu.lat : lat, lng: connu ? connu.lng : lng,
      gid: (connu && connu.gid) || null, t: Date.now(), maj: Date.now(), conf: 0, mien: true, trace: [], note, notes: note ? [note] : [], temp: f.get('temp') != null ? +f.get('temp') : 1, com: String(f.get('com') || '').trim().slice(0, 80) };
    SPOTS.push(s); sauverSpots(); BDD.envoyerSpot(s);
    renderMap(); rappelCompte && rappelCompte();
    if (connu) { BANG_LIEU[connu.id] = (BANG_LIEU[connu.id] || 0) + 1; store.set('bangLieu', BANG_LIEU); }
    toast(src === 'gps' || connu ? 'Banguérisé : tu es là, un DJ joue · 1/3 Bangers, validé à 3' : 'Démo : spot placé au centre de la carte (déplace la carte avant de signaler)');
  }
  // Story BANGER (story.js) : les lieux autour, le line-up du lieu, puis la validation avec les mêmes règles que le formulaire
  const srcImg = (html) => { const m = /src="([^"]+)"/.exec(html || ''); return m ? m[1] : ''; };
  window.BZ_BANGER = {
    rayonKm: () => rayonSpot(),
    chercher(cb) {
      const avec = (lat, lng, src) => {
        const R = rayonSpot(), pos = { lat, lng, src };
        const base = lieuxPublics().map((l) => ({ l, km: distKm([lat, lng], [l.lat, l.lng]) })).filter((o) => o.km <= R);
        posSpot = { lat, lng, src, connu: null, proches: base };
        cb(base.slice(), pos, true);
        lieuxGoogle(lat, lng, Math.round(Math.min(R, 2) * 1000)).then((g) => g.length ? g : lieuxOsm(lat, lng, Math.round(Math.min(R, 2) * 1000))).then((osm) => {
          const tous = base.slice();
          osm.forEach((l) => { const km = distKm([lat, lng], [l.lat, l.lng]); if (km > R) return; if (tous.some((o) => sansAccent(o.l.nom).toLowerCase() === sansAccent(l.nom).toLowerCase() && o.km < .3)) return; tous.push({ l, km }); });
          cb(tous, pos, false);
        }).catch(() => cb(base.slice(), pos, false));
      };
      const repli = () => { if (state.maPos && Date.now() - state.maPos.t < 120000) avec(state.maPos.lat, state.maPos.lng, 'gps'); else { const c = (DEST[state.dest] || {}).centre || [43.12, 5.93]; avec(c[0], c[1], 'centre'); } };
      if (!navigator.geolocation) { repli(); return; }
      navigator.geolocation.getCurrentPosition((p) => { state.maPos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() }; try { dessinerMoi(); } catch (e) { /* carte pas encore ouverte */ } avec(p.coords.latitude, p.coords.longitude, 'gps'); },
        repli, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
    },
    infos(l) {
      const sv = soireeIci(l), x = declIci(l), sp = !x && spotIci(l);
      return { soiree: sv ? { nom: sv.nom, flyer: radarUrl(sv.flyerUrl) || afficheSoiree(sv) } : null, lineup: sv ? djsDe(sv.djs) : [],
        ici: x ? ((djDe(x) || {}).nom || '') : sp ? (sp.dj || '') : '', image: l.genre ? 'pins-lieux/' + l.genre + '.png' : pinLieu(l), gid: l.gid || null };
    },
    photoLieu: (gid) => photoGoogle(gid).then((p) => p ? gPhotoUrl(p, 520) : null).catch(() => null),
    photoDj: (nom) => srcImg(avatarDj(nom)),
    rafraichir() { try { renderCheckin(); } catch (e) { /* écran pas encore ouvert */ } },
    ouvrirFiche(cle) { if (!cle) return false; try { ouvrirFicheSoiree(cle); return true; } catch (e) { return false; } },
    valider(o) { posSpot = { lat: o.pos.lat, lng: o.pos.lng, src: o.pos.src, connu: o.lieu, proches: [] }; return validerBang({ dj: o.dj, note: o.note, temp: o.temp, com: o.com }) !== false; }
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('#btn-spot')) { formSpot(); return; }
    if (e.target.closest('[data-spot-ici]')) { if (map) map.closePopup(); formSpot(); return; }
    if (e.target.closest('#btn-moi')) { if (state.carteMonde) { setTab('map'); return; } if (state.mode !== 'geo') choisirMode('geo'); else localiser(true); return; }
    if (e.target.closest('[data-spot-fermer]')) { $('#panel-spot').hidden = true; return; }
    const lab = e.target.closest('#form-spot label.chip');
    if (lab) { setTimeout(() => document.querySelectorAll('#form-spot label.chip').forEach((l) => l.classList.toggle('on', l.querySelector('input').checked)), 0); return; }
    const ok = e.target.closest('[data-spot-ok]');
    if (ok) {
      const s = SPOTS.find((x) => x.id === ok.dataset.spotOk); if (!s) return;
      surPlace({ nom: s.nomLieu || (s.type === 'bateau' ? 'ce bateau' : 'ce spot'), lat: s.lat, lng: s.lng }, (pos) => {
        const lat = pos ? pos.lat : s.lat, lng = pos ? pos.lng : s.lng, src = pos ? pos.src : 'lieu';
        if (s.type === 'bateau' && src === 'gps') { s.trace = (s.trace || []).concat([[s.lat, s.lng]]).slice(-8); s.lat = lat; s.lng = lng; }
        if (!s.mien) { const deja = spotsConfirmes(); if (deja[s.id]) { toast('Tu as déjà confirmé ce signalement'); return; } deja[s.id] = Date.now(); store.set('spotsConfirmes', deja); s.conf += 1; BDD.banguer('spots', s.id); }
        s.maj = Date.now(); sauverSpots(); map.closePopup(); renderMap();
        toast(s.type === 'bateau' ? 'Merci ! Position du bateau mise à jour' : 'Merci, ta confirmation est enregistrée');
      }, { rayon: s.type === 'bateau' ? RAYON_BATEAU_M : RAYON_M });
      return;
    }
    const au = e.target.closest('[data-spot-autre]');
    if (au) {
      const s = SPOTS.find((x) => x.id === au.dataset.spotAutre); if (!s) return;
      s.conf += 1; s.maj = Date.now(); sauverSpots(); map.closePopup(); renderMap();
      toast(spotPublic(s) ? 'Validé : ton spot est maintenant visible par tous' : 'Un autre Banger a confirmé (' + Math.min(s.conf + 1, SEUIL_SPOT + 1) + '/' + (SEUIL_SPOT + 1) + ')');
      return;
    }
    const v = e.target.closest('[data-spot-voir]');
    if (v) {
      const s = SPOTS.find((x) => x.id === v.dataset.spotVoir); if (!s) return;
      setTab('map').then(ouvert => { if (!ouvert) return; map.setView([s.lat, s.lng], 15); renderMap(); layer.eachLayer((l) => { if (l.getLatLng && l.getLatLng().lat === s.lat && l.getLatLng().lng === s.lng && l.openPopup) l.openPopup(); }); });
    }
  });

  // ---------- Profils DJ (abonnement « Live ») : le DJ déclare « Je mixe maintenant », la communauté confirme,
  // et une note de crédibilité se construit au fil des sets. Elle ne s'achète pas : seule la communauté la fait bouger.
  const FORMULES_DJ = {
    live: { nom: 'DJ Live', prix: '4,99 € / mois', aide: 'Déclarer quand tu mixes, apparaître sur la carte en direct, ta note de crédibilité.' },
    pro: { nom: 'DJ Pro', prix: '14,99 € / mois', aide: 'Tout DJ Live, plus : annoncer tes dates à l\'avance, tes liens YouTube, SoundCloud, Mixcloud, Twitch, Instagram et TikTok sur ta fiche, et diffuser tes lives YouTube dans « DJ en live ».' }
  };
  // 07/12/2026 : lancement « communauté » → pas de prix ni de formules payantes pour l'instant, tous les DJ ont tout (comme DJ Pro), gratuit
  const formuleDe = (d) => FORMULES_DJ[(d && d.formule) || 'live'];
  const FORMULE_DJ = FORMULES_DJ.live;
  // Liens que le DJ Pro affiche sur sa fiche
  const RESEAUX = [
    { id: 'youtube', nom: 'YouTube', ex: 'youtube.com/@toncompte' },
    { id: 'soundcloud', nom: 'SoundCloud', ex: 'soundcloud.com/toncompte' },
    { id: 'mixcloud', nom: 'Mixcloud', ex: 'mixcloud.com/toncompte' },
    { id: 'twitch', nom: 'Twitch', ex: 'twitch.tv/toncompte' },
    { id: 'instagram', nom: 'Instagram', ex: 'instagram.com/toncompte' },
    { id: 'tiktok', nom: 'TikTok', ex: 'tiktok.com/@toncompte' },
    { id: 'spotify', nom: 'Spotify', ex: 'open.spotify.com/artist/…' }
  ];
  const urlPropre = (u) => { u = String(u || '').trim(); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : ''; } catch (e) { return ''; } };
  // Petits logos des réseaux sur la fiche d'un DJ : actifs (en couleur) quand le DJ a mis son lien, grisés sinon
  const ICO_RESEAU = {
    instagram: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.3" cy="6.7" r="1.3" fill="currentColor"/></svg>',
    youtube: '<svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="4" fill="currentColor"/><path d="M10 9l5 3-5 3z" fill="#0B0F1C"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M14 3c.5 3 2.5 4.6 5 4.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    twitch: '<svg viewBox="0 0 24 24"><path d="M5 3h15v11l-4 4h-4l-3 3v-3H5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M11 8v4M15 8v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    soundcloud: '<svg viewBox="0 0 24 24"><path d="M9 17V9.5M6 17v-5M3 17v-3M12 17V8a5 5 0 0 1 9 3 2.8 2.8 0 0 1-.5 6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    spotify: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7 9.5c3.5-1 7.5-.6 10.5 1M7.5 12.6c3-.8 6-.4 8.5 1M8 15.5c2.3-.5 4.6-.3 6.6.8" fill="none" stroke="#0B0F1C" stroke-width="1.8" stroke-linecap="round"/></svg>',
    mixcloud: '<svg viewBox="0 0 24 24"><path d="M7 17a4 4 0 0 1-.6-8A6 6 0 0 1 18 10a3.5 3.5 0 0 1-.5 7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
  };
  function logosReseaux(d) {
    const ordre = ['instagram', 'tiktok', 'youtube', 'spotify', 'soundcloud', 'twitch', 'mixcloud'];
    return `<div class="fp-reseaux">${ordre.map((id) => { const r = RESEAUX.find((x) => x.id === id), u = d && d.liens && d.liens[id] && !d.demo ? urlPropre(d.liens[id]) : '';
      return u ? `<a class="fr-ico r-${id}" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${r.nom}">${ICO_RESEAU[id]}</a>` : `<span class="fr-ico r-${id} off" title="${r.nom} : pas encore ajouté" aria-label="${r.nom} (pas encore ajouté)">${ICO_RESEAU[id]}</span>`; }).join('')}</div>`;
  }
  function blocLiens(d) {
    const ls = RESEAUX.filter((r) => d.liens && d.liens[r.id]);
    if (!ls.length) return '';
    return `<div class="liens-dj">${ls.map((r) => d.demo
      ? `<span class="lien-reseau r-${r.id}" title="Lien de démonstration">${r.nom}</span>`
      : (urlPropre(d.liens[r.id]) ? `<a class="lien-reseau r-${r.id}" href="${esc(urlPropre(d.liens[r.id]))}" target="_blank" rel="noopener">${r.nom}</a>` : '')).join('')}</div>`;
  }
  const annoncesAVenir = (d) => (d.annonces || []).filter((a) => new Date(a.date + 'T23:59') >= new Date()).sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure));
  const fmtJour = (iso) => { const x = new Date(iso + 'T12:00'); return `${['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][x.getDay()]} ${x.getDate()} ${moisNom(x.getMonth())}`; };
  // ---------- Matériel du DJ et région (annuaire par région)
  const MATERIEL_DJ = ['Platines vinyle', 'CDJ / XDJ', 'Contrôleur', 'Table de mixage', 'Sono / enceintes', 'Micro', 'Éclairage'];
  const REGIONS_FR = [['Auvergne-Rhône-Alpes', 45.5, 4.5], ['Bourgogne-Franche-Comté', 47.2, 4.8], ['Bretagne', 48.2, -2.9], ['Centre-Val de Loire', 47.5, 1.7], ['Corse', 42.15, 9.1],
    ['Grand Est', 48.7, 5.6], ['Hauts-de-France', 50.0, 2.8], ['Île-de-France', 48.75, 2.45], ['Normandie', 49.1, 0.1], ['Nouvelle-Aquitaine', 45.2, 0.2], ['Occitanie', 43.7, 2.1],
    ['Pays de la Loire', 47.4, -0.8], ['Provence-Alpes-Côte d\'Azur', 43.9, 6.1]];
  // Région d'un DJ : celle qu'il a choisie, sinon déduite de sa ville (ville française la plus proche d'un centre de région ; à l'étranger : le pays)
  function regionDj(d) {
    if (d && d.region) return d.region;
    const v = (window.VILLES || []).find((x) => sansAccent(x[0]).toLowerCase() === sansAccent(String((d && d.ville) || '')).toLowerCase().trim());
    if (!v) return 'Autre';
    if (v[1] !== 'France') return v[1];
    return REGIONS_FR.reduce((a, r) => (distKm([v[2], v[3]], [r[1], r[2]]) < a[1] ? [r[0], distKm([v[2], v[3]], [r[1], r[2]])] : a), ['Autre', 1e9])[0];
  }
  const choixRegionHtml = (val) => `<label class="champ"><span>Ta région <small class="aide">(pour l'annuaire des DJ)</small></span><select class="search" name="region"><option value="">Déduite de ta ville</option>${REGIONS_FR.map((r) => `<option ${val === r[0] ? 'selected' : ''}>${esc(r[0])}</option>`).join('')}<option ${val === 'Belgique' ? 'selected' : ''}>Belgique</option><option ${val === 'Espagne' ? 'selected' : ''}>Espagne</option><option ${val === 'Suisse' ? 'selected' : ''}>Suisse</option></select></label>`;
  const choixMaterielHtml = (d) => `<div class="champ"><span>Ton matériel <small class="aide">(ce que tu apportes, coche tout ce qui va)</small></span><div class="chips">${MATERIEL_DJ.map((m) => { const on = ((d && d.materiel) || []).includes(m); return `<label class="chip ${on ? 'on' : ''}"><input type="checkbox" name="materiel" value="${esc(m)}" ${on ? 'checked' : ''} hidden>${esc(m)}</label>`; }).join('')}</div>
      <input class="search" name="materielAutre" maxlength="80" placeholder="Autre matériel (facultatif)" value="${esc((d && d.materielAutre) || '')}" style="margin-top:8px"></div>`;
  function blocMateriel(d) {
    const m = ((d && d.materiel) || []).concat(d && d.materielAutre ? [d.materielAutre] : []);
    return m.length ? `<div class="section-title">Matériel <small>ce que le DJ apporte</small></div><div class="chips">${m.map((x) => `<span class="chip on">${esc(x)}</span>`).join('')}</div>` : '';
  }
  document.addEventListener('change', (e) => { const c = e.target.closest && e.target.closest('input[name="materiel"]'); if (c) c.closest('label').classList.toggle('on', c.checked); });
  // ---------- « Tu cherches un DJ ? » (01/12/2026) : le DJ remplit dans sa fiche ce qu'il fait ; s'il coche « Apparaître », il est dans la liste
  const POUR_DJ = ['Club', 'Bar', 'Mariage', 'Bar / Bat mitzvah', 'Anniversaire', 'Soirée privée', 'Entreprise', 'Festival'];
  const PROPOSE_DJ = ['Cours de DJ', 'Formation', 'Cherche une résidence', 'Remplacements', 'Matériel fourni', 'Dates à l’étranger'];
  const rechDj = (d) => (d && d.recherche) || {};
  const choixRechercheHtml = (d) => { const r = rechDj(d), ch = (nom, liste, val) => `<div class="chips">${liste.map((m) => { const on = (val || []).includes(m); return `<label class="chip ${on ? 'on' : ''}"><input type="checkbox" name="${nom}" value="${esc(m)}" ${on ? 'checked' : ''} hidden>${esc(m)}</label>`; }).join('')}</div>`;
    return `<div class="champ cd-champ"><span>Tu cherches un DJ ? <small class="aide">(ton CV de DJ : les gens qui cherchent un DJ te trouvent par là)</small></span>
      <label class="cd-actif"><input type="checkbox" name="rechActif" ${r.actif ? 'checked' : ''}> Apparaître dans « Tu cherches un DJ ? »</label>
      <small class="aide">Pour quoi on peut te réserver</small>${ch('rechPour', POUR_DJ, r.pour)}
      <small class="aide" style="margin-top:8px">Ce que tu proposes ou recherches</small>${ch('rechPropose', PROPOSE_DJ, r.propose)}
      <textarea class="search" name="rechCv" maxlength="400" rows="3" placeholder="Ta présentation en quelques lignes : expérience, clubs où tu as joué, langues parlées…" style="margin-top:8px">${esc(r.cv || '')}</textarea></div>`; };
  const lireRecherche = (f) => ({ actif: !!f.get('rechActif'), pour: f.getAll('rechPour').filter((x) => POUR_DJ.includes(x)), propose: f.getAll('rechPropose').filter((x) => PROPOSE_DJ.includes(x)), cv: String(f.get('rechCv') || '').trim().slice(0, 400) });
  function blocRecherche(d) {
    const r = rechDj(d), tags = (r.pour || []).concat(r.propose || []);
    if (!tags.length && !r.cv) return '';
    return `<div class="section-title">Pour tes événements <small>ce que le DJ propose</small></div>${r.cv ? `<p class="conseil" style="margin:0 0 8px;white-space:pre-line">${esc(r.cv)}</p>` : ''}<div class="cd-tags cd-fiche">${tags.map((x) => `<i>${esc(x)}</i>`).join('')}</div>`;
  }
  document.addEventListener('change', (e) => { const c = e.target.closest && e.target.closest('input[name="rechPour"], input[name="rechPropose"]'); if (c) c.closest('label').classList.toggle('on', c.checked); });

  function blocAnnonces(d, edit) {
    const as = annoncesAVenir(d);
    if (!as.length && !edit) return '';
    return `<div class="section-title">Prochaines dates <small>annoncées par le DJ</small></div>
      ${as.map((a, i) => `<div class="mini annonce"><span><span class="venue">${fmtJour(a.date)}${a.heure ? ' · ' + esc(a.heure) : ''}</span><br><small>${esc(a.lieu)}${a.texte ? ' · ' + esc(a.texte) : ''}</small>${a.soiree ? `<br><small class="annonce-reliee">Reliée à la soirée « ${esc(a.soiree.nom)} »</small>` : ''}</span>
        ${a.billet ? `<a class="badge b-soon" href="${esc(a.billet)}" target="_blank" rel="noopener">Billets</a>` : '<span class="badge b-decl">Annoncé</span>'}
        ${edit ? `<button class="ps-x" data-annonce-suppr="${i}" aria-label="Supprimer cette date">×</button>` : ''}</div>`).join('') || '<p class="conseil">Aucune date annoncée pour l\'instant.</p>'}
      <p class="aide" style="margin-top:4px">Annoncé par le DJ, pas encore confirmé par le lieu.</p>`;
  }
  const NIVEAUX_DJ = [
    { code: 'nouveau', nom: 'Nouveau DJ', aide: 'moins de 5 sets confirmés' },
    { code: 'verifie', nom: 'Vérifié par les Bangers', aide: '5 sets confirmés, crédibilité 60+' },
    { code: 'fiable', nom: 'DJ fiable', aide: '15 sets confirmés, crédibilité 80+' },
    { code: 'reference', nom: 'Référence', aide: '40 sets confirmés, crédibilité 90+' }
  ];
  const DJS_DEMO = [
    { id: 'nina-sol', officiel: true, demo: true, formule: 'pro', liens: { soundcloud: '#', instagram: '#', tiktok: '#', youtube: '#' },
      pays: '🇪🇸', stream: { url: '#', titre: 'Sunset afro house en direct de la terrasse', depuis: Date.now() - 38 * 60000, vues: 412 },
      annonces: [{ date: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10), heure: '22:00', lieu: 'Terrasse du port, Ibiza', texte: 'Sunset afro house' },
        { date: new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10), heure: '23:30', lieu: 'Lío Ibiza', texte: 'Résidence du jeudi' }],
      nom: 'Nina Sol', styles: ['Afro house', 'Melodic'], ville: 'Ibiza', confirmes: 46, contestes: 1, expires: 2, avis: { top: 88, bien: 31, bof: 6 } },
    { id: 'marco-vela', nom: 'Marco Vela', styles: ['Tech house'], ville: 'Ibiza', confirmes: 17, contestes: 3, expires: 2, avis: { top: 20, bien: 26, bof: 9 } },
    { id: 'lia-k', nom: 'Lia K', styles: ['House', 'Disco & funk'], ville: 'Ibiza', confirmes: 3, contestes: 0, expires: 1, avis: { top: 4, bien: 2, bof: 0 } },
    { id: 'kenzo-b', demo: true, formule: 'pro', liens: { youtube: '#', instagram: '#' }, pays: '🇫🇷', stream: { url: '#', titre: 'Warm-up tech house, home studio Toulon', depuis: Date.now() - 12 * 60000, vues: 57 }, nom: 'Kenzo B', styles: ['Tech house', 'House'], ville: 'Toulon', confirmes: 8, contestes: 1, expires: 2, avis: { top: 12, bien: 9, bof: 3 } },
    { id: 'tomas-reyes', officiel: true, demo: true, formule: 'pro', liens: { youtube: '#', soundcloud: '#' }, pays: '🇲🇽', stream: { url: '#', titre: 'Live depuis la jungle, Tulum', depuis: Date.now() - 74 * 60000, vues: 1280 }, nom: 'Tomás Reyes', styles: ['Afro house'], ville: 'Tulum', confirmes: 22, contestes: 1, expires: 3, avis: { top: 30, bien: 14, bof: 3 } }
  ];
  // DJ Pro fictifs du monde entier, pour remplir le tableau « DJ en live » de la démo
  const djMonde = (id, nom, styles, ville, pays, cred, st) => ({ id, nom, styles, ville, pays, demo: true, formule: 'pro', liens: { youtube: '#', instagram: '#' }, stream: st,
    confirmes: cred[0], contestes: cred[1], expires: 1, avis: { top: cred[2], bien: cred[3], bof: 2 } });
  const ilYaM = (min) => Date.now() - min * 60000, dansM = (min) => Date.now() + min * 60000;
  DJS_DEMO.push(
    djMonde('lena-brandt', 'Lena Brandt', ['Techno'], 'Berlin', '🇩🇪', [31, 1, 40, 12], { url: '#', titre: 'Warehouse techno, Kreuzberg', depuis: ilYaM(52), vues: 864 }),
    djMonde('ren-okada', 'Ren Okada', ['Techno', 'Minimal'], 'Tokyo', '🇯🇵', [19, 2, 22, 10], { url: '#', titre: 'Late night minimal, Shibuya', depuis: ilYaM(97), vues: 336 }),
    djMonde('rafa-lume', 'Rafa Lume', ['Afro house'], 'São Paulo', '🇧🇷', [12, 1, 15, 9], { url: '#', titre: 'Rooftop afro house, Vila Madalena', depuis: ilYaM(23), vues: 198 }),
    djMonde('eleni-vos', 'Eleni Vos', ['Melodic'], 'Mykonos', '🇬🇷', [9, 0, 11, 6], { url: '#', titre: 'Sunset melodic, Scorpios beach', depuis: ilYaM(6), vues: 91 }),
    djMonde('zoe-akin', 'Zoe Akin', ['House'], 'New York', '🇺🇸', [14, 1, 18, 8], { url: '#', titre: 'Brooklyn house session', depuis: dansM(12), vues: 0 }),
    djMonde('thabo-nkosi', 'Thabo Nkosi', ['Amapiano'], 'Le Cap', '🇿🇦', [7, 0, 9, 5], { url: '#', titre: 'Amapiano sundowner', depuis: dansM(95), vues: 0 }),
    djMonde('mc-nova', 'MC Nova', ['Rap'], 'Marseille', '🇫🇷', [10, 1, 14, 6], { url: '#', titre: 'Rap & trap live, Vieux-Port', depuis: ilYaM(18), vues: 742 }),
    djMonde('kai-rivera', 'Kai Rivera', ['Deep house'], 'Lisbonne', '🇵🇹', [15, 0, 17, 7], { url: '#', titre: 'Deep house au coucher du soleil, LX Factory', depuis: ilYaM(41), vues: 455 }),
    djMonde('dax-volt', 'Dax Volt', ['Électro'], 'Paris', '🇫🇷', [11, 1, 13, 8], { url: '#', titre: 'Électro warehouse, Pantin', depuis: ilYaM(9), vues: 288 })
  );
  let MON_DJ = store.get('djPro', null);
  // Ma fiche DJ : gardée sur le téléphone, et publiée dans la base partagée pour que tous les Bangers la voient
  const djValide = () => !!(MON_DJ && MON_DJ.revendication && MON_DJ.revendication.statut === 'valide');
  const djEnAttente = () => !!(MON_DJ && MON_DJ.revendication && MON_DJ.revendication.statut === 'en_attente');
  window.__djValide = () => { if (MON_DJ && MON_DJ.revendication && MON_DJ.revendication.statut === 'en_attente') { MON_DJ.revendication.statut = 'valide'; sauverMonDj(); toast('Banzic a validé ta fiche DJ 🎧'); try { if (state.tab === 'profil') renderProfil(); } catch (e) { /* */ } } };
  function sauverMonDj() { store.set('djPro', MON_DJ); if (djEnAttente()) return; clearTimeout(sauverMonDj.t); sauverMonDj.t = setTimeout(() => { try { BDD.publierDj(); } catch (e) { /* */ } }, 800); }
  // Sans démo : plus aucun DJ Pro fictif (ni fiche, ni live)
  if (SANS_DEMO) DJS_DEMO.length = 0;
  const DJS_DISTANTS = []; // DJ en live venus de la base partagée (autres téléphones)
  const DJS_ANNUAIRE = []; // fiches DJ publiées par les autres téléphones (table « djs »)
  // Ce que la base partagée sait d'un DJ : abonnés, Bangers (casque), commentaires des autres
  const STATS_DJ = {};
  const tousDjsPro = () => {
    const moi = MON_DJ ? sansAccent(MON_DJ.nom) : '', vus = new Set(moi ? [moi] : []);
    const res = DJS_DEMO.concat(MON_DJ && !djEnAttente() ? [MON_DJ] : []);
    DJS_ANNUAIRE.forEach((d) => { const c = sansAccent(d.nom); if (vus.has(c)) return; vus.add(c);
      const live = DJS_DISTANTS.find((x) => sansAccent(x.nom) === c); res.push(live && live.stream ? { ...d, stream: live.stream, formule: 'pro' } : d); });
    DJS_DISTANTS.forEach((d) => { const c = sansAccent(d.nom); if (!vus.has(c)) { vus.add(c); res.push(d); } });
    return res;
  };
  const djProParNom = (nom) => tousDjsPro().find((d) => sansAccent(d.nom) === sansAccent(nom));

  // Crédibilité sur 100 : 70 % fiabilité (déclarations confirmées par les Bangers, lissée pour les débutants)
  // + 30 % avis du public. Une déclaration contestée (« il n'est pas là ») pèse trois fois plus qu'une simple expiration.
  function credibilite(d) {
    const fiab = (d.confirmes + 1) / (d.confirmes + d.expires + 3 * d.contestes + 2);
    const a = d.avis || { top: 0, bien: 0, bof: 0 }, n = a.top + a.bien + a.bof;
    const note = n ? (a.top * 5 + a.bien * 3.5 + a.bof * 1.5) / n : null;
    const score = Math.round(100 * (0.7 * fiab + 0.3 * (note == null ? fiab : (note - 1) / 4)));
    const niv = d.confirmes >= 40 && score >= 90 ? 3 : d.confirmes >= 15 && score >= 80 ? 2 : d.confirmes >= 5 && score >= 60 ? 1 : 0;
    return { score, fiab: Math.round(fiab * 100), note: note == null ? null : note.toFixed(1).replace('.', ','), nAvis: n, niv: NIVEAUX_DJ[niv] };
  }
  const badgeCred = (d) => { const c = credibilite(d); return c.niv.code === 'nouveau' ? `<span class="badge cred cred-nouveau">Nouveau DJ</span>` : `<span class="badge cred cred-${c.niv.code}">Crédibilité ${c.score}</span>`; };
  // Profil officiel, validé par les Bangers : 3 preuves croisées.
  // 1. le téléphone du compte est sur place pendant le set ; 2. le public confirme qu'il joue ;
  // 3. ça se répète : 5 sets confirmés, sur 3 soirs et dans 2 lieux différents au moins.
  // Pour un nom déjà présent dans les line-ups officiels (une star), une preuve en plus : un code publié depuis son Instagram officiel.
  const VERIF = { sets: 5, soirs: 3, lieux: 2 };
  const badgeOfficiel = (d) => d && d.officiel ? '<span class="badge officiel" title="Profil officiel, vérifié par les Bangers">✓ Officiel</span>' : '';
  const nomConnu = (nom) => { const k = sansAccent(nom); let ok = false; tousLesDjs().forEach((n, cle) => { if (cle === k) ok = true; }); return ok; };
  function etatVerif(d) {
    const sets = d.sets || [];
    const soirs = new Set(sets.map((x) => x.jour)).size, ls = new Set(sets.map((x) => x.lieu)).size;
    const connu = nomConnu(d.nom);
    const ok = sets.length >= VERIF.sets && soirs >= VERIF.soirs && ls >= VERIF.lieux && (!connu || d.preuveInsta);
    return { sets: sets.length, soirs, lieux: ls, connu, ok };
  }
  function verifierOfficiel() {
    if (!MON_DJ || MON_DJ.officiel) return;
    if (etatVerif(MON_DJ).ok) { MON_DJ.officiel = true; sauverMonDj(); setTimeout(() => toast('Bravo : ton profil est maintenant officiel, vérifié par les Bangers'), 300); }
  }
  function blocVerif(d) {
    if (d.officiel) return `<div class="jour verif ok"><b>✓ Profil officiel</b><p class="conseil" style="margin:6px 0 0">Validé par les Bangers : ta présence sur place et le public l'ont confirmé sur plusieurs soirs.${etatVerif(d).connu ? ' Ta fiche existante (dates, avis) est maintenant reliée à ton compte.' : ''}</p></div>`;
    const v = etatVerif(d);
    const ligne = (fait, txt, n, max) => `<div class="v-ligne ${fait ? 'fait' : ''}"><span class="v-coche">${fait ? '✓' : ''}</span><span>${txt}${max ? ` <small>${Math.min(n, max)}/${max}</small>` : ''}</span>${max ? `<span class="v-barre"><i style="width:${Math.min(100, n / max * 100)}%"></i></span>` : ''}</div>`;
    return `<div class="jour verif">
      <div class="jour-titre">Devenir profil officiel</div>
      <p class="conseil" style="margin:4px 0 10px">C'est la communauté qui te valide : pendant tes sets, ton téléphone est sur place et le public confirme que tu joues.</p>
      ${ligne(v.sets >= VERIF.sets, 'Sets confirmés par le public, téléphone sur place', v.sets, VERIF.sets)}
      ${ligne(v.soirs >= VERIF.soirs, 'Soirs différents', v.soirs, VERIF.soirs)}
      ${ligne(v.lieux >= VERIF.lieux, 'Lieux différents', v.lieux, VERIF.lieux)}
      ${v.connu ? `${ligne(!!d.preuveInsta, 'Ton nom est déjà connu dans les line-ups : publie ce code en story depuis ton Instagram officiel')}
        <div class="v-code"><code>SETLY-${(d.nom.replace(/[^A-Za-z]/g, '').slice(0, 4) || 'DJ').toUpperCase()}-${String(d.nom.length * 731 % 9000 + 1000)}</code>${d.preuveInsta ? '' : '<button class="lien-demo" data-verif-insta="1">Démo : j\'ai publié la story</button>'}</div>` : ''}
      <button class="lien-demo" data-verif-demo="1">Démo : ajouter un set confirmé un autre soir</button>
    </div>`;
  }
  function carteCredibilite(d) {
    const c = credibilite(d);
    return `<div class="jour cred-carte">
      <div class="jour-top"><div><div class="jour-titre">${esc(c.niv.nom)}</div><div class="jour-ev">${esc(c.niv.aide)}</div></div>
        <div class="cred-score cred-${c.niv.code}"><b>${c.niv.code === 'nouveau' ? '–' : c.score}</b><small>/100</small></div></div>
      <div class="stats">
        <span><b>${d.confirmes}</b><small>sets confirmés</small></span>
        <span><b>${c.fiab} %</b><small>fiabilité</small></span>
        <span><b>${c.note ? '★ ' + c.note : '–'}</b><small>${c.nAvis} avis</small></span>
        <span><b>${d.contestes}</b><small>contestés</small></span>
      </div>
      <p class="conseil" style="margin:10px 0 0">La note vient uniquement des Bangers : déclarations confirmées sur place, avis après les sets, signalements « il n'est pas là ». Elle ne s'achète pas.</p>
    </div>`;
  }

  // Déclarations « Je mixe maintenant »
  const DECL_DEMO = () => {
    const now = Date.now();
    if (SANS_DEMO) return [];
    return [
      { id: 'd-nina', demo: true, dj: 'nina-sol', dest: 'ibiza', lieu: null, nomLieu: 'Terrasse du port', lat: 38.9104, lng: 1.4366, style: 'Afro house', debut: now - 40 * 60000, fin: now + 140 * 60000, conf: 5, contest: 0 },
      { id: 'd-marco', demo: true, dj: 'marco-vela', dest: 'ibiza', lieu: 'lio', style: 'Tech house', debut: now - 15 * 60000, fin: now + 165 * 60000, conf: 1, contest: 0 },
      { id: 'd-kenzo', demo: true, dj: 'kenzo-b', dest: 'local', lieu: null, nomLieu: 'Club du port, Toulon', lat: 43.1205, lng: 5.9330, style: 'Tech house', debut: now - 20 * 60000, fin: now + 200 * 60000, conf: 2, contest: 0 },
      { id: 'd-tomas', demo: true, dj: 'tomas-reyes', dest: 'tulum', lieu: 'gitano-jungle', style: 'Afro house', debut: now - 30 * 60000, fin: now + 120 * 60000, conf: 3, contest: 0 }
    ];
  };
  let DECLS = store.get('decls', []).concat(DECL_DEMO());
  const sauverDecls = () => store.set('decls', DECLS.filter((x) => !x.demo));
  const djDe = (x) => tousDjsPro().find((d) => d.id === x.dj);
  const lieuDe = (x) => x.lieu ? (lieux[x.lieu] || LIEUX_DEST[x.lieu]) : { nom: x.nomLieu || 'Spot', lat: x.lat, lng: x.lng, zone: '' };
  const declActive = (x) => Date.now() < x.fin && !(x.contest >= 2 && x.contest > x.conf);
  function declDuJour(x) {
    const now = Date.now(), debut = Number(x.debut);
    return Number.isFinite(debut) && declActive(x) && (debut <= now || iso(new Date(debut)) === iso(new Date(now)));
  }
  const SEUIL_BANGERS = 3; // règle unique : validé quand 3 Bangers sur place l'ont confirmé
  const declConfirmee = (x) => x.conf >= SEUIL_BANGERS;
  // Sets confirmés d'un DJ : ses déclarations confirmées par au moins 2 Bangers (gardé sur sa fiche publiée)
  const setsConfirmes = (pro) => !pro ? 0 : Math.max(pro.confirmes || 0, DECLS.filter((x) => declConfirmee(x) && (pro.mien ? x.mien : sansAccent((djDe(x) || {}).nom || '') === sansAccent(pro.nom))).length);
  const declsVisibles = () => DECLS.filter((x) => x.dest === state.dest && declActive(x) && djDe(x));
  const hm = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  function carteDecl(x) {
    const d = djDe(x), l = lieuDe(x), voted = state.votesDecl[x.id];
    return `<div class="card decl">
      <div class="card-head"><span class="ch-g">${d.photo ? `<img class="avatar petit" src="${esc(urlSure(d.photo))}" alt="">` : '<span class="decl-ico" aria-hidden="true">DJ</span>'}<span><span class="venue">${esc(l.nom)}</span>${l.zone ? ' · ' + esc(l.zone) : ''}</span></span>
        <span class="badge ${declConfirmee(x) ? 'b-ok' : 'b-decl'}">${declConfirmee(x) ? 'Live confirmé · ' + x.conf : 'Déclaré par le DJ'}</span></div>
      <div class="dj-row"><div><button class="dj lien-dj" data-dj-pro="${esc(d.nom)}">${esc(d.nom)}</button> ${badgeOfficiel(d)}
        <div class="slot">${esc(x.style)} · depuis ${hm(x.debut)} · jusqu'à ${hm(x.fin)} env.</div></div></div>
      ${x.mien ? `<div class="decl-actions"><span class="conseil" style="margin:0">Ta déclaration · ${x.conf} confirmation${x.conf > 1 ? 's' : ''}</span>
          ${x.conf < 2 ? `<button class="lien-demo" data-decl-demo="${x.id}">Démo : quelqu'un sur place confirme</button>` : ''}
          <button class="alerte" data-decl-fin="${x.id}">Terminer mon set</button></div>`
        : voted ? `<p class="conseil" style="margin:8px 0 0">Merci, ${voted === 'ok' ? 'ta confirmation' : 'ton signalement'} est enregistré${voted === 'ok' ? 'e' : ''}.</p>`
        : `<div class="decl-actions"><button class="confirm" style="margin:0" data-decl-ok="${x.id}">J'y suis : il joue</button><button class="alerte" data-decl-non="${x.id}">Il n'est pas là</button></div>`}
    </div>`;
  }
  function blocDecls() {
    const xs = declsVisibles().sort((a, b) => credibilite(djDe(b)).score - credibilite(djDe(a)).score);
    if (!xs.length) return '';
    const miens = xs.filter((x) => x.mien), autres = xs.filter((x) => !x.mien);
    const carte = (x) => { const d = djDe(x), l = lieuDe(x), voted = state.votesDecl[x.id], ok = declConfirmee(x);
      return `<div class="dc-carte dc-decl">
        <button class="dc-art" data-dj-pro="${esc(d.nom)}" ${d.photo ? `style="--photo:url('${esc(urlSure(d.photo))}')"` : ''}>
          <span class="dc-badge">${ok ? '<i></i>Live · ' + x.conf : 'Déclaré'}</span>
          <span class="dc-type">${esc(x.style || '')}</span><b class="dc-nom">${esc(d.nom)}${d.officiel ? ' <em class="dc-off">✓</em>' : ''}</b><span class="dc-lieu">${esc(l.nom)}${l.zone ? ' · ' + esc(l.zone) : ''}</span></button>
        <span class="dc-bas"><small>${hm(x.debut)} → ${hm(x.fin)}</small></span>
        ${voted ? `<span class="dc-merci">Merci, c'est noté</span>` : `<span class="dc-actions"><button data-decl-ok="${x.id}">J'y suis</button><button class="non" data-decl-non="${x.id}">Pas là</button></span>`}
      </div>`; };
    return `<div class="section-title">Déclarés par les DJ <small>${xs.length} en ce moment</small></div>` + miens.map(carteDecl).join('')
      + (autres.length ? `<div class="acc-rang dc-rang">${autres.map(carte).join('')}</div>` : '');
  }
  // Bulles blanches de la grande carte : même contenu que l'encart de l'accueil (dessin, état, nom, heure, infos)
  function dessinBulle(k) {
    if (k === 'spot') return '<svg class="aut-dessin" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6c-10 0-18 8-18 18 0 13 18 32 18 32s18-19 18-32c0-10-8-18-18-18z" fill="#0A0D16"/><path d="M24 26l9-6v14l-9-6z" fill="#B58CFF"/><rect x="20" y="22" width="5" height="8" rx="1" fill="#B58CFF"/><path d="M37 21q4 5 0 10M40 18q7 8 0 16" fill="none" stroke="#B58CFF" stroke-width="2" stroke-linecap="round"/></svg>';
    if (k === 'club') return '<svg class="aut-dessin" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="#0A0D16"/><circle cx="32" cy="32" r="14" fill="none" stroke="#3DD6C6" stroke-width="1.5" opacity=".6"/><circle cx="32" cy="32" r="8" fill="none" stroke="#3DD6C6" stroke-width="1.5" opacity=".6"/><circle cx="32" cy="32" r="3" fill="#3DD6C6"/></svg>';
    const c = k === 'live' ? '#F2C53A' : '#FF8A3D';
    return `<svg class="aut-dessin" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="17" r="8" fill="#0A0D16"/><path d="M22 17a10 10 0 0 1 20 0" fill="none" stroke="#0A0D16" stroke-width="3"/><rect x="19" y="15" width="5" height="8" rx="2" fill="#0A0D16"/><rect x="40" y="15" width="5" height="8" rx="2" fill="#0A0D16"/><path d="M20 40c2-9 7-13 12-13s10 4 12 13" fill="#0A0D16"/><path d="M14 33l6 7M50 33l-6 7" stroke="#0A0D16" stroke-width="3.5" stroke-linecap="round"/><rect x="6" y="40" width="52" height="16" rx="3" fill="#0A0D16"/><circle cx="20" cy="48" r="5.5" fill="${c}"/><circle cx="44" cy="48" r="5.5" fill="${c}"/></svg>`;
  }
  // Les Bangers présents (rempli par la communauté quand ils « banguent » sur place) : petites têtes empilées
  const tetesBangers = (n, graine) => { const ids = AV_ILLUS.h.concat(AV_ILLUS.f); let g = 7; for (const ch of String(graine)) g = (g * 31 + ch.charCodeAt(0)) >>> 0;
    return `<span class="bg-tetes">${Array.from({ length: Math.min(n, 4) }, (_, i) => `<img src="avatars-banzic/${ids[(g + i * 7) % ids.length]}.jpg" alt="">`).join('')}</span>`; };
  // Une entrée de bulle (un DJ, un spot, un club) ; plusieurs entrées au même endroit s'empilent dans la même bulle
  const entreeBulle = (o) => `<div class="pb-e pb-${o.k}"><div class="pb-haut"><span class="pb-lieu">${o.lieu}</span><span class="pb-etat"><i></i>${o.etat}</span></div>
    <div class="pb-dj">${o.tete || ''}<span><b>${esc(o.t)}</b><small>${o.heure}</small></span></div>
    <div class="pb-bang">${o.bang}</div>${o.actions || ''}</div>`;
  const bulleCarteHtml = (o) => entreeBulle(o);
  const bullesEmpilees = (lst) => `<div class="pb-pile">${lst.join('<hr class="pb-sep">')}</div>`;
  const OPT_BULLE = { className: 'pop-banzic', maxWidth: 280, minWidth: 240, closeButton: false, offset: [0, -8] };
  // Grande carte : plus aucune bulle. Toucher un repère cale le bandeau sur son info, ou ouvre directement sa fiche
  function personnaliserLeaflet() {
    if (!window.L || !L.Layer || L.Layer.prototype.__sansBulle) return;
    const ouvrirDepuisRepere = function () {
      if (window.__zoomRepere) window.__zoomRepere(this);
      if (this.__fiche && window.__bulleCarte) { window.__bulleCarte(this.__fiche, this.getLatLng()); return; }
      const html = typeof this.__bulle === 'string' ? this.__bulle : '';
      const m = html.match(/data-(lieu|spot-voir|dj-pro|soiree-jour)="([^"]*)"/) || (this.__lieu ? [null, 'lieu', this.__lieu] : null); if (!m) return;
      const attr = `data-${m[1]}="${m[2]}"`;
      if (window.__filCibler && window.__filCibler(attr)) return;
      const f = document.createElement('button'); f.setAttribute('data-' + m[1], m[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&')); f.hidden = true; document.body.appendChild(f); f.click(); f.remove();
    };
    L.Layer.prototype.__sansBulle = true;
    L.Layer.prototype.bindPopup = function (c) { this.__bulle = c; this.off('click', ouvrirDepuisRepere); this.on('click', ouvrirDepuisRepere); return this; };
    L.Layer.prototype.unbindPopup = function () { this.__bulle = null; this.off('click', ouvrirDepuisRepere); return this; };
    L.Layer.prototype.openPopup = function () { return this; };
    L.Layer.prototype.getPopup = function () { return null; };
  }
  const survolBulle = (m) => m.on('mouseover', function () { this.openPopup(); });

  function marqueursDecls(enCours = false) {
    const groupes = {}, now = Date.now();
    DECLS.filter((x) => (enCours ? Number.isFinite(x.debut) && x.debut <= now && declActive(x) && !x.demo : declDuJour(x)) && djDe(x) && (() => { const l = lieuDe(x); return l && dansZoneCarte(l.lat, l.lng); })()).forEach((x) => { const l = lieuDe(x), d = djDe(x); if (!l || l.lat == null) return; const k = l.lat.toFixed(4) + ',' + l.lng.toFixed(4);
      (groupes[k] = groupes[k] || { l, ok: false, html: [], pin: '', nom1: d.nom, xs: [] }); groupes[k].xs.push(x); groupes[k].pin = groupes[k].pin || pinDj(d);
      const ok = declConfirmee(x); groupes[k].ok = groupes[k].ok || ok;
      groupes[k].html.push(entreeBulle({ k: ok ? 'live' : 'decl', lieu: esc(l.nom), etat: ok ? 'En live' : 'Déclaré', tete: avatarDj(d.nom, 'pb-av'), t: d.nom,
        heure: `${hm(x.debut)} → ${hm(x.fin)}${x.style ? ' · ' + esc(x.style) : ''}`,
        bang: ok ? `${tetesBangers(x.conf, x.id)}<span><b>${x.conf} Bangers</b> y sont et confirment</span>` : '<span>Le DJ s\'est déclaré ici · <b>bangue</b> si tu y es</span>',
        actions: `<div class="pb-actions"><button class="pb-btn" data-decl-ok="${x.id}">J'y suis</button><button class="pb-btn plein" data-dj-pro="${esc(d.nom)}">Fiche du DJ</button></div>` })); });
    Object.values(groupes).forEach((g) => {
      const icone = g.pin ? L.divIcon({ className: 'pin-dj' + (g.ok ? ' ok' : ''), iconSize: [44, 48], iconAnchor: [22, 47], html: `<img src="${g.pin}" alt="">${g.html.length > 1 ? '<sup>' + g.html.length + '</sup>' : ''}` })
        : L.divIcon({ className: 'decl-pin' + (g.ok ? ' ok' : '') + (g.html.length > 1 ? ' plusieurs' : ''), iconSize: [30, 30], iconAnchor: [15, 15], html: g.html.length > 1 ? 'DJ<sup>' + g.html.length + '</sup>' : 'DJ' });
      const m = L.marker([g.l.lat, g.l.lng], { icon: icone, zIndexOffset: 600 }).bindPopup(bullesEmpilees(g.html), OPT_BULLE);
      ficheDeclCarte(g.xs); m.__fiche = 'd:' + g.xs[0].id; m.addTo(layer);
    });
  }


  // Carte : cartes moyennes en bas (DJ déclarés et spots signalés), un appui centre la carte et ouvre la bulle
  function renderCartesMap() {
    const box = $('#map-cartes'); if (!box) return;
    // Le bandeau d'actu défile en bas de la grande carte, comme sur l'accueil et les pages saison
    box.innerHTML = ''; box.hidden = true; return; // plus de bannières en bas de la carte : on touche un point, une bulle s'ouvre
    const c = (DEST[state.dest] || {}).centre, dist = (la, lo) => c && la != null ? distKm(c, [la, lo]) : null;
    const kmTxt = (k) => k == null ? '' : ' · ' + (k < 1 ? '< 1' : Math.round(k)) + ' km';
    const ds = declsVisibles().map((x) => { const d = djDe(x), l = lieuDe(x); return `<button class="mc-carte mc-decl" data-mc-ll="${l.lat},${l.lng}">
        <span class="mc-photo">${d.photo ? `<img src="${esc(urlSure(d.photo))}" alt="">` : 'DJ'}</span>
        <span class="mc-txt"><span class="mc-badge">${declConfirmee(x) ? '<i></i>Live confirmé' : 'DJ déclaré'}</span><b>${esc(d.nom)}</b>
          <small>${esc(l.nom)}${kmTxt(dist(l.lat, l.lng))}</small><small>${esc(x.style || '')}${x.style ? ' · ' : ''}jusqu'à ${hm(x.fin)}</small></span></button>`; });
    const ss = spotsVisibles().sort((a, b) => b.maj - a.maj).map((sp) => `<button class="mc-carte mc-spot" data-mc-ll="${sp.lat},${sp.lng}">
        <span class="mc-photo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7"/></svg></span>
        <span class="mc-txt"><span class="mc-badge">Spot · ${esc(TYPES_SPOT[sp.type] || 'Spot')}</span><b>${esc(sp.dj || 'DJ inconnu')}</b>
          <small>${esc(sp.nom || TYPES_SPOT[sp.type] || 'Spot')}${kmTxt(dist(sp.lat, sp.lng))}</small><small>Signalé ${ilYa(sp.t)}${sp.note ? ' · ' + sp.note + '/5' : ''}</small></span></button>`);
    const all = ds.concat(ss);
    box.innerHTML = all.join('');
    box.hidden = !all.length;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mc-ll]'); if (!b || !map) return;
    const [la, lo] = b.dataset.mcLl.split(',').map(Number); if (isNaN(la)) return;
    map.flyTo([la, lo], Math.max(map.getZoom(), 15), { duration: .6 });
    setTimeout(() => layer.eachLayer((m) => { if (m.getLatLng && m.getPopup && m.getPopup()) { const p = m.getLatLng(); if (Math.abs(p.lat - la) < 1e-6 && Math.abs(p.lng - lo) < 1e-6) m.openPopup(); } }), 650);
  });

  // 11/12/2026 : « Je mixe maintenant » (le DJ se déclare en live à un endroit) est retiré pour le lancement gratuit.
  // Gardé dans le cahier des charges pour plus tard : passer à true pour le remettre.
  const DJ_SE_DECLARE_EN_LIVE = false;
  // Espace DJ dans le profil
  function blocEspaceDj() {
    if (!MON_DJ) return `<div class="section-title">Espace DJ <small>profil DJ · payant</small></div>
      <div class="jour"><p class="conseil" style="margin:0 0 10px">Tu es DJ ? Crée ton profil DJ${LANCEMENT_GRATUIT ? '' : ` : avec la formule <b>${FORMULE_DJ.nom}</b> (${FORMULE_DJ.prix})`}, tu annonces tes dates, et ta note de crédibilité grandit à chaque set confirmé par le public.</p>
        <button class="btn-plein" data-djpro-creer="1">Créer mon profil DJ</button></div>`;
    if (djEnAttente()) return `<div class="section-title">Espace DJ <small>en cours de validation</small></div>
      <div class="jour dj-attente"><span class="dja-etat">⏳ En attente de validation</span>
        <b>${esc(MON_DJ.nom)}</b><small>${MON_DJ.styles.map(esc).join(' · ')}${MON_DJ.ville ? ' · ' + esc(MON_DJ.ville) : ''}</small>
        <p class="conseil" style="margin:8px 0 0">Ta demande est arrivée chez Banzic. L'équipe l'étudie et te répond par écrit${MON_DJ.revendication.email ? ` à ${esc(MON_DJ.revendication.email)}` : ''}. Une fois ta fiche validée, la mention DJ s'ajoute à ton profil et tu débloques ton Espace DJ (je mixe maintenant, tes dates, tes lives).</p></div>`;
    const actif = DECLS.find((x) => x.mien && declActive(x));
    if (LANCEMENT_GRATUIT && MON_DJ.formule !== 'pro') { MON_DJ.formule = 'pro'; sauverMonDj(); }
    const f = formuleDe(MON_DJ), pro = MON_DJ.formule === 'pro';
    return `<div class="section-title">Espace DJ${LANCEMENT_GRATUIT ? '' : ` <small>${f.nom} · ${f.prix}</small>`}</div>
      <button class="ech-banniere ma-fiche-dj" data-dj-pro="${esc(MON_DJ.nom)}" aria-label="Voir ma fiche DJ, celle que les autres voient">
        <span class="mfd-rond"><img src="${photoProfil() || 'avatars-banzic/h01.jpg'}" alt=""></span>
        <span class="ech-txt"><small>Ma fiche DJ</small><b>${esc(MON_DJ.nom)} ${badgeOfficiel(MON_DJ)}</b><span>${MON_DJ.styles.map(esc).join(' · ')} · ${esc(MON_DJ.ville)}</span><em class="mfd-voir">Voir ma fiche publique</em></span><svg class="ech-fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      ${!DJ_SE_DECLARE_EN_LIVE ? '' : actif ? carteDecl(actif) : `<button class="btn-plein btn-mixe" data-djpro-mixe="1">Je mixe maintenant</button>`}
      ${pro ? `${blocLiens(MON_DJ) || '<p class="conseil">Ajoute tes liens pour montrer ce que tu fais : YouTube, SoundCloud, Mixcloud, Twitch, Instagram, TikTok.</p>'}
          ${blocMateriel(MON_DJ)}${blocRecherche(MON_DJ)}<button class="alerte" data-djpro-liens="1">Modifier ma fiche : liens, matériel, région</button>
          ${blocAnnonces(MON_DJ, true)}
          <button class="alerte" data-djpro-annonce="1">Annoncer une date</button>
          <div class="section-title">Mon live YouTube <small>visible dans « DJ en live »</small></div>
          ${enStream(MON_DJ) ? carteStream(MON_DJ, true) + '<button class="alerte" data-stream-fin="1">Arrêter mon live</button>'
            : '<button class="btn-plein btn-stream" data-djpro-stream="1"><span class="pt-rouge" aria-hidden="true"></span>Je suis en live sur YouTube</button>'}`
        : `${blocMateriel(MON_DJ)}${blocRecherche(MON_DJ)}<button class="alerte" data-djpro-liens="1">Modifier ma fiche : matériel, région</button><div class="jour upsell"><b>Passer en ${FORMULES_DJ.pro.nom} · ${FORMULES_DJ.pro.prix}</b><p class="conseil" style="margin:6px 0 10px">${FORMULES_DJ.pro.aide}</p>
          <button class="btn-plein" data-djpro-upgrade="1">Passer en DJ Pro</button></div>`}
      ${MON_DJ.officiel ? blocVerif(MON_DJ) : banniereProfil('officiel', 'Devenir profil officiel', 'Badge ✓ Officiel', 'Validé par les Bangers : ' + Math.min(etatVerif(MON_DJ).sets, VERIF.sets) + '/' + VERIF.sets + ' sets confirmés', '✓')}
      ${LANCEMENT_GRATUIT ? '' : '<p class="demo-note">Démo : aucun paiement. Dans l\'appli, l\'abonnement passera par l\'App Store, Google Play ou le site.</p>'}`;
  }
  // ---- DJ en live : les DJ Pro partagent le lien de leur live YouTube, visible par tous dans « DJ en live ».
  // Un live s'arrête quand le DJ le termine, ou tout seul au bout de 6 h.
  const DUREE_STREAM = 6 * 3600000;
  const enStream = (d) => !!(d && d.formule === 'pro' && d.stream && d.stream.depuis <= Date.now() && Date.now() - d.stream.depuis < DUREE_STREAM);
  const streamPrevu = (d) => !!(d && d.formule === 'pro' && d.stream && d.stream.depuis > Date.now() && d.stream.depuis - Date.now() < 12 * 3600000);
  const porteDe = (d) => String([...d.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 24 + 1).padStart(2, '0');
  const ytId = (u) => { try { const x = new URL(u), h = x.hostname.replace(/^www\.|^m\./, '');
    if (h === 'youtu.be') return x.pathname.slice(1).split('/')[0] || null;
    if (x.searchParams.get('v')) return x.searchParams.get('v');
    const m = x.pathname.match(/^\/(live|embed|shorts)\/([\w-]{6,})/); return m ? m[2] : null; } catch (e) { return null; } };
  // Petit lecteur sur la fiche du DJ : le live YouTube se regarde dans Banzic, et chaque Banger qui l'écoute compte.
  function lecteurStream(d) {
    if (streamPrevu(d)) return `<div class="section-title">Prochain live</div><div class="lecteur prevu"><span class="badge b-soon">Prochain live à ${hm(d.stream.depuis)}</span><div class="stream-titre">${esc(d.stream.titre)}</div><p class="conseil" style="margin:0">Reviens à ${hm(d.stream.depuis)} : le lecteur s'allumera ici.</p></div>`;
    if (!enStream(d)) return '';
    const st = d.stream, id = !d.demo && ytId(st.url);
    const ecran = id
      ? `<iframe class="lecteur-ecran" src="https://www.youtube-nocookie.com/embed/${esc(id)}?playsinline=1" title="Live YouTube de ${esc(d.nom)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`
      : `<button class="lecteur-ecran demo" data-lecteur-demo="${esc(d.id)}" aria-label="Écouter le live de ${esc(d.nom)}">
          <span class="le-nom">${esc(d.nom)}</span><span class="le-play" aria-hidden="true">▶</span>
          <span class="le-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></button>`;
    return `<div class="section-title">En live <small>depuis ${depuisTxt(st.depuis)}</small></div>
      <div class="lecteur" data-lecteur="${esc(d.id)}">
        <div class="lecteur-haut"><span class="badge b-yt"><span class="pt-rouge" aria-hidden="true"></span>EN LIVE</span><span class="le-vues"><b data-vues="${esc(d.id)}">${(st.vues || 0).toLocaleString('fr-FR')}</b> Bangers à l'écoute</span></div>
        ${ecran}
        <div class="stream-titre">${esc(st.titre)}</div>
      </div>`;
  }
  const streamsActifs = () => tousDjsPro().filter(enStream).sort((a, b) => (b.stream.vues || 0) - (a.stream.vues || 0));
  const depuisTxt = (t) => { const m = Math.max(1, Math.round((Date.now() - t) / 60000)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
  function carteStream(d, court) {
    const st = d.stream;
    const lien = d.demo || st.url === '#'
      ? `<button class="btn-yt" data-stream-demo="1"><span aria-hidden="true">▶</span> Regarder sur YouTube</button>`
      : `<a class="btn-yt" href="${esc(st.url)}" target="_blank" rel="noopener"><span aria-hidden="true">▶</span> Regarder sur YouTube</a>`;
    return `<div class="card stream">
      ${court ? '' : `<div class="dj-row"><div class="dj-tete-g">${d.photo ? `<img class="avatar petit" src="${esc(urlSure(d.photo))}" alt="">` : avatarDj(d.nom)}<div><button class="dj lien-dj" data-dj-pro="${esc(d.nom)}">${esc(d.nom)}</button> ${badgeOfficiel(d)}
        <div class="slot">${d.styles.map(esc).join(' · ')}${d.ville ? ' · ' + esc(d.ville) : ''}</div></div></div></div>`}
      <div class="stream-titre"><span class="badge b-yt"><span class="pt-rouge" aria-hidden="true"></span>EN LIVE</span> ${esc(st.titre)}</div>
      <div class="slot">Depuis ${depuisTxt(st.depuis)}${st.vues ? ' · ' + st.vues.toLocaleString('fr-FR') + ' spectateurs' : ''}</div>
      ${lien}</div>`;
  }
  // Petit compteur sur la bannière « Les DJ en live » : les vrais DJ en live en ce moment (sans les DJ de démonstration)
  const nbVraisLives = () => streamsActifs().filter((d) => !d.demo).length;
  const compteurLives = () => { const n = nbVraisLives(); return `<span class="lv-compte${n ? '' : ' vide'}" aria-label="${n} DJ en live en ce moment"><svg class="lv-onde" viewBox="0 0 24 14" aria-hidden="true"><path d="M6.5 2.5a6.5 6.5 0 0 0 0 9M3.5 0.5a10 10 0 0 0 0 13M17.5 2.5a6.5 6.5 0 0 1 0 9M20.5 0.5a10 10 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="7" r="2.6" fill="#FF3D5A"/></svg>${n}</span>`; };
  function majDjLive() {
    document.querySelectorAll('.lv-compte').forEach((c) => { c.outerHTML = compteurLives(); });
    const n = streamsActifs().length, b = $('#btn-djlive'); if (!b) return;
    $('#djlive-n').textContent = n ? n : '';
    b.classList.toggle('vide', !n);
    // La page « DJ en live » n'est redessinée que si la liste des lives a changé : sinon les lecteurs en cours seraient coupés
    const sig = streamsActifs().map((d) => d.id + ':' + d.stream.url).join('|');
    if (state.djLiveOuvert && sig !== majDjLive.sig) renderDjLive();
    majDjLive.sig = sig;
  }
  // Tableau « DJ en live » façon panneau des départs d'aéroport (lettres à palettes qui tournent)
  const flap = (txt, n) => { txt = String(txt).toUpperCase(); if (n) txt = txt.padEnd(n).slice(0, n); return [...txt].map((c) => `<span class="fl${c === ' ' ? ' vide' : ''}" data-c="${esc(c)}">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join(''); };
  function renderDjLive() {
    const live = streamsActifs(), prevus = tousDjsPro().filter(streamPrevu).sort((x, y) => x.stream.depuis - y.stream.depuis);
    const ligne = (d) => {
      const on = enStream(d), mins = (d.stream.depuis - Date.now()) / 60000;
      const statut = on ? '<span class="dep-statut live"><span class="pt-live" aria-hidden="true"></span>En live</span>' : mins <= 20 ? '<span class="dep-statut embarq">Embarquement</span>' : '<span class="dep-statut prevu">Prévu ' + hm(d.stream.depuis) + '</span>';
      return `<button class="dep-ligne${on ? ' on' : ''}" data-dj-pro="${esc(d.nom)}" aria-label="${esc(d.nom)}, ${on ? 'en live' : 'live prévu à ' + hm(d.stream.depuis)}">
        <span class="dep-av">${d.photo ? `<img class="avatar" src="${esc(urlSure(d.photo))}" alt="">` : avatarDj(d.nom)}</span>
        <span class="dep-centre">
          <span class="dep-dj">${flap(d.nom.normalize('NFD').replace(/[̀-ͯ]/g, ''), 12)}</span>
          <span class="dep-info">${d.pays || '🌍'} ${esc(d.ville || '')} · ${esc(d.styles[0] || '')} · ${on ? 'depuis ' + hm(d.stream.depuis) : 'à ' + hm(d.stream.depuis)}</span>
          <span class="dep-bas">${statut}${on ? `<span class="dep-vues"><b class="fl-nb" data-vues-tab="${esc(d.id)}">${flap(String(d.stream.vues || 0))}</b> Bangers à l'écoute</span>` : ''}</span>
        </span>
        <span class="dep-porte"><small>Porte</small><span class="dep-porte-n">${flap(porteDe(d))}</span></span>
      </button>`;
    };
    const genres = [...new Set(live.concat(prevus).map(genreDe))];
    if (state.genreLive && !genres.includes(state.genreLive)) state.genreLive = null;
    const filtre = (d) => !state.genreLive || genreDe(d) === state.genreLive;
    const puces = `<div class="genre-puces">${['', ...genres].map((g) => `<button class="genre-puce${(state.genreLive || '') === g ? ' on' : ''}" data-genre-live="${esc(g)}" style="--gc:${g ? coulGenre(g) : '#C9CFDD'}">${g ? esc(g) : 'Tous'}</button>`).join('')}</div>`;
    const lv = live.filter(filtre), pv = prevus.filter(filtre);
    let h = `<div class="acc-tete"><div><h2>DJ en live</h2><small>${live.length} DJ en direct partout dans le monde · touche un style, puis un DJ</small></div></div>${puces}
      ${lv.length ? `<div class="lect-grille">${lv.map((d) => carteLecteur(d)).join('')}</div>` : '<div class="empty">Aucun DJ en live dans ce style pour l\'instant.</div>'}
      ${pv.length ? `<div class="section-title">Bientôt en live <small>${pv.length} prévu${pv.length > 1 ? 's' : ''}</small></div><div class="lect-grille">${pv.map((d) => carteLecteur(d, true)).join('')}</div>` : ''}
      <p class="conseil" style="margin:14px 2px">Appuie sur ▶ pour écouter le live ici. Touche le nom du DJ pour ouvrir sa fiche.</p>`;
    h += MON_DJ && MON_DJ.formule === 'pro'
      ? (enStream(MON_DJ) ? '' : `<button class="alerte" data-djlive-moi="1">Je suis en live : partager mon lien</button>`)
      : `<button type="button" class="ech-banniere djlive-banniere" data-djlive-moi="1"><span class="ech-med dlb-ico" aria-hidden="true"><i class="dlb-point"></i></span>
          <span class="ech-txt"><small>Tu es DJ ?</small><b>Affiche-toi ici en live</b><span>Réservé aux DJ Pro, où que tu sois dans le monde : tu lances ton live sur YouTube, tu colles le lien dans ton Espace DJ, et tu décolles ici.</span><em class="mfd-voir">${MON_DJ ? 'Partager mon live' : 'Créer mon profil DJ'}</em></span>
          <svg class="ech-fl" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
    h += `<p class="demo-note">Démo : DJ et lives fictifs. Dans l'appli, les DJ inscrits apparaissent ici, sans besoin de géolocalisation.</p>`;
    $('#djlive-body').innerHTML = h;
    animerPalettes($('#djlive-body'));
  }
  // Effet palettes : chaque lettre défile avant de se poser, comme sur un vrai panneau
  const PAL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  function animerPalettes(root, seulement) {
    (seulement || root.querySelectorAll('.fl:not(.vide)')).forEach((el, i) => {
      const fin = el.dataset.c; let n = 3 + Math.floor(Math.random() * 5) + Math.floor(i / 10);
      el.classList.add('roule');
      const t = setInterval(() => { if (--n <= 0) { clearInterval(t); el.textContent = fin; el.classList.remove('roule'); return; } el.textContent = PAL[Math.floor(Math.random() * PAL.length)]; }, 55);
    });
  }
  // Démo : le nombre de Bangers à l'écoute bouge un peu toutes les quelques secondes
  setInterval(() => {
    streamsActifs().forEach((d) => {
      if (!d.demo) return;
      d.stream.vues = Math.max(1, (d.stream.vues || 0) + Math.round((Math.random() - .35) * Math.max(3, d.stream.vues / 40)));
      const box = document.querySelector(`[data-vues-tab="${d.id}"]`);
      if (box) { const txt = String(d.stream.vues), fls = box.querySelectorAll('.fl'), chg = [];
        if (fls.length !== txt.length) { box.innerHTML = flap(txt); animerPalettes(box); }
        else { [...txt].forEach((c, i) => { if (fls[i].dataset.c !== c) { fls[i].dataset.c = c; chg.push(fls[i]); } }); animerPalettes(box, chg); } }
      document.querySelectorAll(`[data-vues="${d.id}"]`).forEach((b) => { b.textContent = d.stream.vues.toLocaleString('fr-FR'); });
    });
  }, 4000);
  document.addEventListener('click', (e) => {
    const ld = e.target.closest('[data-lecteur-demo]'); if (!ld) return;
    const d = tousDjsPro().find((x) => x.id === ld.dataset.lecteurDemo); if (!d || ld.classList.contains('joue')) return;
    ld.classList.add('joue'); d.stream.vues += 1;
    document.querySelectorAll(`[data-vues="${d.id}"]`).forEach((b) => { b.textContent = d.stream.vues.toLocaleString('fr-FR'); });
    toast('Démo : tu écoutes ' + d.nom + '. Dans l\'appli, son live joue ici.');
  });
  function ouvrirDjLive() {
    $('#suggestions-dj').hidden = true;
    state.djLiveOuvert = true; renderDjLive(); majDjLive.sig = streamsActifs().map((d) => d.id + ':' + d.stream.url).join('|');
    $('#sheet-djlive').classList.add('open'); $('#sheet-djlive').setAttribute('aria-hidden', 'false');
  }
  function fermerDjLive() {
    state.djLiveOuvert = false;
    $('#sheet-djlive').classList.remove('open'); $('#sheet-djlive').setAttribute('aria-hidden', 'true');
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('#btn-djlive')) { ouvrirDjLive(); return; }
    if (e.target.closest('#btn-autour')) { state.vueAcc = 'liste'; store.set('vueAcc', 'liste'); if (state.mode !== 'geo') choisirMode('geo'); setTab('live'); majAutour(); return; }
    if (e.target.closest('#djlive-back')) { fermerDjLive(); return; }
    if (e.target.closest('[data-stream-demo]')) { toast('Démo : ici s\'ouvrirait le live YouTube du DJ'); return; }
    if (e.target.closest('[data-djlive-moi]')) {
      fermerDjLive();
      state.vueDj = !MON_DJ ? (state.compte && state.profil ? 'creer' : null) : MON_DJ.formule === 'pro' ? 'stream' : null;
      setTab('profil');
      if (!MON_DJ && !state.vueDj) toast('Crée d\'abord ton compte, puis ton profil DJ');
      return;
    }
  });
  const majAutour = () => { const b = $('#btn-autour'); if (b) b.classList.toggle('on', state.vueAcc !== 'accueil' && state.mode === 'geo' && state.tab === 'live'); };
  document.addEventListener('click', () => setTimeout(majAutour, 0));
  setTimeout(majAutour, 0);
  setTimeout(majDjLive, 0);
  setInterval(majDjLive, 60000);
  function formStream() {
    return `<form id="form-stream" class="profil-form" novalidate>
      <div class="section-title">Je suis en live sur YouTube</div>
      <label class="champ"><span>Lien de ton live YouTube</span><input class="search" name="url" inputmode="url" placeholder="youtube.com/live/…"></label>
      <p class="erreur" id="err-stream" hidden>Colle le lien de ton live YouTube (youtube.com ou youtu.be)</p>
      <label class="champ"><span>Titre (facultatif)</span><input class="search" name="titre" maxlength="60" placeholder="Sunset house depuis mon studio"></label>
      <button type="submit" class="btn-plein">Apparaître dans « DJ en live »</button>
      <button type="button" class="alerte" data-djpro-annuler="1">Annuler</button>
      <p class="aide">Lance d'abord ton live sur YouTube, puis colle son lien ici. Tu disparais de « DJ en live » quand tu l'arrêtes, ou tout seul au bout de 6 h.</p>
    </form>`;
  }
  // Choisir un lieu (club, discothèque, bar) : recherche par nom ou « Autour de moi » avec le GPS.
  // Sources gratuites : les discothèques de France (OpenStreetMap) et les lieux de soirées de Banzic. Le lieu choisi garde sa position GPS.
  function choixLieuHtml(cle, titre, aide, deja) {
    return `<div class="champ choix-lieu" data-choix-lieu="${cle}"><span>${titre}${aide ? ` <small class="aide">${aide}</small>` : ''}</span>
      <span class="cl-ligne"><input class="search cl-q" maxlength="50" placeholder="Nom du club, de la boîte, du bar…" autocomplete="off" aria-label="${esc(titre)}">
        <button type="button" class="ville-gps" data-cl-gps="${cle}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 3 10.5l7.2 2.3L12.5 20z" fill="currentColor"/></svg>Autour de moi</button></span>
      <div class="cl-res" role="listbox"></div>
      <div class="cl-choisi"${deja ? '' : ' hidden'}>${deja ? clChoisiHtml(deja) : ''}</div>
      <input type="hidden" name="${cle}Lieu" value="${deja ? esc(JSON.stringify(deja)) : ''}"></div>`;
  }
  const clChoisiHtml = (l) => `<span class="clc-pin" aria-hidden="true"></span><span class="clc-txt"><b>${esc(l.nom)}</b><small>${esc(l.ville || '')}${l.ville ? ' · ' : ''}${l.lat != null ? (+l.lat).toFixed(4) + ', ' + (+l.lng).toFixed(4) : ''}</small></span><button type="button" class="clc-x" data-cl-effacer="1" aria-label="Changer de lieu">Changer</button>`;
  function lieuxACherche() {
    const xs = (window.DISCOTHEQUES || []).map(([id, nom, lat, lng, ville]) => ({ id: 'c:' + id, nom, lat, lng, ville, genre: 'Discothèque' }));
    lieuxPublics().forEach((l) => xs.push({ id: l.id, nom: l.nom, lat: l.lat, lng: l.lng, ville: l.zone || '', genre: 'Lieu de soirée' }));
    return xs;
  }
  function clAfficher(box, liste, ref) {
    const res = box.querySelector('.cl-res');
    res.innerHTML = liste.length ? liste.map((l, i) => `<button type="button" class="cl-item" data-cl-i="${i}"><span class="clc-pin" aria-hidden="true"></span><span class="clc-txt"><b>${esc(l.nom)}</b><small>${esc(l.genre)}${l.ville ? ' · ' + esc(l.ville) : ''}${ref ? ' · ' + (l.km < 1 ? Math.round(l.km * 1000) + ' m' : l.km.toFixed(1).replace('.', ',') + ' km') : ''}</small></span></button>`).join('')
      : '<p class="aide">Aucun lieu trouvé. Essaie un autre nom, ou « Autour de moi ».</p>';
    box.__liste = liste;
  }
  document.addEventListener('input', (e) => {
    if (!e.target.matches('.cl-q')) return;
    const box = e.target.closest('[data-choix-lieu]'), q = sansAccent(e.target.value).toLowerCase().trim();
    if (q.length < 2) { box.querySelector('.cl-res').innerHTML = ''; return; }
    const ref = state.maPos ? [state.maPos.lat, state.maPos.lng] : map ? [map.getCenter().lat, map.getCenter().lng] : null;
    const l = lieuxACherche().filter((x) => sansAccent(x.nom).toLowerCase().includes(q)).map((x) => ({ ...x, km: ref ? distKm(ref, [x.lat, x.lng]) : 0 })).sort((a, b) => a.km - b.km).slice(0, 8);
    clAfficher(box, l, ref);
  });
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-cl-gps]');
    if (g) { const box = g.closest('[data-choix-lieu]'); box.querySelector('.cl-res').innerHTML = '<p class="aide">Je cherche ta position…</p>';
      maPositionLieu((lat, lng, src) => { const l = lieuxACherche().map((x) => ({ ...x, km: distKm([lat, lng], [x.lat, x.lng]) })).filter((x) => x.km < 3).sort((a, b) => a.km - b.km).slice(0, 8);
        l.push({ id: 'pos', nom: 'Je suis ici (ma position actuelle)', lat, lng, ville: src === 'gps' ? 'position GPS' : 'centre de la carte', genre: 'Ailleurs', km: 0 });
        clAfficher(box, l, [lat, lng]); }); return; }
    const it = e.target.closest('[data-cl-i]');
    if (it) { const box = it.closest('[data-choix-lieu]'), l = (box.__liste || [])[+it.dataset.clI]; if (!l) return;
      const v = { id: l.id, nom: l.id === 'pos' ? '' : l.nom, lat: +(+l.lat).toFixed(6), lng: +(+l.lng).toFixed(6), ville: l.ville || '' };
      box.querySelector('input[type=hidden]').value = JSON.stringify(v);
      const c = box.querySelector('.cl-choisi'); c.innerHTML = clChoisiHtml({ ...v, nom: v.nom || 'Ma position' }); c.hidden = false;
      box.querySelector('.cl-res').innerHTML = ''; box.querySelector('.cl-q').value = '';
      const nl = box.closest('form') && box.closest('form').querySelector('[data-mixe-nomlieu]'); if (nl) nl.hidden = l.id !== 'pos';
      return; }
    const x = e.target.closest('[data-cl-effacer]');
    if (x) { const box = x.closest('[data-choix-lieu]'); box.querySelector('input[type=hidden]').value = ''; box.querySelector('.cl-choisi').hidden = true; box.querySelector('.cl-q').focus(); return; }
    const vc = e.target.closest('[data-carte-ll]');
    if (vc) { const [la, lo] = vc.dataset.carteLl.split(',').map(Number); if (typeof fermerDj === 'function') fermerDj(); setTab('map').then(ouvert => { if (ouvert) map.setView([la, lo], 16); }); }
  });
  // Position pour « Autour de moi » : le GPS du téléphone, sinon la dernière position connue, sinon le centre de la zone (même si la carte n'a jamais été ouverte)
  function maPositionLieu(cb) {
    const repli = () => state.maPos ? cb(state.maPos.lat, state.maPos.lng, 'gps') : map ? cb(map.getCenter().lat, map.getCenter().lng, 'centre') : cb(centreGeographique()[0], centreGeographique()[1], 'centre');
    if (!navigator.geolocation) return repli();
    navigator.geolocation.getCurrentPosition((p) => { state.maPos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() }; cb(p.coords.latitude, p.coords.longitude, 'gps'); }, repli, { timeout: 6000, maximumAge: 60000 });
  }
  const lieuDe_json = (v) => { try { const o = JSON.parse(v || ''); return o && o.lat != null ? o : null; } catch (e) { return null; } };
  function formDjPro() {
    return `<form id="form-djpro" class="profil-form" novalidate>
      <div class="section-title">Mon profil DJ</div>
      <label class="champ"><span>Nom d'artiste</span><input class="search" name="nom" maxlength="30" placeholder="DJ Nightowl" value="${esc(state.nomRevendique || (state.djAValider && state.djAValider.nom) || '')}"></label>
      <p class="erreur" id="err-djnom" hidden>Choisis un nom d'artiste</p>
      <div class="champ"><span>Tes styles <small class="aide">(fais défiler)</small></span>${cartesGenres('styles', [])}</div>
      <label class="champ" id="champ-ville-dj"><span>Ta ville, zone d'activité <small class="aide">(obligatoire)</small></span>
        <span class="ville-ligne"><input class="search" name="ville" list="liste-villes-dj" maxlength="40" value="${esc((state.profil && state.profil.ville) || '')}" placeholder="Toulon, Marseille, Ibiza…" autocomplete="address-level2">
        <button type="button" class="ville-gps" data-ville-gps="1" aria-label="Utiliser ma position"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 3 3 10.5l7.2 2.3L12.5 20z" fill="currentColor"/></svg>Ma position</button></span>
        <datalist id="liste-villes-dj">${(window.VILLES || []).map((v) => `<option value="${esc(v[0])}">`).join('')}</datalist></label>
      <p class="erreur" id="err-ville-dj" hidden>Indique la ville où tu mixes</p>
      ${choixRegionHtml('')}
      ${choixMaterielHtml(null)}
      ${choixRechercheHtml(null)}
      ${choixLieuHtml('resid', 'Résident d\'un club ?', '(facultatif) ta boîte, ton club ou ton bar attitré', null)}
      <div class="champ"><span>Ton profil sur la carte <small class="aide">c'est ta photo de profil, elle s'affiche dans ta bulle, ta fiche et le bandeau</small></span>
        <div class="tete-dj-apercu"><span class="tda-rond"><img src="${photoProfil() || 'avatars-banzic/h01.jpg'}" alt=""></span><small>Pour la changer, modifie ta photo dans ton profil Banger.</small></div></div>
      ${LANCEMENT_GRATUIT ? '<input type="hidden" name="formule" value="pro">' : `<div class="champ"><span>Ta formule</span>
        ${Object.entries(FORMULES_DJ).map(([k, f], i) => `<label class="formule ${i === 0 ? 'on' : ''}"><input type="radio" name="formule" value="${k}" ${i === 0 ? 'checked' : ''}><span><b>${f.nom} · ${f.prix}</b><small>${f.aide}</small></span></label>`).join('')}
        <small class="aide">Sans engagement.</small></div>`}
      <button type="submit" class="btn-plein">${LANCEMENT_GRATUIT ? 'Créer ma fiche DJ' : 'M\'abonner et créer mon profil DJ'}</button>
      <button type="button" class="alerte" data-djpro-annuler="1">Annuler</button>
    </form>`;
  }
  function formLiens() {
    return `<form id="form-liens" class="profil-form" novalidate>
      <div class="section-title">Ma fiche DJ</div>
      ${choixRegionHtml(MON_DJ.region || '')}
      ${choixMaterielHtml(MON_DJ)}
      ${choixRechercheHtml(MON_DJ)}
      ${choixLieuHtml('resid', 'Ton club attitré', '(si tu es résident) il s\'affiche sur ta fiche', MON_DJ.residence || null)}
      <p class="conseil" style="margin-top:0">Tes liens s'affichent sur ta fiche DJ. Colle l'adresse de ta page ou de ta chaîne.</p>
      ${RESEAUX.map((r) => `<label class="champ"><span>${r.nom}</span><input class="search" name="${r.id}" inputmode="url" autocomplete="off" placeholder="${r.ex}" value="${esc((MON_DJ.liens || {})[r.id] || '')}"></label>`).join('')}
      <button type="submit" class="btn-plein">Enregistrer ma fiche</button>
      <button type="button" class="alerte" data-djpro-annuler="1">Annuler</button>
    </form>`;
  }
  function formAnnonce() {
    const demain = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    return `<form id="form-annonce" class="profil-form" novalidate>
      <div class="section-title">Annoncer une date</div>
      <label class="champ"><span>Date</span><input class="search" type="date" name="date" value="${demain}" min="${new Date().toISOString().slice(0, 10)}"></label>
      <div class="ec-2"><label class="champ"><span>Début *</span><input class="search" type="time" name="heure" value="23:00" required></label><label class="champ"><span>Fin *</span><input class="search" type="time" name="heureFin" value="04:00" required></label></div>
      <p class="erreur" id="err-heures" hidden>Indique l’heure de début et l’heure de fin</p>
      <label class="champ"><span>Lieu</span><input class="search" name="lieu" maxlength="50" list="liste-lieux-annonce" autocomplete="off" placeholder="Club, bar, ville…"></label>
      <datalist id="liste-lieux-annonce">${(() => { const c = centreGeographique(), vus = new Set(); return Object.values(SUD.lieux || {}).filter((l) => l.lat != null && l.nom).map((l) => [l.nom, distKm(c, [l.lat, l.lng])]).sort((a, b) => a[1] - b[1]).filter(([n]) => !vus.has(n) && vus.add(n)).slice(0, 300).map(([n]) => `<option value="${esc(n)}">`).join(''); })()}</datalist>
      <p class="erreur" id="err-lieu" hidden>Indique le lieu</p>
      <label class="champ"><span>Infos (facultatif)</span><input class="search" name="texte" maxlength="60" placeholder="Nom de la soirée, style, invités…"></label>
      <label class="champ"><span>Lien billetterie (facultatif)</span><input class="search" name="billet" inputmode="url" placeholder="https://…"></label>
      <button type="submit" class="btn-plein">Publier la date</button>
      <button type="button" class="alerte" data-djpro-annuler="1">Annuler</button>
      <p class="aide">Ta date apparaît sur ta fiche et chez tes fans, avec la mention « Annoncé par le DJ ».</p>
    </form>`;
  }
  function formMixe() {
    const ls = state.dest === 'ibiza' ? D.lieux : Object.values(LIEUX_DEST).filter((l) => l.dest === state.dest);
    const fin = new Date(Date.now() + 2 * 3600000);
    return `<form id="form-mixe" class="profil-form" novalidate>
      <div class="section-title">Je mixe maintenant</div>
      ${choixLieuHtml('mixe', 'Où mixes-tu ?', 'cherche la boîte ou le bar, ou touche « Autour de moi »', MON_DJ.residence || null)}
      <label class="champ" data-mixe-nomlieu="1" hidden><span>Le nom de l'endroit</span><input class="search" name="nomLieu" maxlength="40" placeholder="Terrasse du port, catamaran…"></label>
      <div class="champ"><span>Style joué</span>${(() => { const l = MON_DJ.styles.length ? MON_DJ.styles.concat(GENRES.filter((g) => !MON_DJ.styles.includes(g))) : GENRES; return cartesGenres('style', [l[0]], 'radio', l); })()}</div>
      <label class="champ"><span>Fin estimée</span><input class="search" type="time" name="fin" value="${hm(fin.getTime())}"></label>
      <div class="champ"><span>Où te suivre en direct <small class="aide">(facultatif : touche un ou plusieurs réseaux et colle le lien de ton live)</small></span>
        <div class="fp-reseaux mixe-reseaux">${['youtube', 'instagram', 'tiktok', 'twitch', 'spotify', 'soundcloud', 'mixcloud'].map((id) => `<button type="button" class="fr-ico r-${id} off" data-mixe-res="${id}" aria-pressed="false" aria-label="${(RESEAUX.find((r) => r.id === id) || {}).nom}">${ICO_RESEAU[id]}</button>`).join('')}</div>
        <div class="mixe-liens">${['youtube', 'instagram', 'tiktok', 'twitch', 'spotify', 'soundcloud', 'mixcloud'].map((id) => { const r = RESEAUX.find((x) => x.id === id); const deja = MON_DJ.liens && MON_DJ.liens[id] ? esc(MON_DJ.liens[id]) : ''; return `<label class="champ mixe-lien" data-mixe-champ="${id}" hidden><span>${r.nom}</span><input class="search" name="live_${id}" inputmode="url" placeholder="${r.ex}" value="${deja}"></label>`; }).join('')}</div></div>
      <button type="submit" class="btn-plein">Je mixe : me mettre sur la carte</button>
      <button type="button" class="alerte" data-djpro-annuler="1">Annuler</button>
      <p class="aide">Ta position confirme que tu es bien sur place. Tu apparais tout de suite « Déclaré par le DJ » ; après 3 confirmations des Bangers, ça devient « Live confirmé ».</p>
    </form>`;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mixe-res]'); if (!b) return;
    const id = b.dataset.mixeRes, on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', on); b.classList.toggle('off', !on);
    const c = document.querySelector(`[data-mixe-champ="${id}"]`); if (c) { c.hidden = !on; if (on) c.querySelector('input').focus(); }
  });
  state.votesDecl = store.get('votesDecl', {});
  state.vueDj = null; // null | 'creer' | 'mixe'

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'form-djpro') {
      e.preventDefault();
      const f = new FormData(e.target), nom = String(f.get('nom') || '').trim();
      if (nom.length < 2) { $('#err-djnom').hidden = false; return; }
      if (String(f.get('ville') || '').trim().length < 2) { $('#err-ville-dj').hidden = false; $('#champ-ville-dj').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      MON_DJ = { id: 'moi', formule: f.get('formule') || 'live', liens: {}, annonces: [], nom, styles: f.getAll('styles'), ville: String(f.get('ville') || '').trim(), residence: lieuDe_json(f.get('residLieu')), confirmes: 0, contestes: 0, expires: 0, avis: { top: 0, bien: 0, bof: 0 }, mien: true,
        region: String(f.get('region') || ''), materiel: f.getAll('materiel'), materielAutre: String(f.get('materielAutre') || '').trim().slice(0, 80), recherche: lireRecherche(f) }; INDEX_DJ = null;
      // 07/12/2026 : fiche revendiquée → inscrit comme Banger, fiche DJ remplie, mention DJ donnée seulement après validation par Banzic
      const viaRev = !!state.nomRevendique || !!state.djAValider;
      if (viaRev) MON_DJ.revendication = { statut: 'en_attente', fiche: state.nomRevendique || (state.djAValider && state.djAValider.fiche) || '', email: (state.djAValider && state.djAValider.email) || (state.profil && state.profil.emailContact) || '', date: new Date().toISOString().slice(0, 10) };
      state.djAValider = null;
      // 07/12/2026 : la fiche part vers contact@banzic.com (messagerie du DJ, comme pour les clubs) pour que Banzic l'étudie
      if (viaRev) { const r = MON_DJ.revendication, pp = state.profil || {};
        const corps = ['Demande de fiche DJ sur Banzic', '', 'Nom d\'artiste : ' + MON_DJ.nom, 'Fiche revendiquée : ' + (r.fiche || 'nouvelle fiche'), 'Pseudo Banger : ' + (pp.pseudo || ''), 'E-mail : ' + (r.email || ''),
          'Styles : ' + MON_DJ.styles.join(', '), 'Ville : ' + MON_DJ.ville, 'Région : ' + (MON_DJ.region || ''), 'Matériel : ' + MON_DJ.materiel.concat(MON_DJ.materielAutre ? [MON_DJ.materielAutre] : []).join(', '), '', 'Date : ' + r.date].join('\n');
        // 18/12/2026 : la demande arrive dans « Demandes reçues » (base Banzic), sans passer par l'appli mail
        const ctx = { nomDj: MON_DJ.nom, fiche: r.fiche || 'nouvelle fiche', pseudo: pp.pseudo || '', styles: MON_DJ.styles.join(', '), ville: MON_DJ.ville || '', region: MON_DJ.region || '', materiel: MON_DJ.materiel.concat(MON_DJ.materielAutre ? [MON_DJ.materielAutre] : []).join(', ') };
        const parMail = () => { try { location.href = 'mailto:contact@banzic.com?subject=' + encodeURIComponent('Validation DJ — ' + MON_DJ.nom) + '&body=' + encodeURIComponent(corps); } catch (er) { /* */ } };
        if (window.BzContact && r.email) window.BzContact.envoyer({ type: 'dj', nom: pp.pseudo || MON_DJ.nom, email: r.email, message: 'Demande de fiche DJ : ' + MON_DJ.nom, contexte: ctx }).then((ok) => { if (!ok) parMail(); });
        else if (window.BzContact) window.BzContact.ouvrir('dj', { titre: 'Valider ma fiche DJ', nom: pp.pseudo || '', message: 'Demande de fiche DJ : ' + MON_DJ.nom, contexte: ctx });
        else parMail(); }
      sauverMonDj(); state.vueDj = null; state.nomRevendique = null; renderProfil(); toast(viaRev ? 'Demande envoyée : Banzic étudie ta fiche DJ et te répond par écrit' : LANCEMENT_GRATUIT ? 'Fiche DJ créée' : 'Profil DJ créé · formule ' + formuleDe(MON_DJ).nom + ' (démo)');
    }
    if (e.target.id === 'form-liens') {
      e.preventDefault();
      const f = new FormData(e.target); MON_DJ.liens = {};
      RESEAUX.forEach((r) => { const u = urlPropre(f.get(r.id)); if (u) MON_DJ.liens[r.id] = u; });
      MON_DJ.residence = lieuDe_json(f.get('residLieu'));
      MON_DJ.region = String(f.get('region') || ''); MON_DJ.materiel = f.getAll('materiel'); MON_DJ.materielAutre = String(f.get('materielAutre') || '').trim().slice(0, 80); MON_DJ.recherche = lireRecherche(f);
      sauverMonDj(); state.vueDj = null; renderProfil(); toast('Fiche DJ enregistrée');
      return;
    }
    if (e.target.id === 'form-stream') {
      e.preventDefault();
      const f = new FormData(e.target), u = urlPropre(f.get('url'));
      if (!u || !/(^|\.)(youtube\.com|youtu\.be)$/i.test(new URL(u).hostname)) { $('#err-stream').hidden = false; return; }
      MON_DJ.stream = { url: u, titre: String(f.get('titre') || '').trim() || 'Live de ' + MON_DJ.nom, depuis: Date.now(), vues: 0 };
      sauverMonDj(); BDD.envoyerLive(MON_DJ.stream); state.vueDj = null; renderProfil(); majDjLive(); toast('Tu es dans « DJ en live », visible par tous les Bangers');
      return;
    }
    if (e.target.id === 'form-annonce') {
      e.preventDefault();
      const f = new FormData(e.target), lieu = String(f.get('lieu') || '').trim();
      if (lieu.length < 2) { $('#err-lieu').hidden = false; return; }
      if (!f.get('heure') || !f.get('heureFin')) { $('#err-heures').hidden = false; return; }
      const date = f.get('date'), existe = soireeExistante(date, lieu);
      MON_DJ.annonces = (MON_DJ.annonces || []).concat([{ date, heure: f.get('heure'), heureFin: f.get('heureFin'), lieu: existe ? SUD.lieux[existe.lieu].nom : lieu, texte: String(f.get('texte') || '').trim(), billet: urlPropre(f.get('billet')),
        soiree: existe ? { id: cleSoiree(existe), nom: existe.nom } : null }]);
      sauverMonDj(); state.vueDj = null; renderProfil();
      toast(existe ? 'Date reliée à la soirée « ' + existe.nom + ' » : tu es ajouté à son line-up' : lieuConnu(lieu) ? 'Date publiée sur ta fiche et dans l\'Agenda' : 'Date publiée sur ta fiche');
      return;
    }
    if (e.target.id === 'form-mixe') {
      e.preventDefault();
      const f = new FormData(e.target), choisi = lieuDe_json(f.get('mixeLieu')), lieu = null;
      const [h, m] = String(f.get('fin') || '').split(':').map(Number);
      let fin = new Date(); if (!isNaN(h)) { fin.setHours(h, m || 0, 0, 0); if (fin < new Date()) fin = new Date(fin.getTime() + 86400000); } else fin = new Date(Date.now() + 2 * 3600000);
      const liensLive = {}; ['youtube', 'instagram', 'tiktok', 'twitch', 'spotify', 'soundcloud', 'mixcloud'].forEach((id) => { const champ = e.target.querySelector(`[data-mixe-champ="${id}"]`); const u = champ && !champ.hidden ? urlPropre(f.get('live_' + id)) : ''; if (u) liensLive[id] = u; });
      const cree = (lat, lng) => {
        DECLS.push({ liensLive, id: 'dc' + Date.now(), dj: 'moi', mien: true, dest: state.dest, lieu, nomLieu: (choisi && choisi.nom) || String(f.get('nomLieu') || '').trim() || 'Spot', lat, lng, style: f.get('style'), debut: Date.now(), fin: fin.getTime(), conf: 0, contest: 0 });
        sauverDecls(); BDD.envoyerDecl(DECLS[DECLS.length - 1]); state.vueDj = null; renderProfil(); toast('Tu es sur la carte : « Déclaré par le DJ »');
      };
      if (choisi) cree(choisi.lat, choisi.lng); // le lieu choisi : on le retrouve sur la carte à sa vraie place
      else maPositionLieu(cree);
    }
  });
  document.addEventListener('click', (e) => {
    const lab = e.target.closest('#form-djpro label.chip');
    if (lab) { setTimeout(() => lab.classList.toggle('on', lab.querySelector('input').checked), 0); return; }
    if (e.target.closest('[data-djpro-creer]')) { state.vueDj = 'creer'; renderProfil(); return; }
    const rv = e.target.closest('[data-revendiquer]');
    if (rv) {
      fermerDj(); state.nomRevendique = rv.dataset.revendiquer;
      if (MON_DJ) { toast('Tu as déjà un profil DJ : ' + MON_DJ.nom); setTab('profil'); return; }
      state.vueDj = state.compte && state.profil ? 'creer' : null; setTab('profil');
      if (!state.vueDj) toast('Crée d\'abord ton compte, puis ton profil DJ');
      return;
    }
    if (e.target.closest('[data-djpro-mixe]')) { state.vueDj = 'mixe'; renderProfil(); return; }
    if (e.target.closest('[data-djpro-liens]')) { state.vueDj = 'liens'; renderProfil(); return; }
    if (e.target.closest('[data-djpro-annonce]')) { state.vueDj = 'annonce'; renderProfil(); return; }
    if (e.target.closest('[data-djpro-stream]')) { state.vueDj = 'stream'; renderProfil(); return; }
    if (e.target.closest('[data-stream-fin]') && MON_DJ) { delete MON_DJ.stream; sauverMonDj(); renderProfil(); majDjLive(); toast('Live terminé : tu n\'apparais plus dans « DJ en live »'); return; }
    if (e.target.closest('[data-djpro-upgrade]') && MON_DJ) { MON_DJ.formule = 'pro'; MON_DJ.liens = MON_DJ.liens || {}; MON_DJ.annonces = MON_DJ.annonces || []; sauverMonDj(); renderProfil(); toast('Tu es passé en DJ Pro (démo)'); return; }
    const sup = e.target.closest('[data-annonce-suppr]');
    if (sup && MON_DJ) { const as = annoncesAVenir(MON_DJ), a = as[+sup.dataset.annonceSuppr]; MON_DJ.annonces = MON_DJ.annonces.filter((x) => x !== a); sauverMonDj(); renderProfil(); return; }
    const lp = e.target.closest('#form-djpro label.choix-pin');
    if (lp) { setTimeout(() => document.querySelectorAll('#form-djpro label.choix-pin').forEach((l) => l.classList.toggle('on', l.querySelector('input').checked)), 0); }
    const lab2 = e.target.closest('#form-djpro label.formule');
    if (lab2) { setTimeout(() => document.querySelectorAll('#form-djpro label.formule').forEach((l) => l.classList.toggle('on', l.querySelector('input').checked)), 0); }
    if (e.target.closest('[data-djpro-annuler]')) { state.vueDj = null; renderProfil(); return; }
    const dp = e.target.closest('[data-dj-pro]');
    if (dp) { ouvrirDj(dp.dataset.djPro); return; }
    const vote = (id, v) => {
      const x = DECLS.find((y) => y.id === id); if (!x) return;
      if (v === 'ok') { x.conf += 1; BDD.banguer('declarations', id); } else x.contest += 1;
      state.votesDecl[id] = v; store.set('votesDecl', state.votesDecl); sauverDecls(); render();
      toast(v === 'ok' ? 'Merci : ça compte pour la crédibilité du DJ' : 'Merci : si d\'autres le confirment, la déclaration est retirée');
    };
    const lieuDecl = (id) => { const x = DECLS.find((y) => y.id === id); return x ? lieuDe(x) : null; };
    const ok = e.target.closest('[data-decl-ok]'); if (ok) { surPlace(lieuDecl(ok.dataset.declOk), () => vote(ok.dataset.declOk, 'ok')); return; }
    const non = e.target.closest('[data-decl-non]'); if (non) { surPlace(lieuDecl(non.dataset.declNon), () => vote(non.dataset.declNon, 'non')); return; }
    const dm = e.target.closest('[data-decl-demo]');
    if (dm) {
      const x = DECLS.find((y) => y.id === dm.dataset.declDemo); if (!x) return;
      x.conf += 1;
      if (x.conf === 2 && MON_DJ) {
        MON_DJ.confirmes += 1;
        MON_DJ.sets = (MON_DJ.sets || []).concat([{ jour: new Date().toISOString().slice(0, 10), lieu: x.lieu || x.nomLieu, presence: true }]);
        sauverMonDj(); verifierOfficiel();
      }
      sauverDecls(); render();
      toast(x.conf >= SEUIL_BANGERS ? 'Live confirmé par les Bangers : +1 set confirmé pour ta crédibilité' : 'Un Banger sur place a confirmé (' + x.conf + '/' + SEUIL_BANGERS + ')');
      return;
    }
    if (e.target.closest('[data-verif-demo]') && MON_DJ) {
      const n = (MON_DJ.sets || []).length + 1, LIEUX_DEMO = ['pacha', 'lio', 'Terrasse du port', 'amnesia'];
      MON_DJ.sets = (MON_DJ.sets || []).concat([{ jour: new Date(Date.now() - n * 86400000 * 2).toISOString().slice(0, 10), lieu: LIEUX_DEMO[n % LIEUX_DEMO.length], presence: true }]);
      MON_DJ.confirmes += 1; sauverMonDj(); verifierOfficiel(); renderProfil(); return;
    }
    if (e.target.closest('[data-verif-insta]') && MON_DJ) { MON_DJ.preuveInsta = true; sauverMonDj(); verifierOfficiel(); renderProfil(); return; }
    const fin = e.target.closest('[data-decl-fin]');
    if (fin) { const x = DECLS.find((y) => y.id === fin.dataset.declFin); if (x) { if (x.conf < 2 && MON_DJ) { MON_DJ.expires += 1; sauverMonDj(); } x.fin = Date.now() - 1; sauverDecls(); render(); toast('Set terminé'); } }
  });

  // ---------- Photos des DJ
  // DJ connus : photo libre de droits récupérée sur Wikipédia (licence libre uniquement), mise en cache.
  // On vérifie que la page parle bien d'un DJ ou d'un musicien, pour ne pas prendre un homonyme.
  // DJ inscrits (Live ou Pro) : ils ajoutent leur propre photo depuis leur Espace DJ.
  const PHOTOS_WIKI = (() => { try { return JSON.parse(localStorage.getItem('setly.photosWiki')) || {}; } catch (e) { return {}; } })();
  const sauverPhotosWiki = () => { try { localStorage.setItem('setly.photosWiki', JSON.stringify(PHOTOS_WIKI)); } catch (e) { /* */ } };
  const RE_MUSIQUE = /\b(dj|disc jockey|musician|record producer|producer|singer|rapper|duo|trio|band|group|music|composer|electronic)\b/i;
  const wikiEnCours = {};
  function photoWiki(nom) {
    const k = sansAccent(nom);
    if (k in PHOTOS_WIKI) return Promise.resolve(PHOTOS_WIKI[k]);
    if (wikiEnCours[k]) return wikiEnCours[k];
    const titres = [nom, nom + ' (DJ)', nom + ' (musician)', nom + ' (producer)', nom + ' (band)'];
    const url = 'https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages|description&piprop=thumbnail&pithumbsize=360&pilicense=free&titles='
      + encodeURIComponent(titres.join('|'));
    wikiEnCours[k] = fetch(url).then((r) => r.json()).then((j) => {
      const pages = Object.values((j.query && j.query.pages) || {});
      const ok = pages.filter((p) => p.thumbnail && RE_MUSIQUE.test(p.description || ''))
        .sort((a, b) => (/\(dj\)/i.test(b.title) ? 1 : 0) - (/\(dj\)/i.test(a.title) ? 1 : 0))[0];
      PHOTOS_WIKI[k] = ok ? { src: ok.thumbnail.source, page: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(ok.title.replace(/ /g, '_')) } : null;
      sauverPhotosWiki(); return PHOTOS_WIKI[k];
    }).catch(() => null);
    return wikiEnCours[k];
  }
  const initiales = (nom) => String(nom).replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || 'DJ';
  // Avatar : photo du profil DJ si le DJ en a mis une, sinon initiales, remplacées par la photo Wikipédia si elle existe.
  // Photos libres (Wikimedia Commons) rangées dans photos-dj/ : on les cherche par nom, sans accents ni majuscules
  const PHOTOS_IDX = (() => { const m = {}; Object.entries(window.PHOTOS_DJ || {}).forEach(([n, v]) => { m[sansAccent(n)] = v; }); return m; })();
  const photoLibre = (nom) => PHOTOS_IDX[sansAccent(nom)] || null;
  // Avatars illustrés des DJ (Top 100 et autres) : prioritaires sur les photos
  const _avDjIdx = (() => { const m = {}; Object.entries(window.AVATARS_DJ || {}).forEach(([n, f]) => { m[sansAccent(n).replace(/[^a-z0-9]/g, '')] = f; }); return m; })();
  const _cleDj = (nom) => sansAccent(String(nom || '')).replace(/[^a-z0-9]/g, '');
  const avatarIllusDj = (nom) => _avDjIdx[_cleDj(nom)] || '';
  // DJ 101 à 1000 : avatars rangés par 100 dans une planche (10 x 10 cases) pour limiter le nombre de fichiers
  const _avPlIdx = (() => { const m = {}; Object.entries(window.AVATARS_DJ_PLANCHES || {}).forEach(([n, v]) => { m[_cleDj(n)] = v; }); return m; })();
  const fondPlancheDj = (nom) => { const e = _avPlIdx[_cleDj(nom)]; if (!e) return ''; const x = (e[1] % 10) * 100 / 9, y = Math.floor(e[1] / 10) * 100 / 9;
    return `url('avatars-dj-planches/p${e[0] + 1}.jpg') ${x.toFixed(3)}% ${y.toFixed(3)}% / 1000% 1000% no-repeat`; };
  // Fond CSS de l'avatar illustré d'un DJ (fichier seul ou case de planche), '' s'il n'en a pas
  const fondAvatarDj = (nom) => avatarIllusDj(nom) ? `url('${avatarIllusDj(nom)}') center / cover no-repeat` : fondPlancheDj(nom);
  // Épingles GPS illustrées des DJ Pro (visuels fournis par Antonio) : la même tête sur la carte et sur la fiche
  // Avatars créés supprimés (11/11/2026) : la tête d'un DJ sur la carte, sa fiche et le bandeau = sa photo de profil
  const PINS_DJ = new Set();
  const PINS_TOUS = [];
  const photoProfil = () => { const p = state.profil; return p ? (p.photo || (avStyle(p.avatar) ? visuGenre(avStyle(p.avatar)) : 'avatars-banzic/' + avIllus(p.avatar) + '.jpg')) : ''; };
  const photoDj = (pro) => !pro ? '' : pro.id === 'moi' || pro.mien ? photoProfil() : (pro.photo || '');
  const cleePin = (pro) => !pro ? '' : pro.pin && PINS_TOUS.includes(pro.pin) ? pro.pin : PINS_DJ.has(pro.id) ? pro.id : '';
  const pinDj = (pro) => photoDj(pro) ? photoDj(pro) + '#photo' : cleePin(pro) ? 'pins-dj/' + cleePin(pro) + '.png' : '';
  // Compteur des Bangers par lieu (part de zéro, +1 à chaque fois qu'un Banger banguérise sur place)
  const BANG_LIEU = store.get('bangLieu', {});
  // Épingles des lieux (visuels fournis par Antonio) : club, pool party, bar, beach club
  const typeLieu = (l) => { if (!l) return 'club'; const t = `${l.nom || ''} ${l.style || ''} ${l.salle || ''}`;
    if (/pool|piscine|destino|o beach|ushua/i.test(t)) return 'pool';
    if (l.type === 'plage' || /beach|plage|playa|chiringuito/i.test(t)) return 'beach';
    if (/\bbar\b|rooftop|lounge|\bpub\b|café|cafe|sunset|cocktail/i.test(t)) return 'bar';
    return 'club'; };
  const pinLieu = (l) => 'pins-lieux/' + typeLieu(l) + '.png';
  const pinSpot = (sp) => pinLieu({ nom: sp.nom || '', style: sp.type === 'plage' ? 'beach' : sp.type === 'bateau' ? 'beach' : sp.type || '' });
  const iconeLieu = (l, on, eteint) => L.divIcon({ className: 'pin-lieu' + (on ? ' on' : '') + (eteint ? ' eteint' : ''), iconSize: [44, 48], iconAnchor: [22, 47], html: `<img src="${pinLieu(l)}" alt="">` });
  // Spot signalé sans DJ connu : l'épingle violette « DJ inconnu » (visuel fourni par Antonio), sur les cartes et dans les bandeaux
  const PIN_INCONNU = 'pins-dj/spot-inconnu.png';
  const djInconnu = (sp) => !!sp && (!String(sp.dj || '').trim() || /inconnu|^\s*dj local\b|^\s*\?+\s*$/i.test(sp.dj));
  const visSpot = (sp) => djInconnu(sp) ? `<img class="fil-vis fil-pin fil-inconnu" src="${PIN_INCONNU}" alt="">` : '';
  // Visuel du DJ dans le bandeau qui défile : son épingle s'il est DJ Pro, sinon sa tête en rond
  // Dans le bandeau : la photo de sa fiche, avec son casque et le nombre de Bangers qui le banguent
  // L'épingle GPS verte du bandeau = le compteur des Bangers sur place qui confirment (image figée : pour confirmer, c'est le bouton BANGER du bas)
  // (le casque reste réservé à la fiche DJ : là, on bangue la qualité du set ; ici c'est une épingle GPS verte)
  const casqueConf = (n, act) => `<span class="fil-casque fil-gps${n ? ' on' : ''}" aria-label="${n} Bangers sur place confirment"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7z" fill="#3DF28A" stroke="#0A0D16" stroke-width="1.6"/><circle cx="12" cy="9" r="2.6" fill="#0A0D16"/></svg><b>${n || 0}</b></span>`;
  const visFil = (nom, n, act) => `<span class="fil-vis fil-dj"><span class="fil-rond">${avatarDj(nom)}</span>${casqueConf(n, act)}</span>`;
  // Info de lieu dans les bandeaux : nom, type, distance ; adresse et horaires d'ouverture à compléter plus tard
  const filClub = (l, kmTxt) => { const ty = typeLieu(l), lib = { club: 'Club', pool: 'Pool party', bar: 'Bar', beach: 'Beach club' }[ty];
    return `<button class="fil-item k-club a-vis" data-lieu="${l.id}"><span class="fil-vis fil-dj fil-pinbox"><img class="fil-pin fil-lieu" src="${pinLieu(l)}" alt="">${casqueConf(BANG_LIEU[l.id] || 0)}</span><span class="fil-l1"><em class="fil-tag club">${lib}</em><b>${esc(l.nom)}</b><span class="fil-t">${esc(l.horaires || 'Horaires à venir')}</span></span><span class="fil-l2"><span>${esc(l.adresse || 'Adresse à venir')}</span>${kmTxt ? `<span>${kmTxt}</span>` : ''}${l.style ? `<span>${esc(String(l.style).split(/[,·:]/)[0].trim())}</span>` : ''}</span></button>`; };
  const visSpotC = (sp) => djInconnu(sp) ? `<span class="fil-vis fil-dj fil-pinbox"><img class="fil-pin fil-inconnu" src="${PIN_INCONNU}" alt="">${casqueConf(sp.conf || 0, `data-spot-ok="${sp.id}"`)}</span>` : visFil(sp.dj, sp.conf || 0, `data-spot-ok="${sp.id}"`);
  const avPinDj = (pro) => photoDj(pro) || (cleePin(pro) ? 'pins-dj/' + cleePin(pro) + '-av.jpg' : '');
  function avatarDj(nom, cls) {
    // Photos du Top 100 fournies par Banzic (02/12/2026) : elles passent avant les illustrations et les photos libres
    const t100 = (window.PHOTOS_TOP100 || {})[nom];
    if (t100) return `<img class="avatar ${cls || ''}" src="${t100}" alt="${esc(nom)}" loading="lazy">`;
    const ill = avatarIllusDj(nom);
    const apn = avPinDj(djProParNom(nom));
    if (!ill && apn) return `<img class="avatar av-dj-illus ${cls || ''}" src="${apn}" alt="${esc(nom)}" loading="lazy">`;
    if (ill) return `<img class="avatar av-dj-illus ${cls || ''}" src="${ill}" alt="${esc(nom)}" loading="lazy">`;
    const fpl = fondPlancheDj(nom);
    if (fpl) return `<span class="avatar av-dj-illus ${cls || ''}" role="img" aria-label="${esc(nom)}" style="background:${fpl}"></span>`;
    const pro = djProParNom(nom);
    if (pro && pro.photo) return `<img class="avatar ${cls || ''}" src="${pro.photo}" alt="${esc(nom)}">`;
    const pl = photoLibre(nom);
    // Si les photos ont été envoyées à la racine (sans le dossier photos-dj), on les cherche aussi là
    if (pl) return `<img class="avatar ${cls || ''}" src="${pl.f}" alt="${esc(nom)}" loading="lazy" onerror="if(!this.dataset.r){this.dataset.r=1;this.src=this.src.replace('/photos-dj/','/');}">`;
    return `<span class="avatar ${cls || ''}" data-avatar="${esc(nom)}" aria-hidden="true">${esc(initiales(nom))}</span>`;
  }
  function remplirAvatars(racine) {
    (racine || document).querySelectorAll('[data-avatar]').forEach((el) => {
      const nom = el.dataset.avatar; el.removeAttribute('data-avatar');
      photoWiki(nom).then((ph) => {
        if (!ph || !el.isConnected) return;
        const img = document.createElement('img'); img.className = el.className; img.alt = nom; img.src = ph.src; img.loading = 'lazy';
        img.onerror = () => img.replaceWith(el);
        el.replaceWith(img);
        const credit = document.querySelector(`[data-credit-photo="${CSS.escape(nom)}"]`);
        if (credit) { credit.innerHTML = `Photo : <a href="${ph.page}" target="_blank" rel="noopener">Wikipédia</a>, licence libre`; credit.hidden = false; }
      });
    });
  }
  // Photo choisie par le DJ : redimensionnée à 400 px pour rester légère
  function lirePhoto(fichier, cb) {
    if (!fichier || !/^image\//.test(fichier.type)) return cb(null);
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const t = 400, c = document.createElement('canvas'), s = Math.min(img.width, img.height);
        c.width = t; c.height = t;
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, t, t);
        cb(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => cb(null);
      img.src = r.result;
    };
    r.readAsDataURL(fichier);
  }
  document.addEventListener('change', (e) => {
    if (!e.target.classList.contains("photo-dj-input") || !MON_DJ) return;
    lirePhoto(e.target.files[0], (data) => {
      if (!data) { toast('Choisis une image (JPG ou PNG)'); return; }
      MON_DJ.photo = data;
      try { sauverMonDj(); toast('Photo enregistrée'); } catch (err) { toast('Photo trop lourde'); }
      renderProfil();
    });
  });

  // ---------- Commentaires sur les fiches DJ (stars, pros, amateurs)
  // Tout le monde avec un profil peut commenter, répondre et aimer. Un DJ inscrit peut publier « en tant que DJ » :
  // son nom porte alors le badge DJ et renvoie vers sa fiche, pour que les DJ échangent entre eux.
  // Démo : les commentaires restent dans ce navigateur. Dans l'appli : modération et signalement des abus.
  const COM_DEMO = () => {
    const h = (n) => Date.now() - n * 3600000;
    return {
      'marco carola': [
        { id: 'c1', auteur: 'luna_ibz', texte: 'Le closing de Music On à Pacha cette année, irréel. 6 h de set sans baisser une seconde.', t: h(30), likes: 14, reponses: [
          { id: 'c1r1', auteur: 'Nina Sol', dj: true, texte: 'J\'y étais derrière les platines du warm-up, l\'énergie de la salle était folle. Respect Maestro.', t: h(26), likes: 9 }] },
        { id: 'c2', auteur: 'marcB_', texte: 'Quelqu\'un sait à quelle heure il passe vendredi ?', t: h(5), likes: 2, reponses: [
          { id: 'c2r1', auteur: 'nightowl_ibz', texte: 'Normalement vers 2 h, regarde la fiche Pacha le soir même, c\'est confirmé en direct.', t: h(4), likes: 3 }] }
      ],
      'nina sol': [
        { id: 'c3', auteur: 'sofi.dance', texte: 'Découverte au sunset du port, quelle pépite. Vivement la prochaine date !', t: h(48), likes: 21, reponses: [
          { id: 'c3r1', auteur: 'Nina Sol', dj: true, texte: 'Merci 🙏 je suis à Lío jeudi prochain, je vous attends !', t: h(40), likes: 12 }] },
        { id: 'c4', auteur: 'Kenzo B', dj: true, texte: 'Gros set l\'autre soir, on organise un b2b à Toulon cet hiver ?', t: h(12), likes: 6, reponses: [] }
      ],
      'kenzo b': [
        { id: 'c5', auteur: 'toulon_by_night', texte: 'Le meilleur DJ tech house du port, on a dansé jusqu\'à la fermeture.', t: h(20), likes: 8, reponses: [] }
      ]
    };
  };
  const COMS = (() => { const perso = store.get('commentaires', {}); const demo = COM_DEMO(); Object.keys(perso).forEach((k) => { demo[k] = (demo[k] || []).concat(perso[k]); }); return demo; })();
  const sauverComs = () => {
    const perso = {};
    Object.keys(COMS).forEach((k) => { const mes = COMS[k].filter((c) => c.mien || (c.reponses || []).some((r) => r.mien)); if (mes.length) perso[k] = mes; });
    store.set('commentaires', perso);
  };
  state.mesLikes = store.get('mesLikes', {});
  state.repondreA = null;
  state.comLikes = {}; // 08/12/2026 : like donné à l'instant sur un commentaire de la base (avant le rechargement)
  const comsBase = (k) => { const sb = STATS_DJ[String(k).slice(0, 40)]; return sb ? sb.coms : []; };
  const trouverCom = (k, id) => { for (const c of (COMS[k] || []).concat(comsBase(k))) { if (c.id === id) return c; for (const r of c.reponses || []) if (r.id === id) return r; } return null; };
  function ligneCom(k, c, reponse) {
    const aime = c.base ? (state.comLikes[c.id] != null ? state.comLikes[c.id] : !!c.moiLike) : !!state.mesLikes[c.id];
    const nbAime = c.base ? Math.max(0, c.likes - (c.moiLike ? 1 : 0) + (aime ? 1 : 0)) : c.likes + (aime ? 1 : 0);
    const auteur = c.dj ? `<span class="lien-dj-txt" data-dj-lien="${esc(c.auteur)}">${esc(c.auteur)}</span> <span class="badge b-dj">DJ</span>` : `<b>${esc(c.auteur)}</b> <span class="badge b-spotter">Banger</span>`;
    return `<div class="com ${reponse ? 'reponse' : ''}">
      ${c.dj ? avatarDj(c.auteur, 'petit') : `<span class="avatar petit membre">${esc(initiales(c.auteur))}</span>`}
      <div class="com-corps">
        <div class="com-tete">${auteur}<small>${ilYa(c.t)}</small></div>
        <p class="com-texte">${esc(c.texte)}</p>
        <div class="com-actions">
          <button class="com-btn ${aime ? 'on' : ''}" data-com-like="${c.id}" aria-pressed="${aime}">♥ ${nbAime}</button>
          ${reponse ? '' : `<button class="com-btn" data-com-rep="${c.id}">Répondre</button>`}
          ${c.mien ? '' : `<button class="com-btn discret" data-com-signal="${c.id}">Signaler</button>`}
        </div>
        ${!reponse && state.repondreA === c.id ? formCom(k, c.id) : ''}
      </div></div>`;
  }
  function formCom(k, parent) {
    if (!state.profil) return `<div class="com-connexion"><span>Crée ton profil pour commenter et échanger avec les DJ.</span><button class="alerte" data-tab="profil">Créer mon profil</button></div>`;
    return `<form class="form-com" data-com-cle="${esc(k)}" ${parent ? `data-com-parent="${parent}"` : ''} novalidate>
      <textarea class="search" name="texte" maxlength="280" rows="2" placeholder="${parent ? 'Ta réponse…' : 'Ton commentaire sur ce DJ, un set, une soirée…'}"></textarea>
      <div class="form-com-bas">
        <small>Publié en tant que ${esc(state.profil.pseudo)}</small>
        <button type="submit" class="btn-plein petit">${parent ? 'Répondre' : 'Publier'}</button>
      </div>
    </form>`;
  }
  function blocCommentaires(nom) {
    // 08/12/2026 : mes commentaires déjà arrivés dans la base ne sont plus affichés en double depuis le téléphone
    const k = sansAccent(nom), base = comsBase(k), mesTextes = new Set(base.flatMap((c) => [c].concat(c.reponses || [])).filter((c) => c.mien).map((c) => c.texte));
    const locaux = (COMS[k] || []).filter((c) => !(c.mien && mesTextes.has(c.texte))).map((c) => c.reponses ? { ...c, reponses: c.reponses.filter((r) => !(r.mien && mesTextes.has(r.texte))) } : c);
    const cs = locaux.concat(base).filter((c) => !c.masque).sort((a, b) => b.t - a.t);
    const n = cs.reduce((a, c) => a + 1 + (c.reponses || []).filter((r) => !r.masque).length, 0);
    return `<div class="section-title">Commentaires <small>${n ? n + ' message' + (n > 1 ? 's' : '') : 'sois le premier'}</small></div>
      ${formCom(k, null)}
      <div class="coms">${cs.map((c) => ligneCom(k, c, false) + (c.reponses || []).filter((r) => !r.masque).map((r) => ligneCom(k, r, true)).join('')).join('')}</div>
      <p class="aide">Reste respectueux : les messages signalés sont vérifiés par la modération.</p>`;
  }
  document.addEventListener('submit', (e) => {
    if (!e.target.matches('.form-com')) return;
    e.preventDefault();
    const f = new FormData(e.target), texte = String(f.get('texte') || '').trim();
    if (texte.length < 2) return;
    if (!AUTH.session()) { toast(invitCompte('commenter')); setTab('profil'); return; }
    const k = e.target.dataset.comCle, parent = e.target.dataset.comParent;
    const enDj = false; // 11/12/2026 : un DJ commente comme un Banger (plus de case « En tant que DJ »)
    const c = { id: 'm' + Date.now(), auteur: enDj ? MON_DJ.nom : state.profil.pseudo, dj: !!enDj, texte, t: Date.now(), likes: 0, mien: true, reponses: [] };
    const p = parent ? trouverCom(k, parent) : null;
    if (p) { delete c.reponses; p.reponses = (p.reponses || []).concat([c]); } // sous un commentaire de la base : affichée tout de suite, puis relue depuis la base
    else COMS[k] = (COMS[k] || []).concat([c]);
    state.repondreA = null; sauverComs(); renderDj(); toast(parent ? 'Réponse publiée' : 'Commentaire publié');
    // 08/12/2026 : une réponse à un commentaire de la base part avec son identifiant, pour prévenir son auteur ; une réponse à un exemple reste sur le téléphone
    const djNom = (tousDjsPro().find((d) => sansAccent(d.nom) === k) || {}).nom || k;
    if (!parent) BDD.envoyerInteraction(djNom, 'commentaire', texte, { enDj: !!enDj });
    else if (p && p.base) BDD.envoyerInteraction(djNom, 'reponse', texte, { comId: p.id, enDj: !!enDj });
  });
  document.addEventListener('click', (e) => {
    if (!state.djOuvert || e.target.closest('[data-sf-coms]')) return;
    if (e.target.closest('.com-connexion [data-tab]')) { fermerDj(); return; }
    const k = sansAccent(state.djOuvert);
    const lk = e.target.closest('[data-com-like]');
    if (lk) { const id = lk.dataset.comLike, c = trouverCom(k, id);
      if (c && c.base) { if (!AUTH.session()) { toast(invitCompte('aimer un commentaire')); setTab('profil'); return; }
        const avant = state.comLikes[id] != null ? state.comLikes[id] : !!c.moiLike; state.comLikes[id] = !avant; renderDj();
        BDD.envoyerInteraction((tousDjsPro().find((d) => sansAccent(d.nom) === k) || {}).nom || k, avant ? 'unlike_com' : 'like_com', null, { comId: id }); return; }
      if (state.mesLikes[id]) delete state.mesLikes[id]; else state.mesLikes[id] = 1; store.set('mesLikes', state.mesLikes); renderDj(); return; }
    const rp = e.target.closest('[data-com-rep]');
    if (rp) { state.repondreA = state.repondreA === rp.dataset.comRep ? null : rp.dataset.comRep; renderDj(); setTimeout(() => { const t = document.querySelector(`[data-com-parent="${rp.dataset.comRep}"] textarea`); if (t) t.focus(); }, 0); return; }
    const sg = e.target.closest('[data-com-signal]');
    if (sg) { const c = trouverCom(k, sg.dataset.comSignal); if (c) c.masque = true; renderDj(); toast('Merci, la modération va vérifier ce message'); }
  });

  // ---------- 18/12/2026 : commentaires de soirée. Ouverts dès que la soirée est dans l'Agenda, réservés aux Bangers avec un compte ;
  // à la fin de la soirée (heure de fin, sinon 8 h le lendemain) ils sont effacés de la base (tâche toutes les 15 min) et ne s'affichent plus.
  const COMS_SOIREE = {}; // messages publiés à l'instant, en attendant la relecture depuis la base (jamais gardés sur le téléphone)
  const cleComSoiree = (cle, f) => { const id = String((f && f.id) || cle || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (id.length <= 33) return 'soiree:' + id;
    let h1 = 5381, h2 = 52711; for (let i = 0; i < id.length; i++) { const c = id.charCodeAt(i); h1 = (h1 * 33 ^ c) >>> 0; h2 = (h2 * 31 + c) >>> 0; }
    return 'soiree:' + id.slice(0, 18) + '-' + h1.toString(36) + h2.toString(36).slice(0, 7); }; // id long : début + empreinte, une clé par soirée et par date
  const finComSoiree = (f, finMs) => { if (Number.isFinite(finMs)) return finMs;
    if (f && f.date) { const d = new Date((f.dateFin || f.date) + 'T08:00:00'); d.setDate(d.getDate() + 1); return d.getTime(); }
    return Date.now() + 24 * 3600000; };
  function blocComsSoiree(cle, f, finMs) {
    if (!f || f.club) return '';
    const k = cleComSoiree(cle, f), fin = finComSoiree(f, finMs); if (fin <= Date.now()) return '';
    if (!STATS_DJ[k] && !blocComsSoiree.charge[k]) { blocComsSoiree.charge[k] = 1; BDD.chargerStatsDj(k).then(() => majComsSoiree(k)); }
    return `<div class="fx-coms" data-sf-coms="${esc(k)}" data-titre="${esc(String(f.titre || '').slice(0, 40))}" data-fin="${fin}">${htmlComsSoiree(k)}</div>`;
  }
  blocComsSoiree.charge = {};
  function htmlComsSoiree(k) {
    const base = comsBase(k), mesTextes = new Set(base.flatMap((c) => [c].concat(c.reponses || [])).filter((c) => c.mien).map((c) => c.texte));
    const locaux = (COMS_SOIREE[k] || []).filter((c) => !mesTextes.has(c.texte));
    const cs = locaux.concat(base).filter((c) => !c.masque).sort((a, b) => b.t - a.t);
    const n = cs.reduce((a, c) => a + 1 + (c.reponses || []).filter((r) => !r.masque).length, 0);
    const marquer = (h) => h.replace(/<form class="form-com"/g, '<form class="form-com" data-com-soiree="1"').replace('Ton commentaire sur ce DJ, un set, une soirée…', 'Ton commentaire sur la soirée, un DJ, l’ambiance…');
    return marquer(`<div class="fx-label fx-or">Commentaires de la soirée</div>
      <p class="aide fx-coms-aide">${n ? n + ' message' + (n > 1 ? 's' : '') + ' · ' : ''}Ils disparaissent avec la soirée, à sa fin.</p>
      ${formCom(k, null).replace('Crée ton profil pour commenter et échanger avec les DJ.', 'Crée ton profil Banger pour commenter la soirée.')}
      <div class="coms">${cs.map((c) => ligneCom(k, c, false) + (c.reponses || []).filter((r) => !r.masque).map((r) => ligneCom(k, r, true)).join('')).join('')}</div>`);
  }
  function majComsSoiree(k) { const el = document.querySelector(`#screen-soiree [data-sf-coms="${CSS.escape(k)}"]`); if (el) el.innerHTML = htmlComsSoiree(k); }
  const rechargerComsSoiree = (k) => setTimeout(() => BDD.chargerStatsDj(k).then(() => majComsSoiree(k)), 800);
  document.addEventListener('submit', (e) => {
    if (!e.target.matches('.form-com[data-com-soiree]')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const bloc = e.target.closest('[data-sf-coms]'); if (!bloc) return;
    const f = new FormData(e.target), texte = String(f.get('texte') || '').trim(); if (texte.length < 2) return;
    if (!AUTH.session()) { toast(invitCompte('commenter')); setTab('profil'); return; }
    const k = bloc.dataset.sfComs, parent = e.target.dataset.comParent, p = parent ? trouverCom(k, parent) : null;
    const extra = { nom: bloc.dataset.titre || 'une soirée', expire: +bloc.dataset.fin };
    const c = { id: 'm' + Date.now(), auteur: state.profil.pseudo, dj: false, texte, t: Date.now(), likes: 0, mien: true, reponses: [] };
    if (p) { delete c.reponses; p.reponses = (p.reponses || []).concat([c]); } else COMS_SOIREE[k] = (COMS_SOIREE[k] || []).concat([c]);
    state.repondreA = null; majComsSoiree(k); toast(parent ? 'Réponse publiée' : 'Commentaire publié');
    if (!parent) BDD.envoyerInteraction(k, 'commentaire', texte, extra);
    else if (p && p.base) BDD.envoyerInteraction(k, 'reponse', texte, { ...extra, comId: p.id });
    rechargerComsSoiree(k);
  }, true);
  document.addEventListener('click', (e) => {
    const bloc = e.target.closest('[data-sf-coms]'); if (!bloc) return;
    const k = bloc.dataset.sfComs, extra = { nom: bloc.dataset.titre || 'une soirée', expire: +bloc.dataset.fin };
    if (e.target.closest('.com-connexion [data-tab]')) { const r = document.querySelector('#screen-soiree [data-soiree-fermer]'); if (r) r.click(); return; }
    const lk = e.target.closest('[data-com-like]');
    if (lk) { const id = lk.dataset.comLike, c = trouverCom(k, id); if (!c) return;
      if (!c.base) { toast('Ton message arrive dans la base : tu pourras l’aimer dans un instant'); return; }
      if (!AUTH.session()) { toast(invitCompte('aimer un commentaire')); setTab('profil'); return; }
      const avant = state.comLikes[id] != null ? state.comLikes[id] : !!c.moiLike; state.comLikes[id] = !avant; majComsSoiree(k);
      BDD.envoyerInteraction(k, avant ? 'unlike_com' : 'like_com', null, { ...extra, comId: id }); return; }
    const rp = e.target.closest('[data-com-rep]');
    if (rp) { state.repondreA = state.repondreA === rp.dataset.comRep ? null : rp.dataset.comRep; majComsSoiree(k); setTimeout(() => { const t = bloc.querySelector(`[data-com-parent="${rp.dataset.comRep}"] textarea`); if (t) t.focus(); }, 0); return; }
    const sg = e.target.closest('[data-com-signal]');
    if (sg) { const c = trouverCom(k, sg.dataset.comSignal); if (c) c.masque = true; majComsSoiree(k); toast('Merci, la modération va vérifier ce message'); }
  });

  // ---------- Langue : choix au démarrage (écran de compte) et à tout moment dans le profil
  const selectLangue = () => `<select class="langue-select" data-langue-select="1" aria-label="${T('langue')}">${LANGUES.map((x) => `<option value="${x.id}" ${x.id === LANG ? 'selected' : ''}>${x.nom}</option>`).join('')}</select>`;
  function applyLangue() {
    const L = LANGUES.find((x) => x.id === LANG) || {};
    document.documentElement.lang = LANG;
    document.documentElement.dir = L.rtl ? 'rtl' : 'ltr';
    document.querySelectorAll('.tab[data-tab]').forEach((b) => { const t = b.lastChild; if (t && t.nodeType === 3) t.textContent = T('tab_' + b.dataset.tab); });
    const lib = { carte: 'carte', lieux: 'lieux' };
    document.querySelectorAll('[data-vue-carte].seg').forEach((b) => { b.textContent = T(lib[b.dataset.vueCarte]); });
    document.querySelectorAll('[data-fond].seg').forEach((b) => { b.textContent = T(b.dataset.fond); });
  }
  function choisirLangue(id, silencieux) {
    if (!I18N[id]) return;
    LANG = id; store.set('langue', id);
    if (state.profil) { state.profil.langue = id; store.set('profil', state.profil); }
    applyLangue();
    if (!silencieux) render();
  }
  document.addEventListener('change', (e) => { if (e.target.matches('[data-langue-select]')) choisirLangue(e.target.value); });

  // ---------- Rendu général
  function renderClock() {
    // Ibiza : l'heure de la démo (programme rejoué). Ailleurs : l'heure locale de la destination,
    // même si l'utilisateur regarde depuis chez lui avant de partir.
    $('#recherche-dj').placeholder = T('recherche');
    $('#clock').textContent = state.dest === 'ibiza' ? fmt(state.t) : heureLocale(DEST[state.dest].tz);
    $('#clock-date').textContent = state.dest === 'ibiza' ? 'Démo · 1er oct.'
      : DEST[state.dest].local ? 'Heure locale' : T('heure_locale') + ' · ' + labelMois(DEST[state.dest].mois[MOIS_NOW]);
    majModeUI();
  }
  // ---------- Accueil façon SoundCloud : la page défile de haut en bas, chaque rubrique de gauche à droite
  state.vueAcc = 'accueil';
  function majChipsAcc() {
    const pt = $('#chip-pourtoi'), di = $('#chip-direct');
    if (pt) pt.classList.toggle('on', state.vueAcc === 'accueil');
    if (di) { di.classList.toggle('on', state.vueAcc !== 'accueil' && state.mode !== 'geo'); di.textContent = 'En direct · ' + (state.mode === 'geo' ? 'Ibiza' : DEST[state.dest].nom); }
    if (typeof majAutour === 'function') majAutour();
  }
  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-acc]'); if (!c) return;
    state.vueAcc = c.dataset.acc; store.set('vueAcc', state.vueAcc);
    if (state.vueAcc === 'liste' && state.mode === 'geo') choisirDestMonde('ibiza');
    setTab('live');
  });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-acc-agenda]')) setTab('agenda'); });
  const ACC_TEINTES = [['#FF8A3D', '#7A1E4F'], ['#3DD6C6', '#1B2A6B'], ['#A77BFF', '#2A1052'], ['#FF4FA3', '#3B0A2A'], ['#3D8BFF', '#0A1F4A'], ['#F2C53A', '#5A2A06'], ['#3DF28A', '#0B3A3A']];
  const accGrad = (nom) => { const t = ACC_TEINTES[[...String(nom)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % ACC_TEINTES.length]; return `linear-gradient(145deg, ${t[0]}, ${t[1]})`; };
  const ACC_ANNEAUX = '<svg class="acc-anneaux" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="#fff" stroke-width="8" stroke-dasharray="220 45"/><circle cx="60" cy="60" r="30" fill="none" stroke="#fff" stroke-width="8" stroke-dasharray="130 34"/><circle cx="60" cy="60" r="11" fill="#fff"/></svg>';
  const accInit = (n) => String(n).replace(/[^A-Za-zÀ-ÿ0-9 &]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0]).join('').toUpperCase();
  const ACC_NIV = [['vert', T('pop0')], ['or', T('pop1')], ['rouge', T('pop2')], ['noir', T('pop3')]];
  const COUL_DEST = { ibiza: ['#FF8A3D', '#6A1838'], mykonos: ['#3D8BFF', '#0B1E52'], tulum: ['#3DF28A', '#0B3A3A'], miami: ['#FF4FA3', '#3B0A4A'], dubai: ['#F2C53A', '#5A2A06'], phuket: ['#FF8A3D', '#4A0F3A'] };
  // Compte à rebours jusqu'aux openings de la prochaine saison (dates estimées d'après les saisons précédentes)
  const OPENINGS = {
    ibiza: [['2026-04-24', '2026-10-12'], ['2027-04-23', '2027-10-11']],
    mykonos: [['2026-05-29', '2026-10-04'], ['2027-05-28', '2027-10-03']],
    tulum: [['2025-12-15', '2026-04-30'], ['2026-12-15', '2027-04-30']],
    miami: [['2025-11-06', '2026-05-15'], ['2026-11-06', '2027-05-15']],
    dubai: [['2025-10-03', '2026-04-30'], ['2026-10-02', '2027-04-30']],
    phuket: [['2025-11-01', '2026-04-30'], ['2026-11-01', '2027-04-30']],
    'santa-catarina': [['2026-12-01', '2027-03-31'], ['2027-12-01', '2028-03-31']]
  };
  function etatOpening(id, maintenant) {
    const t = maintenant || Date.now();
    for (const [deb, fin] of OPENINGS[id] || []) {
      const d = new Date(deb + 'T22:00:00').getTime(), f = new Date(fin + 'T23:59:00').getTime();
      if (t < d) return { avant: true, ms: d - t };
      if (t <= f) return { avant: false };
    }
    return null;
  }
  function texteOpening(id) {
    const e = etatOpening(id); if (!e) return '';
    if (!e.avant) return '<b class="en-saison">En saison</b>';
    const j = Math.floor(e.ms / 86400000), h = Math.floor(e.ms % 86400000 / 3600000), m = Math.floor(e.ms % 3600000 / 60000);
    return `Openings dans <b>${j} j ${String(h).padStart(2, '0')} h ${String(m).padStart(2, '0')}</b>`;
  }
  const compteurOpening = (id, monde) => OPENINGS[id] ? `<span class="acc-bande"><span class="acc-compteur" data-compteur="${id}">${texteOpening(id)}</span>${monde || ''}</span>` : (monde || '');
  setInterval(() => document.querySelectorAll('[data-compteur]').forEach((el) => { const t = texteOpening(el.dataset.compteur); if (el.innerHTML !== t) el.innerHTML = t; }), 20000);
  const mediasAccueil = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !target.isConnected) continue;
      mediasAccueil.unobserve(target);
      if (target.classList.contains('dc-rub')) actualiserCarrouselAccueil(target);
      if (target.dataset.photoAccueil) target.src = target.dataset.photoAccueil;
      if (target.dataset.fondDest) target.style.setProperty('--g',
        `url('${target.dataset.fondDest}') left center / cover no-repeat, ${target.style.getPropertyValue('--g')}`);
      if (target.classList.contains('top-tete')) remplirAvatars(target);
    }
  });
  function accCarte(o) {
    return `<button class="acc-carte ${o.cls || ''}" ${o.attr || ''}><span class="acc-art"${o.fond ? ` data-fond-dest="${esc(o.fond)}"` : ''} style="--g:${o.g || accGrad(o.titre)}">${ACC_ANNEAUX}${o.badge || ''}<span class="acc-grand">${o.grand != null ? o.grand : esc(accInit(o.titre))}</span></span><b>${esc(o.titre)}</b><span class="acc-s">${esc(o.sous)}</span></button>`;
  }
  // 5 cartes par rangée, puis une 6e carte « Tout voir »
  const accRubrique = (titre, sous, cartes, voir, max) => {
    if (!cartes.length) return '';
    const cinq = cartes.slice(0, max || 5), reste = cartes.length - cinq.length;
    const tv = voir ? `<button class="acc-carte acc-toutvoir" ${voir}><span class="acc-art"><span class="tv-rond"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></span><span class="tv-txt">Tout voir${reste > 0 ? `<small>+${reste}</small>` : ''}</span></span></button>` : '';
    return `<section class="acc-rub"><div class="acc-tete"><div><h2>${titre}</h2>${sous ? `<small>${sous}</small>` : ''}</div></div><div class="acc-rang">${cinq.join('')}${tv}</div></section>`;
  };
  // DJ live : petite carte « lecteur » (image figée du set, Play, vinyle qui tourne, style en couleur)
  const COUL_GENRE = { 'House': '#FF8A3D', 'Deep house': '#3DD6C6', 'Tech house': '#F2C53A', 'Techno': '#A77BFF', 'Minimal': '#8A9BFF', 'Afro house': '#3FBF7F',
    'Melodic': '#FF4FA3', 'Amapiano': '#F2B53A', 'Rap': '#E5484D', 'Électro': '#3D8BFF' };
  const genreDe = (d) => (d.styles && d.styles[0]) || 'House';
  const coulGenre = (g) => COUL_GENRE[g] || '#3D8BFF';
  function carteLecteur(d, prevu) {
    const g = genreDe(d), c = coulGenre(g), st = d.stream || {};
    // Un vrai live YouTube : le petit lecteur s'affiche directement dans « DJ en live » ; le nom du DJ ouvre sa fiche
    const idYt = !prevu && !d.demo && enStream(d) && ytId(st.url);
    if (idYt) return `<div class="lecteur lect-direct" style="--gc:${c}">
      <span class="lect-image lect-video"><iframe src="https://www.youtube-nocookie.com/embed/${esc(idYt)}?playsinline=1" title="Live YouTube de ${esc(d.nom)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>
        <span class="lect-live"><i></i>Live</span></span>
      <span class="lect-genre">${esc(g)}</span>
      <button type="button" class="lect-nom lect-lien" data-dj-pro="${esc(d.nom)}">${esc(d.nom)}</button>
      <small class="lect-titre">${esc(d.pays || '')} ${esc(st.titre || d.ville || '')}</small>
    </div>`;
    return `<button class="lecteur" data-dj-pro="${esc(d.nom)}" style="--gc:${c}">
      <span class="lect-image${d.photo ? ' photo' : ''}"${d.photo ? ` style="--photo:url('${esc(urlSure(d.photo))}')"` : ''}>
        ${prevu ? `<span class="lect-live prevu">À ${hm(st.depuis)}</span>` : '<span class="lect-live"><i></i>Live<span class="lect-eq"><b></b><b></b><b></b></span></span>'}
        <span class="lect-vues" title="personnes à l'écoute"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/></svg>${(st.vues || 0).toLocaleString('fr-FR')}</span>
        <span class="lect-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span>
        <span class="lect-vinyle"><span>${d.photo ? `<img src="${esc(urlSure(d.photo))}" alt="">` : esc(accInit(d.nom))}</span></span>
      </span>
      <span class="lect-genre">${esc(g)}</span>
      <b class="lect-nom">${esc(d.nom)}</b>
      <small class="lect-titre">${esc(d.pays || '')} ${esc(st.titre || d.ville || '')}</small>
    </button>`;
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-genre-live]'); if (!b) return; e.stopPropagation(); state.genreLive = b.dataset.genreLive || null; renderAccueil(); if (state.djLiveOuvert) renderDjLive(); });

  // Légende « autour de moi » : on passe le doigt (ou la souris) sur un point, la bulle explique ce qu'il veut dire
  const bulleLegende = (it) => { const box = it && it.closest('.aut-legende'); if (!box) return; const b = box.querySelector('.lg-bulle');
    box.querySelectorAll('.lg-item').forEach((x) => x.classList.toggle('on', x === it)); b.textContent = it.dataset.lgInfo; b.classList.add('vu');
    clearTimeout(bulleLegende.t); bulleLegende.t = setTimeout(() => { b.classList.remove('vu'); box.querySelectorAll('.lg-item').forEach((x) => x.classList.remove('on')); }, 2600); };
  document.addEventListener('pointerover', (e) => { const it = e.target.closest && e.target.closest('.lg-item'); if (it) bulleLegende(it); });
  document.addEventListener('touchmove', (e) => { const t = e.touches[0]; const el = t && document.elementFromPoint(t.clientX, t.clientY); const it = el && el.closest('.lg-item'); if (it) bulleLegende(it); }, { passive: true });
  document.addEventListener('click', (e) => { const it = e.target.closest('.lg-item'); if (it) bulleLegende(it); });

  // Tuiles « autour de moi » : on cherche la plus grande taille de carré qui fait tenir toutes les tuiles dans la zone
  function tailleZoneAutour() {
    const z = $('#aut-zone'); if (!z) return; const n = z.children.length; if (!n) return;
    const W = z.clientWidth, H = parseFloat(getComputedStyle(z).getPropertyValue('--zone-h')) || 240, g = 6;
    let best = 0, bc = 1;
    for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c); const s = Math.min((W - (c - 1) * g) / c, (H - (r - 1) * g) / r); if (s > best) { best = s; bc = c; } }
    const s = Math.floor(Math.min(best, 112));
    z.style.setProperty('--s', s + 'px'); z.style.setProperty('--cols', bc);
    z.dataset.taille = s >= 96 ? 'l' : s >= 70 ? 'm' : s >= 48 ? 's' : 'xs';
  }
  window.addEventListener('resize', tailleZoneAutour);

  // Mini-carte : le doigt (ou la souris) passe sur un point → encart avec tout ce qu'on sait ; on touche l'encart pour ouvrir la fiche
  function bulleMiniCarte(x, y, colle) {
    const box = document.querySelector('[data-mm] .mm-art'); if (!box) return;
    const r = box.getBoundingClientRect(); if (x < r.left || x > r.right || y < r.top || y > r.bottom) return;
    let best = null, bd = 30;
    box.querySelectorAll('.mm-pt').forEach((c) => { const b = c.getBoundingClientRect(), d = Math.hypot(b.left + b.width / 2 - x, b.top + b.height / 2 - y); if (d < bd) { bd = d; best = c; } });
    if (!best) return;
    const info = (window.__MM_INFOS || [])[+best.dataset.i]; if (!info) return;
    // Plus d'encart sur la carte : c'est le bandeau qui défile en dessous qui se cale sur l'info du point
    if (window.__filCibler) window.__filCibler(info.attr);
    box.querySelectorAll('.mm-pt.on').forEach((c) => c.classList.remove('on')); best.parentNode.appendChild(best); best.classList.add('on');
    clearTimeout(window.__mmZoomT); window.__mmZoomT = setTimeout(() => best.classList.remove('on'), 2600);
    return;
    const bulle = box.querySelector('.mm-bulle');
    if (bulle.dataset.i !== best.dataset.i) { bulle.dataset.i = best.dataset.i; bulle.className = 'mm-bulle enc-' + info.k; bulle.innerHTML = info.html; bulle.dataset.ouvre = info.attr; }
    bulle.hidden = false;
    const b = best.getBoundingClientRect(), px = b.left + b.width / 2 - r.left, py = b.top + b.height / 2 - r.top;
    const w = bulle.offsetWidth, h = bulle.offsetHeight;
    // l'encart se met du côté opposé au point, pour ne jamais le cacher
    bulle.style.left = (px < r.width / 2 ? Math.min(r.width - w - 6, px + 18) : Math.max(6, px - w - 18)) + 'px';
    bulle.style.top = Math.max(6, Math.min(r.height - h - 6, py - h / 2)) + 'px';
    bulle.dataset.t = Date.now();
    { const inf = (window.__MM_INFOS || [])[+best.dataset.i]; if (inf && window.__filCibler) window.__filCibler(inf.attr); }
    box.querySelectorAll('.mm-pt.on').forEach((c) => c.classList.remove('on')); best.classList.add('on');
  }
  document.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') bulleMiniCarte(e.clientX, e.clientY); });
  document.addEventListener('touchstart', (e) => { const t = e.touches[0]; if (t && e.target.closest('[data-mm]')) bulleMiniCarte(t.clientX, t.clientY, true); }, { passive: true });
  document.addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t && e.target.closest('[data-mm]')) bulleMiniCarte(t.clientX, t.clientY, true); }, { passive: true });
  document.addEventListener('click', (e) => {
    const bu = e.target.closest('.mm-bulle'); if (bu && Date.now() - (+bu.dataset.t || 0) < 450) return; if (bu) { const m = (bu.dataset.ouvre || '').match(/data-([a-z-]+)="([^"]*)"/); if (m) { const f = document.createElement('button'); f.setAttribute('data-' + m[1], m[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&')); f.hidden = true; document.body.appendChild(f); f.click(); f.remove(); } return; }
    if (e.target.closest('[data-mm]') && !e.target.closest('[data-tab]')) bulleMiniCarte(e.clientX, e.clientY, true);
  });

  // Bandeau d'infos qui défile : s'arrête quand on passe dessus, un tap l'arrête (un 2e tap sur l'info arrêtée ouvre sa fiche), un double tap passe à l'info suivante
  const FIL = { x: 0, pause: false, survol: false, cible: null, dernier: 0, tapT: 0, tapTimer: null };
  function filPiste() { const p = [...document.querySelectorAll('.fil-piste')].find((x) => x.offsetParent) || null; if (p !== FIL.el) { FIL.el = p; FIL.x = 0; FIL.cible = null; FIL.pause = false; } return p; }
  function filItemsVus(p) { return [...p.querySelectorAll('.fil-item')]; }
  function filTick(ts) {
    const dt = FIL.dernier ? Math.min(64, ts - FIL.dernier) : 16; FIL.dernier = ts;
    const p = filPiste();
    if (p && p.offsetParent) {
      const moitie = p.scrollWidth / 2;
      if (FIL.cible != null) { const d = FIL.cible - FIL.x; FIL.x += Math.abs(d) < 1 ? d : d * Math.min(1, dt / 90); if (Math.abs(d) < 1) FIL.cible = null; }
      else if (FIL.bloque && Date.now() > FIL.bloque) { FIL.bloque = 0; p.querySelectorAll('.fil-item.cible').forEach((x) => x.classList.remove('cible')); }
      else if (!FIL.bloque) FIL.x += dt * 0.045;
      if (moitie > 0 && FIL.x >= moitie) { FIL.x -= moitie; if (FIL.cible != null) FIL.cible -= moitie; }
      p.style.transform = `translateX(${-FIL.x}px)`;
    }
    requestAnimationFrame(filTick);
  }
  requestAnimationFrame(filTick);
  // Le bandeau défile tout le temps. Seul le doigt sur un point de la mini-carte le bloque sur l'info de ce lieu,
  // 5 secondes, ou jusqu'à un petit glissé de gauche à droite sur le bandeau
  function filCibler(attr) {
    const p = filPiste(); if (!p || !attr) return false;
    const m = attr.match(/data-([a-z-]+)="([^"]*)"/); if (!m) return false;
    const v = m[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    const its = filItemsVus(p).filter((it) => it.getAttribute('data-' + m[1]) === v); if (!its.length) return false;
    const moitie = p.scrollWidth / 2, xs = its.map((it) => it.offsetLeft - 8).filter((l) => l < moitie + 1);
    const cible = xs.length ? xs[0] : its[0].offsetLeft - 8;
    p.querySelectorAll('.fil-item.cible').forEach((x) => x.classList.remove('cible')); its.forEach((it) => it.classList.add('cible'));
    FIL.cible = cible; FIL.bloque = Date.now() + 5000; return true;
  }
  // Le doigt sur un repère de la grande carte le grossit un instant, pour bien voir le dessin
  function zoomRepere(m) { const el = m.getElement && m.getElement(); if (!el) return; document.querySelectorAll('.leaflet-marker-icon.zoom').forEach((x) => x !== el && x.classList.remove('zoom')); el.classList.add('zoom'); clearTimeout(el.__zt); el.__zt = setTimeout(() => el.classList.remove('zoom'), 2600); }
  window.__zoomRepere = zoomRepere;
  // Grande carte : si le lieu a son info dans le bandeau, toucher le repère cale le bandeau dessus (pas de bulle)
  function lierBandeau(m, attr) {
    const p = document.querySelector('#map-cartes .fil-piste'); if (!p || !attr) return m;
    const mm = attr.match(/data-([a-z-]+)="([^"]*)"/); if (!mm) return m;
    if (!filItemsVus(p).some((it) => it.getAttribute('data-' + mm[1]) === mm[2])) return m;
    m.unbindPopup(); m.off('mouseover'); m.on('click mouseover', () => { filCibler(attr); zoomRepere(m); }); return m;
  }
  window.__filCibler = filCibler;
  let filX0 = null;
  document.addEventListener('touchstart', (e) => { filX0 = e.target.closest('.fil-infos') && e.touches[0] ? e.touches[0].clientX : null; }, { passive: true });
  document.addEventListener('touchmove', (e) => { if (filX0 == null || !e.touches[0]) return; if (e.touches[0].clientX - filX0 > 30 && FIL.bloque) { FIL.bloque = 0; document.querySelectorAll('.fil-item.cible').forEach((x) => x.classList.remove('cible')); filX0 = null; } }, { passive: true });
  document.addEventListener('click', (e) => {
    const zone = e.target.closest('.fil-infos'); if (!zone) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const it = e.target.closest('.fil-item');

    // Toucher une info ouvre sa fiche ; le bandeau, lui, ne s'arrête pas
    const ouvre = it && [...it.attributes].find((x) => /^data-(lieu|dj-pro|spot-voir|soiree-jour)$/.test(x.name));
    if (ouvre) { const f = document.createElement('button'); f.setAttribute(ouvre.name, ouvre.value); f.hidden = true; document.body.appendChild(f); f.click(); f.remove(); }
  }, true);
  const toastFil2 = (m) => toast(m);
  let filToastT = 0; const toastFil = (m) => { if (Date.now() - filToastT > 4000) { filToastT = Date.now(); toast(m); } };

  // ---- Essai (prototype) : bannières « carte satellite de jour » et « Check-in » à la place de la mini-carte de l'accueil
  const BC_COTE = "M633.3 -9.8 L633.3 264.4 L633.3 264.4 L633.3 167.8 L610.5 170.6 L580.5 170.6 L562.5 131.0 L520.5 121.0 L466.5 124.4 L424.5 101.2 L430.5 87.9 L430.5 71.5 L436.5 61.5 L406.5 61.5 L382.5 64.8 L334.5 87.9 L358.5 97.9 L382.5 141.0 L412.5 150.8 L454.5 167.4 L436.5 183.9 L394.5 180.6 L346.5 180.6 L328.5 187.2 L292.5 236.8 L232.5 217.0 L184.5 187.2 L172.5 167.4 L202.5 147.5 L232.5 127.7 L220.5 114.4 L202.5 104.6 L172.5 97.9 L166.5 81.5 L160.5 68.1 L136.5 64.8 L100.5 64.8 L28.5 35.1 L10.5 -7.8 L8.7 -9.8 Z";
  const BC_PTS = [["dj", "nina-sol", 420.0, 86.2, "live"], ["dj", "kenzo-b", 430.0, 96.0, "live"], ["dj", "marco-vela", 446.7, 113.6, "decl"], ["dj", "lia-k", 348.3, 166.5, "live"], ["dj", "dax-volt", 550.8, 77.2, "decl"], ["lieu", "beach", 458.3, 121.4, ""], ["lieu", "beach", 340.0, 176.2, ""], ["lieu", "beach", 566.7, 137.1, ""], ["lieu", "pool", 500.0, 127.3, ""], ["lieu", "bar", 406.7, 80.3, ""], ["lieu", "bar", 375.0, 103.8, ""], ["lieu", "club", 441.7, 72.5, ""], ["lieu", "club", 300.0, 58.8, ""], ["spot", "", 440.0, 105.8, ""], ["spot", "", 416.7, 150.8, ""]];
  function bannieresDirect() {
    const img = (k, n) => k === 'dj' ? `pins-dj/${n}.png` : k === 'spot' ? PIN_INCONNU : `pins-lieux/${n}.png`;
    const halo = { live: '#F2C53A', decl: '#FF8A3D', '': '#3DD6C6' };
    const pins = BC_PTS.slice().sort((p, q) => p[3] - q[3]).map(([k, n, x, y, s], i) => `${k === 'dj' && s === 'live' ? `<circle class="bc-onde" cx="${x}" cy="${y}" r="14" fill="none" stroke="${halo[s]}" stroke-width="2" style="animation-delay:${(i % 5) * .35}s"/>` : ''}<ellipse cx="${x}" cy="${y}" rx="8" ry="2.6" fill="${k === 'spot' ? '#B58CFF' : halo[s] || '#3DD6C6'}" opacity=".7"/><image href="${img(k, n)}" x="${x - 15}" y="${y - 33}" width="30" height="33"/>`).join('');
    // Carte façon jeu vidéo néon, aux couleurs de Banzic : bleu nuit, routes et côte turquoise / violet / orange
    const carte = `<svg class="bc-svg" viewBox="0 0 600 235" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="bc-mer" cx="70%" cy="80%" r="90%"><stop offset="0" stop-color="#14205A"/><stop offset="1" stop-color="#070B22"/></radialGradient>
        <pattern id="bc-grille" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#3DD6C6" stroke-opacity=".07" stroke-width="1"/></pattern>
        <pattern id="bc-ilots" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(18)"><rect x="2" y="2" width="9" height="9" rx="1.5" fill="#1C1F4A"/></pattern>
        <filter id="bc-neon" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        <clipPath id="bc-clip"><path d="${BC_COTE}"/></clipPath>
      </defs>
      <rect width="600" height="235" fill="url(#bc-mer)"/><rect width="600" height="235" fill="url(#bc-grille)"/>
      <path d="${BC_COTE}" fill="#10132E"/>
      <g clip-path="url(#bc-clip)"><rect width="600" height="235" fill="url(#bc-ilots)"/>
        <g fill="none" stroke-linecap="round" filter="url(#bc-neon)">
          <path d="M40 40 Q200 80 340 58 T620 72" stroke="#FF4FA3" stroke-width="2.6"/>
          <path d="M120 0 Q260 90 430 30 T600 20" stroke="#B58CFF" stroke-width="1.8"/>
          <path d="M380 0 L420 120 L470 235" stroke="#FF8A3D" stroke-width="2"/>
          <path d="M240 235 Q300 120 380 95" stroke="#3DD6C6" stroke-width="1.4" stroke-opacity=".8"/></g></g>
      <path d="${BC_COTE}" fill="none" stroke="#3DD6C6" stroke-width="2.2" filter="url(#bc-neon)" stroke-opacity=".9"/>
      ${pins}</svg>`;
    // Check-in : les vraies lignes de la page Check-in (mêmes bandes, mêmes couleurs), qui défilent
    let rows = []; try { rows = renderCheckin(true) || []; } catch (e) { rows = []; }
    rows = rows.map((r) => r.replace(/<button /g, '<span ').replace(/<\/button>/g, '</span>').replace(/data-(lieu|dj-pro|spot-voir|ck-fiche)=/g, 'data-x-$1='));
    const lignes = rows.concat(rows).join('');
    return `<button class="ag-banniere bc-banniere bc-photo" data-tab="map" aria-label="Ouvrir la carte : Direct autour de moi"><img src="direct-banniere.jpg?v=3" alt="" loading="lazy"></button>
      <button class="ag-banniere bk-banniere" data-tab="checkin" aria-label="Ouvrir le Check-in : aujourd’hui, demain et après-demain">
        <span class="ag-txt bk-txt"><small class="ag-kick">Check-in</small><b class="ag-titre">Les départs<br>du jour</b><span class="ag-sous">${rows.length} départs autour de toi : celui qui finit le premier en tête</span></span>
        <span class="bk-tableau"><span class="bk-horloge">${flap(hm(Date.now()), 5)}</span><span class="bk-piste" style="--duree:${Math.max(10, rows.length * 3.2)}s">${lignes}</span></span></button>`;
  }

  // Défilement doux du carrousel d'accueil ; arrêt si l'utilisateur interagit.
  let vitrinePauseJusqua = 0;
  document.addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('#bz-vitrine-rail')) vitrinePauseJusqua = Date.now() + 30000; });
  setInterval(() => {
    const rail = document.getElementById('bz-vitrine-rail');
    if (!rail || Date.now() < vitrinePauseJusqua || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (rail.scrollWidth <= rail.clientWidth + 8) return;
    const card = rail.querySelector('.bz-vitrine-card');
    const pas = card ? card.getBoundingClientRect().width + 12 : 240;
    const fin = rail.scrollWidth - rail.clientWidth;
    rail.scrollTo({ left: rail.scrollLeft + pas >= fin - 8 ? 0 : rail.scrollLeft + pas, behavior: 'smooth' });
  }, 5500);

  // « Banger » sur un flyer : on garde la soirée de côté (liste « Mes soirées » sur l'accueil et dans l'Agenda)
  let dcPause = 0;
  const ICO_BANG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>';
  const mesSoirees = () => store.get('mesSoirees', []);
  // « Ça m'intéresse » (07/12/2026) : combien de Bangers sont intéressés par chaque soirée, partagé dans la base
  // (table « soirees_interets »), pour les statistiques des partenaires. Seuls les Bangers connectés comptent.
  const INTERETS = {};
  const nbInterets = (id) => Math.max(0, INTERETS[id] || 0);
  // Même logo que le bouton « Ça m'intéresse » (marque-page), en vert comme le bouton BANGER
  // 07/12/2026 · Agenda : un flyer qui n'est pas au format portrait (paysage, carré) ne laisse plus de bandes noires :
  // le cadre se remplit avec une copie floutée et assombrie du même flyer, le flyer entier reste net au milieu.
  document.addEventListener('load', (e) => {
    const im = e.target; if (!(im instanceof HTMLImageElement)) return;
    const cadre = im.closest('.dc-slide.lg-flyer .dc-media'); if (!cadre || !im.naturalWidth || !im.naturalHeight) return;
    const ecart = Math.abs(im.naturalWidth / im.naturalHeight - 0.8) > 0.08 && !/^data:/.test(im.currentSrc || im.src);
    cadre.classList.toggle('fond-flou', ecart);
    if (ecart) cadre.style.setProperty('--fond-flyer', 'url("' + String(im.currentSrc || im.src).replace(/["\\\n]/g, '') + '")'); else cadre.style.removeProperty('--fond-flyer');
  }, true);
  // 07/12/2026 · nombre de bangers de chaque DJ, à côté de son rond sur les flyers (fil, carrousel, Agenda) : donne envie de le découvrir
  const DJ_BANGS = {};
  const cleDjBangs = (nom) => sansAccent(String(nom || '')).trim().slice(0, 40);
  const pastilleBangsDj = (nom) => { const k = cleDjBangs(nom), n = DJ_BANGS[k] || 0;
    return `<span class="fp-dj-bangs" data-dj-bangs="${esc(k)}"${n ? '' : ' hidden'} aria-label="${n} bangers"><img src="banger-casque.png" alt=""><b>${n}</b></span>`; };
  const majPastillesDj = () => document.querySelectorAll('[data-dj-bangs]').forEach((el) => { const n = DJ_BANGS[el.dataset.djBangs] || 0; el.hidden = !n; const b = el.querySelector('b'); if (b) b.textContent = n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',') + 'k' : n; });
  function chargerBangsDj() {
    const C = window.BANZIC_DB; if (!C || !C.url || document.hidden) return;
    fetch(C.url + '/rest/v1/dj_compteurs?select=dj_cle,bangers&bangers=gt.0', { headers: { apikey: C.cle, Authorization: 'Bearer ' + C.cle } })
      .then((r) => (r.ok ? r.json() : null)).then((rows) => { if (!Array.isArray(rows)) return; Object.keys(DJ_BANGS).forEach((k) => delete DJ_BANGS[k]);
        rows.forEach((r) => { DJ_BANGS[r.dj_cle] = +r.bangers || 0; }); majPastillesDj(); }).catch(() => {});
  }
  setTimeout(chargerBangsDj, 1800); setInterval(chargerBangsDj, 60000);
  const ICO_INTERET = '<svg class="ico-interet" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-6-4.2-6 4.2z"/></svg>';
  const txtInterets = (n) => n + ' intéressé' + (n > 1 ? 's' : '');
  const pastilleInterets = (id) => { const n = nbInterets(id); return `<span class="fp-interets" data-interets="${esc(id)}"${n ? '' : ' hidden'}>${n ? ICO_INTERET + txtInterets(n) : ''}</span>`; };
  const majPastillesInterets = () => document.querySelectorAll('[data-interets]').forEach((el) => { const n = nbInterets(el.dataset.interets); el.hidden = !n; el.innerHTML = n ? ICO_INTERET + txtInterets(n) : ''; });
  function chargerInterets() {
    const C = window.BANZIC_DB; if (!C || !C.url || document.hidden) return;
    fetch(C.url + '/rest/v1/soirees_interets_compteurs?select=soiree_id,interesses&interesses=gt.0', { headers: { apikey: C.cle, Authorization: 'Bearer ' + C.cle } })
      .then((r) => (r.ok ? r.json() : null)).then((rows) => { if (!Array.isArray(rows)) return; Object.keys(INTERETS).forEach((k) => delete INTERETS[k]);
        rows.forEach((r) => { INTERETS[r.soiree_id] = +r.interesses || 0; }); majPastillesInterets(); }).catch(() => {});
  }
  setTimeout(chargerInterets, 1500); setInterval(chargerInterets, 60000);
  async function envoyerInteret(id, type) {
    const C = window.BANZIC_DB, x = AUTH.session(), tok = x ? await AUTH.jeton() : null; if (!C || !C.url || !x || !tok || String(id).startsWith('demo:')) return;
    fetch(C.url + '/rest/v1/soirees_interets', { method: 'POST', headers: { apikey: C.cle, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ soiree_id: String(id).slice(0, 160), type, appareil: x.id }) }).catch(() => {});
  }
  // Garder une soirée = le marque-page, partout (accueil, Agenda, Mes soirées) ; « Banger » = être sur place ou aimer (03/12/2026)
  const ICO_GARDE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5h12v17l-6-4.2-6 4.2z"/></svg>';
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-garder]'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    const id = b.dataset.garder, l = mesSoirees(), garde = !l.includes(id);
    store.set('mesSoirees', garde ? l.concat(id) : l.filter((y) => y !== id));
    if (AUTH.session()) { envoyerInteret(id, garde ? 'interesse' : 'plus_interesse'); INTERETS[id] = Math.max(0, nbInterets(id) + (garde ? 1 : -1)); majPastillesInterets(); }
    document.querySelectorAll(`[data-garder="${CSS.escape(id)}"]`).forEach((x) => { x.classList.toggle('on', garde); x.setAttribute('aria-pressed', garde); const coeur = x.querySelector('.ag-coeur'); if (coeur) { coeur.textContent = garde ? '♥' : '♡'; return; } const t = x.querySelector('span'); if (t) t.textContent = x.dataset.libOn ? (garde ? x.dataset.libOn : x.dataset.libOff) : garde ? 'Intéressé' : 'Ça m\'intéresse'; });
    if (b.classList.contains('dc-bang')) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    toast(garde ? (id.startsWith('demo:') ? 'Flyer test ajouté à « Mes soirées »' : 'Soirée ajoutée à « Mes soirées » : rappel le jour J') : 'Soirée retirée de « Mes soirées »');
    if (garde && !id.startsWith('demo:') && 'Notification' in window && Notification.permission === 'default') { try { Notification.requestPermission().then(() => rappelsSoirees()); } catch (er) { /* navigateur sans notifications */ } }
    dcPause = Date.now() + 8000;
    const hub = document.querySelector('.md-rangees:not(.cd-rangees)'); if (hub) { hub.outerHTML = bandeauMesDj(); remplirAvatars($('#accueil').querySelector('.md-rangees:not(.cd-rangees)')); limiterRangees($('#accueil')); } const msF = document.querySelector('#accueil .fs-messoirees'); if (msF) msF.outerHTML = blocMesSoirees();
    if (state.tab === 'fav') renderFavs();
  }, true);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-mes-soirees]')) return;
    ouvrirFavoris('soirees');
  });
  function htmlMesSoirees() {
    const gs = soireesAvecKm().filter((x) => mesSoirees().includes(x.id)), n = gs.length;
    return `<section class="acc-rub ms-rub"><button class="ligne-acc la-mes" data-mes-soirees="1"><span class="la-ico" aria-hidden="true">${ICO_GARDE}</span><span class="la-txt"><b>Mes soirées</b><small>${n ? `<em>${n}</em> soirée${n > 1 ? 's' : ''} gardée${n > 1 ? 's' : ''} · rappel le jour J` : 'Touche le marque-page sous un flyer pour la garder ici'}</small></span>${n ? `<span class="ms-vignettes">${gs.slice(0, 5).map((x) => `<img src="${esc(radarUrl(x.flyerUrl) || afficheSoiree(x))}" data-fallback="${afficheSoiree(x)}" onerror="this.onerror=null;this.src=this.dataset.fallback" alt="" referrerpolicy="no-referrer">`).join('')}</span>` : ''}<span class="la-btn">${n ? 'Voir →' : ''}</span></button></section>`;
  }
  // Rappel le jour J : à l'ouverture de l'appli (et toutes les 30 min), une notification par soirée gardée qui a lieu aujourd'hui
  let verifRappels;
  function rappelsSoirees() {
    const auj = iso(new Date());
    const connus = new Set(SUD.soirees.map(x => String(x.id)));
    const ids = new Set(mesSoirees().map(String).filter(id => !connus.has(id)));
    if (ids.size && !verifRappels) {
      verifRappels = radarParRecherche('', ids, auj)
        .then(changement => {
          if (changement && state.tab === 'live') {
            const hub = $('#accueil .md-rangees:not(.cd-rangees)');
            if (hub) { hub.outerHTML = bandeauMesDj(); remplirAvatars($('#accueil .md-rangees:not(.cd-rangees)')); limiterRangees($('#accueil')); }
          }
          envoyerRappelsSoirees();
        }).catch(() => {}).finally(() => { verifRappels = null; });
    }
    envoyerRappelsSoirees();
  }
  function envoyerRappelsSoirees() {
    const auj = iso(new Date()), deja = store.get('rappelsFaits', {}), ids = mesSoirees();
    SUD.soirees.filter((x) => ids.includes(x.id) && x.date === auj && !deja[x.id]).forEach((x) => {
      const l = SUD.lieux[x.lieu] || {}, txt = (x.heure ? 'À ' + x.heure.replace(':', 'h') + ' · ' : 'Ce soir · ') + (l.nom || '') + (l.ville ? ', ' + l.ville : '');
      try { if ('Notification' in window && Notification.permission === 'granted') new Notification('Ce soir : ' + x.nom, { body: txt, tag: 'banzic-' + x.id }); } catch (e) { /* notifications indisponibles */ }
      toast('Rappel : ' + x.nom + ' ce soir'); deja[x.id] = Date.now();
    });
    store.set('rappelsFaits', deja);
  }
  setTimeout(rappelsSoirees, 4000); setInterval(rappelsSoirees, 30 * 60000);
  // Carrousel « À découvrir près de toi » : un flyer à la fois, change tout seul toutes les 5 secondes ; on peut aussi le faire glisser
  // 11/12/2026 : un seul réglage de distance pour tout (Check-in, Agenda, fil de l'accueil) : 100 km au départ, le Banger le réduit où il veut
  const rayonFlux = () => Math.min(100, state.ckRayon || 100);
  document.addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('#dc-rail')) dcPause = Date.now() + 12000; });
  document.addEventListener('scroll', (e) => { const r = e.target; if (!r || r.id !== 'dc-rail') return; const n = Math.round(r.scrollLeft / Math.max(1, r.clientWidth));
    r.parentNode.querySelectorAll('.dc-points i').forEach((p, i) => p.classList.toggle('on', i === n)); }, true);
  setInterval(() => {
    const r = document.getElementById('dc-rail');
    if (!r || !r.offsetParent || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (window.BANZIC_FLYER_LAYOUT) window.BANZIC_FLYER_LAYOUT.next();
  }, 3000);
  let majCompteursAccueil;
  function compterAccueil() {
    if (majCompteursAccueil) return;
    majCompteursAccueil = requestAnimationFrame(() => requestAnimationFrame(() => {
      majCompteursAccueil = 0;
      if (state.tab !== 'live') return;
      renderCheckin(false, false, true);
      // Le compteur doit être le même que dans le Check-in : on charge les mêmes soirées (3 jours, même rayon) puis on recompte
      const clePos = state.maPos ? Math.round(state.maPos.lat * 10) + ',' + Math.round(state.maPos.lng * 10) : '';
      if (clePos && compterAccueil.charge !== clePos) { compterAccueil.charge = clePos; const now = Date.now();
        chargerRadar(critereRadarCheckin(state.maPos ? [state.maPos.lat, state.maPos.lng] : centreGeographique(), [iso(new Date(now - 86400000)), ...datesAfficheesCheckin(now)])).then((ch) => { if (ch && state.tab === 'live') compterAccueil(); }).catch(() => {}); }
      const counter = $('#nav-checkin-count'), n = state.ckTotalCount || 0;
      if (counter) {
        counter.setAttribute('font-size', n > 99 ? '6' : '8');
        counter.closest('button').setAttribute('aria-label', 'Check-in : ' + n + ' départs aujourd’hui, demain et après-demain autour de toi');
      }
    }));
  }
  // Même point de départ que le Check-in : les kilomètres affichés sur l'étiquette sont les mêmes des deux côtés
  function centreCarrouselAccueil() { return centreGeographique(); }
  function actualiserCarrouselAccueil(section) {
    if (!state.maPos) return;
    const centre = [state.maPos.lat, state.maPos.lng], soirees = SUD.soirees;
    chargerRadar(radarAutour(centre, rayonFlux(), joursCheckin())).then(() => {
      if (!section.isConnected || state.tab !== 'live' || soirees === SUD.soirees) return;
      const html = carrouselAccueil();
      const rail = section.querySelector('#dc-rail');
      const scroll = rail?.scrollLeft || 0;
      section.innerHTML = html;
      section.querySelectorAll('[data-photo-accueil]').forEach(node => mediasAccueil.observe(node));
      if (window.BANZIC_FLYER_LAYOUT) window.BANZIC_FLYER_LAYOUT.sync($('#accueil'));
      verifVoirPlus();
      const nouveauRail = section.querySelector('#dc-rail');
      if (nouveauRail) nouveauRail.scrollLeft = scroll;
    }).catch(error => console.warn('Radar accueil', error));
  }
  // « Selon mes styles » : les styles cochés à l'inscription (House, Tech house, Latino…) sont rangés dans les mêmes familles
  // que l'Agenda (Électro, Urbain, Groove, Festif, Ambiance) ; une soirée passe si elle est de la même famille ou cite le style.
  const FAMILLE_STYLE_EXTRA = { melodic: 'electro', classique: 'ambiance', 'musiques du monde': 'festif', metal: 'festif', 'lo-fi': 'ambiance', 'jazz & blues': 'groove' };
  function famillesDeStyles(prefStyles) {
    const f = new Set();
    prefStyles.forEach((g) => { STYLES_AG.forEach(([k, , re]) => { if (re.test(g)) f.add(k); }); if (FAMILLE_STYLE_EXTRA[g]) f.add(FAMILLE_STYLE_EXTRA[g]); });
    return f;
  }
  function correspondStyles(x, prefStyles) {
    const fam = famillesDeStyles(prefStyles), t = sansAccent(String(x.genres || '') + ' ' + x.nom).toLowerCase();
    return stylesDe(x).some((k) => fam.has(k)) || prefStyles.some((g) => t.includes(g));
  }
  function soireesFluxLocal(centre, now = Date.now()) {
    const jours = joursCheckin(now);
    return SUD.soirees.filter(x => jours.includes(x.date) && x.heure && x.heureFin &&
        horairesCheckin(x).fin > now && SUD.lieux[x.lieu] && !estLibertin(x))
      .map(x => ({ ...x, l: SUD.lieux[x.lieu] }))
      .filter(x => x.l.lat != null && x.l.lng != null)
      .map(x => ({ ...x, km: distKm(centre, [x.l.lat, x.l.lng]) }))
      .filter(x => x.km < rayonFlux())
      .sort((a, b) => a.date.localeCompare(b.date) || a.heure.localeCompare(b.heure) || a.km - b.km);
  }
  // J'aime (cœur) : gardé sur le téléphone pour l'instant ; le total de tous les Bangers viendra avec une table dans la base
  const aimees = () => store.get('soireesAimees', []);
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-fp-aime]'); if (!b) return; e.preventDefault(); e.stopPropagation();
    const id = b.dataset.fpAime, l = aimees(), on = !l.includes(id); store.set('soireesAimees', on ? l.concat(id) : l.filter((x) => x !== id));
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); const n = b.querySelector('.fp-nb'); if (n) n.textContent = on ? 1 : ''; }, true);
  // « Voir plus » seulement quand le texte est coupé
  function verifVoirPlus() { requestAnimationFrame(() => document.querySelectorAll('#accueil .fp-texte:not(.ouvert)').forEach((t) => { const b = t.querySelector('.fp-voirplus'); if (b) b.hidden = t.scrollHeight <= t.clientHeight + 2; })); }
  // Détail complet des flyers du fil (02/12/2026) : texte, date, prix, actions
  function descFil(x, djs) {
    const l = x.l || {}, g = String(x.genres || '').replace(/\s*·\s*Soirée publiée au calendrier/i, '').trim();
    const parts = [];
    parts.push((g ? 'Soirée ' + g.toLowerCase() : x.type === 'bar' ? 'Soirée au bar' : 'Soirée club') + (l.nom ? ' ' + (/^le\s/i.test(l.nom) ? 'au ' + l.nom.slice(3) : /^les\s/i.test(l.nom) ? 'aux ' + l.nom.slice(4) : /^(la\s|l['’])/i.test(l.nom) ? 'à ' + l.nom : 'au ' + l.nom) : '') + (l.ville && l.ville !== l.nom ? ', ' + l.ville : '') + '.');
    if (djs && djs.length) parts.push('Aux platines : ' + djs.join(', ') + '.');
    if (x.scheduleNote) parts.push(String(x.scheduleNote).trim().replace(/\.?$/, '.'));
    if (x.heure && x.heureFin) parts.push('De ' + x.heure.replace(':', 'h') + ' à ' + x.heureFin.replace(':', 'h') + '.');
    if (x.sourceName) parts.push('Infos : ' + x.sourceName + '.');
    return parts.join(' ');
  }
  function dateFil(x) {
    const dt = new Date(x.date + 'T12:00:00');
    return ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'][dt.getDay()] + ' ' + dt.getDate() + ' ' + dt.toLocaleDateString('fr-FR', { month: 'short' }) + (x.heure ? ' ' + x.heure.replace(':', 'h') : '');
  }
  function prixFil(x) {
    const p = String(x.prix || '').trim(); if (!p) return '';
    if (/gratuit|free|entr[ée]e libre/i.test(p)) return 'Gratuit';
    const m = p.match(/(\d+(?:[.,]\d+)?)\s*(?:€|eur)/i) || p.match(/(?:€)\s*(\d+(?:[.,]\d+)?)/);
    if (!m) return '';
    const n = m[1].replace('.', ',').replace(/,00$/, '');
    return (/partir|dès|des /i.test(p) ? 'Dès ' : '') + n + ' €';
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-fp-voirplus]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const t = b.closest('.fp-texte'); const ouvert = t.classList.toggle('ouvert'); b.textContent = ouvert ? 'Voir moins' : 'Voir plus'; }, true);
  // « Mes soirées » dans le fil, entre la 1re et la 2e affiche, à la même taille que « Ces soirées peuvent t'intéresser » (02/12/2026)
  function blocAgendaFil() { const rayonAg = RAYONS[state.rayonIdx];
    return `<section class="acc-rub lg-rub fil-agenda"><div class="acc-tete"><div><h2>Agenda</h2></div></div><div class="fs-tete cd-ban-tete"><div><h3>Les prochaines sorties</h3><p>Clubs, concerts et festivals · ${rayonAg >= FRANCE_KM ? esc(paysAgenda.of(state.paysAgenda)) : rayonAg + ' km'}</p></div></div><button type="button" class="cd-ban-live cd-ban-agenda" data-ag-type="tout" aria-label="Voir l'agenda : clubs, concerts et festivals"><img src="agenda-banzic.webp" alt="" loading="lazy" decoding="async"></button></section>`;
  }
  function blocMesSoirees() {
    const gs = soireesGardees(), n = gs.length;
    const enCours = gs.filter((x) => { if (x.demo || !x.date || !x.heure || !x.heureFin) return false; const h = horairesCheckin(x); return Number.isFinite(h.debut) && Date.now() >= h.debut && Date.now() < h.fin; });
    const carteSoiree = (x) => { const dt = new Date((x.date || '') + 'T12:00:00'), img = radarUrl(x.flyerUrl) || x.flyerUrl || afficheSoiree(x), cle = x.demo ? '' : 's:' + x.id; if (!x.demo) ficheSoireeJour(x);
      const st = x.demo ? '' : stylesDe(x)[0], style = x.demo ? 'Soirée' : (STYLES_AG.find((e) => e[0] === st) || [])[1] || (x.type === 'bar' ? 'Bar' : 'Club');
      return `<button type="button" class="fs-carte"${cle ? ` data-ag-fiche="${esc(cle)}"` : ' data-fav-open="soirees"'} aria-label="Voir la soirée ${esc(x.nom)}"><span class="fs-img"><img src="${esc(img)}" data-fallback="${afficheSoiree(x)}" onerror="this.onerror=null;this.src=this.dataset.fallback" alt="" loading="lazy" referrerpolicy="no-referrer"></span><b>${esc(x.nom)}</b><em>${esc(style)}</em><small>${isNaN(dt) ? '' : esc(['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'][dt.getDay()] + ' ' + dt.getDate() + (x.heure ? ' · ' + x.heure.replace(':', 'h') : '') + (x.l ? ' · ' + (x.l.nom || x.l.ville || '') : ''))}</small></button>`; };
    return `<section class="fs-banniere fs-messoirees" aria-label="Mes soirées"><div class="fs-tete"><div><h3>Mes soirées</h3><p>${n ? `${n} soirée${n > 1 ? 's' : ''} gardée${n > 1 ? 's' : ''}${enCours.length ? ` · ${enCours.length} en cours` : ''}` : 'Touche le marque-page sous un flyer pour la garder ici'}</p></div><button type="button" class="fs-tout" data-fav-open="soirees">Voir tout<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div>${n ? `<div class="fs-rang">${gs.slice(0, 12).map(carteSoiree).join('')}</div>` : ''}</section>`;
  }
  // ---------- Page d'un lieu (club, bar) depuis le rond du fil (02/12/2026) : ses prochaines soirées
  const cleClub = (l) => sansAccent(String((l && l.nom) || '') + '|' + String((l && l.ville) || '')).toLowerCase().replace(/[^a-z0-9|]+/g, '-');
  function monogramme(nom) {
    const mots = String(nom || '').replace(/^(le|la|les|l'|club|bar)\s+/i, '').split(/\s+/).filter((m) => m && !/^(de|du|des|d'|la|le|les|et|&|–|-)$/i.test(m)); // « BÔBAR de secours » → BÔBAR SECOURS
    const parts = (mots.length > 1 ? mots.slice(0, 2) : [String(mots[0] || nom || '?')]).map((m) => esc(m.slice(0, 9).toUpperCase()));
    return `<span class="fp-mono${parts.some((m) => m.length > 6) ? ' fp-mono-petit' : ''}">${parts.join('<br>')}</span>`;
  }
  // Page du lieu façon profil (02/12/2026) : couverture, grand rond, soirées / abonnés, catégorie, Suivre, Revendiquer,
  // horaires, adresse, Instagram, onglets (affiches / agenda) et la grille des affiches
  const clubsSuivis = () => store.get('clubsSuivis', []);
  // Likes et abonnés des lieux (07/12/2026) : partagés dans la base (table « lieux_gestes »), pour que chaque partenaire
  // voie combien de Bangers l'aiment et le suivent. Un geste par compte (ou par téléphone sans compte) ; le dernier geste compte.
  const lieuxAimes = () => store.get('lieuxAimes', []);
  const COMPTEURS_LIEU = {};
  const compteurLieu = (k) => COMPTEURS_LIEU[k] || { likes: 0, abonnes: 0 };
  function chargerCompteurLieu(k) {
    const C = window.BANZIC_DB; if (!C || !C.url || !k || chargerCompteurLieu.enCours[k]) return;
    chargerCompteurLieu.enCours[k] = true;
    fetch(C.url + '/rest/v1/lieux_compteurs?select=likes,abonnes&lieu_cle=eq.' + encodeURIComponent(k), { headers: { apikey: C.cle, Authorization: 'Bearer ' + C.cle } })
      .then((r) => (r.ok ? r.json() : null)).then((j) => {
        const v = j && j[0] ? { likes: +j[0].likes || 0, abonnes: +j[0].abonnes || 0 } : { likes: 0, abonnes: 0 };
        const avant = COMPTEURS_LIEU[k]; COMPTEURS_LIEU[k] = v;
        if (!avant || avant.likes !== v.likes || avant.abonnes !== v.abonnes) rafraichirPageLieu();
      }).catch(() => {}).finally(() => { setTimeout(() => { delete chargerCompteurLieu.enCours[k]; }, 20000); });
  }
  chargerCompteurLieu.enCours = {};
  // Seuls les Bangers connectés comptent dans les likes et les abonnés (07/12/2026) : le geste part avec la connexion du compte.
  async function envoyerGesteLieu(k, type) {
    const C = window.BANZIC_DB, x = AUTH.session(), tok = x ? await AUTH.jeton() : null; if (!C || !C.url || !k || !x || !tok) return;
    fetch(C.url + '/rest/v1/lieux_gestes', { method: 'POST', headers: { apikey: C.cle, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ lieu_cle: String(k).slice(0, 160), type, appareil: x.id }) }).catch(() => {});
  }
  // Une seule page pour un lieu (club, bar, resto, discothèque), quel que soit le chemin pour y arriver (03/12/2026) :
  // rond du club dans le fil, bouton du lieu dans une fiche soirée, Check-in, carte, recherche.
  // info = { cle, nom, ville, lat, lng, gid, site, source, officiel, logo, horaire: { debutMs, finMs, estime, osm } }
  // 09/12/2026 : même nom de lieu (pages saison) : identique, ou le nom de l'encart contenu dans celui de la soirée
  function nomLieuCorrespond(nomSoiree, nomEncart, saison) {
    const normaliser = (nom) => sansAccent(String(nom || '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const lieu = normaliser(String(nomSoiree || '').split(',')[0]), encart = normaliser(nomEncart);
    if (!lieu || !encart) return false;
    if (lieu === encart) return true;
    const destination = normaliser(DEST[saison]?.nom);
    if (destination && lieu === encart + ' ' + destination) return true;
    return ALIAS_ENCARTS_SAISONS[saison]?.[encart]?.includes(lieu) === true;
  }
  // Périmètres propres aux Saisons, distincts du rayon général de découverte.
  const PERIMETRES_SAISONS = {
    ibiza: ['ES', 35], mykonos: ['GR', 15], tulum: ['MX', 35],
    miami: ['US', 40], dubai: ['AE', 45], phuket: ['TH', 55], 'santa-catarina': ['BR', 95]
  };
  function actualiserRadarSaison(id) {
    const limites = PERIMETRES_SAISONS[id];
    if (!limites) return;
    chargerRadar(radarAutour(DEST[id].centre, limites[1])).then((changement) => {
      if (!changement || state.dest !== id || state.tab !== 'live' || state.vueAcc === 'accueil') return;
      majBlocIbiza(false);
      const ecran = $('#screen-soiree');
      if (state.pageLieuOuverte?.saison === id && ecran && !ecran.hidden && ecran.querySelector('.pc-page')) {
        const scroll = ecran.scrollTop;
        ouvrirPageLieu(state.pageLieuOuverte);
        ecran.scrollTop = scroll;
      }
    }).catch(error => console.warn('Radar saison', error));
  }
  function lieuDansSaison(lieu, id) {
    const d = DEST[id], limites = PERIMETRES_SAISONS[id];
    if (!d || !limites || !lieu) return false;
    const [pays, rayon] = limites, paysLieu = String(lieu.country || '').trim().toUpperCase();
    if (paysLieu && paysLieu !== pays) return false;
    const lat = lieu.lat, lng = lieu.lng;
    if (lat == null || lng == null || lat === '' || lng === '' || !Number.isFinite(+lat) || !Number.isFinite(+lng)) return false;
    return Math.abs(+lat) <= 90 && Math.abs(+lng) <= 180 && distKm(d.centre, [+lat, +lng]) <= rayon;
  }
  function soireesAVenirSaison(id) {
    const auj0 = jourSortie(Date.now());
    return SUD.soirees.filter((x) => x.date >= auj0 && lieuDansSaison(SUD.lieux[x.lieu], id) && !statutSoiree(x).finie)
      .map((x) => ({ ...x, l: SUD.lieux[x.lieu] }));
  }
  function soireesDuLieu(info) {
    const trier = (a, b) => a.date.localeCompare(b.date) || String(a.heure || '').localeCompare(String(b.heure || ''));
    if (info.saison) return soireesAVenirSaison(info.saison).filter(({ l }) => nomLieuCorrespond(l.nom, info.nom, info.saison)).sort(trier);
    const auj0 = jourSortie(Date.now());
    return SUD.soirees.filter((x) => { const l = SUD.lieux[x.lieu]; if (!l || x.date < auj0 || statutSoiree(x).finie) return false;
      return (info.cle && cleClub(l) === info.cle) || (info.lat != null && l.lat != null && distKm([+info.lat, +info.lng], [+l.lat, +l.lng]) < 0.12 && sansAccent(String(l.nom || '')).slice(0, 4) === sansAccent(String(info.nom || '')).slice(0, 4)); })
      .sort(trier).map((x) => ({ ...x, l: SUD.lieux[x.lieu] }));
  }
  function pageLieuHtml(info, retourAttr) {
    const k = info.cle || cleClub(info), now = Date.now(), centre = centreGeographique();
    const liste = soireesDuLieu({ ...info, cle: k });
    const l0 = liste[0] ? liste[0].l : null, nom = info.nom || (l0 && l0.nom) || 'Lieu', ville = info.ville || (l0 && l0.ville) || '';
    const lat = info.lat != null ? info.lat : l0 && l0.lat, lng = info.lng != null ? info.lng : l0 && l0.lng;
    const km = lat != null ? distKm(centre, [+lat, +lng]) : null;
    state.pageClubLieu = { id: 'club-' + k, nom, ville, lat, lng, gid: info.gid };
    chargerCompteurLieu(k);
    const suivi = clubsSuivis().includes(k), vue = state.pageClubVue || 'grille';
    const types = [...new Set(liste.map((x) => (x.type === 'bar' ? 'Bar' : x.type === 'festival' ? 'Festival' : x.type === 'restaurant' ? 'Resto' : 'Club')))];
    const cat = info.libertin ? 'Club libertin · 18+' : types.join(' & ') || (info.disco ? 'Discothèque' : 'Lieu');
    const insta = (liste.find((x) => /instagram\.com/.test(x.url || '')) || {}).url || '';
    const hh = (ms) => { const d = new Date(ms); return d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0'); };
    // Horaires : d'abord la soirée annoncée, sinon les horaires du lieu (club officiel, OpenStreetMap, ou estimés)
    const encours = liste.find((x) => statutSoiree(x, now).enCours), prochaine = encours || liste[0];
    const hs = prochaine ? statutSoiree(prochaine, now).h : null;
    const ho = info.horaire && Number.isFinite(info.horaire.finMs) ? info.horaire : null;
    const plage = (d, f, est) => d != null ? hh(d) + ' – ' + hh(f) + (est ? ' (estimé)' : '') : '';
    let horaire, ouvert = false;
    if (encours) { ouvert = true; horaire = 'Ouvert maintenant · ' + esc(encours.nom) + (hs.debut != null ? ', ' + plage(hs.debut, hs.fin, !encours.heureFin) : ''); }
    else if (ho && ho.debutMs <= now && ho.finMs > now) { ouvert = true; horaire = 'Ouvert maintenant, ' + plage(ho.debutMs, ho.finMs, ho.estime) + (ho.osm && !ho.estime ? ' · horaires OpenStreetMap' : ''); }
    else if (prochaine) horaire = 'Prochaine soirée ' + new Date(prochaine.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + (hs && hs.debut != null ? ', ' + plage(hs.debut, hs.fin, !prochaine.heureFin) : '');
    else if (ho) horaire = 'Ouvre ' + (ho.debutMs - now < 864e5 ? 'à ' : 'le ' + new Date(ho.debutMs).toLocaleDateString('fr-FR', { weekday: 'long' }) + ' à ') + hh(ho.debutMs) + ', ferme à ' + hh(ho.finMs) + (ho.estime ? ' (estimé)' : ho.osm ? ' · horaires OpenStreetMap' : '');
    else horaire = 'Pas de soirée annoncée pour l’instant';
    const couverture = prochaine ? (radarUrl(prochaine.flyerUrl) || afficheSoiree(prochaine)) : '';
    const carte = (x) => { const cle = enregistrerFicheAgenda(x), img = radarUrl(x.flyerUrl) || afficheSoiree(x);
      return `<button type="button" class="pc-soiree" data-ag-fiche="${esc(cle)}"><span class="pc-img"><img data-photo-accueil="${esc(img)}" data-fallback="${afficheSoiree(x)}" alt="" loading="lazy"></span><b>${esc(x.nom)}</b><small>${esc(String(x.djs || x.l.ville || '').toUpperCase())}</small></button>`; };
    const ligneAgenda = (x) => { const cle = enregistrerFicheAgenda(x), dt = new Date(x.date + 'T12:00:00');
      return `<button type="button" class="pc-ag" data-ag-fiche="${esc(cle)}"><span class="pc-ag-date"><b>${dt.getDate()}</b><small>${esc(dt.toLocaleDateString('fr-FR', { month: 'short' }))}</small></span><span class="pc-ag-txt"><b>${esc(x.nom)}</b><small>${esc(['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'][dt.getDay()])}${x.heure ? ' · ' + esc(x.heure.replace(':', 'h')) : ''}</small></span></button>`; };
    const ico = { grille: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>', agenda: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>' };
    const vide = '<p class="aide">Pas de soirée annoncée pour l’instant.</p>';
    return `<div class="pc-page pc-profil">
      <div class="pc-couv"${couverture ? ` style="--pc-couv:url('${esc(couverture)}')"` : ''}><button class="pc-retour" ${retourAttr} aria-label="Retour"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg></button><h1>${esc(nom)}</h1></div>
      <div class="pc-stats"><div class="pc-gauche"><b>${liste.length}</b><span>soirée${liste.length > 1 ? 's' : ''}</span><small class="pc-km">${km == null ? '' : '📍 ' + (km < 1 ? '< 1' : Math.round(km)) + ' km'}</small></div><span class="pc-logo${info.logo ? ' pc-logo-' + (info.logoMode || 'photo') : ''}">${info.logo ? `<img src="${esc(info.logo)}" alt="">` : monogramme(nom)}</span><button type="button" class="pc-like${lieuxAimes().includes(k) ? ' on' : ''}" data-lieu-like="${esc(k)}" aria-pressed="${lieuxAimes().includes(k)}" aria-label="J'aime ce lieu"><b>${compteurLieu(k).likes}</b><span><i class="pc-coeur" aria-hidden="true">♥</i> like${compteurLieu(k).likes > 1 ? 's' : ''}</span></button></div>
      <p class="pc-cat">${esc(cat)}${info.officiel ? ' · <b>Club officiel</b>' : ''}${compteurLieu(k).abonnes ? ' · ' + compteurLieu(k).abonnes + ' abonné' + (compteurLieu(k).abonnes > 1 ? 's' : '') : ''}${(() => { const n = liste.reduce((t, x) => t + nbInterets(x.id), 0); return n ? ' · <span class="pc-interets">' + n + ' intéressé' + (n > 1 ? 's' : '') + '</span>' : ''; })()}</p>
      <div class="pc-boutons"><button type="button" class="pc-suivre${suivi ? ' on' : ''}" data-club-suivre="${esc(k)}" aria-pressed="${suivi}">${suivi ? 'Suivi' : 'Suivre'}</button>${info.officiel ? '' : '<button type="button" class="pc-revendiquer" data-club-revendiquer-page="1">Revendiquer ce lieu</button>'}</div>
      <p class="pc-info"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>${horaire}</span></p>
      ${lat != null ? `<a class="pc-info" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lat + ',' + lng)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg><span>${esc([nom, ville].filter(Boolean).join(', '))}${km != null ? ' · ' + (km < 1 ? '< 1 km' : Math.round(km) + ' km') : ''}</span></a>` : ''}
      ${info.site ? `<a class="pc-info" href="${esc(info.site)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg><span>Site du lieu</span></a>` : ''}
      ${insta ? `<a class="pc-insta" href="${esc(insta)}" target="_blank" rel="noopener" aria-label="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1" fill="currentColor"/></svg></a>` : ''}
      ${ouvert ? '<button type="button" class="sf-btn plein sf-confirmer-dj" data-sf-banger="1" style="margin:10px 0;width:100%">Je suis sur place : signaler qui joue</button>' : ''}
      <div class="pc-onglets" role="tablist">${['grille', 'agenda'].map((o) => `<button type="button" role="tab" aria-selected="${vue === o}" aria-label="${o === 'grille' ? 'Affiches' : 'Agenda'}" data-club-vue="${o}">${ico[o]}</button>`).join('')}</div>
      ${vue === 'grille' ? (liste.length ? `<div class="pc-mosaique">${liste.map((x) => carreInsta(x)).join('')}</div>` : vide) : `<div class="pc-agenda">${liste.map(ligneAgenda).join('') || vide}</div>`}
      ${info.source ? `<p class="aide sf-source">Source : ${esc(info.source)}</p>` : ''}</div>`;
  }
  // Depuis le fil de l'accueil (rond du club) : la page s'affiche dans l'accueil
  function renderPageClub() {
    const info = state.pageClubInfo && (state.pageClubInfo.cle || cleClub(state.pageClubInfo)) === state.pageClub ? state.pageClubInfo : { cle: state.pageClub };
    $('#accueil').innerHTML = pageLieuHtml(info, 'data-club-retour="1"');
    $('#accueil').querySelectorAll('[data-photo-accueil]').forEach((node) => mediasAccueil.observe(node));
  }
  // Depuis partout ailleurs : la page s'ouvre par-dessus l'écran en cours, le bouton retour y ramène
  // 07/12/2026 : le rond de la fiche lieu / partenaire montre le logo ou la photo du club quand on l'a (Ibiza, Dubaï, Miami…)
  function logoDuLieu(nom) {
    const k = cleX(nom || ''); if (!k) return '';
    const p = (window.PHOTOS_LIEUX || {})[k];
    if (p && p.f) return { src: p.f, mode: 'photo' };
    for (const liste of Object.values(LIEUX_LOGOS || {})) { const v = liste.find((x) => cleX(x.n) === k); if (v && v.logo) return { src: v.logo, mode: v.m === 'white' ? 'blanc' : 'logo' }; }
    return null;
  }
  function ouvrirPageLieu(info) {
    const scr = $('#screen-soiree'); if (!scr || !info) return;
    if (!info.logo) { const lg = logoDuLieu(info.nom); if (lg) info = Object.assign({}, info, { logo: lg.src, logoMode: lg.mode }); }
    state.pageLieuOuverte = info; CK_OUVERTE = null;
    scr.innerHTML = pageLieuHtml(info, 'data-soiree-fermer="1"');
    scr.querySelectorAll('[data-photo-accueil]').forEach((node) => mediasAccueil.observe(node));
    document.querySelectorAll('.app > .screen').forEach((x) => { x.hidden = x !== scr; });
    scr.hidden = false; scr.scrollTop = 0; window.scrollTo(0, 0);
    // 07/12/2026 : pas de photo ni de logo chez nous → la photo Google du lieu dans le rond (redemandée à Google, jamais enregistrée, avec son auteur)
    if (!info.logo && GKEY) {
      const nom = info.nom;
      gidPour({ nom: info.nom, adresse: info.ville || '', lat: info.lat, lng: info.lng }).then((gid) => gid ? photoGoogle(gid) : null).then((ph) => {
        if (!ph || !state.pageLieuOuverte || state.pageLieuOuverte.nom !== nom) return;
        const rond = scr.querySelector('.pc-logo'); if (!rond) return;
        rond.className = 'pc-logo pc-logo-photo'; rond.innerHTML = `<img src="${gPhotoUrl(ph, 400)}" alt="">`;
        const au = gAuteur(ph), st = scr.querySelector('.pc-stats');
        if (st && !scr.querySelector('.pc-credit-g')) st.insertAdjacentHTML('afterend', `<p class="pc-credit-g">Photo${au ? ' : ' + esc(au.displayName || '') : ''} · Google</p>`);
      }).catch(() => {});
    }
  }
  const rafraichirPageLieu = () => { const scr = $('#screen-soiree'); if (state.pageLieuOuverte && scr && !scr.hidden && scr.querySelector('.pc-page')) ouvrirPageLieu(state.pageLieuOuverte); else renderPageClub(); };
  document.addEventListener('click', (e) => {
    const s = e.target.closest('[data-club-suivre]'), v = e.target.closest('[data-club-vue]'), r = e.target.closest('[data-club-revendiquer-page]');
    const lk = e.target.closest('[data-lieu-like]');
    if (lk && !AUTH.session()) { toast(invitCompte('liker ce lieu')); setTab('profil'); return; }
    if (lk) { const k = lk.dataset.lieuLike, l = lieuxAimes(), on = !l.includes(k), c = compteurLieu(k);
      store.set('lieuxAimes', on ? l.concat(k) : l.filter((x) => x !== k)); COMPTEURS_LIEU[k] = { ...c, likes: Math.max(0, c.likes + (on ? 1 : -1)) };
      envoyerGesteLieu(k, on ? 'like' : 'unlike'); rafraichirPageLieu(); return; }
    if (s) { const k = s.dataset.clubSuivre, l = clubsSuivis(), c0 = compteurLieu(k); if (AUTH.session()) { envoyerGesteLieu(k, l.includes(k) ? 'plus_suivi' : 'suivi'); COMPTEURS_LIEU[k] = { ...c0, abonnes: Math.max(0, c0.abonnes + (l.includes(k) ? -1 : 1)) }; }
      store.set('clubsSuivis', l.includes(k) ? l.filter((x) => x !== k) : l.concat(k)); toast(l.includes(k) ? 'Tu ne suis plus ce lieu' : 'Tu suis ce lieu : ses soirées passent en premier dans tes suggestions'); rafraichirPageLieu(); }
    if (v) { state.pageClubVue = v.dataset.clubVue; rafraichirPageLieu(); }
    if (r) ouvrirEspaceClub(state.pageClubLieu);
  });
  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-page-club]'), d = e.target.closest('[data-fil-dj]'), p = e.target.closest('[data-fil-partage]'), r = e.target.closest('[data-club-retour]');
    if (!c && !d && !p && !r) return; e.preventDefault();
    if (c && !c.closest('#accueil')) { if (state.djOuvert) fermerDj(); ouvrirPageLieu({ cle: c.dataset.pageClub }); return; } // hors de l'accueil : la page lieu s'ouvre par-dessus
    if (c) { state.pageClub = c.dataset.pageClub; state.pageClubInfo = null; renderPageClub(); window.scrollTo(0, 0); const sc = document.querySelector('#screen-live'); if (sc) sc.scrollTop = 0; return; }
    if (r) { state.pageClub = null; renderAccueil(); revenirOuJetais('live'); return; }
    if (d) { ouvrirDj(d.dataset.filDj); return; }
    if (p) { const t = p.dataset.titre + ' — sur Banzic', u = location.origin + location.pathname; if (navigator.share) navigator.share({ title: t, url: u }).catch(() => {}); else { navigator.clipboard && navigator.clipboard.writeText(t + ' ' + u); toast('Lien copié'); } }
  }, true);
  // « Ces DJ peuvent t'intéresser » (02/12/2026) : même gabarit que les soirées, avec la tête des DJ.
  // D'abord les DJ qui jouent autour de toi (100 km, tes styles d'abord), puis le Top 100 ; ceux qui ont une photo passent devant.
  function djsFil(centre) {
    const auj0 = jourSortie(Date.now()), pref = ((state.profil && state.profil.styles) || []).map((g) => sansAccent(String(g).toLowerCase())).filter(Boolean);
    const vus = new Map();
    SUD.soirees.filter((x) => x.date >= auj0 && SUD.lieux[x.lieu] && !estLibertin(x)).forEach((x) => {
      const l = SUD.lieux[x.lieu], km = distKm(centre, [l.lat, l.lng]); if (km > 100) return;
      String(x.djs || '').split(/\s*[,&+\/]\s*|\s+b2b\s+/i).map((d) => d.replace(/\(.*?\)/g, '').trim()).filter((d) => d && d.length < 40 && !/^dj$/i.test(d)).forEach((d) => {
        const k = sansAccent(d).toLowerCase(); if (vus.has(k)) return;
        vus.set(k, { nom: d, x: { ...x, l }, km, gout: pref.length && correspondStyles(x, pref) ? 1 : 0 });
      });
    });
    const aPhoto = (n) => /<img/.test(avatarDj(n));
    // On veut voir les têtes : seulement les DJ qui ont une photo
    const locaux = [...vus.values()].filter((d) => aPhoto(d.nom)).sort((a, b) => b.gout - a.gout || a.x.date.localeCompare(b.x.date));
    const top = ((window.DJMAG2026 && window.DJMAG2026.djs) || []).map(([n], i) => ({ nom: n, rang: i + 1 })).filter((d) => !vus.has(sansAccent(d.nom).toLowerCase()) && aPhoto(d.nom));
    return locaux.concat(top).slice(0, 24);
  }
  function banniereDjs(liste) {
    if (!liste.length) return '';
    const carte = (d) => { let style = 'DJ', info = 'Voir sa fiche';
      if (d.x) { const st = stylesDe(d.x)[0]; style = (STYLES_AG.find((e) => e[0] === st) || [])[1] || 'DJ'; const dt = new Date(d.x.date + 'T12:00:00'); info = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'][dt.getDay()] + ' ' + dt.getDate() + ' · ' + (d.x.l.nom || d.x.l.ville || '') + ' · ' + (d.km < 1 ? '< 1 km' : Math.round(d.km) + ' km'); }
      else if (d.rang) { style = 'Top 100 · ' + d.rang + (d.rang === 1 ? 'er' : 'e'); }
      return `<button type="button" class="fs-carte fs-dj" data-dj-pro="${esc(d.nom)}" aria-label="Fiche du DJ ${esc(d.nom)}"><span class="fs-img">${avatarDj(d.nom, 'fs-tete')}</span><b>${esc(d.nom)}</b><em>${esc(style)}</em><small>${esc(info)}</small></button>`; };
    return `<section class="fs-banniere" aria-label="Ces DJ peuvent t'intéresser"><div class="fs-tete"><div><h3>Ces DJ peuvent t’intéresser</h3><p>${liste.some((d) => d.x) ? 'Ils jouent autour de toi · 100 km' : 'Les DJ Bangers du Top 100 2026'}</p></div><button type="button" class="fs-tout" data-page-montent="1">Voir tout<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div><div class="fs-rang">${liste.map(carte).join('')}</div></section>`;
  }
  function banniereSuggestions(liste) {
    // Encadré façon « rangée » (02/12/2026) : grand titre + sous-titre, « Voir tout », flyers carrés qu'on fait glisser,
    // avec sous chacun le nom, une pastille de style et la date · distance
    const avecFlyer = liste.filter((x) => radarUrl(x.flyerUrl));
    if (!avecFlyer.length) return '';
    const carte = (x) => { const cle = enregistrerFicheAgenda(x), img = radarUrl(x.flyerUrl), dt = new Date(x.date + 'T12:00:00');
      const st = stylesDe(x)[0], style = (STYLES_AG.find((e) => e[0] === st) || [])[1] || (x.type === 'bar' ? 'Bar' : 'Club');
      const jour = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'][dt.getDay()] + ' ' + dt.getDate() + (x.heure ? ' · ' + x.heure.replace(':', 'h') : '');
      return `<button type="button" class="fs-carte" data-ag-fiche="${esc(cle)}" aria-label="Voir la soirée ${esc(x.nom)}"><span class="fs-img"><img data-photo-accueil="${esc(img)}" data-fallback="${afficheSoiree(x)}" alt="" loading="lazy" decoding="async"></span><b>${esc(x.nom)}</b><em>${esc(style)}</em><small>${esc(jour)} · ${x.km < 1 ? '< 1 km' : Math.round(x.km) + ' km'}</small></button>`; };
    return `<section class="fs-banniere" aria-label="Ces soirées peuvent t'intéresser"><div class="fs-tete"><div><h3>Ces soirées peuvent t’intéresser</h3><p>${(() => { const st = ((state.profil && state.profil.styles) || []).filter(Boolean); return st.length ? 'Selon tes styles : ' + esc(st.slice(0, 3).join(', ')) + (st.length > 3 ? '…' : '') + ' · 100 km' : 'Autour de toi · 100 km · choisis tes styles dans ton profil'; })()}</p></div><button type="button" class="fs-tout" data-ag-type="tout">Voir tout<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div><div class="fs-rang">${avecFlyer.map(carte).join('')}</div></section>`;
  }
  // Une soirée du carrousel qui a lieu aujourd'hui (ou est en cours) : petit logo « Live » sur le flyer et dans le Check-in
  function pubEnLive(x, now = Date.now()) { const h = horairesCheckin(x); return h.fin > now && (x.date === jourSortie(now) || (h.debut != null && h.debut <= now)); }
  function logoLive() { return '<span class="bz-live" aria-label="Live : à retrouver dans le Check-in"><i></i>LIVE</span>'; }
  // Une carte flyer du fil de l'accueil, réutilisée partout où l'on fait défiler des soirées (Agenda, pages lieu et DJ) — 03/12/2026
  function carreInsta(x) { if (!x.l) x = { ...x, l: SUD.lieux[x.lieu] || {} }; const cle = enregistrerFicheAgenda(x), img = radarUrl(x.flyerUrl) || afficheSoiree(x), dt = new Date(x.date + 'T12:00:00');
      return `<button type="button" class="pc-carre" data-ag-fiche="${esc(cle)}" aria-label="Voir la soirée ${esc(x.nom)}"><img data-photo-accueil="${esc(img)}" data-fallback="${afficheSoiree(x)}" alt="" onerror="this.onerror=null;this.src=this.dataset.fallback"><span class="pc-carre-date">${dt.getDate()}/${String(dt.getMonth() + 1).padStart(2, '0')}</span></button>`; }
    function carteFil(x) { if (x.km == null && x.l && x.l.lat != null) x = { ...x, km: distKm(centreGeographique(), [+x.l.lat, +x.l.lng]) }; if (!x.l) x = { ...x, l: SUD.lieux[x.lieu] || {} }; const cle = enregistrerFicheAgenda(x); const dt = new Date(x.date + 'T12:00:00'), img = radarUrl(x.flyerUrl) || afficheSoiree(x);
      const garde = mesSoirees().includes(x.id);
      const jourLong = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'][dt.getDay()] + ' ' + dt.getDate() + ' ' + dt.toLocaleDateString('fr-FR', { month: 'long' });
      const club = x.l.nom || x.l.ville || 'Le lieu', djs = String(x.djs || '').split(/\s*[,&+\/]\s*|\s+b2b\s+/i).map((d) => d.replace(/\(.*?\)/g, '').trim()).filter((d) => d && d.length < 40);
      const dj = djs[0] || '';
      // Fil façon réseau social (02/12/2026) : rond du club (lien vers sa page) + son nom, rond du DJ (lien vers sa fiche),
      // l'affiche, puis le titre, les DJ, la date et les actions
      return `<article class="dc-slide lg-flyer fp-carte">
        <div class="fp-tete">${x.l.sansFiche ? `<span class="fp-rond fp-club">${monogramme(club)}</span><span class="fp-nom">${esc(club)}</span>` : `<a href="#" class="fp-rond fp-club" data-page-club="${esc(cleClub(x.l))}" aria-label="Page du lieu ${esc(club)}">${monogramme(club)}</a><a href="#" class="fp-nom" data-page-club="${esc(cleClub(x.l))}">${esc(club)}</a>`}
          ${dj ? pastilleBangsDj(dj) + `<a href="#" class="fp-rond fp-dj" data-fil-dj="${esc(dj)}" aria-label="Fiche du DJ ${esc(dj)}">${avatarDj(dj)}<i>DJ</i></a>` : ''}</div>
        <span class="dc-media" data-ag-fiche="${esc(cle)}" role="button" tabindex="0" aria-label="Voir la soirée ${esc(x.nom)}">${x.encart ? '<em class="dc-une">À la une</em>' : ''}${pubEnLive(x) ? logoLive() : ''}<img data-photo-accueil="${esc(img)}" data-fallback="${afficheSoiree(x)}" onerror="this.onerror=null;this.removeAttribute('src');this.alt='Affiche officielle momentanément indisponible'" alt="${esc('Affiche — ' + x.nom)}" loading="${x.featuredOfficialFlyer ? 'eager' : 'lazy'}" decoding="async" referrerpolicy="no-referrer"></span>
        <div class="fp-corps"><b class="fp-titre" data-ag-fiche="${esc(cle)}">${esc(x.nom)}</b>
          <p class="fp-texte" data-fp-plus="1">${esc(descFil(x, djs))}<button type="button" class="fp-voirplus" data-fp-voirplus="1">Voir plus</button></p>
          <div class="fp-ligne"><span class="fp-date">${esc(dateFil(x))} · <span class="lg-et-dist">${x.km < 1 ? '< 1 km' : Math.round(x.km) + ' km'}</span></span>${prixFil(x) ? `<b class="fp-prix">${esc(prixFil(x))}</b>` : ''}</div>
          <div class="fp-actions">${pastilleInterets(x.id)}
            <span class="fp-esp"></span><button type="button" class="fp-ico fp-garde${garde ? ' on' : ''}" data-garder="${esc(x.id)}" aria-pressed="${garde}" aria-label="${garde ? 'Retirer de mes soirées' : 'Garder dans mes soirées'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h12v17l-6-4.2-6 4.2z"/></svg><span class="fp-garde-txt">${garde ? 'Intéressé' : 'Ça m\'intéresse'}</span></button><a href="#" class="fp-ico fp-partage" data-fil-partage="${esc(cle)}" data-titre="${esc(x.nom)}" aria-label="Partager la soirée"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l7 7-7 7M21 12H9a6 6 0 0 0-6 6"/></svg></a></div></div></article>`; }
  function carrouselAccueil() {
    // 11/12/2026 : le fil ne montre que les styles choisis dans la fiche profil (aucun style choisi = tout)
    const pref = ((state.profil && state.profil.styles) || []).map((g) => sansAccent(String(g).toLowerCase())).filter(Boolean);
    const soirees = (state.maPos ? soireesFluxLocal([state.maPos.lat, state.maPos.lng]) : []).filter((x) => !pref.length || correspondStyles(x, pref));
    const groupes = joursCheckin().map((date, i) => {
      const cartes = soirees.filter(x => x.date === date).map(x => carteFil({ ...x, encart: false }));
      const titres = ['Aujourd’hui', 'Demain', 'Après-demain'];
      return cartes.length ? '<h3>' + titres[i] + '</h3>' + cartes.join('') : '';
    }).join('');
    const vide = state.maPos ? (pref.length ? 'Aucune soirée dans tes styles à ' + rayonFlux() + ' km sur les trois jours.' : 'Aucune soirée dans ce rayon sur les trois jours.') : 'Autorise ta position pour voir les soirées près de toi.';
    const slides = (groupes || '<p class="aide">' + vide + '</p>') + blocMesSoirees() + blocAgendaFil();
    return `<div class="dc-tete"><h2>Les soirées près de toi</h2></div>
      ${slides ? `<div class="dc-cadre dc-flux"><div class="dc-rail" id="dc-rail">${slides}</div><span class="dc-flux-indice" aria-hidden="true">Glisse vers le haut</span></div>` : '<p class="aide">Pas encore de soirée annoncée près de toi.</p>'}`;
  }
  // 07/12/2026 : quand l'accueil se rafraîchit (toutes les 30 s), les rangées qu'on fait défiler (Mes DJ, DJ qui montent, Top 100…)
  // gardent leur position au lieu de revenir au début
  function poserHtmlGardantDefilement(el, html) {
    if (!el) return;
    const cle = (x) => { const c = (x.className && typeof x.className === 'string' ? x.className : '').trim().split(/\s+/).slice(0, 2).join('.'); const sec = x.closest('section'); return x.tagName + '.' + c + '|' + (sec ? (sec.className || '').split(' ').slice(0, 3).join('.') : ''); };
    const pos = {}, dep = {};
    el.querySelectorAll('*').forEach((x) => { const k = cle(x); if (x.scrollLeft > 0) (pos[k] = pos[k] || [])[[...el.querySelectorAll('*')].filter((y) => cle(y) === k).indexOf(x)] = x.scrollLeft; if (x.dataset && x.dataset.deplie) (dep[k] = dep[k] || []).push([...el.querySelectorAll('*')].filter((y) => cle(y) === k).indexOf(x)); });
    el.innerHTML = html;
    if (!Object.keys(pos).length && !Object.keys(dep).length) return;
    const groupes = {}; el.querySelectorAll('*').forEach((x) => { const k = cle(x); if (pos[k] || dep[k]) (groupes[k] = groupes[k] || []).push(x); });
    // les rangées dépliées (« Voir tout ») restent dépliées
    Object.entries(dep).forEach(([k, l]) => l.forEach((i) => { const x = groupes[k] && groupes[k][i]; if (x) x.dataset.deplie = '1'; }));
    // la position est remise après le découpage des rangées (tuile « + »)
    requestAnimationFrame(() => Object.entries(pos).forEach(([k, l]) => l.forEach((v, i) => { const x = groupes[k] && groupes[k][i]; if (x && v) x.scrollLeft = v; })));
  }
  // 07/12/2026 : Retour = on revient exactement là d'où on vient (même position dans la page)
  const memoDefil = {};
  const ecranDe = (tab) => document.querySelector('#screen-' + tab);
  const dansSousPage = () => !!(state.pageMontent || state.pageTendance || state.pageChercheDj || state.pageClub);
  window.addEventListener('click', () => {
    state.avantClic = { vueAcc: state.vueAcc, sousPage: dansSousPage(), tab: state.tab };
    if (state.tab === 'live' && (dansSousPage() || state.vueAcc !== 'accueil')) return;
    const sc = ecranDe(state.tab), soiree = document.querySelector('#screen-soiree');
    if (soiree && !soiree.hidden) return;
    memoDefil[state.tab] = { win: window.scrollY, sc: sc ? sc.scrollTop : 0 };
  }, true);
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-dest-retour]')) return; state.vueAcc = 'accueil'; store.set('vueAcc', 'accueil'); setTab('live'); revenirOuJetais('live'); });
  function revenirOuJetais(tab) {
    const m = memoDefil[tab || state.tab]; if (!m) return;
    const go = () => { const sc = ecranDe(tab || state.tab); window.scrollTo(0, m.win); if (sc) sc.scrollTop = m.sc; };
    requestAnimationFrame(() => { go(); requestAnimationFrame(go); setTimeout(go, 120); });
  }
  // ---- Actualités DJ du monde entier (18/12/2026) : actu-dj.js est refait chaque matin par scripts/actu-dj.mjs.
  // On ne montre que le titre, la source et la date ; l'article se lit chez le média. Une actu qui cite un DJ
  // ouvre sa fiche (l'actu y est reprise avec le lien de l'article, et ses soirées juste en dessous).
  const ACTU = () => ((window.BANZIC_ACTU || {}).items || []).filter((x) => x && x.t && /^https:\/\//.test(x.u || ''));
  function ilYA(iso) {
    const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 6e4));
    if (m < 60) return m <= 1 ? 'à l’instant' : 'il y a ' + m + ' min';
    const h = Math.round(m / 60); if (h < 24) return 'il y a ' + h + ' h';
    const j = Math.round(h / 24); return j === 1 ? 'hier' : 'il y a ' + j + ' jours';
  }
  const actusDuDj = (nom) => { const k = sansAccent(nom); return ACTU().filter((x) => (x.djs || []).some((d) => sansAccent(d) === k)); };
  function ligneActu(x, dansFiche) {
    const dj = !dansFiche && (x.djs || [])[0];
    const vign = dj ? `<span class="ax-vign">${avatarDj(dj, 'ax-tete')}</span>` : `<span class="ax-vign ax-src" aria-hidden="true">${esc(String(x.s || '?').replace(/^Banzic · /, '').slice(0, 2).toUpperCase())}</span>`;
    const corps = `${dansFiche ? '' : vign}<span class="ax-txt"><b lang="${esc(x.l || 'en')}">${esc(x.t)}</b>${x.r ? `<span class="ax-res">${esc(x.r)}</span>` : ''}<small>${esc(x.s || '')} · ${esc(ilYA(x.d))}${dj ? ' · ' + esc(dj) : ''}</small></span>`;
    // Avec un DJ : la fiche du DJ ; sans DJ (ou déjà sur sa fiche) : l'article chez le média
    return dj ? `<button type="button" class="ax-ligne" data-dj-pro="${esc(dj)}" aria-label="${esc(x.t)} : fiche de ${esc(dj)}">${corps}<svg class="ax-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`
      : `<a class="ax-ligne" href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">${corps}<svg class="ax-chev ax-ext" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></a>`;
  }
  function blocActuDj() {
    const L = ACTU(); if (!L.length) return '';
    // les actus qui citent un DJ d'abord parmi les plus récentes, pour mener aux fiches
    const recentes = L.slice(0, 12), une = recentes.filter((x) => (x.djs || []).length).concat(recentes.filter((x) => !(x.djs || []).length));
    const tete = une.slice(0, 4), suite = L.filter((x) => !tete.includes(x)).slice(0, 16);
    return `<section class="acc-rub lg-rub ax-rub" aria-labelledby="ax-titre"><div class="acc-tete"><h2 id="ax-titre">L’actu des DJ</h2><small>Le monde des DJ, chaque jour</small></div>
      <div class="ax-liste">${tete.map((x) => ligneActu(x)).join('')}</div>
      ${suite.length ? `<details class="ax-plus"><summary>Toute l’actu <span>${suite.length}</span></summary><div class="ax-liste">${suite.map((x) => ligneActu(x)).join('')}</div></details>` : ''}</section>`;
  }
  function blocActuFicheDj(nom) {
    const L = actusDuDj(nom).slice(0, 6); if (!L.length) return '';
    return `<section class="pc-actu ax-rub" aria-label="L’actu de ${esc(nom)}"><h3>L’actu de ${esc(nom)}</h3><div class="ax-liste">${L.map((x) => ligneActu(x, true)).join('')}</div></section>`;
  }
  function renderAccueil() {
    if (state.pageMontent) { renderPageMontent(); return; }
    if (state.pageTendance) { renderPageTendance(); return; }
    if (state.pageChercheDj) { renderPageChercheDj(); return; }
    if (state.pageClub) { renderPageClub(); return; }
    const t = state.t;
    let h = '<div class="acc-photo"><img src="img/accueil-banzic.webp" width="1086" height="1448" alt="BANZIC · DJ au coucher du soleil" fetchpriority="high"><div class="acc-slogans" aria-live="polite"><span class="as-txt">' + esc(SLOGANS[sloganI % SLOGANS.length]) + '</span></div></div>';
    h += `<section class="acc-rub dc-rub">${carrouselAccueil()}</section>`;
    h += blocActuDj();
    compterAccueil();
    const rayonAg = RAYONS[state.rayonIdx];
    // Agenda autour de moi : la bannière « L'agenda » (visuel fourni par Antonio, textes dans la police de l'appli).
    // Un appui ouvre l'Agenda, où l'on choisit Club, Festival, Concert…
    // Accueil allégé (test) : l'Agenda devient une ligne avec une petite vignette
    // 03/12/2026 : l'Agenda est remonté dans le fil, juste après les 2 premières affiches (voir blocAgendaFil)
    // 2. Les saisons
    const ordreSaisons = ['miami', 'dubai', 'phuket', 'tulum', 'ibiza', 'mykonos', 'santa-catarina'];
    // Saisons en grandes cartes verticales (photo pleine, étiquette « En saison » ou compte à rebours, nom et dates en bas) — 01/12/2026
    const cartesSaisons = DESTS.filter((d) => !d.local).sort((a, b) => ordreSaisons.indexOf(a.id) - ordreSaisons.indexOf(b.id)).map((d) => {
      const n = d.mois[MOIS_NOW], fond = FOND_DEST[d.id] || (d.id + '-carte.webp');
      const etiq = OPENINGS[d.id] ? `<em class="lg-sais-etiq" data-compteur="${d.id}">${texteOpening(d.id)}</em>` : `<em class="lg-sais-etiq${n < 0 ? ' hors' : ''}">${n < 0 ? 'Hors saison' : 'En saison'}</em>`;
      return `<button type="button" class="lg-saison" data-dest-puce="${d.id}" aria-label="${esc(d.nom)} : ${esc(d.saison)}"><img src="${esc(fond)}" alt="" loading="lazy" decoding="async">${etiq}<span class="lg-sais-txt"><b>${esc(d.nom)}</b><small>${esc(String(d.saison).split(',')[0])}</small></span></button>`; }).join('');
    h += `<section class="acc-rub lg-saisons"><div class="acc-tete lg-sais-tete"><h2>Les saisons</h2><small>En saison d’abord</small></div><div class="lg-sais-rang">${cartesSaisons}</div></section>`;
    // 3. DJ live dans le monde
    const lives = streamsActifs(), genres = [...new Set(lives.map(genreDe))];
    if (state.genreLive && !genres.includes(state.genreLive)) state.genreLive = null;
    const puces = `<div class="genre-puces">${['', ...genres].map((g) => `<button class="genre-puce${(state.genreLive || '') === g ? ' on' : ''}" data-genre-live="${esc(g)}" style="--gc:${g ? coulGenre(g) : '#C9CFDD'}">${g ? esc(g) : 'Tous'}</button>`).join('')}</div>`;
    // Bannière « Les DJ en live » (visuel fourni par Antonio, textes dans la police de l'appli) : un appui ouvre tous les lives disponibles
    // Accueil allégé (test) : DJ en live, DJ qui montent et Tendance regroupés en une liste de 3 lignes « Côté DJ »
    const nLive = nbVraisLives();
    const ligneLive = `<button class="lg-ligne" data-live-tous="1" aria-label="Les DJ en live : écouter un live"><img class="lg-vign" data-photo-accueil="dj-live.webp" alt="" loading="lazy" decoding="async"><span class="lg-txt"><b>Les DJ en live</b><small>Écoute les DJ en direct</small></span><span class="lg-meta${nLive ? ' on' : ''}">${nLive ? '<i></i>' : ''}${nLive} en live</span></button>`;
    // La rubrique « DJ live dans le monde » (titre, styles, lecteurs) est retirée de l'accueil : la bannière ci-dessus ouvre tous les lives
    // 4. Classement DJ Mag Top 100 2026, du 1er au 100e (à la place des clubs d'Ibiza)
    const TOP = window.DJMAG2026; let secTop = '';
    if (TOP) {
      const MOUV = { '+': ['monte', '▲'], '-': ['descend', '▼'], '=': ['stable', '='], N: ['nouveau', 'Nouveau'], R: ['retour', 'Retour'] };
      const top = TOP.djs.map(([nom, mv], i) => `<button class="top-carte${i < 3 ? ' podium p' + (i + 1) : ''}" data-dj-pro="${esc(nom)}" style="--g:${accGrad(nom)}">
        <span class="top-vinyle"><span class="top-tete">${avatarDj(nom, 'top-photo').replace(' src=', ' data-photo-accueil=')}</span><span class="top-rang">${i + 1}</span></span>
        <b class="top-nom">${esc(nom)}</b><small class="top-mv ${MOUV[mv][0]}">${MOUV[mv][1]}</small></button>`);
      h += '@@TOP100@@'; secTop = `<section class="acc-rub"><div class="acc-tete"><div><h2>DJ Bangers · Top 100 2026</h2></div></div><div class="acc-rang top-rangee">${top.join('')}</div></section>`;
    }
    // 5. La tendance du moment : les sets les mieux notés par les Bangers en ce moment et ce soir, puis les lives les plus écoutés
    const tAvis = (p) => { const r = { top: 0, bien: 0, bof: 0, ...(p.avis || {}) }; return { top: r.top, total: r.top + r.bien + r.bof }; };
    const chauds = passages.filter((p) => !p.inconnu && p.f > t && tAvis(p).total > 0).sort((x, y) => tAvis(y).top - tAvis(x).top || x.d - y.d).slice(0, 8);
    const tend = chauds.map((p) => { const l = lieux[p.lieu], a = tAvis(p), pl = photoLibre(decouperDjs(p.dj)[0] || p.dj), enCours = t >= p.d;
      return vCarte({ attr: `data-lieu="${p.lieu}"`, c: enCours ? '#FF3D5A' : '#FF8A3D', img: pl ? pl.f : imgLieu(l), badge: enCours ? '<i></i>Live' : 'À ' + p.debut,
        type: esc(l.nom), nom: esc(p.dj), lieu: esc(p.salle || ''), bas: [`${a.top} Banger${a.top > 1 ? 's' : ''} disent Top`, `${Math.round(a.top / a.total * 100)} % de Top`] }); })
      .concat(streamsActifs().slice(0, 3).map((d) => vCarte({ attr: `data-dj-pro="${esc(d.nom)}"`, c: coulGenre(genreDe(d)), img: d.photo || '', badge: '<i></i>Live en ligne', type: esc(genreDe(d)), nom: esc(d.nom), lieu: esc(d.ville || ''), bas: [(d.stream.vues || 0).toLocaleString('fr-FR') + ' à l\'écoute'] })));
    // Bannière « La tendance du moment » (visuel fourni par Antonio, textes dans la police de l'appli) : ouvre la page des tendances
    const ligneTend = `<button class="lg-ligne" data-page-tendance="1" aria-label="La tendance du moment : explorer les tendances"><img class="lg-vign" data-photo-accueil="tendance-poster.webp" alt="" loading="lazy" decoding="async"><span class="lg-txt"><b>La tendance du moment</b><small>Les coups de cœur des Bangers</small></span>${tend.length ? `<span class="lg-meta">${tend.length}</span>` : ''}<svg class="lg-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`;
    // 6. Les DJ qui montent : plus fortes progressions du Top 100 2026, puis les nouvelles entrées
    const MONTEES = [['John Summit', 22], ['Mau P', 22], ['CHRIS STASSY', 22], ['GORDO', 18], ['Fred again..', 17], ['The Martinez Brothers', 15], ['Korolova', 14], ['Solomun', 14], ['Miss Monique', 14], ['B Jones', 14], ['Michael Bibi', 11], ['Indira Paganotto', 10], ['Mochakk', 10], ['Anyma', 7]];
    window.__MONTEES = MONTEES;
    // Bannière « Les DJ qui montent » (visuel fourni par Antonio, textes dans la police de l'appli) : un appui ouvre la page de tous les DJ qui montent
    const ligneMonte = `<button class="lg-ligne" data-page-montent="1" aria-label="Les DJ Bangers qui montent : découvre la nouvelle vague"><img class="lg-vign lg-vign-montent" data-photo-accueil="montent-banniere-poster.jpg" alt="" loading="lazy" decoding="async"><span class="lg-txt"><b>Les DJ Bangers qui montent</b><small>Découvre la nouvelle vague</small></span><svg class="lg-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`;
    // 02/12/2026 : « Les DJ en live » et « Les DJ qui montent » deviennent des rangées de photos, même gabarit que « Mes DJ »
    const teteRang = (titre, sousTitre, attr) => `<div class="fs-tete"><div><h3>${titre}</h3><p>${sousTitre}</p></div><button type="button" class="fs-tout" ${attr}>Voir tout<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div>`;
    const livesRang = streamsActifs().slice(0, 12);
    const carteLive = (d) => `<button type="button" class="fs-carte fs-dj fs-live" data-live-tous="1" aria-label="Écouter ${esc(d.nom)} en live"><span class="fs-img">${avatarDj(d.nom, 'fs-tete')}${logoLive()}</span><b>${esc(d.nom)}</b><em>En live</em></button>`;
    const carteLiveVide = `<button type="button" class="fs-carte fs-dj" data-live-tous="1" aria-label="Les DJ en live"><span class="fs-img"><img class="fs-tete" src="djlive-poster.webp" alt=""></span><b>Aucun live</b><em>Bientôt</em></button>`;
    // 02/12/2026 : « Les DJ en live » = grande bannière (affiche Banzic DJ Live) avec le compteur, puis les DJ en direct s'il y en a
    const banLive = `<button type="button" class="cd-ban-live" data-live-tous="1" aria-label="Les DJ en live : ${nLive} en live"><img src="djlive-poster-grand.webp" alt="" loading="lazy" decoding="async"><img class="cd-ban-logo" src="logo-banzic-blanc.png" alt="Banzic"><span class="cd-ban-compte${nLive ? ' on' : ''}"><i></i>${nLive} en live</span></button>`;
    const blocLive = `<section class="fs-banniere md-rangee cd-live" aria-label="Les DJ en live"><div class="fs-tete cd-ban-tete"><div><h3>Les DJ en live</h3><p>Écoute les DJ en direct</p></div></div>${banLive}${livesRang.length ? `<div class="fs-rang">${livesRang.map(carteLive).join('')}</div>` : ''}</section>`;
    const rangTop = (n) => TOP ? TOP.djs.findIndex((x) => x[0] === n) + 1 : 0;
    const carteMonte = ([n, k]) => `<button type="button" class="fs-carte fs-dj" data-dj-pro="${esc(n)}" aria-label="Fiche du DJ ${esc(n)}"><span class="fs-img">${avatarDj(n, 'fs-tete')}</span><b>${esc(n)}</b><em>+${k} · ${rangTop(n)}e</em></button>`;
    const blocMonte = `<section class="fs-banniere md-rangee" aria-label="Les DJ Bangers qui montent">${teteRang('Les DJ Bangers qui montent', 'Découvre la nouvelle vague', 'data-page-montent="1"')}${(() => { const L = djsBangers().slice(0, 12); return L.length ? `<div class="fs-rang">${L.map((d) => `<button type="button" class="fs-carte fs-dj" data-dj-pro="${esc(d.nom)}" aria-label="Fiche du DJ ${esc(d.nom)}"><span class="fs-img">${avatarDj(d.nom, 'fs-tete')}</span><b>${esc(d.nom)}</b><em>${fmtLikes(nbLikes(d.nom))} bangs</em></button>`).join('')}</div>` : '<p class="conseil mt-vide">Les premiers DJ Bangers arrivent : inscris-toi comme DJ et fais-toi banguer par les Bangers.</p>'; })()}</section>`;
    const secMonte = `<section class="acc-rub lg-rub"><div class="acc-tete"><div><h2>Côté DJ</h2></div></div><div class="md-rangees cd-rangees">${blocLive}${blocMonte}</div><div class="cd-tend"><div class="fs-tete cd-ban-tete"><div><h3>La tendance du moment</h3><p>Les coups de cœur des Bangers</p></div></div><button type="button" class="cd-ban-live cd-ban-tend" data-page-tendance="1" aria-label="La tendance du moment : explorer les tendances"><img src="tendance-poster-grand.webp" alt="" loading="lazy" decoding="async"></button></div></section>`;
    // « Les DJ qui montent » prend la place du Top 100, qui descend en dernier
    // « Tu cherches un DJ ? » juste après le Top 100 : la liste des DJ qui ont rempli leur fiche (club, mariage, cours…)
    const secCherche = `<section class="acc-rub lg-rub"><div class="fs-tete cd-ban-tete"><div><h3>Tu cherches un DJ ?</h3><p>Club, mariage, soirée privée, cours…</p></div></div><button type="button" class="cd-ban-live cd-ban-cherche" data-page-cherche-dj="1" aria-label="Tu cherches un DJ ? Club, mariage, cours"><img src="cherche-dj-banzic.webp" alt="" loading="lazy" decoding="async"></button></section>`;
    // 18/12/2026 : l'actu des DJ est remontée en haut de l'accueil (voir blocActuDj), juste sous « Les soirées près de toi »
    const secBoutique = `<section class="acc-rub lg-rub" aria-label="Boutique BANZIC"><div class="fs-tete cd-ban-tete"><div><h3>Boutique BANZIC</h3><p>La boutique officielle</p></div></div><div class="cd-ban-live cd-ban-boutique"><img src="boutique-banzic.webp" alt="" loading="lazy" decoding="async"></div></section>`;
    // 07/12/2026 : plus de rangée « Top 100 2026 » sur l'accueil (que des stars : elles se revendiquent comme tout le monde)
    h = (h.includes('@@TOP100@@') ? h.replace('@@TOP100@@', secMonte + secCherche) : h + secMonte + secCherche) + secBoutique; // 03/12/2026 : « Tu cherches un DJ ? » au-dessus du Top 100
    mediasAccueil.disconnect();
    poserHtmlGardantDefilement($('#accueil'), h);
    // « Mes DJ » vit maintenant dans la rubrique « Côté DJ » (02/12/2026) ; sous la photo, c'est la première affiche du fil
    { const cote = [...$('#accueil').querySelectorAll('.acc-rub')].find((r) => { const t = r.querySelector('h2'); return t && t.textContent.trim() === 'Côté DJ'; });
      const tmp = document.createElement('div'); tmp.innerHTML = bandeauMesDj(); const md = tmp.firstElementChild;
      if (cote && md) { const tete = cote.querySelector('.acc-tete'); if (tete) tete.after(md); else cote.prepend(md); } else if (md) $('#accueil').prepend(md); }
    $('#accueil').querySelectorAll('.cd-rangees').forEach((n) => remplirAvatars(n));
    limiterRangees($('#accueil'));
    iconesTitres($('#accueil'));
    verifVoirPlus();
    document.querySelectorAll('#accueil .dc-rub, #accueil [data-photo-accueil], #accueil [data-fond-dest], #accueil .top-tete')
      .forEach(node => mediasAccueil.observe(node));
    if (window.BANZIC_HOME_FLIP) window.BANZIC_HOME_FLIP.sync($('#accueil'));
    if (window.BANZIC_FLYER_LAYOUT) window.BANZIC_FLYER_LAYOUT.sync($('#accueil'));

  }
  // ---- Page « La tendance du moment » : ce que les Bangers adorent, et pourquoi
  state.tdOnglet = 'sets';
  function renderPageTendance() {
    const t = state.t, tAvis = (p) => { const r = { top: 0, bien: 0, bof: 0, ...(p.avis || {}) }; return { ...r, total: r.top + r.bien + r.bof }; };
    const ong = state.tdOnglet;
    const sets = passages.filter((p) => !p.inconnu && p.f > t && tAvis(p).total > 0).sort((x, y) => tAvis(y).top - tAvis(x).top || x.d - y.d);
    const lives = streamsActifs();
    const bangues = DJS_DEMO.concat(MON_DJ ? [MON_DJ] : []).map((d) => d.nom).concat((window.DJMAG2026 ? DJMAG2026.djs.slice(0, 20).map((x) => x[0]) : []))
      .filter((n, i, arr) => arr.indexOf(n) === i).sort((x, y) => nbLikes(y) - nbLikes(x)).slice(0, 20);
    const dur = (m) => m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? String(m % 60).padStart(2, '0') : '') : m + ' min';
    let liste = '', aide = '';
    if (ong === 'sets') {
      aide = 'Les sets en cours ou de ce soir que les Bangers notent le mieux. Le classement suit le nombre de « Top » donnés sur place.';
      liste = sets.map((p, i) => { const l = lieux[p.lieu], a = tAvis(p), pct = Math.round(a.top / a.total * 100), enC = t >= p.d;
        return `<button class="mt-ligne td-ligne" data-lieu="${p.lieu}"><span class="mt-num">${i + 1}</span><span class="mt-av">${avatarDj(decouperDjs(p.dj)[0] || p.dj)}</span>
          <span class="mt-txt"><b>${esc(p.dj)}</b><small>${esc(l.nom)}${p.salle ? ' · ' + esc(p.salle) : ''} · ${enC ? 'encore ' + dur(p.f - t) : 'à ' + p.debut}</small>
          <span class="td-jauge"><i style="width:${pct}%"></i></span><small class="td-pourquoi">${a.top} Banger${a.top > 1 ? 's' : ''} disent Top · ${pct} % de Top sur ${a.total} avis</small></span>
          <span class="mt-badge ${enC ? 'live' : 'monte'}">${enC ? 'LIVE' : p.debut}</span></button>`; }).join('');
    } else if (ong === 'lives') {
      aide = 'Les DJ qui diffusent leur set en direct en ce moment, rangés par nombre de Bangers à l\'écoute.';
      liste = lives.map((d, i) => `<button class="mt-ligne td-ligne" data-dj-pro="${esc(d.nom)}"><span class="mt-num">${i + 1}</span><span class="mt-av">${avatarDj(d.nom)}</span>
          <span class="mt-txt"><b>${esc(d.nom)}</b><small>${esc(d.ville || '')} · ${esc(genreDe(d))} · depuis ${hm(d.stream.depuis)}</small><small class="td-pourquoi">${d.stream.vues || 0} Bangers à l'écoute · ${esc(d.stream.titre || '')}</small></span>
          <span class="mt-badge live">LIVE</span></button>`).join('');
    } else {
      aide = 'Les DJ les plus bangués avec le casque sur leur fiche : la note des Bangers sur la qualité de leurs sets.';
      liste = bangues.map((n, i) => { const pro = djProParNom(n), r = window.DJMAG2026 ? DJMAG2026.djs.findIndex((x) => x[0] === n) + 1 : 0;
        return `<button class="mt-ligne td-ligne" data-dj-pro="${esc(n)}"><span class="mt-num">${i + 1}</span><span class="mt-av">${avatarDj(n)}</span>
          <span class="mt-txt"><b>${esc(n)}</b><small>${r ? r + (r === 1 ? 'er' : 'e') + ' au Top 100' : pro ? 'DJ Pro · ' + esc(pro.ville || '') : ''}${PAYS_DJ[n] ? ' · ' + esc(PAYS_DJ[n]) : ''}</small><small class="td-pourquoi">${fmtLikes(nbLikes(n))} Bangers banguent ses sets</small></span>
          <span class="mt-badge note"><img src="banger-casque.png" alt="">${fmtLikes(nbLikes(n))}</span></button>`; }).join('');
    }
    poserHtmlGardantDefilement($('#accueil'), `<div class="mt-page"><button class="mt-retour" data-page-retour="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Accueil</button>
      <div class="ag-banniere td-banniere mt-tete"><img src="tendance-banniere.jpg?v=1" alt=""><span class="ag-txt"><small class="ag-kick">Ce soir</small><b class="ag-titre">La tendance<br><span class="banner-live-accent">du moment</span></b><span class="ag-sous">Les coups de cœur des Bangers</span></span></div>
      <div class="segs mt-segs">${[['sets', `Sets du moment`], ['lives', `Lives en ligne`], ['bangues', 'Les plus bangués']].map(([k, tt]) => `<button class="seg${k === ong ? ' on' : ''}" data-td-onglet="${k}">${tt}</button>`).join('')}</div>
      <p class="mt-aide">${aide}</p>
      <div class="mt-liste">${liste || '<div class="empty">Rien pour l\'instant, reviens ce soir.</div>'}</div></div>`);
    remplirAvatars($('#accueil'));
    window.scrollTo(0, 0); const sc = document.querySelector('#screen-live'); if (sc) sc.scrollTop = 0;
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-page-tendance]')) { state.pageTendance = true; renderPageTendance(); return; }
    if (e.target.closest('[data-page-retour]')) { state.pageTendance = false; renderAccueil(); revenirOuJetais('live'); return; }
    const o = e.target.closest('[data-td-onglet]'); if (o) { state.tdOnglet = o.dataset.tdOnglet; renderPageTendance(); }
  });
  // ---- Page « Les DJ qui montent » : les progressions, les nouveaux, les mieux notés par les Bangers, avec leur pays
  const PAYS_DJ = {"David Guetta": "France", "Martin Garrix": "Pays-Bas", "Anyma": "Italie", "Alok": "Brésil", "Dimitri Vegas & Like Mike": "Belgique", "Charlotte de Witte": "Belgique", "Armin van Buuren": "Pays-Bas", "Timmy Trumpet": "Australie", "FISHER": "Australie", "Vintage Culture": "Brésil", "Calvin Harris": "Royaume-Uni", "Don Diablo": "Pays-Bas", "Peggy Gou": "Corée du Sud", "Black Coffee": "Afrique du Sud", "Afrojack": "Pays-Bas", "Fred again..": "Royaume-Uni", "Lost Frequencies": "Belgique", "Steve Aoki": "États-Unis", "KSHMR": "États-Unis", "W&W": "Pays-Bas", "Reinier Zonneveld": "Pays-Bas", "Tiësto": "Pays-Bas", "Carl Cox": "Royaume-Uni", "John Summit": "États-Unis", "Skrillex": "États-Unis", "Indira Paganotto": "Espagne", "Nicky Romero": "Pays-Bas", "The Martinez Brothers": "États-Unis", "Hardwell": "Pays-Bas", "Illenium": "États-Unis", "Keinemusik": "Allemagne", "Alan Walker": "Norvège", "Jamie Jones": "Royaume-Uni", "Swedish House Mafia": "Suède", "Paul van Dyk": "Allemagne", "Korolova": "Ukraine", "Michael Bibi": "Royaume-Uni", "Dom Dolla": "Australie", "Oliver Heldens": "Pays-Bas", "Josh Baker": "Royaume-Uni", "Solomun": "Allemagne", "Mahmut Orhan": "Turquie", "Claptone": "Allemagne", "Joel Corry": "Royaume-Uni", "R3hab": "Pays-Bas", "Mochakk": "Brésil", "Amelie Lens": "Belgique", "HUGEL": "France", "Lilly Palmer": "Allemagne", "GORDO": "États-Unis", "James Hype": "Royaume-Uni", "Maddix": "Pays-Bas", "Marshmello": "États-Unis", "Zedd": "Allemagne", "Mau P": "Pays-Bas", "Alesso": "Suède", "Boris Brejcha": "Allemagne", "Bassjackers": "Pays-Bas", "CHRIS STASSY": "Royaume-Uni", "DJ Snake": "France", "Miss Monique": "Ukraine", "Eric Prydz": "Suède", "ATB": "Allemagne", "Sara Landry": "États-Unis", "Kölsch": "Danemark", "Ben Nicky": "Royaume-Uni", "Sub Zero Project": "Pays-Bas", "Joseph Capriati": "Italie", "ARTBAT": "Ukraine", "Vini Vici": "Israël", "Wade": "Espagne", "Nora En Pure": "Suisse", "Shimza": "Afrique du Sud", "Quintino": "Pays-Bas", "Lucas & Steve": "Pays-Bas", "Giuseppe Ottaviani": "Italie", "Padre Guilherme": "Brésil", "Sonny Fodera": "Australie", "Deborah De Luca": "Italie", "Nico Moreno": "France", "Ferry Corsten": "Pays-Bas", "Cloonee": "Royaume-Uni", "Mosimann": "France", "PAWSA": "Royaume-Uni", "Above & Beyond": "Royaume-Uni", "Marnik": "Inde", "The Chainsmokers": "États-Unis", "Plastik Funk": "Allemagne", "Deadmau5": "Canada", "MATTN": "Belgique", "Nils van Zandt": "Pays-Bas", "Prospa": "Royaume-Uni", "¥ØU$UK€ ¥UK1MAT$U": "Japon", "Cuebrick": "Pays-Bas", "Marlon Hoffstadt": "Allemagne", "Honey Dijon": "États-Unis", "DubVision": "Pays-Bas", "KI/KI": "Pays-Bas"};
  state.mtOnglet = 'montent';
  function renderPageMontent() {
    const TOP = { djs: [] };
    const rang = () => 0, mvDe = () => '';
    const MV = { '+': ['En hausse', 'monte'], '-': ['En baisse', 'descend'], '=': ['Stable', 'stable'], N: ['Nouveau', 'nouveau'], R: ['Retour', 'retour'] };
    const listes = {
      montent: djsBangers().map((d) => ({ n: d.nom, badge: fmtLikes(nbLikes(d.nom)), cls: 'note' })),
      notes: djsBangers().filter((d) => d.avis).sort((a, b) => ((b.avis.top || 0) - (a.avis.top || 0))).map((d) => ({ n: d.nom, badge: (d.avis.top || 0) + ' Top', cls: 'monte' })),
      nouveaux: djsBangers().slice().reverse().map((d) => ({ n: d.nom, badge: 'NEW', cls: 'nouveau' }))
    };
    const ong = state.mtOnglet, L = listes[ong] || [];
    const ligne = (o, i) => { const r = rang(o.n), mv = MV[mvDe(o.n)] || ['', ''], pays = PAYS_DJ[o.n] || '';
      return `<button class="mt-ligne" data-dj-pro="${esc(o.n)}"><span class="mt-num">${i + 1}</span><span class="mt-av">${avatarDj(o.n)}</span>
        <span class="mt-txt"><b>${esc(o.n)}</b><small>${r ? r + (r === 1 ? 'er' : 'e') + ' au Top 100' : ''}${pays ? ' · ' + esc(pays) : ''}${mv[0] && ong !== 'montent' ? ' · ' + mv[0] : ''}</small></span>
        <span class="mt-badge ${o.cls}">${o.cls === 'note' ? `<img src="banger-casque.png" alt="">` : ''}${esc(o.badge)}</span></button>`; };
    poserHtmlGardantDefilement($('#accueil'), `<div class="mt-page"><button class="mt-retour" data-montent-retour="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Accueil</button>
      <div class="ag-banniere mt-banniere mt-tete"><img src="montent-banniere.jpg?v=1" alt=""><span class="ag-txt"><small class="ag-kick">Banzic · 2026</small><b class="ag-titre">Les DJ Bangers<br><span class="banner-live-accent">qui montent</span></b><span class="ag-sous">Découvre la nouvelle vague</span></span></div>
      <div class="segs mt-segs">${[['montent', 'Ceux qui montent'], ['notes', 'Les mieux notés'], ['nouveaux', 'Les nouveaux']].map(([k, t]) => `<button class="seg${k === ong ? ' on' : ''}" data-mt-onglet="${k}">${t}</button>`).join('')}</div>
      <p class="mt-aide">${ong === 'montent' ? 'Les DJ inscrits sur Banzic les plus bangués par les Bangers.' : ong === 'nouveaux' ? 'Les derniers DJ arrivés sur Banzic.' : 'Les DJ les mieux notés « Top » par les Bangers.'}${L.length ? '' : ' Pour l’instant, personne : les premiers DJ Bangers arrivent.'}</p>
      <div class="mt-liste">${L.map(ligne).join('')}</div></div>`);
    remplirAvatars($('#accueil'));
    window.scrollTo(0, 0); const sc = document.querySelector('#screen-live'); if (sc) sc.scrollTop = 0;
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-page-montent]')) { state.pageMontent = true; renderPageMontent(); return; }
    if (e.target.closest('[data-montent-retour]')) { state.pageMontent = false; renderAccueil(); revenirOuJetais('live'); return; }
    const o = e.target.closest('[data-mt-onglet]'); if (o) { state.mtOnglet = o.dataset.mtOnglet; renderPageMontent(); }
  });
  // ---------- Page « Tu cherches un DJ ? » : mêmes Filtres que l'Agenda (Pays, Rayon, puis pastilles)
  const CD_RAYONS = [10, 30, 50, 100, 0]; // 0 = tout le pays
  state.cd = { pays: 'France', rayon: 0, pour: '', propose: '', filtres: false };
  const villeDe = (nom) => (window.VILLES || []).find((v) => sansAccent(v[0]).toLowerCase() === sansAccent(String(nom || '')).toLowerCase().trim());
  function djsChercheDj() {
    const vus = new Set(), tous = [];
    [MON_DJ].concat(DJS_ANNUAIRE).forEach((d) => { if (!d || !d.nom || !rechDj(d).actif) return; const k = sansAccent(d.nom); if (vus.has(k)) return; vus.add(k); tous.push(d); });
    return tous;
  }
  function renderPageChercheDj() {
    const f = state.cd, centre = centreCarrouselAccueil(), tous = djsChercheDj();
    const avecLieu = tous.map((d) => { const v = villeDe(d.ville); return { d, pays: v ? v[1] : '', km: v ? distKm(centre, [v[2], v[3]]) : null }; });
    const paysListe = [...new Set(['France'].concat(avecLieu.map((x) => x.pays).filter(Boolean)))].sort((a, b) => (a === 'France' ? -1 : b === 'France' ? 1 : a.localeCompare(b)));
    const liste = avecLieu.filter((x) => (!f.pays || x.pays === f.pays) && (!f.rayon || (x.km != null && x.km <= f.rayon))
      && (!f.pour || (rechDj(x.d).pour || []).includes(f.pour)) && (!f.propose || (rechDj(x.d).propose || []).includes(f.propose)))
      .sort((a, b) => (a.km == null ? 1e9 : a.km) - (b.km == null ? 1e9 : b.km) || a.d.nom.localeCompare(b.d.nom));
    const nbF = (f.rayon ? 1 : 0) + (f.pour ? 1 : 0) + (f.propose ? 1 : 0) + (f.pays !== 'France' ? 1 : 0);
    const pastilles = (cle, tousTxt, valeurs) => `<div class="cd-pastilles" role="group"><button type="button" data-cd-${cle}="" aria-pressed="${!f[cle]}">${tousTxt}</button>${valeurs.map((v) => `<button type="button" data-cd-${cle}="${esc(v)}" aria-pressed="${f[cle] === v}">${esc(v)}</button>`).join('')}</div>`;
    const panneau = `<div class="cd-panneau"${f.filtres ? '' : ' hidden'}>
      <label class="cd-ligne">Pays <select id="cd-pays"><option value="">Tous les pays</option>${paysListe.map((p) => `<option${p === f.pays ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
      <label class="cd-ligne">Rayon <select id="cd-rayon">${CD_RAYONS.map((k) => `<option value="${k}"${k === f.rayon ? ' selected' : ''}>${k ? k + ' km' : 'Tout le pays'}</option>`).join('')}</select></label>
      <div class="cd-sep"></div>${pastilles('pour', 'Tous les événements', POUR_DJ)}${pastilles('propose', 'Tout ce que propose le DJ', PROPOSE_DJ)}</div>`;
    const ligne = (x) => { const r = rechDj(x.d), tags = (r.pour || []).concat(r.propose || []).slice(0, 4);
      return `<button class="mt-ligne cd-dj" data-dj-pro="${esc(x.d.nom)}"><span class="mt-av">${avatarDj(x.d.nom)}</span><span class="mt-txt"><b>${esc(x.d.nom)}</b><small>${esc([x.d.ville, x.km != null && f.pays ? (x.km < 1 ? 'moins de 1 km' : Math.round(x.km) + ' km') : ''].filter(Boolean).join(' · '))}</small>${tags.length ? `<span class="cd-tags">${tags.map((t) => `<i>${esc(t)}</i>`).join('')}</span>` : ''}</span><svg class="lg-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`; };
    poserHtmlGardantDefilement($('#accueil'), `<div class="mt-page cd-page"><button class="mt-retour" data-cherche-retour="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>Accueil</button>
      <div class="cd-haut"><h2>Tu cherches un DJ ?</h2><button type="button" class="cd-filtres" data-cd-filtres="1" aria-expanded="${!!f.filtres}">Filtres${nbF ? ' · ' + nbF : ''}</button></div>${panneau}
      <div class="mt-liste">${liste.map(ligne).join('') || `<p class="aide cd-vide">${tous.length ? 'Aucun DJ avec ces filtres. Agrandis le rayon ou choisis « Tous les événements ».' : 'Les DJ arrivent : chaque DJ peut s’ajouter à cette liste depuis sa fiche.'}</p>`}</div></div>`);
    remplirAvatars($('#accueil'));
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-page-cherche-dj]')) { state.pageChercheDj = true; renderPageChercheDj(); window.scrollTo(0, 0); const sc = document.querySelector('#screen-live'); if (sc) sc.scrollTop = 0; return; }
    if (e.target.closest('[data-cherche-retour]')) { state.pageChercheDj = false; renderAccueil(); revenirOuJetais('live'); return; }
    if (!state.pageChercheDj) return;
    if (e.target.closest('[data-cd-filtres]')) { state.cd.filtres = !state.cd.filtres; renderPageChercheDj(); return; }
    const p = e.target.closest('[data-cd-pour]'), q = e.target.closest('[data-cd-propose]');
    if (p) { state.cd.pour = p.dataset.cdPour; renderPageChercheDj(); }
    if (q) { state.cd.propose = q.dataset.cdPropose; renderPageChercheDj(); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'cd-pays') { state.cd.pays = e.target.value; if (!state.cd.pays) state.cd.rayon = 0; renderPageChercheDj(); }
    if (e.target.id === 'cd-rayon') { state.cd.rayon = +e.target.value || 0; renderPageChercheDj(); }
  });
  // Bandeau « Mes DJ » en tête de l'accueil (remplace la rangée de filtres)
  // 03/12/2026 : rangées qui glissent limitées à 4 éléments + une tuile « + » qui déplie toute la rangée (moins de chargement au démarrage)
  const MAX_RANG = 4;
  function limiterRangees(racine) {
    if (!racine) return;
    // 07/12/2026 : la rangée des saisons (Ibiza…) montre toutes ses photos, sans tuile « + »
    racine.querySelectorAll('.fs-rang, .top-rangee').forEach((r) => {
      if (r.dataset.deplie || r.querySelector(':scope > .rang-plus')) return;
      const items = [...r.children]; if (items.length <= MAX_RANG + 1) return;
      items.slice(MAX_RANG).forEach((n) => n.classList.add('rang-cache'));
      const b = document.createElement('button'); b.type = 'button'; b.className = 'rang-plus' + (r.classList.contains('top-rangee') ? ' rang-plus-rond' : r.classList.contains('lg-sais-rang') ? ' rang-plus-haut' : '');
      b.setAttribute('aria-label', 'Voir les ' + items.length); b.innerHTML = `<span class="rp-boite"><span>+${items.length - MAX_RANG}</span></span><b>Voir tout</b>`;
      b.addEventListener('click', (e) => { e.stopPropagation(); r.dataset.deplie = '1'; r.querySelectorAll('.rang-cache').forEach((n) => n.classList.remove('rang-cache')); b.remove(); });
      r.appendChild(b);
    });
  }
  // 03/12/2026 : le même petit logo que dans la barre du haut, devant le titre de chaque rubrique
  function iconesTitres(racine) { if (!racine) return; const I = {
        'agenda': '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/><path d="M8 14h2M14 14h2M8 17h2"/>',
        'les saisons': '<path d="M13 21c.2-4 .9-7 2.6-9.6"/><path d="M15.6 11.4c-1.6-2.4-4.6-2.9-7-1.6M15.6 11.4c.6-2.7 3.2-4.1 5.6-3.2M15.6 11.4c-2.8.1-4.9 2.1-5.3 4.8M15.6 11.4c2.6.4 4.4 2.5 4.3 5"/><path d="M9 22h10"/><path d="M2.5 6.2l3.2.4 2.4-2.3c.4-.4 1-.4 1.3 0 .3.3.3.8 0 1.1L7.6 7.5l.6 3-.9.6-1.5-2.4-2.2.5-.4.9-.7-.2.3-1.6-1.3-1.1z"/>',
        'côté dj': '<rect x="2.5" y="4" width="19" height="16" rx="2.5"/><circle cx="10.5" cy="12" r="5"/><circle cx="10.5" cy="12" r="1.2"/><path d="M18.5 6.5v6.5l-3 2.5"/>',
        'les dj en live': '<path d="M4 16v-4a8 8 0 0 1 16 0v4"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><path d="M10.5 12.5v3M13.5 11v6M12 10v8"/>',
        'mes soirées': '<path d="M6 3.5h12v17l-6-4.2-6 4.2z"/>',
        'ces soirées peuvent t’intéresser': '<path d="M12 3l1.9 4.6 4.9.4-3.7 3.2 1.1 4.8L12 13.5 7.8 16l1.1-4.8L5.2 8l4.9-.4z"/><path d="M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7zM5 17l.5 1.2 1.2.5-1.2.5L5 20.4l-.5-1.2-1.2-.5 1.2-.5z"/>',
        'boutique banzic': '<path d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>' };
      racine.querySelectorAll('h2, .fs-tete h3').forEach((t) => { const k = t.textContent.trim().toLowerCase(); if (I[k] && !t.querySelector('.titre-ico')) t.insertAdjacentHTML('afterbegin', `<svg class="titre-ico" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`); });
  }
  // Le fil se recharge tout seul (soirées reçues, rafraîchissements) : on relimite les rangées à chaque changement de l'accueil
  { let t = 0; const acc = document.getElementById('accueil');
    if (acc) new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => { limiterRangees(acc); iconesTitres(acc); }, 60); }).observe(acc, { childList: true, subtree: true }); }
  function bandeauMesDj() {
    const fav = state.favs || [], ce = fav.filter((n) => passages.some((p) => p.dj === n && !p.inconnu && p.f > state.t));
    // Les DJ Pro / Premium suivis qui sont en live (stream ou déclarés) passent devant et tournent comme un vinyle
    const enLiveMd = n => !!liveFavori(n);
    const ordre = fav.slice().sort((x, y) => (enLiveMd(y) ? 1 : 0) - (enLiveMd(x) ? 1 : 0));
    const avs = ordre.filter(enLiveMd).slice(0, 4).map(n => `<span class="md-dj-thumb${enLiveMd(n) ? ' md-live' : ''}" title="${esc(n)}">${avatarDj(n, 'md-av')}<i class="md-live-point"></i></span>`).join('');
    const sous = !fav.length ? 'Touche le ♥ sur la fiche d\'un DJ pour le suivre ici'
      : `${fav.length} DJ suivi${fav.length > 1 ? 's' : ''}${fav.filter(enLiveMd).length ? ` · ${fav.filter(enLiveMd).length} en live` : ''}${ce.length ? ` · ${ce.length} joue${ce.length > 1 ? 'nt' : ''} ce soir` : ''}`;
    const gs = soireesGardees(), n = gs.length;
    const coeur = `<span class="md-coeur" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/></svg></span>`;
    const enCours = gs.filter(x => {
      if (x.demo || !x.date || !x.heure || !x.heureFin) return false;
      const h = horairesCheckin(x);
      return Number.isFinite(h.debut) && Date.now() >= h.debut && Date.now() < h.fin;
    });
    const vinyles = enCours.slice(0, 4).map(x => `<span class="md-soiree-live" title="${esc(x.nom)} · En cours"><span class="md-soiree-disque" aria-hidden="true">${ICO_BANG}</span><i class="md-live-point"></i></span>`).join('');
    // Sous la photo de l'accueil (02/12/2026) : « Mes DJ » (les DJ que je suis, en avant-première) puis « Mes soirées »,
    // dans le même gabarit que « Ces soirées peuvent t'intéresser » : têtes des DJ et flyers qu'on fait glisser
    const auj0 = jourSortie(Date.now());
    const prochaineDe = (nom) => { const k = sansAccent(nom).toLowerCase(); return SUD.soirees.filter((x) => x.date >= auj0 && SUD.lieux[x.lieu] && sansAccent(String(x.djs || '')).toLowerCase().includes(k)).sort((a, b) => a.date.localeCompare(b.date))[0]; };
    const carteDj = (nom) => { const p = prochaineDe(nom), live = enLiveMd(nom), joue = ce.includes(nom);
      const pastille = live ? 'En live' : joue ? 'Joue ce soir' : p ? 'Prochaine date' : 'DJ suivi';
      let info = 'Voir sa fiche'; if (p) { const dt = new Date(p.date + 'T12:00:00'), l = SUD.lieux[p.lieu]; info = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'][dt.getDay()] + ' ' + dt.getDate() + ' · ' + (l.nom || l.ville || ''); }
      return `<button type="button" class="fs-carte fs-dj${live ? ' fs-live' : ''}" data-dj-pro="${esc(nom)}" aria-label="Fiche du DJ ${esc(nom)}"><span class="fs-img">${avatarDj(nom, 'fs-tete')}${live ? logoLive() : ''}</span><b>${esc(nom)}</b><em>${esc(pastille)}</em><small>${esc(info)}</small></button>`; };
    const tete = (titre, sousTitre, panel) => `<div class="fs-tete"><div><h3>${titre}</h3><p>${sousTitre}</p></div><button type="button" class="fs-tout" data-fav-open="${panel}">Voir tout<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div>`;
    const blocDj = `<section class="fs-banniere md-rangee" aria-label="Mes DJ">${tete('Mes DJ', esc(sous), 'dj')}${ordre.length ? `<div class="fs-rang">${ordre.slice(0, 12).map(carteDj).join('')}</div>` : ''}</section>`;
    return `<div class="md-rangees">${blocDj}</div>`; // « Mes soirées » est maintenant dans le fil, entre les 2 premières affiches
  }
  // Première carte de « En direct autour de moi » : une mini-carte dessinée (ma position, les DJ déclarés, les clubs du coin).
  // Dessinée en SVG pour s'afficher partout, même sans fond de carte ; un toucher ouvre la vraie carte.
  function carteMiniMap(c, decls, spots, coin, infos) {
    const W = 420, H = 165, cx = W / 2, cy = H / 2;
    const pts = decls.filter((o) => o.l).map((o, i) => { const t = declConfirmee(o.x) ? 'live' : 'decl', pin = (o.x && o.x.dj && pinDj(djDe(o.x))) || pinLieu(o.l); return o.l.lat != null ? { la: o.l.lat, lo: o.l.lng, t, pin } : { la: c[0] + 0.004 + i * 0.002, lo: c[1] + 0.006, t, pin }; })
      .concat(spots.map((sp) => ({ la: sp.lat, lo: sp.lng, t: 'spot', pin: djInconnu(sp) ? PIN_INCONNU : pinSpot(sp) })))
      .concat(coin.slice(0, 14).map((o) => ({ la: o.l.lat, lo: o.l.lng, t: 'club', pin: pinLieu(o.l) })));
    const xy = (p) => ({ x: (p.lo - c[1]) * Math.cos(c[0] * Math.PI / 180), y: -(p.la - c[0]) });
    const raw = pts.map((p) => ({ ...xy(p), t: p.t, pin: p.pin })), max = Math.max(0.004, ...raw.map((p) => Math.hypot(p.x, p.y)));
    // échelle en racine carrée : les lieux tout proches s'écartent du centre, les lointains restent dans le cadre
    const pos = raw.map((p) => { const d = Math.hypot(p.x, p.y) || 1e-9, r = 18 + 58 * Math.sqrt(d / max); return { x: cx + p.x / d * r * 1.6, y: cy + p.y / d * r, t: p.t, pin: p.pin }; });
    let rues = ''; for (let i = 0; i < 9; i++) { const a = (i * 47 + 13) % 180, r = a * Math.PI / 180, dx = Math.cos(r) * 200, dy = Math.sin(r) * 200, ox = ((i * 37) % 120) - 60, oy = ((i * 53) % 80) - 40;
      rues += `<line x1="${cx + ox - dx}" y1="${cy + oy - dy}" x2="${cx + ox + dx}" y2="${cy + oy + dy}" stroke="#2A3A63" stroke-width="${i % 3 ? 1 : 2.4}"/>`; }
    const nDj = decls.length + spots.length;
    const svg = `<svg class="mm-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="${W}" height="${H}" fill="#0C1430"/>${rues}
      <path d="M0 ${H * .78} C ${W * .3} ${H * .7}, ${W * .55} ${H * .95}, ${W} ${H * .82} L ${W} ${H} L 0 ${H} Z" fill="#0A2240" opacity=".9"/>
      ${[28, 50, 72].map((r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#3DD6C6" stroke-opacity=".18" stroke-dasharray="3 4"/>`).join('')}
      ${pos.map((p, i) => ({ p, i })).sort((u, v) => (u.p.t === 'club' ? 0 : 1) - (v.p.t === 'club' ? 0 : 1)).map(({ p, i }) => { const col = { live: '#F2C53A', decl: '#FF8A3D', spot: '#B58CFF', club: '#3DD6C6' }[p.t];
        return `<ellipse class="mm-pulse mm-${p.t}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" rx="${p.t === 'club' ? 6 : 9}" ry="${p.t === 'club' ? 2 : 3}" fill="${col}" opacity="${p.t === 'club' ? .35 : .6}"/><image class="mm-pt mm-pin mm-${p.t}" data-i="${i}" href="${p.pin}" x="${(p.x - 15).toFixed(1)}" y="${(p.y - 32).toFixed(1)}" width="30" height="33"/>`; }).join('')}
      <circle class="mm-pulse" cx="${cx}" cy="${cy}" r="12" fill="#4DA3FF" opacity=".3"/><circle cx="${cx}" cy="${cy}" r="6.5" fill="#4DA3FF" stroke="#fff" stroke-width="2"/></svg>`;
    window.__MM_INFOS = infos || [];
    return `<div class="acc-carte large acc-minimap" data-mm="1"><span class="acc-art mm-art">${svg}<span class="acc-badge"><i></i>${nDj} DJ autour</span><button class="mm-ouvrir" data-tab="map">Ouvrir la carte</button><span class="mm-bulle" hidden></span></span></div>`;
  }

  // L'onglet Accueil ramène toujours à la page d'accueil
  document.addEventListener('click', (e) => { if (e.target.closest('nav [data-tab="live"]')) { state.pageMontent = false; state.pageTendance = false; state.pageChercheDj = false; state.pageClub = null; state.vueAcc = 'accueil'; store.set('vueAcc', 'accueil'); } }, true);
  document.addEventListener('click', (e) => { if (e.target.closest('#acc-voir-live') || e.target.closest('[data-live-tous]')) ouvrirDjLive(); });
  document.addEventListener('click', (e) => {
    const dp = e.target.closest('[data-ag-deplier]'); if (!dp || e.target.closest('[data-ag-type]')) return;
    state.agOuvert = !state.agOuvert; dp.classList.toggle('ouvert', state.agOuvert); dp.setAttribute('aria-expanded', state.agOuvert);
    const rang = dp.parentElement; rang.querySelectorAll('.ag-type').forEach((x, i) => { x.classList.toggle('ag-cache', !state.agOuvert); x.style.animationDelay = (i * 60) + 'ms'; });
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-ag-type]'); if (!t) return;
    const k = t.dataset.agType;
    if (state.mode !== 'geo') choisirMode('geo');
    state.sudTypes = k === 'tout' ? [] : ['bar', 'resto'].includes(k) ? ['bar'] : [k]; state.sudQuand = null; state.sudMesDj = false; state.agGardees = false;
    state.agDate = null;
    agendaPanneau = '';
    agendaPosition = 0;
    setTab('agenda');
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-acc-autour]')) return; state.vueAcc = 'liste'; if (state.mode !== 'geo') choisirMode('geo'); setTab('live'); });
  // À la souris (ordinateur), on attrape une rangée et on la fait glisser comme au doigt
  (function () {
    let r = null, x0 = 0, s0 = 0, bouge = false;
    document.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; const g = e.target.closest('.acc-rang'); if (!g) return; r = g; x0 = e.clientX; s0 = g.scrollLeft; bouge = false; });
    document.addEventListener('pointermove', (e) => { if (!r) return; const dx = e.clientX - x0; if (Math.abs(dx) > 5) { bouge = true; r.classList.add('glisse'); } if (bouge) r.scrollLeft = s0 - dx; });
    const fin = () => { if (!r) return; const g = r; r = null; if (bouge) setTimeout(() => g.classList.remove('glisse'), 0); };
    document.addEventListener('pointerup', fin); document.addEventListener('pointercancel', fin);
  })();

  document.addEventListener('click', (e) => {
    const l = e.target.closest('#tab-cherche'); if (!l) return;
    const top = document.querySelector('.top'), ouvert = !top.classList.contains('cherche');
    top.classList.toggle('cherche', ouvert); l.classList.toggle('on', ouvert); l.setAttribute('aria-expanded', ouvert);
    if (ouvert) setTimeout(() => { const i = $('#recherche-dj'); if (i) i.focus(); }, 30); else { $('#recherche-dj').value = ''; $('#suggestions-dj').hidden = true; }
  });

  // ---------- Cloche (notifications) et bulle (messages), façon SoundCloud. Démo : contenus d'exemple.
  const NOTIFS = [
    { ico: '🔴', txt: '<b>Nina Sol</b> est en live depuis la terrasse du port', quand: 'il y a 5 min', dj: 'Nina Sol' },
    { ico: '🎧', txt: '<b>Black Coffee</b> joue ce soir à [UNVRS], 23:30', quand: 'il y a 1 h', dj: 'Black Coffee' },
    { ico: '✓', txt: '2 Bangers ont confirmé le set de <b>Kenzo B</b> au Club du port', quand: 'il y a 2 h', dj: 'Kenzo B' },
    { ico: '🎪', txt: 'Nouveau festival près de toi : <b>Positive Education</b>, 6–7 novembre', quand: 'hier', agenda: 1 },
    { ico: '🇦🇪', txt: 'La saison de <b>Dubaï</b> commence : Anyma le 30 octobre', quand: 'hier', dest: 'dubai' }
  ];
  const MESSAGES = [
    { de: 'Lena Brandt', txt: 'Merci pour l\'écoute hier soir ! Je rejoue samedi.', quand: '19:02', nonlu: true },
    { de: 'Rafa Lume', txt: 'Rooftop à São Paulo ce soir, connecte-toi à 22 h 🎶', quand: '18:40', nonlu: true },
    { de: 'Équipe Banzic', txt: 'Bienvenue sur le prototype 2 ! Dis-nous ce que tu en penses.', quand: 'hier', nonlu: false }
  ];
  state.notifsVues = store.get('notifsVues', false); state.msgsVus = store.get('msgsVus', false);
  // Notifications reçues par le DJ (base partagée) : les Bangers qui le banguent ou commentent sa fiche
  let NOTIFS_DJ = [];
  const ilYaNotif = (t) => { const m = Math.max(1, Math.round((Date.now() - t) / 60000)); return m < 60 ? 'il y a ' + m + ' min' : m < 1440 ? 'il y a ' + Math.floor(m / 60) + ' h' : 'il y a ' + Math.floor(m / 1440) + ' j'; };
  window.__notifsDj = (rows) => {
    const vuT = store.get('notifsVuesT', 0), deja = store.get('notifsAvertiT', 0);
    NOTIFS_DJ = rows.filter((r) => r.type !== 'unlike' && r.type !== 'desabonne').map((r) => { const t = new Date(r.cree_le).getTime(), qui = esc(r.par || 'Un Banger');
      return { t, nouveau: t > vuT, ico: r.type === 'like' ? '🎧' : r.type === 'abonne' ? '➕' : '💬', dj: MON_DJ && MON_DJ.nom,
        txt: r.type === 'like' ? `<b>${qui}</b> te bangue` : r.type === 'abonne' ? `<b>${qui}</b> s'est abonné à toi` : `<b>${qui}</b> a commenté ta fiche : « ${esc(String(r.texte || '').slice(0, 90))} »`, brut: (r.par || 'Un Banger') + (r.type === 'like' ? ' te bangue 🎧' : r.type === 'abonne' ? ' s\'est abonné à toi' : ' a commenté ta fiche : ' + (r.texte || '')) }; });
    const neufs = NOTIFS_DJ.filter((x) => x.t > deja);
    if (neufs.length && deja) { try { if ('Notification' in window && Notification.permission === 'granted') neufs.slice(0, 3).forEach((x) => new Notification('Banzic', { body: x.brut, tag: 'banzic-dj-' + x.t })); } catch (e) { /* */ } }
    if (NOTIFS_DJ.length) store.set('notifsAvertiT', NOTIFS_DJ[0].t);
    majCloche();
  };
  // 08/12/2026 : quelqu'un (DJ ou Banger) répond à mon commentaire ou l'aime → une ligne dans la cloche, qui ouvre la fiche du DJ
  let NOTIFS_COM = [];
  window.__notifsCom = (rows) => {
    const vuT = store.get('notifsVuesT', 0);
    NOTIFS_COM = rows.map((r) => { const t = new Date(r.cree_le).getTime(), qui = esc(r.par || 'Un Banger') + (r.en_dj ? ' <span class="badge b-dj">DJ</span>' : '');
      const soiree = String(r.dj_cle || '').startsWith('soiree:') ? r.dj_cle : null; // 18/12/2026 : commentaire de soirée → ouvre la fiche soirée
      return { t, nouveau: t > vuT, ico: r.type === 'reponse' ? '💬' : '♥', dj: soiree ? null : r.dj_nom, soiree, coms: true,
        txt: r.type === 'reponse' ? `<b>${qui}</b> a répondu à ton commentaire sur <b>${esc(r.dj_nom)}</b> : « ${esc(String(r.texte || '').slice(0, 90))} »` : `<b>${qui}</b> aime ton commentaire sur <b>${esc(r.dj_nom)}</b>` }; });
    majCloche();
  };
  const toutesNotifs = () => NOTIFS_DJ.concat(NOTIFS_COM).sort((a, b) => b.t - a.t).map((x) => ({ ...x, quand: ilYaNotif(x.t) })).concat(NOTIFS);
  function majCloche() {
    const n = $('#nb-notif'), m = $('#nb-msg');
    if (SANS_DEMO) { NOTIFS.length = 0; MESSAGES.length = 0; }
    const nNeufs = NOTIFS_DJ.concat(NOTIFS_COM).filter((x) => x.nouveau).length + (state.notifsVues ? 0 : NOTIFS.length);
    if (n) n.textContent = nNeufs ? nNeufs : '';
    const messagesNonLus = state.msgsVus ? 0 : MESSAGES.filter((x) => x.nonlu).length;
    if (m) m.textContent = messagesNonLus || '';
    $('#nb-profil').textContent = (nNeufs + messagesNonLus) || '';
  }
  function ouvrirPanneau(quoi) {
    const p = $('#ent-panneau'), deja = !p.hidden && p.dataset.quoi === quoi;
    document.querySelectorAll('#ent-cloche, #ent-msg').forEach((b) => b.setAttribute('aria-expanded', 'false'));
    if (deja) { p.hidden = true; return; }
    p.dataset.quoi = quoi; p.hidden = false;
    $(quoi === 'notif' ? '#ent-cloche' : '#ent-msg').setAttribute('aria-expanded', 'true');
    p.innerHTML = quoi === 'notif'
      ? `<div class="ep-tete"><b>Notifications</b><small>${NOTIFS_DJ.length || NOTIFS_COM.length ? '' : SANS_DEMO ? '' : 'Démo'}</small></div>` + (toutesNotifs().length ? '' : '<p class="ep-note">Rien pour l’instant. Quand quelqu’un répond à ton commentaire ou l’aime, tu le vois ici.</p>') + toutesNotifs().map((x, i) => `<button class="ep-ligne" data-notif="${i}"><span class="ep-ico">${x.ico}</span><span class="ep-txt">${x.txt}<small>${x.quand}</small></span></button>`).join('')
      : `<div class="ep-tete"><b>Messages</b><small>Démo</small></div>` + MESSAGES.map((x) => `<button class="ep-ligne ${x.nonlu ? 'nonlu' : ''}" data-msg-de="${esc(x.de)}"><span class="ep-av" style="--g:${accGrad(x.de)}">${esc(accInit(x.de))}</span><span class="ep-txt"><b>${esc(x.de)}</b> ${esc(x.txt)}<small>${x.quand}</small></span></button>`).join('')
        + '<p class="ep-note">Bientôt : écrire aux DJ et aux autres Bangers.</p>';
    if (quoi === 'notif') { state.notifsVues = true; store.set('notifsVues', true); store.set('notifsVuesT', Date.now()); NOTIFS_DJ.concat(NOTIFS_COM).forEach((x) => { x.nouveau = false; }); } else { state.msgsVus = true; store.set('msgsVus', true); }
    majCloche();
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('#ent-cloche')) { ouvrirPanneau('notif'); return; }
    if (e.target.closest('#ent-msg')) { ouvrirPanneau('msg'); return; }
    const p = $('#ent-panneau');
    const n = e.target.closest('[data-notif]');
    if (n) { const x = toutesNotifs()[+n.dataset.notif]; p.hidden = true; if (!x) return;
      if (x.soiree) { const cle = Object.keys(CK_FICHES).find((c) => cleComSoiree(c, CK_FICHES[c]) === x.soiree);
        if (cle) { ouvrirFicheSoiree(cle); setTimeout(() => { const t = document.querySelector('#screen-soiree [data-sf-coms]'); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 400); } else { setTab('agenda'); toast('Ouvre la soirée dans l’Agenda pour voir les commentaires'); } return; }
      if (x.dj) { ouvrirDj(x.dj); if (x.coms) setTimeout(() => { const t = document.querySelector('.coms'); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 400); } else if (x.agenda) setTab('agenda'); else if (x.dest) { state.vueAcc = 'liste'; choisirDestMonde(x.dest); setTab('live'); } return; }
    const m = e.target.closest('[data-msg-de]');
    if (m) { p.hidden = true; ouvrirDj(m.dataset.msgDe); return; }
    if (p && !p.hidden && !e.target.closest('#ent-panneau')) { p.hidden = true; document.querySelectorAll('#ent-cloche, #ent-msg').forEach((b) => b.setAttribute('aria-expanded', 'false')); }
  });

  // ---------- Bouton « + » au centre de la barre du bas (à la place d'Agenda) : les actions rapides
  function ouvrirPlus() {
    let f = $('#plus-feuille');
    if (!f) { f = document.createElement('div'); f.id = 'plus-feuille'; f.className = 'plus-calque'; (document.querySelector('.app') || document.body).appendChild(f); }
    const dj = !!MON_DJ;
    const ICO = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    f.innerHTML = `<div class="plus-feuille" role="dialog" aria-label="Ajouter"><div class="plus-poignee"></div>
      <div class="plus-grandes">
        <button class="plus-carte" data-plus="spot" style="--g:linear-gradient(145deg,#A77BFF,#2A1052)">${ACC_ANNEAUX}<span class="pc-ico">${ICO('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>')}</span><b>Un DJ joue ici</b><small>Je suis sur place, je bangue</small></button>
        ${DJ_SE_DECLARE_EN_LIVE ? `<button class="plus-carte" data-plus="mixe" style="--g:linear-gradient(145deg,#FF8A3D,#7A1E4F)">${ACC_ANNEAUX}<span class="pc-ico">${ICO('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>')}</span><b>${dj ? 'Je mixe maintenant' : 'Je suis DJ'}</b><small>${dj ? 'Apparais sur la carte' : 'Crée ton profil DJ'}</small></button>` : ''}
      </div>
      <button class="plus-fermer" data-plus="fermer">Fermer</button></div>`;
    f.hidden = false; requestAnimationFrame(() => f.classList.add('ouvert'));
  }
  // Play « Banger » : si un DJ s'est déclaré là où je suis, sa fiche s'ouvre directement pour le noter en vinyles
  const VINYLE_SVG = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" class="vn-disque"/><circle cx="20" cy="20" r="15" class="vn-sillon"/><circle cx="20" cy="20" r="11.5" class="vn-sillon"/><circle cx="20" cy="20" r="7" class="vn-label"/><circle cx="20" cy="20" r="1.6" class="vn-trou"/></svg>';
  state.notesDj = store.get('notesDj', {});
  function djIci() {
    const pos = state.maPos && Date.now() - state.maPos.t < 600000 ? [state.maPos.lat, state.maPos.lng] : DEST[state.dest].centre;
    const xs = DECLS.filter((x) => declActive(x) && djDe(x) && (x.dest === state.dest || (state.mode === 'geo' && x.dest === 'local')))
      .map((x) => { const l = lieuDe(x); return { x, l, km: l && l.lat != null ? distKm(pos, [l.lat, l.lng]) : 0 }; })
      .filter((o) => o.km <= 1).sort((a, b) => a.km - b.km);   // démo : 1 km ; dans l'appli, 200 m (comme pour confirmer)
    return xs[0] || null;
  }
  function ouvrirNoteDj({ x, l }) {
    let f = $('#plus-feuille');
    if (!f) { f = document.createElement('div'); f.id = 'plus-feuille'; f.className = 'plus-calque'; (document.querySelector('.app') || document.body).appendChild(f); }
    const d = djDe(x), deja = state.notesDj[x.id];
    f.innerHTML = `<div class="plus-feuille" role="dialog" aria-label="Noter ${esc(d.nom)}"><div class="plus-poignee"></div>
      <form id="form-note-dj" data-decl="${x.id}" novalidate>
        <div class="nd-tete" style="--g:${accGrad(d.nom)}">${ACC_ANNEAUX}
          <span class="nd-av">${avatarDj(d.nom)}</span>
          <span class="nd-txt"><span class="acc-badge nd-live"><i></i>${declConfirmee(x) ? 'LIVE' : 'DÉCLARÉ'}</span><b>${esc(d.nom)}</b><small>joue ici · ${esc(l.nom)}</small><small>${esc(x.style)} · jusqu'à ${hm(x.fin)}</small></span>
        </div>
        <p class="nd-explic">Tu es sur place avec ${esc(d.nom)} ? Banguérise : le compteur vert de ce lieu monte d'un Banger.</p>
        <button type="submit" class="btn-plein nd-envoyer nd-bang" ${deja ? 'disabled' : ''}>${deja ? 'Déjà banguérisé ici' : 'Je suis là, je bangue'}</button>
        <div class="nd-autres"><button type="button" class="lien-demo" data-dj-pro="${esc(d.nom)}">Voir sa fiche</button><button type="button" class="lien-demo" data-nd-autre="1">Ce n'est pas lui · signaler un autre DJ</button></div>
      </form>
      <button class="plus-fermer" data-plus="fermer">Fermer</button></div>`;
    f.hidden = false; requestAnimationFrame(() => f.classList.add('ouvert'));
  }
  document.addEventListener('submit', (e) => {
    if (e.target.id !== 'form-note-dj') return;
    e.preventDefault();
    const x = DECLS.find((y) => y.id === e.target.dataset.decl); if (!x) return;
    // Banguériser : juste « je suis là avec ce DJ » (plus de note) : +1 au compteur vert du DJ et du lieu
    if (!state.notesDj[x.id]) { state.notesDj[x.id] = 1; store.set('notesDj', state.notesDj); x.conf = (x.conf || 0) + 1; state.votesDecl[x.id] = 'ok'; store.set('votesDecl', state.votesDecl);
      if (x.lieu) { BANG_LIEU[x.lieu] = (BANG_LIEU[x.lieu] || 0) + 1; store.set('bangLieu', BANG_LIEU); }
      try { sauverDecls(); } catch (err) { /* démo */ } BDD.banguer('declarations', x.id); sonBanger(); if (navigator.vibrate) navigator.vibrate(30); toast('Banguérisé avec ' + djDe(x).nom + ' : +1 Banger sur place'); }
    fermerPlus(); render();
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-nd-autre]')) { e.preventDefault(); fermerPlus(); setTimeout(ouvrirPlus, 230); return; }
    if (e.target.closest('#plus-feuille [data-dj-pro]')) fermerPlus();
  });
  function fermerPlus() { const f = $('#plus-feuille'); if (f) { f.classList.remove('ouvert'); setTimeout(() => { f.hidden = true; }, 200); } }
  document.addEventListener('click', (e) => {
    // BANGER : un Banger n'a qu'une action, « Un DJ joue ici » ; seul un DJ inscrit (formule DJ Live ou DJ Pro) a aussi « Je mixe maintenant »
    if (e.target.closest('#tab-plus')) {
      // BANGER ouvre la story : lieu, DJ, ambiance, vidéo de 10 s ; la publication valide le bang
      // 07/12/2026 : un seul compte → BANGER ouvre toujours la story, même pour un DJ (« Je mixe maintenant » reste dans l'Espace DJ)
      if (window.BzStory) { window.BzStory.ouvrir(); return; }
      const formBang = document.querySelector('#form-spot');
      if (formBang && !document.querySelector('#panel-spot').hidden) { formBang.requestSubmit(); return; }
      const ici = djIci(); if (ici) { ouvrirNoteDj(ici); return; }
      if (DJ_SE_DECLARE_EN_LIVE && MON_DJ && (state.ongletProfil || 'dj') === 'dj') { setTab('profil'); state.ongletProfil = 'dj'; state.vueDj = 'mixe'; renderProfil(); } else { setTab('map').then(ouvert => { if (ouvert) $('#btn-spot')?.click(); }); } return; }
    const f = $('#plus-feuille'); if (!f || f.hidden) return;
    const b = e.target.closest('[data-plus]');
    if (!b) { if (e.target === f) fermerPlus(); return; }
    const k = b.dataset.plus; fermerPlus();
    if (k === 'spot') { setTab('map').then(ouvert => { if (ouvert) $('#btn-spot')?.click(); }); }
    else if (k === 'mixe') { state.vueDj = MON_DJ ? 'mixe' : 'creer'; setTab('profil'); }
    else if (k === 'agenda') setTab('agenda');
  });

  function render() {
    majCloche();
    renderClock();
    if (state.tab === 'live') { renderChips(); renderLive(); }
    if (state.tab === 'fav') renderFavs();
    if (state.tab === 'map') renderMap();
    if (state.tab === 'agenda') renderAgenda();
    if (state.tab === 'profil') renderProfil();
    if (state.tab === 'checkin') renderCheckin();
  }

  // Accès : « En direct », la carte et les fiches des lieux sont réservés aux inscrits.
  // Sans compte : l'agenda, les fiches DJ et Mes DJ restent ouverts.
  // Prototype 2 : tout est ouvert, sans inscription (on remettra le compte obligatoire avec les vrais comptes)
  const estInscrit = () => true;
  const ECRANS_INSCRITS = ['live', 'map'];
  function portail(ecran) {
    return `<div class="portail">
      <svg class="portail-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
      <h2>${ecran === 'map' ? 'La carte en live' : 'Qui joue en ce moment'}</h2>
      <p>Inscris-toi gratuitement pour voir ${ecran === 'map' ? 'sur la carte qui joue où, en temps réel' : 'qui joue en ce moment, les pépites et les DJ déclarés'}, et rejoindre les Bangers.</p>
      <button class="btn-plein" data-aller-inscription="1">Se connecter</button>
      <p class="portail-libre">Sans compte, tu as déjà accès à l'agenda, aux fiches des DJ et à tes DJ favoris.</p>
      <div class="portail-liens"><button class="alerte" data-tab="agenda">Voir l'agenda</button><button class="alerte" data-tab="fav">Les DJ</button></div>
    </div>`;
  }
  function majPortails() {
    const libre = estInscrit();
    let g = $('#portail-map');
    if (!libre && !g) { g = document.createElement('div'); g.id = 'portail-map'; g.className = 'portail-calque'; $('#screen-map').appendChild(g); }
    if (g) { g.hidden = libre; if (!libre) g.innerHTML = portail('map'); }
    $('#screen-map').classList.toggle('verrouille', !libre);
    document.querySelectorAll('.tab[data-tab="live"], .tab[data-tab="map"]').forEach((b) => b.classList.toggle('verrou', !libre));
  }
  function setTab(tab, fitCount = false) {
    // Changer d'onglet ferme toujours les fiches ouvertes par-dessus (DJ, DJ en live, lieu d'Ibiza) : on ne reste jamais coincé
    if (state.djOuvert || $('#sheet-dj')?.classList.contains('open')) { try { fermerDj(); } catch (e) { /* */ } }
    if ($('#sheet-djlive')?.classList.contains('open')) { try { fermerDjLive(); } catch (e) { /* */ } }
    if ($('#sheet')?.classList.contains('open')) { $('#sheet').classList.remove('open'); $('#sheet').setAttribute('aria-hidden', 'true'); }
    state.tab = tab;
    state.carteMonde = tab === 'map' && fitCount === 'monde';
    $('#screen-map').classList.toggle('carte-monde', state.carteMonde);
    if (state.carteMonde) {
      state.vueCarte = 'carte';
      $('#screen-map').classList.remove('galerie-on');
      $('#galerie-lieux').hidden = true;
      document.querySelectorAll('[data-vue-carte]').forEach((b) => {
        const actif = b.dataset.vueCarte === 'carte';
        b.classList.toggle('on', actif);
        b.setAttribute('aria-pressed', String(actif));
      });
    }
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    $('#screen-live').hidden = tab !== 'live';
    $('#screen-map').hidden = tab !== 'map';
    $('#screen-fav').hidden = tab !== 'fav';
    $('#screen-agenda').hidden = tab !== 'agenda';
    $('#screen-profil').hidden = tab !== 'profil';
    $('#screen-checkin').hidden = tab !== 'checkin';
    { const sf = $('#screen-soiree'); if (sf) sf.hidden = true; const sc = $('#screen-club'); if (sc) sc.hidden = true; }
    const pst = document.querySelector('.pastilles'); if (pst) pst.hidden = tab !== 'live'; // boutons Autour de moi / DJ live : seulement sur « En direct »
    majPortails();
    if (tab !== 'map') {
      render();
      if (tab === 'fav') {
        const ids = new Set(mesSoirees().map(String));
        if (ids.size) radarParRecherche('', ids).then(changement => {
          if (changement && state.tab === 'fav') renderFavs();
        }).catch(error => console.warn('Radar', error));
      }
      return;
    }
    const screen = $('#screen-map');
    screen.setAttribute('aria-busy', 'true');
    return chargerCarte().then(() => {
      if (state.tab !== 'map') return false;
      initMap();
      render();
      map.invalidateSize();
      if (state.carteMonde) map.setView([18, 0], 1, { animate: false });
      else if (fitCount) {
        const now = Date.now();
        chargerRadar(critereRadarCheckin(centreGeographique(),
          [iso(new Date(now - 86400000)), iso(new Date(now))])).catch(() => {}).then(() => {
          if (state.tab !== 'map' || state.carteMonde) return;
          renderCheckin(false, false, true);
          const points = lignesCarte().map(row => row.point); // on cadre toutes les soirées du Check-in d'aujourd'hui
          if (points.length) map.fitBounds(L.latLngBounds(points), { padding: [48, 64], maxZoom: 15, animate: false });
          else { map.setView(centreGeographique(), 10); toast('Aucune soirée à cadrer dans le rayon choisi'); }
          renderMap();
        });
      } else centrerSurMoi();
      return true;
    }).catch(() => {
      if (state.tab === 'map') toast('Impossible de charger la carte. Réessaie.');
      return false;
    }).finally(() => screen.removeAttribute('aria-busy'));
  }
  // En ouvrant la carte : on atterrit sur le point bleu de géolocalisation (position réelle du téléphone)
  function centrerSurMoi() {
    if (!map || !estInscrit()) return;
    // Départ sur la position choisie ; le zoom et le déplacement définissent ensuite la zone.
    const poser = () => { dessinerMoi(); map.setView(centreGeographique(), 10); renderMap(); };
    if (state.villeChoisie || (state.maPos && Date.now() - state.maPos.t < 120000)) { poser(); return; }
    poser();
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((p) => {
      state.maPos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() };
      if (state.villeChoisie) return;
      state.zoneGeo = zoneDe([state.maPos.lat, state.maPos.lng], false, villeProche(state.maPos.lat, state.maPos.lng));
      if (state.mode === 'geo') changerDest(state.zoneGeo.dest);
      if (state.tab === 'map' && !state.carteMonde) poser();
    }, () => { /* position refusée ou indisponible : la carte reste sur la zone, sans message ; le bouton viseur permet de réessayer */ },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }

  // ---------- Événements
  document.addEventListener('click', (e) => {
    const lien = e.target.closest('[data-carte-monde]');
    if (!lien) return;
    if (state.djOuvert) fermerDj();
    setTab('map', 'monde');
  });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-aller-inscription]')) setTab('profil'); });
  document.addEventListener('click', (e) => {
    if (state.tab === 'agenda' && !state.lieuOuvert && e.target.closest('#screen-agenda') && clicAgenda(e)) return;
    if (state.tab === 'profil' && e.target.closest('#screen-profil') && clicProfil(e)) return;
    const dst = e.target.closest('[data-dest]');
    if (dst) { $('#suggestions-dj').hidden = true; $('#recherche-dj').value = ''; changerDest(dst.dataset.dest); toast('Destination : ' + DEST[dst.dataset.dest].nom); return; }
    const fav = e.target.closest('[data-fav]');
    if (fav) { e.stopPropagation(); toggleFav(fav.dataset.fav); return; }
    const av = e.target.closest('[data-avis]');
    if (av) { const pid = Number(av.dataset.avis), p = passageParId(pid), val = av.dataset.val; surPlace(p && lieux[p.lieu], () => donnerAvis(pid, val)); return; }
    const aa = e.target.closest('[data-autre-avis]');
    if (aa) {
      const pid = Number(aa.dataset.autreAvis), v = aa.dataset.val;
      state.autresAvis[pid] = state.autresAvis[pid] || {};
      state.autresAvis[pid][v] = (state.autresAvis[pid][v] || 0) + 1; store.set('autresAvis', state.autresAvis);
      renderSheet(); render(); toast('Un autre utilisateur a donné son avis'); return;
    }
    if (e.target.closest('[data-signaler]')) { surPlace(lieux[state.lieuOuvert], () => { state.signaler = true; renderSheet(); setTimeout(() => { const i = document.querySelector('#form-signaler input'); if (i) i.focus(); }, 0); }); return; }
    if (e.target.closest('[data-annuler-signal]')) { state.signaler = false; renderSheet(); return; }
    const vc = e.target.closest('[data-vue-carte]');
    if (vc) {
      state.vueCarte = vc.dataset.vueCarte;
      $('#galerie-lieux').hidden = state.vueCarte !== 'lieux';
      $('#screen-map').classList.toggle('galerie-on', state.vueCarte === 'lieux');
      document.querySelectorAll('[data-vue-carte].seg').forEach((b) => { const on = b.dataset.vueCarte === state.vueCarte; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      if (state.vueCarte === 'lieux') renderGalerie(); else setTimeout(() => map && map.invalidateSize(), 0);
      return;
    }
    const fond = e.target.closest('[data-fond]');
    if (fond) { choisirFond(fond.dataset.fond); return; }
    const vote = e.target.closest('[data-vote]');
    if (vote) { const pid = Number(vote.dataset.vote), p = passageParId(pid); surPlace(p && lieux[p.lieu], () => voter(pid)); return; }
    const autre = e.target.closest('[data-autre]');
    if (autre) {
      const pid = Number(autre.dataset.autre);
      state.autres[pid] = (state.autres[pid] || 0) + 1; store.set('autres', state.autres);
      renderSheet(); render();
      toast(monVoteValide(passageParId(pid)) ? 'Validée : ta confirmation est maintenant visible par tous' : 'Un autre utilisateur a confirmé');
      return;
    }
    const chip = e.target.closest('[data-filtre]');
    if (chip) { state.filtre = chip.dataset.filtre; render(); return; }
    const tab = e.target.closest('[data-tab]');
    // 07/12/2026 : la petite maison quand on est déjà sur l'accueil (fil) : on remonte en haut en douceur, sans recharger
    if (tab && tab.dataset.tab === 'live' && state.tab === 'live' && tab.closest('nav') && state.avantClic && state.avantClic.vueAcc === 'accueil' && !state.avantClic.sousPage && !state.pageMontent && !state.pageTendance && !state.pageChercheDj && !state.pageClub && !state.djOuvert && !$('#sheet')?.classList.contains('open')) {
      const sc = document.querySelector('#screen-live'); window.scrollTo({ top: 0, behavior: 'smooth' }); if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' }); return;
    }
    if (tab) { setTab(tab.dataset.tab, tab.dataset.tab === 'map' && !!tab.closest('nav')); return; }
    const lieu = e.target.closest('[data-lieu]');
    // 07/12/2026 : dans les villes de saison (Ibiza, Dubaï…), un lieu ouvre la même fiche que partout (Suivre, Revendiquer ce lieu, soirées)
    if (lieu && lieu.classList.contains('ibz-tuile')) {
      const id = lieu.dataset.lieu, saison = state.dest;
      const tuile = lieuxLogos().find((v) => cleX(v.n) === id);
      if (!tuile) return;
      const L = saison === 'ibiza' ? lieux[id] : LIEUX_DEST[id]?.dest === saison ? LIEUX_DEST[id] : null;
      ouvrirPageLieu({ nom: tuile.n, ville: tuile.s || DEST[saison].nom, lat: L?.lat, lng: L?.lng, gid: L?.gid, saison });
      return;
    }
    if (lieu) { if (map) map.closePopup(); ouvrirLieu(lieu.dataset.lieu); }
  });
  document.addEventListener('keydown', (e) => {
    // Dans la fiche profil, « OK » / « Entrée » du clavier ferme le clavier au lieu de valider la fiche
    if (e.key === 'Enter' && e.target.closest && e.target.closest('#form-profil') && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); return; }
    if (e.key === 'Escape' && state.lieuOuvert) fermerLieu();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.card[role=button]')) { e.preventDefault(); ouvrirLieu(e.target.dataset.lieu); }
  });
  $('#sheet-back').addEventListener('click', fermerLieu);
  // Temps réel : on se recale sur l'horloge toutes les 30 secondes
  setInterval(() => {
    const t = heureReelle();
    renderClock();
    if (t === state.t) return;
    state.t = t;
    renderClock();
    if (['live', 'map', 'fav', 'checkin'].includes(state.tab)) render();
    if (state.lieuOuvert) renderSheet();
    // On ne reconstruit pas la fiche DJ pendant qu'un live y est affiché : ça couperait le lecteur YouTube
    if (state.djOuvert && !document.querySelector('#dj-body iframe')) renderDj();
  }, 30000);
  $('#fav-search').addEventListener('input', renderFavs);

  // Écran d'accueil : au tout premier lancement, il attend « Entrer » ; ensuite, il s'efface tout seul.
  (function splash() {
    const el = $('#splash'); if (!el) return;
    // Page de démarrage mise de côté pour l'instant (on la remettra plus tard) : on la retrouve avec ?demarrage=1 dans l'adresse
    if (!/[?&]demarrage=1\b/.test(location.search)) { el.remove(); return; }
    // Le bouton vert mène tout de suite à la page d'accueil
    const fermer = () => { if (el.classList.contains('fin')) return; el.classList.add('fin'); state.vueAcc = 'accueil'; setTab('live'); setTimeout(() => el.remove(), 600); };
    const premier = !store.get('dejaVu', false);
    // Deux versions de l'accueil : par défaut le plateau qui tourne (vb) ; ?accueil=1 pour la version mise de côté (va)
    if (/[?&]accueil=1\b/.test(location.search)) { el.classList.remove('vb'); el.classList.add('va'); }
    // Forme d'onde qui défile sur l'écran de la platine : basses, médiums, aigus ; intro, montée, break, drop
    const onde = el.querySelector('.sc-onde canvas');
    let animOnde = null;
    if (onde) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), W = 1400, H = 60, N = 350; // N colonnes par boucle, dessinées deux fois
      onde.width = W * dpr; onde.height = H * dpr; onde.style.width = W + 'px'; onde.style.height = H + 'px';
      const c = onde.getContext('2d'); c.scale(dpr, dpr);
      let g = 7; const rnd = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
      const cols = [];
      for (let i = 0; i < N; i++) {
        const p = i / N, beat = i % 8, kick = Math.max(0, 1 - beat / 3.2);
        let bas, med, aig;
        if (p < .22) { bas = .35 + .45 * kick; med = .18 + .1 * rnd(); aig = .25 + .25 * rnd(); }             // intro : kick + charleston
        else if (p < .42) { const m = (p - .22) / .2; bas = .3 + .2 * kick * (1 - m); med = .25 + .35 * m + .1 * rnd(); aig = .3 + .6 * m * rnd() + .2 * m; } // montée
        else if (p < .5) { bas = .08 + .05 * rnd(); med = .3 + .15 * rnd(); aig = .15 + .15 * rnd(); }       // break avant le drop
        else if (p < .82) { bas = .62 + .38 * kick; med = .45 + .25 * rnd(); aig = .35 + .4 * rnd(); }       // drop
        else { const m = (p - .82) / .18; bas = (.5 + .3 * kick) * (1 - .6 * m); med = .3 + .15 * rnd(); aig = .25 + .25 * rnd(); } // sortie
        cols.push([Math.min(bas, 1), Math.min(med, 1), Math.min(aig, 1)]);
      }
      const cw = W / (2 * N), mid = H / 2;
      for (let r = 0; r < 2; r++) cols.forEach(([b, m, a], i) => {
        const x = (r * N + i) * cw, w = Math.max(cw - .6, 1);
        c.fillStyle = 'rgba(255,138,61,.95)'; c.fillRect(x, mid - b * mid, w, 2 * b * mid);      // basses
        c.fillStyle = 'rgba(255,178,122,.9)'; c.fillRect(x, mid - m * mid * .72, w, 2 * m * mid * .72); // médiums
        c.fillStyle = 'rgba(244,241,234,.9)'; c.fillRect(x, mid - a * mid * .38, w, 2 * a * mid * .38); // aigus
      });
      // Vue d'ensemble du morceau, sous la forme d'onde
      const ap = el.querySelector('.sc-apercu canvas'), AW = 600, AH = 24;
      if (ap) {
        ap.width = AW * dpr; ap.height = AH * dpr;
        const k = ap.getContext('2d'); k.scale(dpr, dpr);
        const aw = AW / N;
        cols.forEach(([b, m, a], i) => {
          const v = Math.max(b, m * .85, a * .6);
          const tt = i / N; k.fillStyle = `hsl(${(330 + tt * 75) % 360}, 100%, ${b > .6 ? 62 : m > .45 ? 70 : 78}%)`;
          k.fillRect(i * aw, AH - v * AH, Math.max(aw - .4, .8), v * AH);
        });
      }
      if (onde.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        animOnde = [onde.animate([{ transform: 'translateX(0)' }, { transform: `translateX(-${W / 2}px)` }], { duration: 14000, iterations: Infinity })];
        const lu = el.querySelector('.sc-lu');
        if (lu) animOnde.push(lu.animate([{ left: '0%' }, { left: '100%' }], { duration: 14000, iterations: Infinity, iterationStart: ((onde.parentElement.clientWidth / 2) / (W / 2)) % 1 }));
      }
    }
    const lancer = () => {
      if (el.classList.contains('spin') || el.classList.contains('fin')) return;
      if (animOnde) animOnde.forEach((x) => { x.playbackRate = 5; });
      if (!el.classList.contains('vb') || matchMedia('(prefers-reduced-motion: reduce)').matches) { fermer(); return; }
      // « Se connecter » : le slogan tourne sur le plateau comme un vinyle lancé, puis l'accueil s'ouvre
      el.classList.add('spin');
      setTimeout(fermer, 1350);
    };
    // Choix de la langue dès l'écran d'accueil
    let auto = null;
    const btn = $('#sl-bouton'), liste = $('#sl-liste'), entrer = $('#splash-entrer');
    const majSplashLangue = () => {
      $('#sl-code').textContent = LANG.toUpperCase();
      entrer.querySelector('.sp-txt').textContent = T('se_connecter'); entrer.setAttribute('aria-label', T('se_connecter'));
      liste.innerHTML = LANGUES.map((x) => `<button type="button" role="option" class="sl-opt ${x.id === LANG ? 'on' : ''}" data-sl="${x.id}" lang="${x.id}" aria-selected="${x.id === LANG}">${x.nom}</button>`).join('');
    };
    majSplashLangue();
    btn.addEventListener('click', (e) => { e.stopPropagation(); if (auto) { clearTimeout(auto); auto = null; } liste.hidden = !liste.hidden; btn.setAttribute('aria-expanded', String(!liste.hidden)); });
    liste.addEventListener('click', (e) => {
      e.stopPropagation();
      const o = e.target.closest('[data-sl]'); if (!o) return;
      choisirLangue(o.dataset.sl); majSplashLangue();
      liste.hidden = true; btn.setAttribute('aria-expanded', 'false');
    });
    if (premier) {
      const b = $('#splash-entrer'); b.hidden = false;
      b.addEventListener('click', () => { store.set('dejaVu', true); lancer(); });
    } else {
      // Visites suivantes : le bouton reste affiché, on peut changer de langue ; un toucher ailleurs ferme l'écran
      entrer.hidden = false;
      entrer.addEventListener('click', (e) => { e.stopPropagation(); lancer(); });
      el.addEventListener('click', (e) => { if (!e.target.closest('.splash-langue')) lancer(); });
    }
  })();

  const favorisStyle = document.createElement('style');
  favorisStyle.textContent = `
    .fav-dj-liste{display:flex;flex-direction:column;gap:8px}
    .fav-dj-bandeau{display:flex;align-items:center;border:1px solid #ffffff20;border-radius:12px;background:#ffffff08;min-width:0}
    .fav-dj-ouvrir{display:flex;align-items:center;gap:12px;flex:1;min-width:0;padding:9px 12px;border:0;background:none;color:inherit;text-align:left;cursor:pointer}
    .fav-vinyle{display:grid;place-items:center;flex-shrink:0;width:46px;height:46px;border-radius:50%;background:repeating-radial-gradient(circle,#111 0 3px,#333 4px,#111 5px);box-shadow:0 0 0 1px #ffffff30}
    .fav-vinyle .avatar{width:32px!important;height:32px!important;border-radius:50%;object-fit:cover}
    .fav-vinyle.tourne{animation:fav-disque 5s linear infinite}
    .fav-dj-identite{flex:1;min-width:0}.fav-dj-identite b,.fav-dj-identite small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fav-dj-identite b{font-size:15px}.fav-dj-identite small{font-size:11px;opacity:.65;margin-top:3px}
    .fav-live{font-size:10px;color:#ff5b64;font-weight:800;white-space:nowrap}.fav-live i,.md-live-point{display:inline-block;width:6px;height:6px;background:#ff3548;border-radius:50%;margin-right:4px}
    .md-live-point{position:absolute;right:0;bottom:0;border:1px solid #fff}
    .md-dj-thumb.md-live{position:relative;animation:none!important}
    .md-dj-thumb.md-live .md-av{animation:fav-disque 5s linear infinite}
    .md-soiree-live{position:relative;display:inline-flex;width:32px;height:32px;flex:none}
    .md-soiree-disque{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:#15131c;color:#ffae71;animation:fav-disque 5s linear infinite;box-shadow:0 0 0 1px #ffffff55}
    .md-soiree-disque svg{width:28px;height:28px}
    @media(prefers-reduced-motion:reduce){.md-soiree-disque{animation:none}}
    @keyframes fav-disque{to{transform:rotate(360deg)}}
    @media(prefers-reduced-motion:reduce){.fav-vinyle.tourne,.md-dj-thumb.md-live .md-av{animation:none!important}}
  `;
  document.head.appendChild(favorisStyle);

  const montentStyle = document.createElement('style');
  montentStyle.textContent = '#accueil .montent-static{background:rgba(8,12,29,.85)}#accueil .montent-static>img{object-fit:fill;clip-path:polygon(50.5% 0,100% 0,100% 100%,53% 100%,53% 13%,52.9% 10%,52.6% 7%,52.1% 4%,51.4% 1.5%)}';
  document.head.appendChild(montentStyle);
  applyLangue();
  majPortails();
  if (state.mode === 'ibiza') state.dest = 'ibiza';
  if (state.mode === 'monde') state.dest = DEST[store.get('dest', 'ibiza')] && !DEST[store.get('dest', 'ibiza')].local ? store.get('dest', 'ibiza') : 'ibiza';
  majDestLigne();
  if (state.mode !== 'geo') render();
  localiser();
})();

