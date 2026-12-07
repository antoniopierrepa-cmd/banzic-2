import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../club-contact.js',import.meta.url),'utf8');
function harness(values,validEmail){
 let submit,stopped=false;const error={hidden:true,scrollIntoView(){}};
 const input={validity:{valid:validEmail}},notice={replaceChildren(){},append(){}};
 const form={id:'form-club',querySelector:s=>s==='#err-club'?error:s==='[name=email]'?input:notice};
 const screen={querySelector:s=>s==='#form-club'?form:null,querySelectorAll:()=>[]};
 const location={href:''};
 const ctx=vm.createContext({document:{getElementById:()=>screen,addEventListener:(type,fn)=>{if(type==='submit')submit=fn;},createTextNode:x=>x,createElement:()=>({})},location,MutationObserver:class{observe(){}},FormData:class{get(k){return values[k];}}});
 vm.runInContext(source,ctx);submit({target:form,preventDefault(){},stopImmediatePropagation(){stopped=true;}});
 return{error,input,location,stopped};
}
const values={clubLieu:JSON.stringify({nom:'Club Exemple',ville:'Toulon'}),nom:'Marie Exemple',email:'contact@example.org',role:'Gérante'};
test('bloque une demande sans e-mail et le gestionnaire qui simulait un envoi',()=>{
 const r=harness({...values,email:''},false);assert.equal(r.location.href,'');assert.equal(r.error.hidden,false);assert.equal(r.stopped,true);assert.equal(r.input.required,true);
});
test('adresse la demande valide au contact Banzic avec les coordonnées renseignées',()=>{
 const r=harness(values,true);assert.ok(r.location.href.startsWith('mailto:contact@banzic.com?'));const url=new URL(r.location.href);assert.match(url.searchParams.get('body'),/contact@example.org/);assert.match(url.searchParams.get('body'),/Club Exemple/);
});
test('un lieu doit être choisi avant de préparer la demande',()=>{const r=harness({...values,clubLieu:''},true);assert.equal(r.location.href,'');assert.match(r.error.textContent,/lieu/);});
