// Banzic : la Carte tourne sur MapLibre (plan incliné fixe) au lieu de Leaflet.
// Ce fichier recrée la petite partie de l'API Leaflet (window.L) qu'utilise app.js,
// pour que tout le code de la carte (vinyles, pins DJ, spots, bulles, Ma position…) reste le même.
// Les niveaux de zoom restent ceux de Leaflet dans app.js : MapLibre = Leaflet − 1 (tuiles de 512 px).
(function () {
  'use strict';
  const ML = window.maplibregl;
  if (!ML) return;
  const DZ = 1, INCLINAISON = 45, TIGE = 34;
  const ZOOM_MAX = 13; // limite de zoom (quartier) : plus près, la carte se figeait sur iPhone
  // Si le fond ne charge pas, un fond uni prend le relais
  // Fond noir léger : images Esri gris foncé assombries (bien moins lourd à dessiner qu'une carte vectorielle), noms des villes par-dessus
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/';
  // Essai « sol nu » : aucun détail de carte, juste un sol sombre avec une grille très légère pour sentir l'inclinaison
  const grille = [];
  for (let x = -180; x <= 180; x += 0.1) grille.push([[x, -85], [x, 85]]);
  for (let y = -85; y <= 85; y += 0.1) grille.push([[-180, y], [180, y]]);
  const STYLE_NUIT = { version: 8, sources: { grille: { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: grille } } } },
    layers: [{ id: 'bz-fond', type: 'background', paint: { 'background-color': '#07060f' } },
      { id: 'grille', type: 'line', source: 'grille', minzoom: 8, paint: { 'line-color': '#B58CFF', 'line-opacity': .07, 'line-width': 1 } }] };
  const STYLE_SECOURS = { version: 8, sources: {}, layers: [{ id: 'bz-fond', type: 'background', paint: { 'background-color': '#0b1222' } }] };
  const zIn = (z) => z - DZ, zOut = (z) => z + DZ;

  // ---------- Géométrie
  class Point {
    constructor(x, y) { this.x = x; this.y = y; }
    equals(p) { return !!p && Math.abs(p.x - this.x) < 1e-9 && Math.abs(p.y - this.y) < 1e-9; }
    add(p) { return new Point(this.x + p.x, this.y + p.y); }
    subtract(p) { return new Point(this.x - p.x, this.y - p.y); }
    distanceTo(p) { return Math.hypot(p.x - this.x, p.y - this.y); }
  }
  class LatLng {
    constructor(lat, lng) { this.lat = +lat; this.lng = +lng; }
    equals(o) { o = latLng(o); return !!o && Math.abs(o.lat - this.lat) < 1e-9 && Math.abs(o.lng - this.lng) < 1e-9; }
    toBounds(taille) {
      const dLat = 180 * taille / 40075017, dLng = dLat / Math.cos(Math.PI / 180 * this.lat);
      return new LatLngBounds([this.lat - dLat, this.lng - dLng], [this.lat + dLat, this.lng + dLng]);
    }
    distanceTo(o) {
      o = latLng(o); const R = 6371000, r = Math.PI / 180, a = Math.sin((o.lat - this.lat) * r / 2) ** 2 + Math.cos(this.lat * r) * Math.cos(o.lat * r) * Math.sin((o.lng - this.lng) * r / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(a));
    }
  }
  function latLng(a, b) {
    if (a instanceof LatLng) return a;
    if (Array.isArray(a)) return new LatLng(a[0], a[1]);
    if (a && typeof a === 'object' && 'lat' in a) return new LatLng(a.lat, 'lng' in a ? a.lng : a.lon);
    if (b !== undefined) return new LatLng(a, b);
    return null;
  }
  class LatLngBounds {
    constructor(a, b) { this._sw = null; this._ne = null; (b ? [a, b] : (a || [])).forEach((p) => this.extend(p)); }
    extend(p) {
      if (p instanceof LatLngBounds) { if (p.isValid()) { this.extend(p._sw); this.extend(p._ne); } return this; }
      p = latLng(p); if (!p) return this;
      if (!this._sw) { this._sw = new LatLng(p.lat, p.lng); this._ne = new LatLng(p.lat, p.lng); }
      else { this._sw.lat = Math.min(this._sw.lat, p.lat); this._sw.lng = Math.min(this._sw.lng, p.lng); this._ne.lat = Math.max(this._ne.lat, p.lat); this._ne.lng = Math.max(this._ne.lng, p.lng); }
      return this;
    }
    isValid() { return !!this._sw; }
    getSouthWest() { return this._sw; } getNorthEast() { return this._ne; }
    getNorthWest() { return new LatLng(this._ne.lat, this._sw.lng); } getSouthEast() { return new LatLng(this._sw.lat, this._ne.lng); }
    getWest() { return this._sw.lng; } getEast() { return this._ne.lng; } getSouth() { return this._sw.lat; } getNorth() { return this._ne.lat; }
    getCenter() { return new LatLng((this._sw.lat + this._ne.lat) / 2, (this._sw.lng + this._ne.lng) / 2); }
    contains(o) {
      if (!this._sw) return false;
      if (o instanceof LatLngBounds) return this.contains(o._sw) && this.contains(o._ne);
      o = latLng(o); if (!o) return false;
      return o.lat >= this._sw.lat && o.lat <= this._ne.lat && o.lng >= this._sw.lng && o.lng <= this._ne.lng;
    }
    intersects(b) { return !!(b && b._sw && this._sw) && b._ne.lat >= this._sw.lat && b._sw.lat <= this._ne.lat && b._ne.lng >= this._sw.lng && b._sw.lng <= this._ne.lng; }
    pad(r) { const h = (this._ne.lat - this._sw.lat) * r, w = (this._ne.lng - this._sw.lng) * r; return new LatLngBounds([this._sw.lat - h, this._sw.lng - w], [this._ne.lat + h, this._ne.lng + w]); }
  }
  const latLngBounds = (a, b) => (a instanceof LatLngBounds ? a : new LatLngBounds(a, b));
  const enMl = (b) => [[b._sw.lng, b._sw.lat], [b._ne.lng, b._ne.lat]];

  // ---------- Événements
  class Evented {
    on(types, fn, ctx) { types.split(' ').forEach((t) => { (this._ev ||= {})[t] ||= []; this._ev[t].push({ fn, ctx }); }); return this; }
    off(types, fn) {
      if (!this._ev) return this;
      if (!types) { this._ev = {}; return this; }
      types.split(' ').forEach((t) => { if (!this._ev[t]) return; this._ev[t] = fn ? this._ev[t].filter((h) => h.fn !== fn) : []; });
      return this;
    }
    once(t, fn) { const w = (e) => { this.off(t, w); fn.call(this, e); }; return this.on(t, w); }
    fire(t, data) { ((this._ev && this._ev[t]) || []).slice().forEach((h) => h.fn.call(h.ctx || this, Object.assign({ type: t, target: this }, data))); return this; }
    listens(t) { return !!(this._ev && this._ev[t] && this._ev[t].length); }
  }

  class Layer extends Evented {
    addTo(cible) { cible.addLayer(this); return this; }
    remove() { if (this._parent) this._parent.removeLayer(this); return this; }
    bindPopup(c) { this.__bulle = c; return this; }
    unbindPopup() { this.__bulle = null; return this; }
    openPopup() { return this; }
    closePopup() { return this; }
    getPopup() { return null; }
    _ajout() {} _retrait() {}
  }

  // ---------- Icônes et repères (les mêmes divIcon qu'avant : même HTML, même CSS)
  class DivIcon { constructor(o) { this.options = Object.assign({ iconSize: [12, 12], className: 'leaflet-div-icon', html: '' }, o); } }

  class Marker extends Layer {
    constructor(ll, o) { super(); this._ll = latLng(ll); this.options = Object.assign({}, o); }
    getLatLng() { return this._ll; }
    setLatLng(ll) { this._ll = latLng(ll); if (this._mk) this._mk.setLngLat([this._ll.lng, this._ll.lat]); return this; }
    setIcon(i) { this.options.icon = i; if (this._map) { const m = this._map; this._retrait(); this._ajout(m); } return this; }
    getElement() { return this._el || null; }
    setZIndexOffset(z) { this.options.zIndexOffset = z; if (this._el) this._el.style.zIndex = String(500 + (z || 0)); return this; }
    _ajout(m) {
      const ic = (this.options.icon && this.options.icon.options) || { className: 'leaflet-div-icon', iconSize: [12, 12], html: '' };
      const t = ic.iconSize || [12, 12], a = ic.iconAnchor || [t[0] / 2, t[1] / 2];
      const el = document.createElement('div');
      el.className = 'leaflet-marker-icon ' + (ic.className || '');
      el.style.width = t[0] + 'px'; el.style.height = t[1] + 'px';
      el.style.position = 'absolute'; // jamais remplacé par le CSS de l'appli : sinon les points se décalent les uns les autres
      el.innerHTML = ic.html || '';
      if (this.options.title) el.title = this.options.title;
      if (this.options.alt) el.setAttribute('aria-label', this.options.alt);
      if (this.options.keyboard !== false) { el.tabIndex = 0; el.setAttribute('role', 'button'); }
      el.style.zIndex = String(500 + (this.options.zIndexOffset || 0));
      const pt = (e) => { e.stopPropagation(); this.fire('click', { latlng: this._ll, originalEvent: e }); };
      el.addEventListener('click', pt);
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pt(e); } });
      el.addEventListener('mouseover', (e) => this.fire('mouseover', { latlng: this._ll, originalEvent: e }));
      el.addEventListener('mouseout', (e) => this.fire('mouseout', { latlng: this._ll, originalEvent: e }));
      this._el = el; this._map = m;
      // Soirées (vinyles) : la bulle tient en l'air au bout d'une tige lumineuse, posée sur le point exact de la soirée
      const pin = /\bbz-pin-gps\b/.test(ic.className || ''), soiree = pin || /\bbz-vinyle-marker\b/.test(ic.className || ''), tige = pin ? 16 : soiree ? TIGE : 0;
      if (soiree) { el.classList.add('bz-en-l-air'); el.insertAdjacentHTML('beforeend', `<span class="bz-tige" style="height:${tige}px" aria-hidden="true"><i></i></span>`); }
      const auSol = /\bbz-ville-sol\b/.test(ic.className || '');
      this._mk = new ML.Marker(auSol ? { element: el, anchor: 'center', pitchAlignment: 'map', rotationAlignment: 'map' } : { element: el, anchor: 'top-left', offset: [-a[0], -a[1] - tige] }).setLngLat([this._ll.lng, this._ll.lat]).addTo(m.ml);
      // Soirée en cours : onde de choc au sol, au rythme boum-boum
      // Soirée en cours : onde de choc au sol (animation CSS, ne redessine pas la carte), écrasée selon l'inclinaison
      if (soiree && /\bbz-(pin-live|vinyle-en-cours)\b/.test(ic.className || '')) el.insertAdjacentHTML('afterbegin', `<span class="bz-onde" style="left:${a[0]}px;top:${t[1] + tige}px" aria-hidden="true"><i></i><i></i><b></b></span>`);
    }
    _retrait() { if (this._mk) this._mk.remove(); this._mk = null; this._el = null; this._map = null; }
  }

  // ---------- Traits et cercles : une seule source GeoJSON pour toute la carte
  let nFig = 0;
  class Figure extends Layer {
    constructor(o) { super(); this.options = Object.assign({ color: '#3388ff', weight: 3, opacity: 1 }, o); this._id = ++nFig; }
    _ajout(m) { this._map = m; m._figs.set(this._id, this); m._majFigs(); }
    _retrait() { if (this._map) { this._map._figs.delete(this._id); this._map._majFigs(); } this._map = null; }
  }
  class Polyline extends Figure {
    constructor(pts, o) { super(o); this._pts = (pts || []).map((p) => latLng(p)); }
    getLatLngs() { return this._pts; }
    _features() {
      const o = this.options;
      return [{ type: 'Feature', properties: { k: o.dashArray ? 'tiret' : 'ligne', c: o.color, w: o.weight, o: o.opacity }, geometry: { type: 'LineString', coordinates: this._pts.map((p) => [p.lng, p.lat]) } }];
    }
  }
  class Circle extends Figure {
    constructor(ll, o) { super(Object.assign({ radius: 10, fillOpacity: .2 }, o)); this._ll = latLng(ll); }
    getLatLng() { return this._ll; }
    _features() {
      const o = this.options, c = this._ll, r = o.radius, pts = [];
      for (let i = 0; i <= 48; i++) { const a = i / 48 * 2 * Math.PI; pts.push([c.lng + r * Math.cos(a) / (111320 * Math.cos(c.lat * Math.PI / 180)), c.lat + r * Math.sin(a) / 110574]); }
      const geo = { type: 'Polygon', coordinates: [pts] };
      return [{ type: 'Feature', properties: { k: 'zone', c: o.fillColor || o.color, o: o.fillOpacity }, geometry: geo },
        { type: 'Feature', properties: { k: 'ligne', c: o.color, w: o.weight, o: o.opacity }, geometry: { type: 'LineString', coordinates: pts } }];
    }
  }

  // ---------- Groupes de couches
  class LayerGroup extends Layer {
    constructor(liste) { super(); this._couches = new Set(); (liste || []).forEach((l) => this.addLayer(l)); }
    addLayer(l) { if (this._couches.has(l)) return this; this._couches.add(l); l._parent = this; if (this._map) l._ajout(this._map); return this; }
    removeLayer(l) { if (!this._couches.has(l)) return this; this._couches.delete(l); l._retrait(); l._parent = null; return this; }
    hasLayer(l) { return this._couches.has(l); }
    clearLayers() { this._couches.forEach((l) => { l._retrait(); l._parent = null; }); this._couches.clear(); return this; }
    eachLayer(fn, ctx) { this._couches.forEach((l) => fn.call(ctx, l)); return this; }
    getLayers() { return [...this._couches]; }
    _ajout(m) { this._map = m; this._couches.forEach((l) => l._ajout(m)); }
    _retrait() { this._couches.forEach((l) => l._retrait()); this._map = null; }
  }

  // ---------- Fonds de carte en tuiles (Esri nuit / satellite, comme avant)
  let nTuile = 0;
  class TileLayer extends Layer {
    constructor(url, o) { super(); this._url = url; this.options = Object.assign({ maxZoom: 18 }, o); this._id = 'bz-tuiles-' + (++nTuile); }
    bringToBack() { return this; }
    _ajout(m) { this._map = m; m._quandPret(() => { if (this._map !== m) return; m._ajouterTuiles(this); }); }
    _retrait() { if (this._map) this._map._retirerTuiles(this); this._map = null; }
  }

  // ---------- Bulles (popups) : même structure HTML que Leaflet, pour garder le CSS de l'appli
  class Popup extends Layer {
    constructor(o) { super(); this.options = Object.assign({ offset: [0, 7], maxWidth: 300, minWidth: 50, closeButton: true, className: '' }, o); }
    setLatLng(ll) { this._ll = latLng(ll); if (this._p) this._p.setLngLat([this._ll.lng, this._ll.lat]); return this; }
    getLatLng() { return this._ll; }
    setContent(html) { this._html = html; if (this._contenu) this._contenu.innerHTML = html; return this; }
    getElement() { return this._p ? this._p.getElement() : null; }
    isOpen() { return !!this._p; }
    openOn(m) { m.openPopup(this); return this; }
    _ouvrir(m) {
      const o = this.options, emb = document.createElement('div');
      emb.className = 'leaflet-popup-content-wrapper';
      const c = document.createElement('div'); c.className = 'leaflet-popup-content'; c.innerHTML = this._html || '';
      emb.appendChild(c); this._contenu = c; this._map = m;
      const off = o.offset || [0, 0];
      this._p = new ML.Popup({ closeButton: false, closeOnClick: false, closeOnMove: false, focusAfterOpen: false, anchor: 'bottom', maxWidth: 'none', offset: [off[0], off[1] - 6], className: 'leaflet-popup ' + (o.className || '') })
        .setLngLat([this._ll.lng, this._ll.lat]).setDOMContent(emb).addTo(m.ml);
      requestAnimationFrame(() => this._recadrer());
    }
    _recadrer() {
      const el = this.getElement(), m = this._map; if (!el || !m) return;
      const o = this.options, a = o.autoPanPaddingTopLeft || [16, 16], b = o.autoPanPaddingBottomRight || [16, 16];
      const r = el.getBoundingClientRect(), c = m.ml.getContainer().getBoundingClientRect();
      let dx = 0, dy = 0;
      if (r.left < c.left + a[0]) dx = r.left - c.left - a[0]; else if (r.right > c.right - b[0]) dx = r.right - c.right + b[0];
      if (r.top < c.top + a[1]) dy = r.top - c.top - a[1]; else if (r.bottom > c.bottom - b[1]) dy = r.bottom - c.bottom + b[1];
      if (dx || dy) m.ml.panBy([dx, dy], { duration: 250 });
    }
    _fermer() { if (this._p) this._p.remove(); this._p = null; this._contenu = null; this._map = null; }
  }

  // ---------- La carte
  const FIGS = 'bz-figures';
  class Carte extends Evented {
    constructor(id, o) {
      super();
      const cont = typeof id === 'string' ? document.getElementById(id) : id;
      cont.classList.add('leaflet-container', 'bz-carte-ml');
      this._figs = new Map(); this._tuiles = []; this._file = []; this._pret = false; this._popup = null; this._premiereVue = true;
      this.ml = new ML.Map({
        container: cont,
        style: STYLE_NUIT,
        center: [2.35, 46.6], zoom: 4, pitch: INCLINAISON, minPitch: INCLINAISON, maxPitch: INCLINAISON, maxZoom: ZOOM_MAX, renderWorldCopies: false, attributionControl: o && o.attributionControl === false ? false : { compact: true },
        dragRotate: false, touchPitch: false, pitchWithRotate: false, fadeDuration: 0,
        // Moins lourd pour les téléphones (écrans x3) : évite que la carte se fige en zoomant
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2), maxTileCacheSize: 80, antialias: false, refreshExpiredTiles: false
      });
      let secours = false, fondSignale = false;
      const passerAuSecours = () => { if (secours || this.ml.isStyleLoaded()) return; secours = true; this.fire('fondko'); this.ml.setStyle(STYLE_SECOURS); };
      setTimeout(passerAuSecours, 8000);
      this.ml.on('style.load', () => {
        if (this.ml.getSource(FIGS)) return;
        this.ml.addSource(FIGS, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        const p = { 'line-color': ['get', 'c'], 'line-width': ['coalesce', ['get', 'w'], 2], 'line-opacity': ['coalesce', ['get', 'o'], 1] };
        this.ml.addLayer({ id: FIGS + '-zone', type: 'fill', source: FIGS, filter: ['==', ['get', 'k'], 'zone'], paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['coalesce', ['get', 'o'], .2] } });
        this.ml.addLayer({ id: FIGS + '-ligne', type: 'line', source: FIGS, filter: ['==', ['get', 'k'], 'ligne'], paint: p });
        this.ml.addLayer({ id: FIGS + '-tiret', type: 'line', source: FIGS, filter: ['==', ['get', 'k'], 'tiret'], paint: Object.assign({ 'line-dasharray': [2, 3] }, p) });
        this._pret = true; this._majFigs(); this.fire('fondok');
        this._tuiles.slice().forEach((x) => this._ajouterTuiles(x));
        const f = this._file; this._file = []; f.forEach((fn) => fn());
      });
      // Plan incliné fixe : on zoome et on se déplace, sans tourner ni changer l'inclinaison
      this.ml.touchZoomRotate.disableRotation(); this.ml.keyboard.disableRotation();
      const ecraser = () => cont.style.setProperty('--bz-ecrase', Math.max(.25, Math.cos(this.ml.getPitch() * Math.PI / 180)).toFixed(3));
      this.ml.on('pitch', ecraser); ecraser();
      this.ml.on('moveend', () => this.fire('moveend'));
      this.ml.on('zoomend', () => this.fire('zoomend'));
      this.ml.on('click', (e) => this.fire('click', { latlng: new LatLng(e.lngLat.lat, e.lngLat.lng) }));
      this.ml.on('sourcedata', (e) => { if (e.tile && !secours && !fondSignale) { fondSignale = true; this.fire('fondok'); } if (e.tile && e.sourceId) { const t = this._tuiles.find((x) => x._id === e.sourceId); if (t) t.fire('tileload'); } });
      this.ml.on('error', (e) => { if (!this.ml.isStyleLoaded()) passerAuSecours(); const t = e && e.sourceId && this._tuiles.find((x) => x._id === e.sourceId); if (t) t.fire('tileerror'); });
    }
    _quandPret(fn) { if (this._pret) fn(); else this._file.push(fn); }
    _majFigs() {
      if (!this._pret) return;
      const s = this.ml.getSource(FIGS); if (!s) return;
      const features = []; this._figs.forEach((f) => features.push(...f._features()));
      s.setData({ type: 'FeatureCollection', features });
    }
    _ajouterTuiles(t) {
      if (!this._tuiles.includes(t)) this._tuiles.push(t);
      if (!this.ml.isStyleLoaded() || this.ml.getSource(t._id)) return; // style en cours de changement : remis au prochain style.load
      this.ml.addSource(t._id, { type: 'raster', tiles: [t._url.replace('{s}', 'a')], tileSize: 256, maxzoom: t.options.maxZoom, attribution: t.options.attribution || '' });
      this.ml.addLayer({ id: t._id, type: 'raster', source: t._id, paint: { 'raster-fade-duration': 0 } }, FIGS + '-zone');
    }
    _retirerTuiles(t) {
      if (this.ml.getLayer(t._id)) this.ml.removeLayer(t._id);
      if (this.ml.getSource(t._id)) this.ml.removeSource(t._id);
      this._tuiles = this._tuiles.filter((x) => x !== t);
    }
    // Caméra (zooms au format Leaflet). setView est immédiat : app.js redessine juste après avec les nouvelles limites.
    _camera(ll, z) {
      const c = { center: [ll.lng, ll.lat] };
      if (z != null) c.zoom = zIn(z);
      if (this._premiereVue) { this._premiereVue = false; c.pitch = INCLINAISON; }
      return c;
    }
    setView(ll, z) { ll = latLng(ll); this.ml.jumpTo(this._camera(ll, z)); return this; }
    flyTo(ll, z, o) { ll = latLng(ll); this.ml.flyTo(Object.assign(this._camera(ll, z), { duration: o && o.duration ? o.duration * 1000 : 1200, essential: true })); return this; }
    panTo(ll) { ll = latLng(ll); this.ml.easeTo({ center: [ll.lng, ll.lat], duration: 300 }); return this; }
    setZoom(z) { this.ml.jumpTo({ zoom: zIn(z) }); return this; }
    zoomIn() { this.ml.zoomIn(); return this; } zoomOut() { this.ml.zoomOut(); return this; }
    fitBounds(b, o) {
      b = latLngBounds(b); if (!b.isValid()) return this;
      o = o || {}; const p = o.padding || [0, 0];
      const pad = { top: p[1], bottom: p[1], left: p[0], right: p[0] };
      const cam = this.ml.cameraForBounds(enMl(b), { padding: pad, maxZoom: o.maxZoom != null ? zIn(o.maxZoom) : 20, bearing: this.ml.getBearing(), pitch: this._premiereVue ? INCLINAISON : this.ml.getPitch() });
      if (!cam) return this;
      if (this._premiereVue) { this._premiereVue = false; cam.pitch = INCLINAISON; }
      if (o.animate === false) this.ml.jumpTo(cam); else this.ml.easeTo(Object.assign(cam, { duration: 500 }));
      return this;
    }
    getCenter() { const c = this.ml.getCenter(); return new LatLng(c.lat, c.lng); }
    getZoom() { return zOut(this.ml.getZoom()); }
    getBounds() { const b = this.ml.getBounds(); return new LatLngBounds([b.getSouth(), b.getWest()], [b.getNorth(), b.getEast()]); }
    getSize() { const c = this.ml.getContainer(); return new Point(c.clientWidth, c.clientHeight); }
    getContainer() { return this.ml.getContainer(); }
    latLngToContainerPoint(ll) { ll = latLng(ll); const p = this.ml.project([ll.lng, ll.lat]); return new Point(p.x, p.y); }
    containerPointToLatLng(p) { const q = this.ml.unproject([p.x, p.y]); return new LatLng(q.lat, q.lng); }
    invalidateSize() { this.ml.resize(); return this; }
    addLayer(l) { l._parent = this; l._ajout(this); return this; }
    removeLayer(l) { l._retrait(); l._parent = null; return this; }
    hasLayer(l) { return l && l._parent === this; }
    openPopup(p) { this.closePopup(); this._popup = p; p._ouvrir(this); this.fire('popupopen', { popup: p }); return this; }
    closePopup(p) { if (this._popup && (!p || p === this._popup)) { const q = this._popup; this._popup = null; q._fermer(); this.fire('popupclose', { popup: q }); } return this; }
    addControl(c) { c.addTo(this); return this; }
    remove() { this.ml.remove(); return this; }
  }

  const control = {
    zoom: (o) => ({ addTo(m) { m.ml.addControl(new ML.NavigationControl({ showCompass: false }), ({ topleft: 'top-left', topright: 'top-right', bottomleft: 'bottom-left', bottomright: 'bottom-right' })[o && o.position] || 'top-right'); return this; } })
  };

  window.L = {
    version: 'banzic-maplibre', Point, LatLng, LatLngBounds, Layer, Marker, DivIcon, LayerGroup, TileLayer, Popup, Polyline, Circle,
    map: (id, o) => new Carte(id, o), point: (x, y) => new Point(x, y), latLng, latLngBounds,
    marker: (ll, o) => new Marker(ll, o), divIcon: (o) => new DivIcon(o), layerGroup: (l) => new LayerGroup(l),
    tileLayer: (u, o) => new TileLayer(u, o), popup: (o) => new Popup(o), polyline: (p, o) => new Polyline(p, o), circle: (ll, o) => new Circle(ll, o), control
  };
})();
