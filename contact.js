/* 18/12/2026 : « Contacter Banzic ». Les demandes partent dans la base Banzic (table demandes_contact), sans passer par
   l'appli mail du téléphone. Seul l'administrateur les lit, sur sa page privée « Demandes reçues » (dans son profil).
   window.BzContact.ouvrir(type, { nom, email, message, contexte, titre })  ·  window.BzContact.envoyer(demande) → Promise<boolean> */
(() => {
  const TYPES = [['club', 'Revendiquer mon club'], ['dj', 'Ma fiche DJ'], ['partenaire', 'Devenir partenaire'], ['evenement', 'Proposer un événement'], ['autre', 'Autre']];
  const LIB = { club: 'CLUB', dj: 'DJ', partenaire: 'PARTENAIRE', evenement: 'ÉVÉNEMENT', autre: 'AUTRE' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const C = () => window.BANZIC_DB || {};
  const profil = () => { try { return JSON.parse(localStorage.getItem('setly.profil') || 'null') || {}; } catch (e) { return {}; } };
  const jeton = async () => { const A = window.BANZIC_AUTH; try { return A && A.session() ? await A.jeton() : null; } catch (e) { return null; } };
  const entetes = async () => { const c = C(), t = await jeton(); return { apikey: c.cle, Authorization: 'Bearer ' + (t || c.cle), 'Content-Type': 'application/json' }; };

  async function envoyer(d) {
    const c = C(); if (!c.url) return false;
    const corps = { type: d.type || 'autre', nom: String(d.nom || '').trim().slice(0, 80), email: String(d.email || '').trim().slice(0, 120),
      tel: d.tel ? String(d.tel).trim().slice(0, 30) : null, message: d.message ? String(d.message).trim().slice(0, 2000) : null, contexte: d.contexte || {} };
    const t = await jeton(); if (!t) delete corps.uid;
    try {
      const r = await fetch(c.url + '/rest/v1/demandes_contact', { method: 'POST', headers: { ...(await entetes()), Prefer: 'return=minimal' }, body: JSON.stringify(corps) });
      return r.ok;
    } catch (e) { return false; }
  }

  // ---------- Le formulaire
  let calque = null;
  function fermer() { if (calque) { calque.remove(); calque = null; document.body.classList.remove('ct-ouvert'); } }
  function ouvrir(type, pre) {
    pre = pre || {}; fermer(); const p = profil();
    calque = document.createElement('div'); calque.className = 'ct-calque'; calque.setAttribute('role', 'dialog'); calque.setAttribute('aria-label', 'Contacter Banzic');
    const t0 = TYPES.some(([k]) => k === type) ? type : 'autre';
    calque.innerHTML = `<form class="ct-page" novalidate>
      <div class="ct-tete"><button type="button" class="ct-retour" data-ct-fermer aria-label="Retour"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button><h2>${esc(pre.titre || 'Contacter Banzic')}</h2></div>
      <p class="ct-sous">Écris-nous ici, ton message arrive directement chez l'équipe Banzic. On te répond par e-mail.</p>
      <span class="ct-lab">Ta demande</span>
      <div class="ct-puces">${TYPES.map(([k, l]) => `<label class="ct-puce"><input type="radio" name="type" value="${k}"${k === t0 ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <label class="ct-lab" for="ct-nom">Ton nom</label><input class="search" id="ct-nom" name="nom" maxlength="80" autocomplete="name" value="${esc(pre.nom || p.pseudo || '')}">
      <label class="ct-lab" for="ct-email">Ton e-mail</label><input class="search" id="ct-email" name="email" type="email" maxlength="120" autocomplete="email" value="${esc(pre.email || p.emailContact || '')}">
      <label class="ct-lab" for="ct-tel">Téléphone <small>(facultatif)</small></label><input class="search" id="ct-tel" name="tel" type="tel" maxlength="30" autocomplete="tel" value="${esc(pre.tel || '')}">
      <label class="ct-lab" for="ct-msg">Ton message</label><textarea class="search" id="ct-msg" name="message" maxlength="2000" rows="5" placeholder="Dis-nous en quelques mots ce que tu veux…">${esc(pre.message || '')}</textarea>
      <p class="erreur ct-err" hidden></p>
      <button type="submit" class="ct-envoyer">Envoyer ma demande</button>
      <p class="ct-note">Pas besoin d'appli mail : tout part depuis Banzic.</p></form>`;
    document.body.appendChild(calque); document.body.classList.add('ct-ouvert');
    const f = calque.querySelector('form');
    calque.addEventListener('click', (e) => { if (e.target.closest('[data-ct-fermer]')) fermer(); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const v = new FormData(f), err = f.querySelector('.ct-err');
      const nom = String(v.get('nom') || '').trim(), email = String(v.get('email') || '').trim(), msg = String(v.get('message') || '').trim();
      const pb = nom.length < 2 ? 'Indique ton nom.' : !f.querySelector('[name=email]').checkValidity() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? 'Indique une adresse e-mail valide.' : (!msg && !pre.contexte) ? 'Écris ton message.' : '';
      if (pb) { err.textContent = pb; err.hidden = false; return; }
      err.hidden = true; const b = f.querySelector('.ct-envoyer'); b.disabled = true; b.textContent = 'Envoi…';
      const ok = await envoyer({ type: v.get('type'), nom, email, tel: v.get('tel'), message: msg, contexte: pre.contexte });
      if (!ok) { b.disabled = false; b.textContent = 'Envoyer ma demande';
        err.innerHTML = 'L’envoi n’a pas marché (connexion ?). Réessaie dans un instant, ou écris-nous à <a href="mailto:contact@banzic.com">contact@banzic.com</a>.'; err.hidden = false; return; }
      if (typeof pre.onOk === 'function') { try { pre.onOk(); } catch (er) { /* */ } }
      merci(nom, email);
    });
  }
  function merci(nom, email) {
    if (!calque) return;
    calque.innerHTML = `<div class="ct-page ct-ok"><div class="ct-rond"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
      <h2>Demande envoyée</h2><p>Merci ${esc(String(nom).split(' ')[0])} ! L'équipe Banzic a bien reçu ta demande. On te répond à ${esc(email)}.</p>
      <button type="button" class="ct-btn2" data-ct-fermer>Retour</button></div>`;
  }

  // ---------- Page privée « Demandes reçues » (administrateur seulement)
  const ilYa = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'à l’instant' : m < 60 ? 'il y a ' + m + ' min' : m < 1440 ? 'il y a ' + Math.round(m / 60) + ' h' : m < 2880 ? 'hier' : 'il y a ' + Math.round(m / 1440) + ' j'; };
  let estAdmin = null;
  async function verifierAdmin() {
    const c = C(), t = await jeton(); if (!c.url || !t) return false;
    if (estAdmin !== null) return estAdmin;
    try { const r = await fetch(c.url + '/rest/v1/rpc/est_admin', { method: 'POST', headers: await entetes(), body: '{}' }); estAdmin = r.ok ? (await r.json()) === true : false; } catch (e) { estAdmin = false; }
    return estAdmin;
  }
  async function charger() {
    const c = C(); const r = await fetch(c.url + '/rest/v1/demandes_contact?select=*&order=cree_le.desc&limit=200', { headers: await entetes() });
    return r.ok ? r.json() : [];
  }
  const corpsReponse = (d) => 'mailto:' + encodeURIComponent(d.email) + '?subject=' + encodeURIComponent('Banzic — ta demande') + '&body=' + encodeURIComponent('Bonjour ' + d.nom + ',\n\n\n\n—\nL’équipe Banzic\n\n> ' + String(d.message || '').split('\n').join('\n> '));
  function ligne(d) {
    const ctx = d.contexte || {}, details = Object.entries(ctx).filter(([k, v]) => v && typeof v !== 'object' && k !== 'nomDj').map(([k, v]) => `${esc(k)} : ${esc(v)}`).join(' · ');
    return `<div class="ct-dem${d.traite ? ' traite' : ''}" data-dem="${esc(d.id)}">
      <div class="ct-l1"><span class="ct-tag ct-t-${esc(d.type)}">${LIB[d.type] || 'AUTRE'}</span><small>${ilYa(new Date(d.cree_le).getTime())}</small></div>
      <b>${d.traite ? '' : '<i class="ct-neuf"></i>'}${esc(d.nom)}${ctx.lieu ? ' · ' + esc(ctx.lieu) : ctx.nomDj ? ' · ' + esc(ctx.nomDj) : ''}</b>
      <small>${esc(d.email)}${d.tel ? ' · ' + esc(d.tel) : ''}</small>
      ${d.message ? `<p>${esc(d.message)}</p>` : ''}${details ? `<p class="ct-ctx">${details}</p>` : ''}
      <div class="ct-act"><a class="ct-rep" href="${corpsReponse(d)}">Répondre par e-mail</a>
        ${d.type === 'dj' && d.uid && !d.traite ? '<button type="button" data-dem-valider>Valider le DJ</button>' : ''}
        <button type="button" data-dem-traite="${d.traite ? '0' : '1'}">${d.traite ? '✓ Traité' : 'Traité'}</button></div></div>`;
  }
  async function ouvrirDemandes() {
    fermer();
    calque = document.createElement('div'); calque.className = 'ct-calque'; calque.setAttribute('role', 'dialog'); calque.setAttribute('aria-label', 'Demandes reçues');
    calque.innerHTML = `<div class="ct-page"><div class="ct-tete"><button type="button" class="ct-retour" data-ct-fermer aria-label="Retour"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button><h2>Demandes reçues</h2></div><div class="ct-liste"><p class="ct-sous">Chargement…</p></div></div>`;
    document.body.appendChild(calque); document.body.classList.add('ct-ouvert');
    const zone = calque.querySelector('.ct-liste');
    const afficher = (rows) => { const n = rows.filter((d) => !d.traite).length;
      zone.innerHTML = `<p class="ct-sous">${n ? '<i class="ct-neuf"></i>' + n + ' nouvelle' + (n > 1 ? 's' : '') + ' · ' : ''}visible seulement par toi</p>` + (rows.length ? rows.map(ligne).join('') : '<p class="ct-sous">Aucune demande pour l’instant.</p>'); majPastille(n); };
    let rows = []; try { rows = await charger(); afficher(rows); } catch (e) { zone.innerHTML = '<p class="ct-sous">Impossible de charger les demandes (connexion ?).</p>'; }
    calque.addEventListener('click', async (e) => {
      if (e.target.closest('[data-ct-fermer]')) { fermer(); return; }
      const carte = e.target.closest('[data-dem]'); if (!carte) return; const id = carte.dataset.dem, c = C();
      const tr = e.target.closest('[data-dem-traite]');
      if (tr) { const val = tr.dataset.demTraite === '1';
        const r = await fetch(c.url + '/rest/v1/demandes_contact?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: { ...(await entetes()), Prefer: 'return=minimal' }, body: JSON.stringify({ traite: val }) });
        if (r.ok) { rows = rows.map((d) => d.id === id ? { ...d, traite: val } : d); afficher(rows); } return; }
      if (e.target.closest('[data-dem-valider]')) {
        const r = await fetch(c.url + '/rest/v1/rpc/admin_valider_dj', { method: 'POST', headers: await entetes(), body: JSON.stringify({ p_id: id }) });
        const ok = r.ok && (await r.json()) === true;
        if (ok) { rows = rows.map((d) => d.id === id ? { ...d, traite: true } : d); afficher(rows); }
        else alert('Ce DJ n’a pas pu être validé : sa demande n’a pas été faite depuis un compte Banger connecté.'); }
    });
  }
  // Bouton « Demandes reçues » dans le profil (seulement pour l'administrateur), avec le nombre de nouvelles
  let nbNeuves = 0;
  function majPastille(n) { nbNeuves = n; const b = document.querySelector('[data-ct-demandes] .ct-nb'); if (b) b.textContent = n ? String(n) : ''; }
  async function compter() { if (!(await verifierAdmin())) return; try { const rows = await charger(); majPastille(rows.filter((d) => !d.traite).length); } catch (e) { /* */ } }
  function poserBouton() {
    if (!estAdmin) return; const z = document.getElementById('profil-contenu'); if (!z || z.querySelector('[data-ct-demandes]') || !z.firstElementChild) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ct-bouton-admin'; b.dataset.ctDemandes = '1';
    b.innerHTML = 'Demandes reçues <span class="ct-nb">' + (nbNeuves || '') + '</span>'; z.prepend(b);
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-ct-demandes]')) { e.preventDefault(); ouvrirDemandes(); } });
  setTimeout(async () => { await compter(); poserBouton(); const z = document.getElementById('profil-contenu'); if (z) new MutationObserver(poserBouton).observe(z, { childList: true }); }, 2500);
  setInterval(() => { if (estAdmin) compter(); }, 120000);

  // DJ en attente : quand Banzic l'a validé, son téléphone le voit tout seul
  setTimeout(async () => { const c = C(), t = await jeton(); if (!c.url || !t) return;
    try { const dj = JSON.parse(localStorage.getItem('setly.djPro') || 'null'); if (!dj || !dj.revendication || dj.revendication.statut !== 'en_attente') return;
      const r = await fetch(c.url + '/rest/v1/rpc/suis_dj_valide', { method: 'POST', headers: await entetes(), body: '{}' });
      if (r.ok && (await r.json()) === true && window.__djValide) window.__djValide(); } catch (e) { /* */ } }, 4000);

  window.BzContact = { ouvrir, envoyer, ouvrirDemandes, fermer };
})();
