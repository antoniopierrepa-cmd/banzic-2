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
    if (accueil.querySelector('[aria-label="Boutique BANZIC"]')) {
      const area = document.createElement('section');
      area.setAttribute('aria-label', 'Organisateurs et partenaires');
      area.style.cssText = 'margin:28px 16px 0;display:grid;gap:16px;';
      const panel = (eyebrow, title, description, label, partner) => {
        const article = document.createElement('article');
        article.style.cssText = 'position:relative;overflow:hidden;padding:24px;border:1px solid '+(partner?'#a98950':'#604b38')+';border-radius:10px;background:'+(partner?'linear-gradient(130deg,#372719,#19120e)':'linear-gradient(130deg,#241c18,#17110e)')+';color:#f5eee4;';
        const top = document.createElement('p');top.textContent=eyebrow;
        top.style.cssText='margin:0 0 12px;color:#dabb84;font:600 10px/1.5 system-ui;letter-spacing:.13em;text-transform:uppercase;';
        const heading = document.createElement('h2');heading.textContent=title;
        heading.style.cssText='margin:0 0 12px;font-size:23px;line-height:1.2;color:#fff4df;';
        const text = document.createElement('p');text.textContent=description;
        text.style.cssText='margin:0 0 20px;max-width:560px;font:13px/1.7 system-ui;color:#cbbdab;';
        const action = document.createElement(partner?'a':'button');
        if(partner)action.href='mailto:contact@banzic.com?subject=Demande%20de%20partenariat%20Banzic';
        else{action.type='button';action.dataset.espaceClub='1';}
        action.textContent=label+' ↗';
        action.style.cssText='display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 17px;box-sizing:border-box;border:1px solid #e8c78c;border-radius:6px;background:#e8c78c;color:#24190e;font:600 12px/1.4 system-ui;text-decoration:none;cursor:pointer;';
        article.append(top,heading,text,action);return article;
      };
      area.append(
        panel('Organisateurs · Lieux · Collectifs', 'Vous organisez une soirée ?', 'Clubs, bars et lieux de fête : retrouvez l’espace Banzic pour préparer votre fiche et vos soirées. Vous représentez un collectif ? Contactez-nous pour présenter votre événement.', 'Accéder à l’espace organisateur', false),
        panel('Partenaires Banzic', 'Faisons vibrer la nuit ensemble.', 'Marques, médias et acteurs de la nuit : proposez votre collaboration et construisons ensemble de nouvelles expériences pour les Bangers.', 'Devenir partenaire', true)
      );
      const contact=document.createElement('a');contact.href='mailto:contact@banzic.com?subject=Proposer%20un%20%C3%A9v%C3%A9nement%20Banzic';contact.textContent='Proposer un événement par e-mail';contact.style.cssText='display:block;color:#e8c78c;font:12px/1.5 system-ui;margin-top:12px;text-underline-offset:3px;';area.firstElementChild.append(contact);
      accueil.append(area);
    }
    accueil.append(nav);
  }
  new MutationObserver(insertLegalNavigation).observe(accueil, {childList:true});
  insertLegalNavigation();
})();
