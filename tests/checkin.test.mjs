import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const iso = (d) => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
const c = vm.createContext({ iso, Date });
vm.runInContext(app.slice(app.indexOf('  const HEURE_NOUVEAU_JOUR'), app.indexOf("  document.addEventListener('visibilitychange'", app.indexOf('  function joursCheckin('))), c);
const visible = (x, now, map=false) => c.soireeCheckinVisible(x, new Date(now).getTime(), map);
test('Check-in three days; map only today, including events without DJs', () => {
 for (let n=12;n<=15;n++) {
  const x={date:`2026-11-${n}`, heure:'21:00'};
  assert.equal(visible(x,'2026-11-12T12:00'),n<=14);
  assert.equal(visible(x,'2026-11-12T12:00',true),n===12);
 }
});
test('expiry, overnight continuation and daily rollover', () => {
 const x={date:'2026-11-12',heure:'23:00',heureFin:'04:00'};
 assert.equal(visible(x,'2026-11-13T03:59'),true);
 assert.equal(visible(x,'2026-11-13T04:00'),false);
 // Sans heure de fin publiée, la soirée reste affichée jusqu'à 8 h du matin (règle du 01/12/2026)
 assert.equal(visible({date:'2026-11-12',heure:'10:00'},'2026-11-12T16:00'),true);
 assert.equal(visible({date:'2026-11-12'},'2026-11-12T23:59'),true);
 assert.equal(visible({date:'2026-11-12'},'2026-11-13T07:59'),true);
 assert.equal(visible({date:'2026-11-12'},'2026-11-13T08:00'),false);
 assert.equal(visible({date:'2026-11-15'},'2026-11-13T00:00'),false); // à minuit, on est encore dans la journée du 12
 assert.equal(visible({date:'2026-11-15'},'2026-11-13T08:00'),true);
});
test('calendar dates handle month/year boundaries and DST', () => {
 for(const [now,expected] of [ ['2026-12-31T23:59',['2026-12-31','2027-01-01','2027-01-02']], ['2026-10-24T23:59',['2026-10-24','2026-10-25','2026-10-26']] ])
 assert.deepEqual(Array.from(c.joursCheckin(new Date(now).getTime())),expected);
});
test('le Check-in garde les annonces même sans horaire complet, sans changer la carte', () => {
 const now = new Date('2026-11-12T14:00').getTime();
 const x = [
  {id:'fin-manquante', lieu:'lou', date:'2026-11-12', heure:'21:00'},
  {id:'complet', lieu:'lou', date:'2026-11-12', heure:'20:00', heureFin:'23:00'},
  {id:'demain-tot', lieu:'lou', date:'2026-11-13', heure:'02:00', heureFin:'04:00'},
  {id:'apres-demain', lieu:'lou', date:'2026-11-14'},
  {id:'hors-3j', lieu:'lou', date:'2026-11-15'},
  {id:'sans-lieu', lieu:'x', date:'2026-11-14'},
 ];
 assert.deepEqual(Array.from(c.annoncesCheckin(x, {lou:{}}, now), x=>x.id), ['fin-manquante','complet','demain-tot','apres-demain']);
 assert.deepEqual(Array.from(c.annoncesCheckin(x, {lou:{}}, now, true), x=>x.id), ['complet']);
 assert.equal(c.jourLigneCheckin({ev:x[2],t:new Date('2026-11-13T02:00').getTime()},'2026-11-12',now),'2026-11-13');
 assert.equal(c.jourLigneCheckin({ev:x[3]},'2026-11-12',now),'2026-11-14');
 assert.equal(c.jourLigneCheckin({ev:{date:'2026-11-11'}},'2026-11-12',now),'2026-11-12');
});
// 11/12/2026 : les jours du Check-in changent à 8 h du matin, pas à minuit
test('à 2 h du matin, « Aujourd’hui » est encore la nuit en cours et sa soirée reste affichée', () => {
 const now = new Date('2026-11-13T02:35').getTime();
 const x = [
   {id:'veille', date:'2026-11-12', lieu:'lou', heure:'23:00', heureFin:'04:00'},
   {id:'apres-demain', date:'2026-11-15', lieu:'lou'},
   {id:'dans-3-jours', date:'2026-11-16', lieu:'lou'},
 ];
 assert.deepEqual(Array.from(c.datesAfficheesCheckin(now)), ['2026-11-12','2026-11-13','2026-11-14']);
 assert.deepEqual(Array.from(c.annoncesCheckin(x, {lou:{}}, now), x=>x.id), ['veille']);
 assert.equal(c.jourLigneCheckin({ev:x[0]},'2026-11-12',now),'2026-11-12');
 assert.equal(c.joursCheckin(now)[0],'2026-11-12');
 // à 8 h, on passe au jour suivant
 assert.deepEqual(Array.from(c.datesAfficheesCheckin(new Date('2026-11-13T08:00').getTime())), ['2026-11-13','2026-11-14','2026-11-15']);
});
test('la liste et le badge du Check-in comptent les soirées annoncées de l’Agenda uniquement', () => {
 const jours = ['2026-11-13','2026-11-14','2026-11-15'];
 const line = (date, annonceAgenda, fiche) => ({ ev: { date }, annonceAgenda, fiche });
 const rows = [
   line(jours[0], false, 'c:horaires-ouverture'),
   line(jours[0], false, 'l:horaires-osm-18-plus'),
   line('2026-11-12', true, 's:veille-encore-en-cours'),
   line(jours[0], true, 's:vraie-soiree'),
   line(jours[2], true, 's:horaire-inconnu'),
   line('2026-11-16', true, 's:hors-delai'),
 ];
 // la soirée de la veille encore en cours reste dans « Aujourd'hui » (11/12/2026)
 assert.deepEqual(Array.from(c.lignesAgendaCheckin(rows, jours), x=>x.fiche), ['s:veille-encore-en-cours','s:vraie-soiree','s:horaire-inconnu']);
 assert.match(app, /state\.ckTotalCount = visibles\.length/);
 assert.match(app, /const todayRows = filtrees\.filter/); // la Carte conserve ses propres repères
});
