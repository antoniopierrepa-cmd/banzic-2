/* Accès permanent aux documents depuis le bas de l’accueil. */
(() => {
  const accueil = document.getElementById('accueil');
  if (!accueil) return;
  function insertLegalNavigation() {
    if (!accueil.children.length || accueil.querySelector('[data-legal-navigation]')) return;
    const nav = document.createElement('nav');
    nav.dataset.legalNavigation = 'true';
    nav.setAttribute('aria-label', 'Informations légales');
    nav.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:center;gap:12px 20px;margin:26px 16px 12px;padding:20px 8px 26px;border-top:1px solid #66513c;font:12px/1.5 system-ui,sans-serif;';
    for (const [label, href] of [['Mentions légales','mentions-legales.html'],['Confidentialité','confidentialite.html'],['CGU / Charte','cgu.html']]) {
      const a = document.createElement('a');
      a.href = href; a.textContent = label;
      a.style.cssText = 'color:#edce9a;text-decoration:underline;text-underline-offset:3px;padding:8px 0;';
      nav.append(a);
    }
    accueil.append(nav);
  }
  new MutationObserver(insertLegalNavigation).observe(accueil, {childList:true});
  insertLegalNavigation();
})();
