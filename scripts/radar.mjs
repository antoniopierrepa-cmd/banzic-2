import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import agendaMatch from '../lib/agenda-match.js';
import { writeRadarZones } from './radar-zones.mjs';

export const departments = Object.fromEntries(`01:Ain|02:Aisne|03:Allier|04:Alpes-de-Haute-Provence|05:Hautes-Alpes|06:Alpes-Maritimes|07:Ardèche|08:Ardennes|09:Ariège|10:Aube|11:Aude|12:Aveyron|13:Bouches-du-Rhône|14:Calvados|15:Cantal|16:Charente|17:Charente-Maritime|18:Cher|19:Corrèze|2A:Corse-du-Sud|2B:Haute-Corse|21:Côte-d'Or|22:Côtes-d'Armor|23:Creuse|24:Dordogne|25:Doubs|26:Drôme|27:Eure|28:Eure-et-Loir|29:Finistère|30:Gard|31:Haute-Garonne|32:Gers|33:Gironde|34:Hérault|35:Ille-et-Vilaine|36:Indre|37:Indre-et-Loire|38:Isère|39:Jura|40:Landes|41:Loir-et-Cher|42:Loire|43:Haute-Loire|44:Loire-Atlantique|45:Loiret|46:Lot|47:Lot-et-Garonne|48:Lozère|49:Maine-et-Loire|50:Manche|51:Marne|52:Haute-Marne|53:Mayenne|54:Meurthe-et-Moselle|55:Meuse|56:Morbihan|57:Moselle|58:Nièvre|59:Nord|60:Oise|61:Orne|62:Pas-de-Calais|63:Puy-de-Dôme|64:Pyrénées-Atlantiques|65:Hautes-Pyrénées|66:Pyrénées-Orientales|67:Bas-Rhin|68:Haut-Rhin|69:Rhône|70:Haute-Saône|71:Saône-et-Loire|72:Sarthe|73:Savoie|74:Haute-Savoie|75:Paris|76:Seine-Maritime|77:Seine-et-Marne|78:Yvelines|79:Deux-Sèvres|80:Somme|81:Tarn|82:Tarn-et-Garonne|83:Var|84:Vaucluse|85:Vendée|86:Vienne|87:Haute-Vienne|88:Vosges|89:Yonne|90:Territoire de Belfort|91:Essonne|92:Hauts-de-Seine|93:Seine-Saint-Denis|94:Val-de-Marne|95:Val-d'Oise|971:Guadeloupe|972:Martinique|973:Guyane|974:La Réunion|976:Mayotte`.split('|').map(x => x.split(':')));

