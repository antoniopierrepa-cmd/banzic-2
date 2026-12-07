import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const key = value => String(value || '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const aliases = {brussels:'Bruxelles',london:'Londres',dubai:'Dubaï',eivissa:'Ibiza',barcelona:'Barcelone',lisbon:'Lisbonne'};
const display = value => aliases[key(value)] || String(value || '').trim();
export function cityDirectory(data, extras = [], today = new Date().toISOString().slice(0,10)) {
  const cities = new Map(), countryNames = new Intl.DisplayNames(['fr'],{type:'region'});
  function city(venue) {
    const name=display(venue.ville),country=venue.country || 'FR';
    if (!name || /^(inconnu|unknown|france|adresse inconnue|\d+)$/i.test(name) || !/^[A-Z]{2}$/.test(country)) return;
    const id=country+':'+key(name);
    if(!cities.has(id)) cities.set(id,{id,name,country,lat:venue.lat,lng:venue.lng,events:new Set(),venues:new Set()});
    const item=cities.get(id);
    if(!Number.isFinite(item.lat) && Number.isFinite(venue.lat)){item.lat=venue.lat;item.lng=venue.lng;}
    if(venue.nom)item.venues.add(key(venue.nom));
    return item;
  }
  for(const event of data.soirees || []){
    if(event.date < today || ['cancelled','postponed'].includes(event.status))continue;
    const venue=data.lieux[event.lieu];if(!venue)continue;
    const item=city(venue);if(item)item.events.add([event.date,key(event.nom),key(venue.nom)].join('|'));
  }
  for(const venue of extras)city(venue);
  const countries=new Map();
  for(const item of cities.values()){
    if(!Number.isFinite(item.lat)||!Number.isFinite(item.lng))continue;
    if(!countries.has(item.country))countries.set(item.country,{code:item.country,name:countryNames.of(item.country),cities:[]});
    countries.get(item.country).cities.push({...item,events:item.events.size,venues:item.venues.size});
  }
  return {updatedAt:data.maj,countries:[...countries.values()].map(country=>({...country,cities:country.cities.sort((a,b)=>b.events-a.events||a.name.localeCompare(b.name,'fr'))})).sort((a,b)=>(b.code==='FR')-(a.code==='FR')||a.name.localeCompare(b.name,'fr'))};
}
export async function catalogueVenues(){
  const ctx=vm.createContext({window:{}});
  for(const file of ['destinations.js','dest-lieux.js','ibiza-lieux.js','agenda-sud.js','villes.js']){
    vm.runInContext(await readFile(file,'utf8'),ctx,{timeout:1000});
  }
  const w=ctx.window,out=Object.values(w.AGENDA_SUD?.lieux||{});
  const codes={'Espagne':'ES','Grèce':'GR','Mexique':'MX','États-Unis':'US','Émirats arabes unis':'AE','Thaïlande':'TH','Brésil':'BR'};
  for(const dest of w.DESTS || []){
    if(dest.local)continue;
    const country=codes[dest.pays];if(!country)continue;
    const venues=dest.id==='ibiza'?w.IBIZA_LIEUX:w.DEST_LIEUX?.[dest.id];
    for(const venue of venues || []){
      if(venue.f && /définitivement/i.test(venue.f))continue;
      out.push({nom:venue.n,ville:dest.nom,country,lat:dest.centre[0],lng:dest.centre[1]});
    }
  }
  // Utiliser les centres des villes déjà répertoriées plutôt que le premier établissement.
  for(const venue of out){const found=(w.VILLES||[]).find(v=>key(v[0])===key(venue.ville));if(found){venue.lat=found[2];venue.lng=found[3];}}
  return out;
}
