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
        if(partner){action.href='mailto:contact@banzic.com?subject=Demande%20de%20partenariat%20Banzic';action.addEventListener('click',e=>{if(window.BzContact){e.preventDefault();window.BzContact.ouvrir('partenaire',{titre:'Devenir partenaire'});}});}
        else{action.type='button';action.dataset.espaceClub='1';}
        action.textContent=label+' ↗';
        action.style.cssText='display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 17px;box-sizing:border-box;border:1px solid #e8c78c;border-radius:6px;background:#e8c78c;color:#24190e;font:600 12px/1.4 system-ui;text-decoration:none;cursor:pointer;';
        article.append(top,heading,text,action);return article;
      };
      area.append(
        panel('Organisateurs · Lieux · Collectifs', 'Vous organisez une soirée ?', 'Clubs, bars et lieux de fête : retrouvez l’espace Banzic pour préparer votre fiche et vos soirées. Vous représentez un collectif ? Contactez-nous pour présenter votre événement.', 'Accéder à l’espace organisateur', false),
        panel('Partenaires Banzic', 'Faisons vibrer la nuit ensemble.', 'Marques, médias et acteurs de la nuit : proposez votre collaboration et construisons ensemble de nouvelles expériences pour les Bangers.', 'Devenir partenaire', true)
      );
      const partners=document.createElement('div');
      partners.setAttribute('aria-label','Découvrir nos partenaires');
      partners.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:0 0 20px;';
      for(const [name,subtitle,url,logo] of [
        ['Ombrage Méditerranée','Pergolas · Voiles d’ombrage · Extérieurs','https://ombrage-mediterranee.com/',''],
        ['Mago Shop','Vêtements · Soleil · Voyages','https://mago-shop.com/','https://mago-shop.com/wp-content/uploads/2026/06/Logo-Mago-shop-300x97.png']
      ]){
        const card=document.createElement('a');card.href=url;card.target='_blank';card.rel='noopener noreferrer';card.setAttribute('aria-label','Découvrir '+name);
        card.style.cssText='display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:12px;min-height:130px;padding:18px;border:1px solid #9a7a4d;border-radius:6px;background:#1a140f;text-decoration:none;color:#f5eee4;box-sizing:border-box;';
        if(logo){const image=document.createElement('img');image.src=logo;image.alt=name;image.style.cssText='display:block;width:110px;height:auto;padding:8px 10px;background:#fff;border-radius:3px;box-sizing:content-box;';card.append(image);}
        else{const nameLabel=document.createElement('strong');nameLabel.textContent=name;nameLabel.style.cssText='font:600 19px/1.2 Georgia,serif;color:#edce9a;';card.append(nameLabel);}
        if(name==='Ombrage Méditerranée'){
          const photo=document.createElement('img');photo.src='https://ombrage-mediterranee.com/assets/img/hero-jour.jpg';photo.alt='Piscine et aménagement extérieur — Ombrage Méditerranée';photo.loading='lazy';
          photo.style.cssText='display:block;width:calc(100% + 36px);max-width:none;height:120px;object-fit:cover;object-position:center;margin:-18px -18px 2px;border-radius:5px 5px 0 0;';card.prepend(photo);
        }
        const detail=document.createElement('span');detail.textContent=subtitle;detail.style.cssText='font:11px/1.5 system-ui;color:#cbbdab;';
        const visit=document.createElement('span');visit.textContent='Découvrir ↗';visit.style.cssText='font:600 12px/1.4 system-ui;color:#edce9a;margin-top:auto;';card.append(detail,visit);partners.append(card);
      }
      area.lastElementChild.insertBefore(partners,area.lastElementChild.lastElementChild);
      const contact=document.createElement('a');contact.href='mailto:contact@banzic.com?subject=Proposer%20un%20%C3%A9v%C3%A9nement%20Banzic';contact.addEventListener('click',e=>{if(window.BzContact){e.preventDefault();window.BzContact.ouvrir('evenement',{titre:'Proposer un événement'});}});contact.textContent='Proposer un événement par e-mail';contact.style.cssText='display:block;color:#e8c78c;font:12px/1.5 system-ui;margin-top:12px;text-underline-offset:3px;';area.firstElementChild.append(contact);
      accueil.append(area);
    }
    accueil.append(nav);
  }
  new MutationObserver(insertLegalNavigation).observe(accueil, {childList:true});
  insertLegalNavigation();
})();
