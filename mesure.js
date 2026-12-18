// Banzic · mesure d'audience anonyme (18/12/2026) : quels écrans et quelles rubriques les visiteurs regardent,
// ce qu'ils touchent, d'où ils arrivent et combien de temps ils restent. Aucune donnée personnelle :
// pas de compte, pas de texte tapé, pas de position. Un numéro tiré au hasard par ouverture de l'appli.
(function () {
  const C = window.BANZIC_DB; if (!C || !window.fetch) return;
  if (/^(localhost|127\.|192\.168\.)/.test(location.hostname) || navigator.webdriver) return;
  let visite; try { visite = sessionStorage.getItem('bz-visite'); if (!visite) { visite = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)); sessionStorage.setItem('bz-visite', visite); } } catch { visite = Date.now().toString(36) + Math.random().toString(36).slice(2); }
  const mobile = /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent);
  const connecte = () => { try { return !!JSON.parse(localStorage.getItem('setly.session') || 'null'); } catch { return false; } };
  const ecran = () => { const v = document.querySelector('[id^="screen-"]:not([hidden])'); const dj = document.querySelector('#sheet-dj:not([hidden]) #dj-body .pc-page'); return dj ? 'fiche-dj' : (v ? v.id.replace('screen-', '') : 'accueil'); };
  const court = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
  let file = [], debut = Date.now(), ecranVu = '';
  const envoyer = (garder) => {
    if (!file.length) return; const lot = file.splice(0, 50);
    fetch(C.url + '/rest/v1/clics', { method: 'POST', keepalive: !!garder, headers: { apikey: C.cle, Authorization: 'Bearer ' + C.cle, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(lot) }).catch(() => {});
  };
  const noter = (type, x) => { file.push(Object.assign({ visite, type, ecran: ecran(), mobile, connecte: connecte() }, x || {})); if (file.length >= 20) envoyer(); };

  // Arrivée : d'où vient le visiteur (Instagram, TikTok, Google…, seulement le nom du site)
  let prov = ''; try { prov = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; } catch { /* rien */ }
  if (prov === location.hostname.replace(/^www\./, '')) prov = '';
  const utm = new URLSearchParams(location.search).get('utm_source');
  noter('arrivee', { provenance: court(utm || prov || 'direct', 80) });

  // Changement d'écran (Accueil, Check-in, Agenda, Carte, fiche DJ…)
  setInterval(() => { const e = ecran(); if (e !== ecranVu) { if (ecranVu) noter('ecran'); ecranVu = e; } }, 1500);

  // Ce qu'on touche : le nom de l'élément (attribut data-…, ou son libellé) et la rubrique où il se trouve
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('a, button, [role="button"], [role="tab"], summary, [data-dj-pro], [data-lieu], [data-ag-fiche]'); if (!el) return;
    if (el.closest('input, textarea, [contenteditable]')) return;
    const attr = [...el.attributes].find((a) => a.name.startsWith('data-') && !/^data-(photo|fallback|i18n|deplie|etat)/.test(a.name));
    let cible = attr ? attr.name.slice(5) + (attr.value && attr.value.length < 60 ? '=' + attr.value : '') : (el.getAttribute('aria-label') || el.textContent);
    if (el.tagName === 'A' && el.href && !attr) { try { const u = new URL(el.href); if (u.hostname !== location.hostname) cible = 'lien:' + u.hostname.replace(/^www\./, ''); } catch { /* rien */ } }
    const sec = el.closest('section, .acc-rub, [aria-label]');
    const titre = sec && (sec.querySelector('h2, h3') || {}).textContent || (sec && sec.getAttribute('aria-label')) || '';
    noter('clic', { cible: court(cible, 120), rubrique: court(titre, 80) });
  }, true);

  // Départ : temps passé dans l'appli (on compte seulement le temps où l'écran est visible)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { noter('depart', { secondes: Math.min(86400, Math.round((Date.now() - debut) / 1000)) }); envoyer(true); }
    else debut = Date.now();
  });
  setInterval(() => envoyer(), 10000);
})();
