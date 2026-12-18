// 18/12/2026 : sur l'accueil, la petite icône Banzic qui clignote ouvre la vidéo « Mets Banzic sur ton écran d'accueil ».
// Elle disparaît quand Banzic est déjà ouverte depuis l'écran d'accueil (mode appli). Sur Android, la vidéo démarre à la partie Android,
// et si Chrome propose l'installation directe, le bouton « Installer » sous la vidéo la lance.
(function () {
  const installee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (installee()) return;
  const android = /Android/i.test(navigator.userAgent), DEBUT_ANDROID = 23.6;
  let invite = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; const b = document.querySelector('.bzi-direct'); if (b) b.hidden = false; });

  const bouton = document.createElement('button');
  bouton.type = 'button'; bouton.className = 'bzi-bouton'; bouton.dataset.installer = 'ouvrir'; bouton.hidden = true;
  bouton.setAttribute('aria-label', 'Installer Banzic sur ton téléphone : voir la vidéo');
  bouton.innerHTML = '<img src="icons/banzic-192-v20261203-2.png" alt=""><span>Installer</span>';
  try { if (localStorage.getItem('bz-installer-vu')) bouton.classList.add('vu'); } catch { /* rien */ }

  const fen = document.createElement('div');
  fen.className = 'bzi-fenetre'; fen.hidden = true; fen.setAttribute('role', 'dialog'); fen.setAttribute('aria-modal', 'true'); fen.setAttribute('aria-label', 'Installer Banzic');
  fen.innerHTML = `<div class="bzi-boite">
    <button type="button" class="bzi-fermer" data-installer="fermer" aria-label="Fermer">×</button>
    <video class="bzi-video" src="tuto-installer.mp4?v=1" poster="tuto-installer.jpg?v=1" playsinline muted controls preload="none"></video>
    <p class="bzi-txt">${android ? 'Chrome : ⋮ en haut à droite, puis « Ajouter à l’écran d’accueil ».' : 'Safari : Partager, puis « Sur l’écran d’accueil ».'}</p>
    <button type="button" class="bzi-direct" data-installer="direct" hidden>Installer maintenant</button>
  </div>`;
  document.addEventListener('DOMContentLoaded', () => { document.body.append(bouton, fen); });

  const video = () => fen.querySelector('video');
  const ouvrir = () => {
    fen.hidden = false; document.documentElement.classList.add('bzi-ouvert');
    const v = video(); v.load();
    const go = () => { if (android) try { v.currentTime = DEBUT_ANDROID; } catch { /* rien */ } v.play().catch(() => {}); };
    if (v.readyState >= 1) go(); else v.addEventListener('loadedmetadata', go, { once: true });
    bouton.classList.add('vu'); try { localStorage.setItem('bz-installer-vu', '1'); } catch { /* rien */ }
  };
  const fermer = () => { fen.hidden = true; document.documentElement.classList.remove('bzi-ouvert'); try { video().pause(); } catch { /* rien */ } };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-installer]');
    if (!a) { if (!fen.hidden && e.target === fen) fermer(); return; }
    if (a.dataset.installer === 'ouvrir') ouvrir();
    else if (a.dataset.installer === 'fermer') fermer();
    else if (a.dataset.installer === 'direct' && invite) { invite.prompt(); invite.userChoice.finally(() => { invite = null; fermer(); }); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !fen.hidden) fermer(); });

  // Visible seulement sur l'accueil (pas dans les autres onglets, ni sous une fiche ouverte)
  setInterval(() => {
    const acc = document.getElementById('accueil'), ecran = document.getElementById('screen-live');
    const sheet = document.querySelector('#sheet-dj.open, #screen-soiree:not([hidden])');
    bouton.hidden = installee() || !acc || acc.hidden || !ecran || ecran.hidden || !!sheet;
  }, 700);
})();
