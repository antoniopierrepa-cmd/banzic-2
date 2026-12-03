// Vue 3D de la Carte : globe + carte inclinée (MapLibre), ouverte par le bouton « 3D » à côté de Nuit / Satellite.
// La carte 2D (Leaflet) ne change pas : cette vue s'ouvre par-dessus, avec les mêmes soirées (window.__carte3d dans app.js).
(function () {
  'use strict';
  const LIB = 'lib/maplibre-gl-5.24.0';
  const STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
  const STYLE_SECOURS = { version: 8, sources: {}, layers: [{ id: 'mer', type: 'background', paint: { 'background-color': '#0e2a3d' } }] };
  let chargement = null, carte = null, marqueurs = [], source = null;

  const charger = () => chargement ||= new Promise((ok, ko) => {
    if (window.maplibregl) return ok();
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = LIB + '.css'; document.head.appendChild(css);
    const s = document.createElement('script'); s.src = LIB + '.js'; s.onload = ok; s.onerror = () => { chargement = null; s.remove(); ko(new Error('maplibre')); };
    document.head.appendChild(s);
  });

  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function construire() {
    let v = document.getElementById('vue3d');
    if (v) return v;
    v = document.createElement('div');
    v.id = 'vue3d'; v.hidden = true; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', 'Carte en 3D');
    v.innerHTML = `<div class="v3-carte" id="v3-carte"></div>
      <div class="v3-haut">
        <button type="button" class="v3-retour" data-v3="fermer" aria-label="Revenir à la carte 2D"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>Carte 2D</button>
        <div class="v3-vues" role="group" aria-label="Vue">
          <button type="button" class="seg" data-v3="globe">Globe</button><button type="button" class="seg" data-v3="plat">À plat</button><button type="button" class="seg on" data-v3="biais">En biais</button>
        </div>
      </div>
      <p class="v3-aide" id="v3-aide">Deux doigts vers le haut pour incliner, tourne-les pour pivoter.</p>
      <div class="v3-fiche" id="v3-fiche" hidden></div>
      <p class="v3-msg" id="v3-msg" hidden></p>`;
    document.body.appendChild(v);
    v.addEventListener('click', (e) => {
      const b = e.target.closest('[data-v3]'); if (!b) return;
      const a = b.dataset.v3;
      if (a === 'fermer') fermer();
      else if (a === 'voir') { const cle = b.dataset.cle; fermer(); if (source && source.ouvrir) source.ouvrir(cle); }
      else vue(a);
    });
    return v;
  }

  const zoomMl = (z) => Math.max(0, z - 1);   // Leaflet (tuiles 256 px) → MapLibre (512 px)
  let cible = null;
  function vue(nom) {
    if (!carte || !cible) return;
    document.querySelectorAll('#vue3d [data-v3].seg').forEach((b) => b.classList.toggle('on', b.dataset.v3 === nom));
    const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = nom === 'globe' ? { center: [cible.lng, cible.lat], zoom: 1.4, pitch: 0, bearing: 0 }
      : nom === 'plat' ? { center: [cible.lng, cible.lat], zoom: cible.zoom, pitch: 0, bearing: 0 }
      : { center: [cible.lng, cible.lat], zoom: cible.zoom + 0.4, pitch: 60, bearing: -20 };
    if (reduit) carte.jumpTo(t); else carte.flyTo({ ...t, duration: nom === 'globe' ? 3000 : 2200, essential: true });
  }

  function fiche(p) {
    const el = document.getElementById('v3-fiche');
    el.innerHTML = `<b>${esc(p.lieu || p.titre)}</b>${p.titre && p.titre !== p.lieu ? `<small>${esc(p.titre)}</small>` : ''}
      <span class="v3-bas">${p.st ? `<span class="ck-st ck-st-${esc(p.st[1])}"><i></i>${esc(p.st[0])}</span>` : ''}${p.heure ? `<span>${esc(p.heure)}</span>` : ''}</span>
      <button type="button" class="v3-voir" data-v3="voir" data-cle="${esc(p.fiche)}">Voir la soirée ›</button>`;
    el.hidden = false;
  }

  function poser() {
    marqueurs.forEach((m) => m.remove()); marqueurs = [];
    if (!source) return;
    source.points.forEach((p) => {
      const el = document.createElement('button');
      el.type = 'button'; el.className = p.cls + ' v3-vinyle'; el.innerHTML = p.html; el.title = p.titre; el.setAttribute('aria-label', p.titre);
      el.addEventListener('click', (e) => { e.stopPropagation(); fiche(p); });
      marqueurs.push(new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(carte));
    });
    const m = source.moi;
    if (m && Number.isFinite(m.lat)) {
      const el = document.createElement('div'); el.className = 'moi-pin v3-moi'; el.innerHTML = '<i></i>';
      marqueurs.push(new maplibregl.Marker({ element: el }).setLngLat([m.lng, m.lat]).addTo(carte));
    }
  }

  function ouvrir() {
    source = window.__carte3d && window.__carte3d();
    if (!source) return;
    const v = construire(), msg = document.getElementById('v3-msg');
    v.hidden = false; document.documentElement.classList.add('vue3d-ouverte');
    document.getElementById('v3-fiche').hidden = true;
    msg.hidden = false; msg.textContent = 'Chargement de la vue 3D…';
    cible = { lat: source.lat, lng: source.lng, zoom: zoomMl(source.zoom) };
    charger().then(() => {
      msg.hidden = true;
      if (!carte) {
        carte = new maplibregl.Map({ container: 'v3-carte', style: STYLE, center: [cible.lng, cible.lat], zoom: 1.4, maxPitch: 80, attributionControl: { compact: true } });
        carte.on('style.load', () => { try { carte.setProjection({ type: 'globe' }); } catch (e) { /* ancien navigateur : carte plate */ } });
        carte.on('click', () => { document.getElementById('v3-fiche').hidden = true; });
        // Fond de carte injoignable (réseau, aperçu) : globe uni de secours, les soirées restent visibles
        let secours = false;
        const passerAuSecours = () => { if (secours || carte.isStyleLoaded()) return; secours = true; carte.setStyle(STYLE_SECOURS); };
        carte.on('error', (e) => { console.warn('Vue 3D', e && e.error); passerAuSecours(); });
        setTimeout(passerAuSecours, 8000);
        poser();
        carte.once('style.load', () => setTimeout(() => vue('biais'), 500));
      } else {
        carte.resize(); carte.jumpTo({ center: [cible.lng, cible.lat], zoom: 1.4, pitch: 0, bearing: 0 });
        poser(); setTimeout(() => vue('biais'), 400);
      }
    }).catch(() => { msg.textContent = 'La vue 3D n’a pas pu se charger. Vérifie ta connexion.'; });
  }

  function fermer() {
    const v = document.getElementById('vue3d'); if (!v) return;
    if (carte && source && source.retour && carte.getZoom() > 3) { const c = carte.getCenter(); source.retour(c.lat, c.lng, Math.round(carte.getZoom() + 1)); }
    v.hidden = true; document.documentElement.classList.remove('vue3d-ouverte');
  }

  function bouton() {
    const haut = document.querySelector('#screen-map .haut-carte');
    if (!haut || haut.querySelector('.btn-3d')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn-3d'; b.setAttribute('aria-label', 'Voir la carte en 3D, globe et vue en biais');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" fill="none" stroke="currentColor" stroke-width="1.6"/></svg><span>3D</span>';
    b.addEventListener('click', ouvrir);
    haut.appendChild(b);
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.documentElement.classList.contains('vue3d-ouverte')) fermer(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bouton); else bouton();
})();
