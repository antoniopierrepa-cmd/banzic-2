/* Lien de la boutique fourni par le propriétaire de Banzic. */
(() => {
  const url = 'https://mago-shop.com/';
  const accueil = document.getElementById('accueil');
  if (!accueil) return;
  function linkShop() {
    const section = accueil.querySelector('[aria-label="Boutique BANZIC"]');
    if (!section || section.dataset.shopLinked) return;
    section.dataset.shopLinked = 'true';
    const label = section.querySelector('.fs-tete p');
    if (label) {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = label.textContent;
      link.style.color = 'inherit';
      label.replaceChildren(link);
    }
    const banner = section.querySelector('.cd-ban-boutique');
    if (banner) {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', 'Ouvrir la boutique officielle');
      banner.replaceWith(link);
      link.append(banner);
      banner.style.position = 'relative';
      const badge = document.createElement('span');
      badge.className = 'mago-shop-badge';
      badge.style.cssText = 'position:absolute;right:14px;bottom:14px;z-index:2;display:flex;flex-direction:column;align-items:center;gap:8px;padding:13px 16px;background:#fff;border:1px solid #e8c889;border-radius:4px;box-shadow:0 4px 20px #0005;color:#182022;max-width:48%;box-sizing:border-box;';
      const logo = document.createElement('img');
      logo.src = 'https://mago-shop.com/wp-content/uploads/2026/06/Logo-Mago-shop-300x97.png';
      logo.alt = 'Mago Shop';
      logo.style.cssText = 'display:block;width:110px;max-width:100%;height:auto;object-fit:contain;position:static;filter:none;opacity:1;transform:none;';
      const cta = document.createElement('span');
      cta.textContent = 'Voir la boutique ↗';
      cta.style.cssText = 'font:600 11px/1.3 sans-serif;letter-spacing:.02em;white-space:nowrap;';
      badge.append(logo, cta);
      banner.append(badge);
    }
  }
  new MutationObserver(linkShop).observe(accueil, {childList: true, subtree: true});
  linkShop();
})();