export function safeUrl(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch { return ''; }
}
const text = value => typeof value === 'string' ? value.trim().slice(0, 500) : '';
export function departmentFromPostal(value) {
  const p = String(value || '');
  if (!/^\d{5}$/.test(p)) return '';
  if (p === '20000' || p.startsWith('201')) return '2A';
  if (p.startsWith('202') || p === '20600') return '2B';
  const d = p.startsWith('97') ? p.slice(0, 3) : p.slice(0, 2);
  return departments[d] ? d : '';
}
// 11/12/2026 : un organisateur = une seule fiche lieu.
// 1. Doublons connus (même lieu écrit autrement) → nom et ville de la fiche gardée.
// 2. Adresse collée à la fin du nom (« Le Makeda 103 rue Ferrari ») → enlevée.
// 3. Lieu qui n'est qu'un nom de ville (« Paris ») → pas de fiche lieu, sauf s'il est exactement au Zénith de Paris.
const cleNom = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const LIEUX_FUSIONNES = [
  [['lemakeda'], 'Le Makeda', 'Marseille'],
  [['lasirene'], 'La Sirène', 'La Rochelle'],
  [['letriplefive', 'barafterworkletriplefive'], 'Le Triple Five', 'Bourg-de-Péage'],
  [['placedupinplancherdesvaches', 'placedupinleplancherdesvaches'], 'Le Plancher des Vaches', 'Agen'],
  [['100ruedebrestcasinopartoucheplouescat'], 'Casino Partouche', 'Plouescat'],
  [['lemetronumscenedemusiquesactuellesdetoulouse'], 'Le Metronum', 'Toulouse'],
  [['lacordo', 'citedelamusique3quaisainteclairelacordonneriescenesdemusiquesactuelles'], 'La Cordonnerie', 'Romans-sur-Isère'],
  [['arkeaarena'], 'Arkéa Arena', 'Floirac'],
];
const ALIAS_LIEUX = new Map(LIEUX_FUSIONNES.flatMap(([cles, nom, ville]) => cles.map(c => [c, { nom, ville }])));
const ZENITH_PARIS = { nom: 'Zénith Paris - La Villette', lat: 48.8942, lng: 2.3932 };
const kmEntre = (a, b, c, d) => { const r = x => x * Math.PI / 180; return 2 * 6371 * Math.asin(Math.sqrt(Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2)); };
export function nettoyerLieu(nom, ville, lat, lng) {
  let n = String(nom || '').trim();
  // « Ville 87 rue X Nom du bar » : le vrai nom est après l'adresse, on n'y touche pas
  const sansAdresse = n.replace(/[\s,–—-]+\d+\s*(?:bis|ter)?,?\s+(?:rue|avenue|av\.?|boulevard|bd|allée|allee|chemin|place|quai|route|impasse|cours)\b.*$/i, '').replace(/[\s,–—-]+$/, '').trim();
  if (sansAdresse.length >= 3 && cleNom(sansAdresse) !== cleNom(ville)) n = sansAdresse;
  const alias = ALIAS_LIEUX.get(cleNom(n)) || ALIAS_LIEUX.get(cleNom(nom));
  if (alias && ville && cleNom(ville).slice(0, 4) !== cleNom(alias.ville).slice(0, 4) && !(alias.nom === 'Arkéa Arena' && /bordeaux/i.test(ville))) return { nom: n, ville };
  if (alias) return { nom: alias.nom, ville: alias.ville };
  const k = cleNom(n);
  const pasUnLieu = k === cleNom(ville) || ['paris', 'toulouse', 'lyon', 'marseille', 'zenith'].includes(k);
  if (pasUnLieu) {
    if (Number.isFinite(lat) && kmEntre(lat, lng, ZENITH_PARIS.lat, ZENITH_PARIS.lng) < 0.3) return { nom: ZENITH_PARIS.nom, ville: 'Paris' };
    return { nom: n, ville, sansFiche: true };
  }
  return { nom: n, ville };
}
export function normalize(row, source, today) {
  const lat = Number(row.lat), lng = Number(row.lng), date = text(row.date);
  if (row.lat == null || row.lng == null || row.lat === '' || row.lng === '' || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date || date < today) return null;
  if (['cancelled', 'canceled', 'postponed'].includes(row.status)) return null;
  const country = text(row.country) || 'FR';
  const dep = country !== 'FR' ? country : text(row.dep) || departmentFromPostal(row.postalCode);
  const url = safeUrl(row.url);
  // Code pays à 2 lettres, et pas un code réservé qui ne désigne aucun pays (AA, QM à QZ, XA à XZ, ZZ)
  if (!/^[A-Z]{2}$/.test(country) || /^(AA|Q[M-Z]|X[A-Z]|ZZ)$/.test(country) || (country === 'FR' && !departments[dep]) || !url || !text(row.nom) || !text(row.lieu)) return null;
  return { id: source.id + ':' + text(row.id || url), src: source.id, nom: text(row.nom), date,
    heure: /^([01]\d|2[0-3]):[0-5]\d$/.test(row.heure || '') ? row.heure : '',
    ...(row.debutLendemain === true ? { debutLendemain: true } : {}),
    ...(/^([01]\d|2[0-3]):[0-5]\d$/.test(row.heureFin || '') ? { heureFin: row.heureFin } : {}),
    djs: Array.isArray(row.lineup) ? row.lineup.map(text).filter(Boolean).join(', ') : text(row.djs),
    type: ['club', 'festival', 'concert', 'bar', 'restaurant', 'soiree'].includes(row.type) ? row.type : 'club',
    djSet: row.djSet !== false && (row.djSet === true || (Array.isArray(row.lineup) ? row.lineup.some(Boolean) : !!text(row.djs))),
    scheduleNote: text(row.scheduleNote), genres: text(row.genres), prix: text(row.prix), url, ticketUrl: safeUrl(row.ticketUrl), flyerUrl: safeUrl(row.flyerUrl),
    verifiedAt: text(row.verifiedAt), sourceName: text(row.sourceName), sourceUpdatedAt: text(row.sourceUpdatedAt), sourceLicense: safeUrl(row.sourceLicense), sourceRecordUrl: safeUrl(row.sourceRecordUrl),
    venue: (() => { const p = nettoyerLieu(text(row.lieu), text(row.ville), lat, lng);
      return { nom: p.nom, adresse: text(row.adresse), ville: p.ville, country, dep, lat, lng, approx: row.positionApproximate === true, ...(p.sansFiche ? { sansFiche: true } : {}) }; })() };
}
export const { wordsInTitle: motsTitre, sameEvent: memeSoiree } = agendaMatch;
export function snapshot(rows, sources, now = new Date()) {
  const today = now.toISOString().slice(0, 10), lieux = {}, soirees = [], seen = new Set(), parJour = {};
  const countryCoverage = { FR: 0, BE: 0, ES: 0 };
  const coverage = Object.fromEntries(Object.keys(departments).map(d => [d, 0]));
  let doublons = 0;
  for (const { row, source } of rows) {
    const e = normalize(row, source, today); if (!e) continue;
    if (seen.has(e.id)) continue;
    e.mots = motsTitre(e);
    const jour = parJour[e.date] ||= [];
    const existing = jour.find(x => memeSoiree(x, e));
    if (existing) {
      doublons++;
      Object.assign(existing, agendaMatch.mergeEvent(existing, e));
      seen.add(e.id);
      continue;
    }
    seen.add(e.id); e.autresSources = []; jour.push(e); soirees.push(e);
  }
  soirees.sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure));
  const out = soirees.map((e, i) => {
    const { venue, mots, autresSources, ...event } = e, lieu = 'radar-' + i; lieux[lieu] = venue;
    if (venue.country === 'FR') coverage[venue.dep]++;
    countryCoverage[venue.country] = (countryCoverage[venue.country] || 0) + 1;
    return autresSources.length ? { ...event, lieu, aussiSur: autresSources.filter(s => s !== event.sourceName) } : { ...event, lieu };
  });
  console.log(doublons + ' doublons fusionnés entre les sources.');
  return { maj: now.toISOString(), departments, coverage, countryCoverage, sources: Object.fromEntries(sources.map(s => [s.id, s.homepage])), lieux, soirees: out };
}
async function lire(fichier, input) {
  let contenu;
  try { contenu = await readFile(fichier, 'utf8'); } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const d = JSON.parse(contenu);
  input.sources.push(...d.sources.filter(s => !input.sources.some(x => x.id === s.id)));
  return d.events;
}
export function rectifierInstagramVar(rows, rectifications) {
  const cle = ({ id, date, url }) => JSON.stringify([id, date, safeUrl(url).replace(/\/$/, '')]);
  const corrections = new Map(rectifications.map(e => [cle(e), e]));
  const presents = new Set(rows.filter(r => corrections.get(cle(r))?.changes).map(r => r.id));
  return rows.flatMap(row => {
    const r = corrections.get(cle(row));
    if (!r) return [row];
    if (r.duplicateOf && presents.has(r.duplicateOf)) return [];
    return [r.changes ? { ...row, ...r.changes } : row];
  });
}
async function main() {
  const input = JSON.parse(await readFile('data/radar-events.json', 'utf8'));
  // Les sources les plus complètes (line-up) passent d'abord : en cas de doublon, c'est leur fiche qui est gardée
  input.events.unshift(...await lire('data/radar-shotgun-direct.json', input), ...await lire('data/radar-xceed.json', input));
  const priorites = await lire('data/radar-openagenda-priorites.json', input);
  input.events.push(...priorites);
  const varVerifie = 'data/radar-var-verifie.json';
  const { rectificationsInstagram } = JSON.parse(await readFile(varVerifie, 'utf8'));
  input.events.push(...rectifierInstagramVar(await lire('data/radar-instagram.json', input), rectificationsInstagram));
  input.events.push(...await lire(varVerifie, input));
  const sites = await lire('data/radar-sites-valides.json', input);
  input.events.push(...sites.filter(row => row.reviewRequired === false));
  for (const countryFile of ['data/radar-belgium.json', 'data/radar-spain.json']) {
    input.events.push(...await lire(countryFile, input));
  }
  for (let i = 0; i < 14; i++) input.events.unshift(...await lire('data/flyers-france/' + String(i).padStart(2, '0') + '.json', input));
  // Tableaux du radar soirées (France + Monde), importés par scripts/import-radar-csv.py : flyer, date, heures de début et de fin, lieu
  input.events.unshift(...await lire('data/radar-csv-france.json', input));
  const monde = await lire('data/radar-csv-monde.json', input);
  // Complément vérifié, séparé des exports Monde pour survivre à leur prochain import.
  const miami = JSON.parse(await readFile('data/radar-miami-verifie.json', 'utf8'));
  const saisons = JSON.parse(await readFile('data/radar-saisons-verifiees.json', 'utf8'));
  const retires = new Map(miami.withdrawn.map(e => [e.src + ':' + e.id, e.lieu]));
  const verifiees = await lire('data/radar-saisons-verifiees.json', input);
  const parId = new Map(verifiees.map(e => [e.id, e]));
  const rectifications = new Map(saisons.corrections.map(e => [JSON.stringify([e.src, e.id, e.lieu]), e.remplacePar]));
  const utilisees = new Set();
  input.events.push(...monde.filter(e => retires.get(e.src + ':' + e.id) !== e.lieu).map(annonce => {
    const cle = JSON.stringify([annonce.src, annonce.id, annonce.lieu]);
    const verifie = parId.get(rectifications.get(cle));
    if (!verifie) return annonce;
    utilisees.add(verifie.id);
    // Garder l'identifiant de l'événement et ses favoris quand sa fiche est corrigée.
    return { ...annonce, ...verifie, id: annonce.id, src: annonce.src };
  }));
  input.events.push(...await lire('data/radar-miami-verifie.json', input));
  input.events.push(...verifiees.filter(e => !utilisees.has(e.id)));
  // Les rapprochements éditoriaux corrigent les entrées d’origine sans changer leurs identifiants.
  const pacaFile = 'data/radar-paca-weekend-verifie.json';
  const nationalFile = 'data/radar-national-lancement.json';
  const { corrections: pacaCorrections } = JSON.parse(await readFile(pacaFile, 'utf8'));
  const { corrections: nationalCorrections } = JSON.parse(await readFile(nationalFile, 'utf8'));
  const recordKey = ({ src, id, date, url }) => JSON.stringify([src, id, date, safeUrl(url).replace(/\/$/, '')]);
  const editorialChanges = new Map([...pacaCorrections, ...nationalCorrections].map(e => [recordKey(e), e.changes]));
  input.events = input.events.map(e => {
    const changes = editorialChanges.get(recordKey(e));
    return changes ? { ...e, ...changes } : e;
  });
  input.events.push(...await lire(pacaFile, input), ...await lire(nationalFile, input));
  const sources = input.sources;
  if (!Array.isArray(sources) || !Array.isArray(input.events)) throw new Error('Format radar invalide');
  const ids = new Set();
  for (const source of sources) {
    if (!/^[a-z0-9-]+$/.test(source.id) || ids.has(source.id) || !safeUrl(source.homepage)) throw new Error('Source invalide');
    ids.add(source.id);
  }
  const rows = input.events.map(row => {
    const source = sources.find(s => s.id === row.src);
    if (!source || !safeUrl(row.url) || !/^\d{4}-\d{2}-\d{2}T/.test(row.verifiedAt || '') || Number.isNaN(Date.parse(row.verifiedAt)) || !text(row.evidence)) throw new Error('Annonce sans source ou vérification');
    const candidate = normalize(row, source, '0000-01-01');
    if (!candidate && !['cancelled', 'canceled', 'postponed'].includes(row.status)) throw new Error('Annonce invalide');
    return { row, source };
  });
  const data = snapshot(rows, sources);
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  await writeFile('agenda-radar.js', '// Généré par scripts/radar.mjs. Ne contient aucune clé API.\nwindow.AGENDA_RADAR = ' + json + ';\n');
  await writeRadarZones(data);
  const sansAnnonce = Object.keys(data.coverage).filter(dep => !data.coverage[dep]);
  console.log(`${data.soirees.length} soirées ; ${101 - sansAnnonce.length}/101 départements avec annonces.`);
  console.log('Départements sans annonce :', sansAnnonce.join(', ') || 'aucun');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(() => {
  console.error('Radar non actualisé. Vérifier les annonces et leur provenance ; données précédentes conservées.'); process.exitCode = 1;
});
