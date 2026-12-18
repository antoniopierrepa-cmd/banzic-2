/* Demande de contact : aucune offre ni paiement dans le formulaire. */
(() => {
  const screen=document.getElementById('screen-club');if(!screen)return;
  function update(){
    const offers=screen.querySelector('#ec-forfaits');
    if(offers){const title=offers.previousElementSibling;if(title?.classList.contains('ps-etape'))title.remove();offers.remove();}
    for(const note of screen.querySelectorAll('p.aide'))if(note.textContent.startsWith('Démo :'))note.remove();
    const heading=screen.querySelector('.ec-titre>small');if(heading && heading.textContent.startsWith('Espace club ·'))heading.textContent='Espace club';
    const form=screen.querySelector('#form-club');if(!form)return;
    const email=form.querySelector('[name=email]');if(email){email.required=true;email.type='email';}
  }
  document.addEventListener('submit',event=>{
    const form=event.target;if(form.id!=='form-club')return;
    event.preventDefault();event.stopImmediatePropagation();
    const values=new FormData(form),error=form.querySelector('#err-club');let venue;
    try{venue=JSON.parse(values.get('clubLieu')||'null');}catch{}
    const name=String(values.get('nom')||'').trim(),email=String(values.get('email')||'').trim();
    const message=!venue?'Choisissez votre lieu.':name.length<2?'Indiquez votre nom.':!email||!form.querySelector('[name=email]').validity.valid?'Indiquez une adresse e-mail valide.':'';
    if(message){error.textContent=message;error.hidden=false;error.scrollIntoView({block:'center',behavior:'smooth'});return;}
    error.hidden=true;
    const body=['Demande de revendication d’un lieu sur Banzic','', 'Lieu : '+(venue.nom||''),'Ville / adresse : '+(venue.ville||venue.adresse||''),'Nom : '+name,'Rôle : '+values.get('role'),'E-mail : '+email,'Téléphone : '+(values.get('tel')||''),'Site / Instagram : '+(values.get('preuve')||''),'','Merci de me recontacter pour les informations et les tarifs.'].join('\n');
    // 18/12/2026 : la demande arrive dans « Demandes reçues » (base Banzic), sans passer par l'appli mail
    const mail='mailto:contact@banzic.com?subject='+encodeURIComponent('Banzic — Revendiquer '+(venue.nom||'un lieu'))+'&body='+encodeURIComponent(body);
    let notice=form.querySelector('[data-contact-result]');if(!notice){notice=document.createElement('p');notice.dataset.contactResult='true';notice.setAttribute('role','status');notice.style.cssText='font-size:13px;line-height:1.6;margin:14px 0;';form.append(notice);}
    const btn=form.querySelector('[type=submit]');if(btn)btn.disabled=true;notice.textContent='Envoi…';
    const ctx={lieu:venue.nom||'',ville:venue.ville||venue.adresse||'',role:String(values.get('role')||''),preuve:String(values.get('preuve')||'')};
    const envoi=window.BzContact?window.BzContact.envoyer({type:'club',nom:name,email,tel:values.get('tel')||'',message:'Revendiquer '+(venue.nom||'mon lieu'),contexte:ctx}):Promise.resolve(false);
    envoi.then(ok=>{if(btn)btn.disabled=false;
      if(ok){notice.style.color='#2BD46A';notice.textContent='✓ Demande envoyée : l’équipe Banzic l’a bien reçue et vous répond à '+email+'.';}
      else{notice.style.color='';notice.replaceChildren(document.createTextNode('L’envoi n’a pas marché (connexion ?). Réessayez, ou '));const l=document.createElement('a');l.href=mail;l.textContent='envoyez-la par e-mail';notice.append(l,document.createTextNode('.'));}});
  },true);
  new MutationObserver(update).observe(screen,{childList:true});update();
})();
