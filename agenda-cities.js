/* Explorer les villes du catalogue, depuis le bas de l’Agenda. */
(() => {
  const screen=document.getElementById('screen-agenda'); if(!screen)return;
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const normalize=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const flag=code=>[...code].map(c=>String.fromCodePoint(127397+c.charCodeAt(0))).join('');
  const plural=(n,one,many)=>n+' '+(n===1?one:many);
  let catalogue,pending,selected='',query='';const expanded=new Set(),byId=new Map();
  function results(section){
    const term=normalize(query.trim());
    const countries=catalogue.countries.filter(c=>!selected||c.code===selected).map(c=>({...c,cities:c.cities.filter(v=>!term||normalize(v.name+' '+c.name).includes(term))})).filter(c=>c.cities.length);
    section.querySelector('.ac-results').innerHTML=countries.length?countries.map(country=>{
      const all=expanded.has(country.code)||!!term,visible=all?country.cities:country.cities.slice(0,6);
      return `<article class="ac-country"><header><h3>${flag(country.code)} ${escape(country.name)}</h3><span>${plural(country.cities.length,'ville ou destination','villes et destinations')} · ${plural(country.cities.reduce((n,v)=>n+v.events,0),'soirée à venir','soirées à venir')}</span></header><div class="ac-grid">${visible.map(city=>`<button type="button" class="ac-city" data-agenda-city="${escape(city.id)}"><strong>${escape(city.name)}</strong><span>${plural(city.events,'soirée à venir','soirées à venir')}</span><small>${plural(city.venues,'lieu répertorié','lieux répertoriés')} <b aria-hidden="true">↗</b></small></button>`).join('')}</div>${country.cities.length>6&&!term?`<button type="button" class="ac-more" data-cities-expand="${country.code}">${all?'Réduire':'Voir les '+country.cities.length+' villes et destinations'}</button>`:''}</article>`;
    }).join(''):'<p class="ac-empty" role="status">Aucune ville ne correspond à cette recherche.</p>';
    section.querySelectorAll('[data-cities-country]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.citiesCountry===selected)));
  }
  async function ensure(){
    if(!screen.children.length||screen.querySelector('[data-agenda-cities]'))return;
    const section=document.createElement('section');section.className='agenda-cities';section.dataset.agendaCities='true';section.setAttribute('aria-labelledby','agenda-cities-title');
    section.innerHTML='<h2 id="agenda-cities-title">Explorer les villes</h2><p>Les soirées et les lieux de Banzic, pays par pays.</p><div class="ac-content" role="status">Chargement des villes…</div>';screen.append(section);
    try{
      if(!pending)pending=fetch('radar-zones/villes.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('catalogue');return r.json();}).catch(error=>{pending=null;throw error;});
      catalogue=await pending;
      if(!section.isConnected)return;
      for(const country of catalogue.countries)for(const city of country.cities)byId.set(city.id,city);
      const count=catalogue.countries.reduce((n,c)=>n+c.cities.length,0);
      section.querySelector('.ac-content').outerHTML=`<p class="ac-summary">${plural(catalogue.countries.length,'pays','pays')} · ${plural(count,'ville ou destination','villes et destinations')}</p><label class="ac-search">Rechercher une ville ou un pays<input type="search" placeholder="Paris, Ibiza, Brésil…" autocomplete="off" value="${escape(query)}"></label><div class="ac-filters" aria-label="Pays"><button type="button" data-cities-country="" aria-pressed="true">Tous</button>${catalogue.countries.map(c=>`<button type="button" data-cities-country="${c.code}" aria-pressed="false">${flag(c.code)} ${escape(c.name)} <small>${c.cities.length}</small></button>`).join('')}</div><div class="ac-results"></div><p class="ac-note">Comptages du catalogue Banzic, actualisés avec l’agenda. Une ville sans soirée annoncée peut conserver des lieux répertoriés. Choisir une ville ouvre ses sorties et celles des alentours.</p>`;
      section.querySelector('input').addEventListener('input',e=>{query=e.target.value;results(section);});results(section);
    }catch{section.querySelector('.ac-content')?.replaceChildren(Object.assign(document.createElement('p'),{textContent:'Les villes sont momentanément indisponibles. Rouvre l’agenda pour réessayer.'}));}
  }
  // Le gestionnaire existant de Banzic ouvre une ville grâce à data-ville.
  document.addEventListener('click',event=>{
    const cityButton=event.target.closest('[data-agenda-city]');
    if(cityButton){const city=byId.get(cityButton.dataset.agendaCity);if(!city)return;
      const cities=window.VILLES;if(!Array.isArray(cities))return;
      const countries=new Intl.DisplayNames(['fr'],{type:'region'});
      let index=cities.findIndex(v=>normalize(v[0])===normalize(city.name)&&(v[5]===city.country||normalize(v[1])===normalize(countries.of(city.country))));
      if(index<0){index=cities.length;cities.push([city.name,countries.of(city.country),city.lat,city.lng,'',city.country]);}
      cityButton.dataset.ville=String(index);return;
    }
    const countryButton=event.target.closest('[data-cities-country]');
    if(countryButton){selected=countryButton.dataset.citiesCountry;results(countryButton.closest('[data-agenda-cities]'));return;}
    const more=event.target.closest('[data-cities-expand]');if(more){const code=more.dataset.citiesExpand;expanded.has(code)?expanded.delete(code):expanded.add(code);results(more.closest('[data-agenda-cities]'));}
  },true);
  new MutationObserver(ensure).observe(screen,{childList:true});ensure();
})();
