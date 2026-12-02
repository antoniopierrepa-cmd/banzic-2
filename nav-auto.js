/* Barre du bas qui se cache quand on descend dans une page et revient dès qu'on remonte (02/12/2026). */
(() => {
  const derniers = new WeakMap(); let cachee = false, cumul = 0;
  const nav = () => document.querySelector('nav.tabs');
  const regler = (c) => { const n = nav(); if (!n || c === cachee) return; if (c) n.style.setProperty('--nav-h', n.offsetHeight + 'px'); cachee = c; n.classList.toggle('nav-cachee', c); const h = document.getElementById('barre-haut'); if (h) h.classList.toggle('cachee', c); };
  document.addEventListener('scroll', (e) => {
    const t = e.target === document ? document.scrollingElement : e.target;
    if (!t || !(t instanceof Element) || t.closest && t.closest('.fs-rang, .dc-rail.horizontal, .top-rangee, .ag-jours')) return;
    const y = t.scrollTop, avant = derniers.has(t) ? derniers.get(t) : 0; derniers.set(t, y);
    const d = y - avant; if (!d) return;
    if (y < 40) { cumul = 0; regler(false); return; }          // tout en haut : la barre est toujours là
    cumul = Math.sign(d) === Math.sign(cumul) ? cumul + d : d;
    if (cumul > 24) regler(true);                               // on descend : la barre s'en va
    else if (cumul < -12) regler(false);                         // on remonte : elle revient
  }, true);
  // Changer d'onglet ou ouvrir une page fait toujours revenir la barre
  document.addEventListener('click', (e) => { if (e.target.closest('nav.tabs, [data-tab]')) regler(false); }, true);
  // Capsule du haut : BANZIC, notifications, messages, profil (02/12/2026)
  const ico = {
    cloche: '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    msg: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>'
  };
  const ouvrirProfil = (puis) => { const t = document.querySelector('nav.tabs [data-tab="profil"]'); if (t) t.click(); if (puis) setTimeout(() => { const b = document.getElementById(puis); if (b) b.click(); }, 80); };
  const monter = () => {
    if (document.getElementById('barre-haut') || !document.querySelector('.app')) return;
    const h = document.createElement('div'); h.id = 'barre-haut'; h.setAttribute('role', 'navigation'); h.setAttribute('aria-label', 'Raccourcis');
    h.innerHTML = `<button type="button" class="bh-logo" aria-label="Accueil BANZIC"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="#FF8A3D" stroke-width="1.6" stroke-dasharray="44 9" stroke-linecap="round"/><circle cx="12" cy="12" r="6" fill="none" stroke="#FF8A3D" stroke-width="1.6"/><circle cx="12" cy="12" r="2" fill="#FF8A3D"/></svg>BANZIC</button>
      <button type="button" class="bh-btn" data-bh="cloche" aria-label="Notifications">${ico.cloche}<span class="bh-pastille" id="bh-nb-notifs"></span></button>
      <button type="button" class="bh-btn" data-bh="msg" aria-label="Messages">${ico.msg}<span class="bh-pastille" id="bh-nb-msg"></span></button>
      <button type="button" class="bh-btn bh-profil" data-bh="profil" aria-label="Mon profil"><span id="bh-initiale">P</span></button>`;
    document.querySelector('.app').appendChild(h);
    h.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('bh-logo')) { const t = document.querySelector('nav.tabs [data-tab="live"]'); if (t) t.click(); return; }
      ouvrirProfil(b.dataset.bh === 'cloche' ? 'ent-cloche' : b.dataset.bh === 'msg' ? 'ent-msg' : null); });
    // Pastilles et initiale reprises de l'appli (compteur du profil, pseudo)
    const maj = () => { try { const p = JSON.parse(localStorage.getItem('setly.profil') || 'null'); const i = document.getElementById('bh-initiale'); if (i && p && p.pseudo) i.textContent = p.pseudo.trim()[0].toUpperCase(); } catch (er) { /* */ }
      const nb = document.getElementById('nb-profil'), b = document.getElementById('bh-nb-notifs'); if (nb && b) b.textContent = (nb.textContent || '').trim(); };
    maj(); setInterval(maj, 5000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', monter); else monter();
})();
