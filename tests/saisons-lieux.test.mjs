import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const app = read('app.js');
const window = {};
vm.runInNewContext(read('destinations.js'), { window });
const DEST = Object.fromEntries(window.DESTS.map(d => [d.id, d]));
const SUD = { lieux: {}, soirees: [] };
const c = vm.createContext({
  DEST, SUD, sansAccent: s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(),
  jourSortie: () => '2026-12-09', statutSoiree: x => ({ finie: x.expire }),
  cleClub: l => l.nom + '|' + l.ville,
});
vm.runInContext(app.match(/^  const distKm = .*$/m)[0], c);
vm.runInContext(app.match(/^  const ALIAS_ENCARTS_SAISONS = \{[\s\S]*?^  \};/m)[0], c);
vm.runInContext(app.slice(app.indexOf('  function nomLieuCorrespond('), app.indexOf('  function pageLieuHtml(')), c);

test('chaque saison distingue les coordonnées et refuse les lieux sans position fiable', () => {
  const pays = { ibiza: 'ES', mykonos: 'GR', tulum: 'MX', miami: 'US', dubai: 'AE', phuket: 'TH', 'santa-catarina': 'BR' };
  for (const [id, country] of Object.entries(pays)) {
    const [lat, lng] = DEST[id].centre;
    assert.equal(c.lieuDansSaison({ lat, lng, country }, id), true, id);
    assert.equal(c.lieuDansSaison({ lat, lng }, id), true, id + ' sans pays, avec GPS');
    for (const [autre] of Object.entries(pays).filter(([key]) => key !== id)) {
      const [lat, lng] = DEST[autre].centre;
      assert.equal(c.lieuDansSaison({ lat, lng }, id), false, id + ' / ' + autre);
    }
    assert.equal(c.lieuDansSaison({ lat, lng, country: 'FR' }, id), false, id + ' pays contradictoire');
    assert.equal(c.lieuDansSaison({ lat, country }, id), false, id + ' longitude manquante');
    assert.equal(c.lieuDansSaison({ lat, lng: 'n/a', country }, id), false, id + ' longitude invalide');
  }
});

test('les vrais lieux homonymes de Miami restent dans leur destination et ne gonflent pas les compteurs', () => {
  vm.runInNewContext(read('agenda-radar.js'), { window });
  Object.assign(SUD, window.AGENDA_RADAR);
  const aMiami = d => c.soireesAVenirSaison('miami').some(({ l }) => l.nom === d);
  assert.ok(aMiami('Voodoo 928 Ocean Drive'));
  assert.ok(aMiami('Astra rooftop'));
  assert.equal(c.soireesDuLieu({ saison: 'ibiza', nom: 'Ocean Drive' }).some(({ l }) => l.country === 'US'), false);
  assert.equal(c.soireesDuLieu({ saison: 'mykonos', nom: 'Astra' }).some(({ l }) => l.country === 'US'), false);
  assert.ok(c.soireesDuLieu({ saison: 'miami', nom: 'E11EVEN' }).length > 0);
  assert.ok(c.soireesDuLieu({ saison: 'tulum', nom: 'Kōokay' }).length > 0);
  assert.ok(c.soireesDuLieu({ saison: 'santa-catarina', nom: 'John Bull' }).length > 0);
});

test('la fiche Saisons exclut aussi un nom et une ville identiques dont le GPS ne correspond pas', () => {
  Object.assign(SUD, {
    lieux: { autre: { nom: 'Ocean Drive', ville: 'Ibiza', lat: 25.79, lng: -80.13 }, bon: { nom: 'Ocean Drive Ibiza', ville: 'Ibiza', lat: 38.9, lng: 1.4 } },
    soirees: [{ id: 'autre', date: '2026-12-10', lieu: 'autre' }, { id: 'bon', date: '2026-12-10', lieu: 'bon' }, { id: 'passé', date: '2026-12-08', lieu: 'bon' }, { id: 'fini', date: '2026-12-09', lieu: 'bon', expire: true }],
  });
  assert.deepEqual(Array.from(c.soireesDuLieu({ saison: 'ibiza', nom: 'Ocean Drive', cle: 'Ocean Drive|Ibiza' }), x => x.id), ['bon']);
  assert.deepEqual(Array.from(c.soireesDuLieu({ nom: 'Ocean Drive', cle: 'Ocean Drive|Ibiza' }), x => x.id), ['autre'], 'hors Saisons, logique existante inchangée');
});

test('le lot vérifié Miami correspond aux fiches existantes et ne crée pas d’homonymes', () => {
  vm.runInNewContext(read('dest-lieux.js'), { window });
  const { events, withdrawn } = JSON.parse(read('data/radar-miami-verifie.json'));
  assert.ok(events.length > 0);
  assert.equal(new Set(events.map(x => x.id)).size, events.length);
  for (const x of events) {
    assert.ok(c.lieuDansSaison(x, 'miami'), x.id);
    assert.equal(c.lieuDansSaison(x, 'ibiza'), false, x.id);
    assert.equal(c.lieuDansSaison(x, 'mykonos'), false, x.id);
    assert.equal(window.DEST_LIEUX.miami.filter(v => c.nomLieuCorrespond(x.lieu, v.n, 'miami')).length, 1, x.id);
    assert.ok(x.sourceRecordUrl.startsWith('https://'), x.id);
    assert.ok(!x.flyerUrl, x.id);
  }
  assert.equal(events.filter(x => /VICE AFTER DARK/.test(x.nom)).length, 1);
  assert.ok(withdrawn.some(x => x.lieu === 'Blackbird Ordinary'));
});

test('les dates vérifiées des six Saisons correspondent à un seul établissement de la bonne destination', () => {
  const { events, corrections } = JSON.parse(read('data/radar-saisons-verifiees.json'));
  vm.runInNewContext(read('dest-lieux.js'), { window });
  vm.runInNewContext(read('ibiza-lieux.js'), { window });
  const lieux = { ibiza: window.IBIZA_LIEUX, ...window.DEST_LIEUX };
  const attendu = ['dubai', 'phuket', 'tulum', 'ibiza', 'mykonos', 'santa-catarina'];
  const ids = new Set(), presents = new Set();
  for (const e of events) {
    const id = e.id.split(':')[0];
    assert.ok(attendu.includes(id), e.id);
    assert.ok(!ids.has(e.id), e.id);
    ids.add(e.id);
    presents.add(id);
    assert.deepEqual(Object.keys(lieux).filter(k => c.lieuDansSaison(e, k)), [id], e.id);
    assert.equal(lieux[id].filter(v => c.nomLieuCorrespond(e.lieu, v.n, id)).length, 1, e.id);
    assert.ok(new URL(e.sourceRecordUrl).protocol === 'https:' && !e.flyerUrl, e.id);
  }
  assert.equal(presents.size, attendu.length);
  for (const x of corrections) assert.ok(ids.has(x.remplacePar), x.id);

  const ux = events.filter(e => e.lieu === 'UX Arena');
  assert.ok(ux.some(e => e.date === '2027-01-04' && /Anyma/.test(e.djs)));
  assert.ok(ux.some(e => e.date === '2026-12-31' && /Renaissance/.test(e.nom)));
  assert.ok(corrections.some(e => e.lieu === 'Zamna Tulum' && e.remplacePar.includes(':ux-arena:')));
  assert.ok(events.filter(e => e.lieu === 'Safari Beach').every(e => e.ville === 'Governador Celso Ramos'));
  assert.equal(events.filter(e => e.lieu === 'Paradise Beach Club' && e.date === '2027-04-03').length, 2);
});
