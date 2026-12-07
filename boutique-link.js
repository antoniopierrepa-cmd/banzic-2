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
    }
  }
  new MutationObserver(linkShop).observe(accueil, {childList: true, subtree: true});
  linkShop();
})();
