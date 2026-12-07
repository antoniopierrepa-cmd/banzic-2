import test from 'node:test';
import assert from 'node:assert/strict';
import {cityDirectory} from '../scripts/agenda-cities.mjs';
const venue={nom:'Club',ville:'Paris',country:'FR',lat:48.85,lng:2.35};
test('regroupe sans gonfler les lieux ni les événements identiques',()=>{
 const lieux={a:venue,b:{...venue,nom:'CLUB',ville:'PARIS'}};
 const soirees=[{lieu:'a',nom:'Soirée',date:'2099-01-01'},{lieu:'b',nom:'Soirée',date:'2099-01-01'},{lieu:'a',nom:'Autre',date:'2099-01-02'}];
 const d=cityDirectory({lieux,soirees},[],'2099-01-01');const c=d.countries[0].cities[0];assert.equal(c.events,2);assert.equal(c.venues,1);
});
test('garde tous les pays et les destinations avec lieux sans prochaine soirée',()=>{
 const d=cityDirectory({lieux:{a:venue},soirees:[{lieu:'a',nom:'Passée',date:'2020-01-01'}]},[{...venue,ville:'Phuket',country:'TH'}],'2099-01-01');
 assert.equal(d.countries.length,1);assert.equal(d.countries[0].code,'TH');assert.equal(d.countries[0].cities[0].events,0);
});
test('ne mélange pas des villes homonymes dans des pays différents',()=>{
 const d=cityDirectory({lieux:{},soirees:[]},[venue,{...venue,country:'US'}]);assert.equal(d.countries.length,2);
});
test('réunit les variantes connues et ignore les villes inconnues',()=>{
 const d=cityDirectory({lieux:{},soirees:[]},[{...venue,ville:'Brussels',country:'BE'},{...venue,ville:'Bruxelles',country:'BE'},{...venue,ville:'inconnu'}]);
 assert.equal(d.countries.length,1);assert.equal(d.countries[0].cities.length,1);assert.equal(d.countries[0].cities[0].name,'Bruxelles');
});
