// Filtres Snapchat (Camera Kit Web) pour la caméra de la story BANGER.
// - Le SDK de Snap n'est chargé que quand on ouvre la caméra (rien de plus lourd pour le reste de l'appli).
// - On lui passe l'image de la caméra, il renvoie une image avec le filtre (lentille) choisi.
// - Clé « Staging » = essais. Quand Snap aura validé Banzic, on mettra la clé « Production » ici.
(function () {
  'use strict';
  const CONFIG = {
    // Clé API Camera Kit (faite pour être utilisée dans le navigateur, comme une clé Google Maps)
    apiToken: 'eyJhbGciOiJIUzI1NiIsImtpZCI6IkNhbnZhc1MyU0hNQUNQcm9kIiwidHlwIjoiSldUIn0.eyJhdWQiOiJjYW52YXMtY2FudmFzYXBpIiwiaXNzIjoiY2FudmFzLXMyc3Rva2VuIiwibmJmIjoxNzk2NDA3ODc5LCJzdWIiOiJjOThlZjdkOC01NWM5LTQ0YWQtOTk3Mi1mMmNhNTYwN2EwNzd-U1RBR0lOR35jZmM0YWY1OC02ODUxLTRmZjAtOGVmOS02N2RkYzAzNjE0ZDMifQ.kUo5ifdGlbMarAaewIdycdUl5qRrGnW7WNJaFK6qyuk',
    // Groupe de lentilles (portail Camera Kit → « Lens Group ID »)
    groupes: (window.BZ_SNAP_GROUPES || ['010db4dc-69c9-4ae2-9d6a-707021524970']),
    sdk: new URL('lib/camera-kit-1.23.1.js', document.baseURI).href // moteur Snap rangé dans Banzic (le CDN l'emballait mal sur iPhone)
  };
  let sdkP = null, kit = null, session = null, source = null, lentilles = null, piste = null;

  const pret = () => !!(CONFIG.apiToken && CONFIG.groupes.length && !CONFIG.groupes.some((g) => /A_REMPLIR/.test(g)));
  function charger() {
    if (!sdkP) sdkP = import(CONFIG.sdk).then(async (m) => { kit = await m.bootstrapCameraKit({ apiToken: CONFIG.apiToken }); return m; })
      .catch((e) => { sdkP = null; throw e; });
    return sdkP;
  }

  // Démarre le moteur Snap sur la caméra : renvoie la toile où Snap dessine l'image filtrée
  async function demarrer(flux, avant) {
    if (!pret() || !flux || !flux.getVideoTracks().length) return null;
    const m = await charger();
    if (!session) session = await kit.createSession();
    if (piste) piste.stop();
    piste = flux.getVideoTracks()[0].clone(); // copie de l'image : l'enregistrement du son reste sur le flux d'origine
    source = m.createMediaStreamSource(new MediaStream([piste]), { cameraType: avant ? 'user' : 'environment' });
    await session.setSource(source);
    if (avant) source.setTransform(m.Transform2D.MirrorX);
    session.play('live');
    const s = piste.getSettings(); if (s.width && s.height) await source.setRenderSize(s.width, s.height).catch(() => {}); // après play(), comme le demande Snap
    return session.output.live;
  }
  async function liste() {
    if (lentilles) return lentilles;
    await charger();
    const r = await kit.lensRepository.loadLensGroups(CONFIG.groupes);
    lentilles = (r.lenses || []).map((l) => ({ id: l.id, nom: l.name, icone: l.iconUrl, l }));
    return lentilles;
  }
  async function appliquer(id) {
    if (!session) return;
    if (!id) { await session.removeLens(); return; }
    const x = (lentilles || []).find((l) => l.id === id); if (x) await session.applyLens(x.l);
  }
  function arreter() { try { if (session) { session.removeLens(); session.pause(); } } catch (e) { /* rien */ } if (piste) { piste.stop(); piste = null; } }

  window.BZ_SNAP = { pret, demarrer, liste, appliquer, arreter };
})();
