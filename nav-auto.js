/* Barre du bas qui se cache quand on descend dans une page et revient dès qu'on remonte (02/12/2026). */
(() => {
  const derniers = new WeakMap(); let cachee = false, cumul = 0, verrou = 0;
  const nav = () => document.querySelector('nav.tabs');
  const regler = (c) => { const n = nav(); if (!n || c === cachee) return; if (c) n.style.setProperty('--nav-h', n.offsetHeight + 'px'); cachee = c; n.classList.toggle('nav-cachee', c); const h = document.getElementById('barre-haut'); if (h) h.classList.toggle('cachee', c); };
  document.addEventListener('scroll', (e) => {
    if (Date.now() < verrou) { const t0 = e.target === document ? document.scrollingElement : e.target; if (t0 && t0.scrollTop != null) derniers.set(t0, t0.scrollTop); return; } // pendant un saut vers une rubrique, les barres restent là
    const t = e.target === document ? document.scrollingElement : e.target;
    if (!t || !(t instanceof Element) || t.closest && t.closest('.fs-rang, .dc-rail.horizontal, .top-rangee, .ag-jours')) return;
    const y = t.scrollTop, avant = derniers.has(t) ? derniers.get(t) : 0; derniers.set(t, y);
    const d = y - avant; if (!d) return;
    if (y < 40) { cumul = 0; regler(false); return; }          // tout en haut : la barre est toujours là
    cumul = Math.sign(d) === Math.sign(cumul) ? cumul + d : d;
    if (cumul > 24) regler(true);                               // on descend : la barre s'en va
    else if (cumul < -12) regler(false);                         // on remonte : elle revient
  }, true);
  // 07/12/2026 : dès qu'un écran s'affiche (carte ouverte depuis une fiche, Accueil…), les deux barres reviennent :
  // un écran qui ne défile pas, comme la carte, ne doit jamais rester sans barres (on ne pouvait plus en sortir).
  new MutationObserver((ms) => { if (ms.some((m) => m.target.id && m.target.id.startsWith('screen-') && !m.target.hidden)) { cumul = 0; regler(false); } })
    .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  // Changer d'onglet ou ouvrir une page fait toujours revenir la barre
  document.addEventListener('click', (e) => { if (e.target.closest('nav.tabs, [data-tab]')) regler(false); }, true);
  // Ouvrir ou fermer une fiche (soirée, lieu, DJ) fait aussi revenir les deux barres (03/12/2026)
  document.addEventListener('click', (e) => { if (e.target.closest('[data-ag-fiche], [data-fil-dj], [data-page-club], [data-dj-pro], [data-linked-venue], [data-soiree-fermer], [data-dj-fermer], [data-ck-fiche], [data-sugg-lieu-sud], [data-sugg-disco], .sugg, .back, [data-soiree-carte], [data-carte-ll]')) { cumul = 0; regler(false); } }, true);
  // Capsule du haut : BANZIC, notifications, messages, profil (02/12/2026)
  const ico = {
    agenda: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/><path d="M8 14h2M14 14h2M8 17h2"/></svg>',
    saisons: '<img class="bh-saisons-logo" src="/img/banzic-saisons-logo-v2.webp" alt="" aria-hidden="true">',
    platine: '<svg viewBox="0 0 24 24"><rect x="2.5" y="4" width="19" height="16" rx="2.5"/><circle cx="10.5" cy="12" r="5"/><circle cx="10.5" cy="12" r="1.2"/><path d="M18.5 6.5v6.5l-3 2.5"/><circle cx="18.5" cy="6.5" r=".6"/></svg>',
    live: '<svg viewBox="0 0 24 24"><path d="M4 16v-4a8 8 0 0 1 16 0v4"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><path d="M10.5 12.5v3M13.5 11v6M12 10v8"/></svg>',
    soirees: '<svg viewBox="0 0 24 24"><path d="M6 3.5h12v17l-6-4.2-6 4.2z"/></svg>',
    boutique: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/></svg>',
    cloche: '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    msg: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>'
  };
  const trouverRubrique = (titre) => [...document.querySelectorAll('#accueil .acc-rub, #accueil section[aria-label]')].find((r) => { const t = r.querySelector('h2'), k = titre.toLowerCase(); return (t && t.textContent.trim().toLowerCase() === k) || (r.getAttribute('aria-label') || '').toLowerCase() === k; });
  const allerRubrique = (titre) => {
    const viser = () => { const r = trouverRubrique(titre); if (!r) return false; verrou = Date.now() + 1500; regler(false); r.scrollIntoView({ behavior: 'smooth', block: 'start' }); return true; };
    const accueil = document.querySelector('#screen-live:not([hidden]) #accueil:not([hidden])');
    if (accueil && viser()) return;
    const t = document.querySelector('nav.tabs [data-tab="live"]'); if (t) t.click();
    let n = 0; const essai = setInterval(() => { if (viser() || ++n > 20) clearInterval(essai); }, 150);
  };
  const ouvrirProfil = (puis) => { const t = document.querySelector('nav.tabs [data-tab="profil"]'); if (t) t.click(); if (puis) setTimeout(() => { const b = document.getElementById(puis); if (b) b.click(); }, 80); };
  const monter = () => {
    if (document.getElementById('barre-haut') || !document.querySelector('.app')) return;
    const h = document.createElement('div'); h.id = 'barre-haut'; h.setAttribute('role', 'navigation'); h.setAttribute('aria-label', 'Raccourcis');
    // 03/12/2026 : que des petits logos — Agenda, Saisons, Côté DJ, DJ en live (avec compteur), Boutique ; un repère sur le profil
    h.innerHTML = `<button type="button" class="bh-btn" data-bh-aller="Agenda" aria-label="Agenda">${ico.agenda}</button>
      <button type="button" class="bh-btn" data-bh-aller="Les saisons" aria-label="Les saisons">${ico.saisons}</button>
      <button type="button" class="bh-btn" data-bh-aller="Côté DJ" aria-label="Côté DJ">${ico.platine}</button>
      <button type="button" class="bh-btn" data-bh-aller="Mes soirées" aria-label="Mes soirées">${ico.soirees}<span class="bh-pastille" id="bh-nb-soirees"></span></button>
      <button type="button" class="bh-btn" data-bh="live" aria-label="Les DJ en live">${ico.live}<span class="bh-pastille" id="bh-nb-live"></span></button>
      <button type="button" class="bh-btn" data-bh-aller="Boutique BANZIC" aria-label="Boutique">${ico.boutique}</button><span class="bh-esp"></span>
      <button type="button" class="bh-btn bh-profil" data-bh="profil" aria-label="Mon profil"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><span class="bh-repere" id="bh-repere" hidden></span></button>`;
    document.querySelector('.app').appendChild(h);
    h.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
      // Agenda / Côté DJ : on reste sur l'accueil et on descend jusqu'à la rubrique dans le fil
      if (b.dataset.bhAller) { allerRubrique(b.dataset.bhAller); return; }
      if (b.dataset.bh === 'live') { const l = document.querySelector('[data-live-tous]'); if (l) l.click(); return; }
      ouvrirProfil(null); });
    // Pastilles et initiale reprises de l'appli (compteur du profil, pseudo)
    const maj = () => { try { const p = JSON.parse(localStorage.getItem('setly.profil') || 'null'); const i = document.getElementById('bh-initiale'); if (i && p && p.pseudo) i.textContent = p.pseudo.trim()[0].toUpperCase(); } catch (er) { /* */ }
      const nb = document.getElementById('nb-profil'), r = document.getElementById('bh-repere'); if (r) { const n = nb ? parseInt(nb.textContent, 10) || 0 : 0; r.hidden = !n; r.textContent = n ? (n > 9 ? '9+' : String(n)) : ''; } // 18/12/2026 : le nombre de notifications, sous le rond du profil
      const c = document.querySelector('#accueil .cd-ban-compte'), bl = document.getElementById('bh-nb-live'); if (bl) { const n = c ? parseInt(c.textContent, 10) || 0 : 0; bl.textContent = n ? String(n) : ''; }
      const ms = document.querySelector('#accueil .fs-messoirees .fs-tete p'), bs = document.getElementById('bh-nb-soirees'); if (bs) { const m = ms ? parseInt(ms.textContent, 10) || 0 : 0; bs.textContent = m ? String(m) : ''; } };
    maj(); setInterval(maj, 3000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', monter); else monter();
})();
