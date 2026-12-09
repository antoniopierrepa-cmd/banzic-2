import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const app = read('app.js');
const window = {};
for (const file of ['djmag2026.js', 'agenda-djs.js']) vm.runInNewContext(read(file), { window });
const dates = window.AGENDA_DJS, noms = window.DJMAG2026.djs.map(([nom]) => nom);
const c = vm.createContext({
  window,
  sansAccent: s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(),
  radarUrl: s => /^https:\/\//.test(s) ? s : '',
  isoAuj: () => '2026-12-10',
});
vm.runInContext(app.slice(app.indexOf('  const cleAgendaDj = '), app.indexOf('  function blocAgendaDj(')), c);
const externe = (name, local = []) => c.datesExternesDj(name, local);

test('les agendas DJ Mag gardent chacun leur fiche et des dates complètes, sourcées et triées', () => {
  assert.equal(noms.length, 100);
  assert.equal(new Set(noms).size, 100);
  for (const nom of noms) {
    assert.ok(Object.hasOwn(dates, nom), nom);
    const rows = dates[nom].avenir;
    const keys = new Set();
    let prev = '';
    for (const [date, , venue, city, country, titre, url, heure] of rows) {
      assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(date) && date >= prev, nom + ' : ' + date);
      assert.ok([venue, city, country, titre].every(x => Boolean(x?.trim())), nom + ' : ' + date);
      assert.equal(new URL(url).protocol, 'https:', nom);
      assert.ok(!heure || /^([01]\d|2[0-3]):[0-5]\d$/.test(heure), nom);
      const key = [date, venue, city, titre].join('|');
      assert.ok(!keys.has(key), nom + ' : ' + key);
      keys.add(key);
      prev = date;
    }
  }
  assert.ok(externe('Fred again...').length > 0);
  assert.ok(externe('¥ØU$UK€ ¥UK1MAT$U').length > 0);
  assert.ok(externe('HUGEL').some(e => e.date === '2027-01-16' && e.lieu === 'Grand Palais'));
  assert.ok(externe('Anyma').some(e => e.date === '2027-01-04' && e.lieu === 'UX Arena'));
  assert.ok(!externe('Anyma').some(e => e.date === '2027-01-04' && /Cenote/i.test(e.lieu)));
});

test('évite un doublon radar sans effacer deux lieux le même jour', () => {
  const date = '2026-12-31';
  const same = { date, lieu: 'Example Club Miami', ville: 'Miami', titre: 'Example DJ', heure: '22:00', url: 'https://venue.example/event' };
  assert.equal(c.doublonDateDj(same, { ...same, lieu: 'Example Club' }), true);
  assert.equal(c.doublonDateDj(same, { ...same, lieu: 'Other Club' }), false);
  assert.equal(c.doublonDateDj(same, { ...same, titre: 'Another Set', heure: '15:00' }), false);
  assert.equal(c.doublonDateDj({ ...same, radarId: '123' }, { ...same, lieu: 'Other', radarId: '123' }), true);
  const ex = externe('Anyma').find(r => r.radarId);
  assert.ok(ex);
  assert.ok(!externe('Anyma', [{ date: ex.date, id: ex.radarId, l: { nom: 'UX Arena', ville: 'Tulum' }, nom: 'ÆDEN' }]).some(r => r.radarId === ex.radarId));
});
