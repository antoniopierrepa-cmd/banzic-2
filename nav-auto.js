/* Barre du bas qui se cache quand on descend dans une page et revient dès qu'on remonte (02/12/2026). */
(() => {
  const derniers = new WeakMap(); let cachee = false, cumul = 0;
  const nav = () => document.querySelector('nav.tabs');
  const regler = (c) => { const n = nav(); if (!n || c === cachee) return; if (c) n.style.setProperty('--nav-h', n.offsetHeight + 'px'); cachee = c; n.classList.toggle('nav-cachee', c); };
  document.addEventListener('scroll', (e) => {
    const t = e.target === document ? document.scrollingElement : e.target;
    if (!t || !(t instanceof Element) || t.closest && t.closest('.fs-rang, .dc-rail.horizontal, .top-rangee, .ag-jours')) return;
    const y = t.scrollTop, avant = derniers.has(t) ? derniers.get(t) : y; derniers.set(t, y);
    const d = y - avant; if (!d) return;
    if (y < 40) { cumul = 0; regler(false); return; }          // tout en haut : la barre est toujours là
    cumul = Math.sign(d) === Math.sign(cumul) ? cumul + d : d;
    if (cumul > 24) regler(true);                               // on descend : la barre s'en va
    else if (cumul < -12) regler(false);                         // on remonte : elle revient
  }, true);
  // Changer d'onglet ou ouvrir une page fait toujours revenir la barre
  document.addEventListener('click', (e) => { if (e.target.closest('nav.tabs, [data-tab]')) regler(false); }, true);
})();
