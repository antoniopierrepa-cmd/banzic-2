// Import des soirées annoncées sur Instagram par les comptes suivis (clubs, bars, organisateurs), via Bright Data.
// Règle de Pierre : on ne garde que les soirées annoncées avec un flyer, une date et un lieu ; une fiche par date ; pas de doublon.
// - La liste des comptes et le lieu de chacun : data/instagram-comptes.json
// - Chaque nuit, on demande à Bright Data les posts des 3 derniers jours de chaque compte (posts photo, pas les reels)
// - Le flyer est enregistré dans img/flyers (les liens Instagram expirent), la soirée dans data/radar-instagram.json
// Usage : BRIGHTDATA_TOKEN=… node scripts/import-instagram.mjs   (puis node scripts/radar.mjs)
import { readFile, writeFile, access } from 'node:fs/promises';
import { datesSoiree, heuresSoiree, nomSoiree } from './instagram-dates.mjs';

const TOKEN = process.env.BRIGHTDATA_TOKEN, DATASET = 'gd_lk5ns7kz21pck8jpis', API = 'https://api.brightdata.com/datasets/v3';
const JOURS = +(process.env.IG_JOURS || 3), PAR_COMPTE = +(process.env.IG_POSTS || 6);
const kmEntre = (a, b, c, d) => { const r = (x) => x * Math.PI / 180; return 2 * 6371 * Math.asin(Math.sqrt(Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2)); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const mmjjaaaa = (d) => `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}-${d.getUTCFullYear()}`;
const existe = (f) => access(f).then(() => true, () => false);

async function bd(path, init = {}) {
  const r = await fetch(API + path, { ...init, headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json', ...(init.headers || {}) } });
  const txt = await r.text(); if (!r.ok) throw new Error(`Bright Data ${r.status} : ${txt.slice(0, 200)}`);
  try { return JSON.parse(txt); } catch { return txt.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)); }
}
// Les posts récents de chaque compte (une seule demande pour tous les comptes)
async function postsRecents(comptes) {
  const debut = new Date(Date.now() - JOURS * 864e5);
  const entrees = comptes.map((c) => ({ url: `https://www.instagram.com/${c.compte}/`, num_of_posts: PAR_COMPTE, start_date: mmjjaaaa(debut), post_type: 'Post' }));
  const { snapshot_id } = await bd(`/trigger?dataset_id=${DATASET}&include_errors=true&type=discover_new&discover_by=url`, { method: 'POST', body: JSON.stringify(entrees) });
  if (!snapshot_id) throw new Error('Pas de numéro de récupération');
  for (let i = 0; i < 240; i++) { // 60 minutes au plus (≈ 700 comptes depuis le 18/12/2026)
    await pause(15000);
    const p = await bd('/progress/' + snapshot_id);
    if (p.status === 'ready') break;
    if (p.status === 'failed') throw new Error('Récupération Bright Data en échec');
  }
  const d = await bd(`/snapshot/${snapshot_id}?format=json`);
  return Array.isArray(d) ? d : [];
}
// Le flyer est gardé chez Banzic, en WebP 1080 px de large au plus
async function garderFlyer(url, code) {
  const fichier = `img/flyers/ig-${code}.webp`; if (await existe(fichier)) return fichier;
  const r = await fetch(url); if (!r.ok) return '';
  const sharp = (await import('sharp')).default;
  await sharp(Buffer.from(await r.arrayBuffer())).rotate().resize({ width: 1080, withoutEnlargement: true }).webp({ quality: 82 }).toFile(fichier);
  return fichier;
}

async function departementFR(lat, lng) {
  try { const r = await fetch(`https://geo.api.gouv.fr/communes?lat=${lat}&lon=${lng}&fields=codeDepartement&format=json`); return ((await r.json())[0] || {}).codeDepartement || ''; } catch { return ''; }
}
// Géolocalisation du post (nom du lieu et position), quelle que soit la forme renvoyée
function lieuDuPost(p) {
  const d = Array.isArray(p.location_details) ? p.location_details[0] : p.location_details, l = d || (typeof p.location === 'object' ? p.location : null);
  if (!l) return null;
  const lat = +(l.lat ?? l.latitude), lng = +(l.lng ?? l.longitude ?? l.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (!lat && !lng)) return null;
  return { nom: String(l.name || l.location_name || (typeof p.location === 'string' ? p.location : '') || '').trim(), lat, lng, ville: l.city || l.city_name || '' };
}
async function main() {
  if (!TOKEN && !process.env.IG_SNAPSHOT) { console.log('Pas de clé BRIGHTDATA_TOKEN : import Instagram sauté.'); return; }
  const comptes = JSON.parse(await readFile('data/instagram-comptes.json', 'utf8')).comptes.filter((c) => c.compte && (c.type === 'orga' || (c.lat != null && c.lng != null))).slice(0, +(process.env.IG_MAX || 1e9));
  if (!comptes.length) { console.log('Aucun compte Instagram à suivre.'); return; }
  const parCompte = Object.fromEntries(comptes.map((c) => [c.compte.toLowerCase(), c]));
  let ancien = { events: [] }; try { ancien = JSON.parse(await readFile('data/radar-instagram.json', 'utf8')); } catch {}
  const aujourdhui = new Date(), hier = new Date(Date.now() - 864e5).toISOString().slice(0, 10), checked = aujourdhui.toISOString();
  // On garde les soirées déjà trouvées qui ne sont pas passées
  const events = (ancien.events || []).filter((e) => e.date >= hier), ids = new Set(events.map((e) => e.id));
  // IG_SNAPSHOT=fichier.json : rejouer une récupération déjà faite (essais), sans appeler Bright Data
  const posts = process.env.IG_SNAPSHOT ? JSON.parse(await readFile(process.env.IG_SNAPSHOT, 'utf8')) : await postsRecents(comptes);
  let lus = 0, sansDate = 0, sansFlyer = 0, sansLieu = 0, ajoutees = 0;
  for (const p of posts) {
    if (p.error || !p.shortcode) continue; lus++;
    const c = parCompte[String(p.user_posted || '').toLowerCase()]; if (!c) continue;
    // Lieu de la soirée : la géolocalisation du post si elle existe, sinon le lieu du compte (club, bar) ; un organisateur sans géolocalisation est écarté
    // 18/12/2026 : une géolocalisation à plus de 80 km de la ville d'un club (« Mirepoix » pour Le Casti à Martigues) est ignorée
    const geo0 = lieuDuPost(p), loin = geo0 && c.type !== 'orga' && c.lat != null && kmEntre(geo0.lat, geo0.lng, c.lat, c.lng) > 80, geo = loin ? null : geo0;
    const parGeo = !!(geo && (c.type === 'orga' || c.position === 'ville'));
    const lieuSoiree = parGeo ? { lieu: geo.nom || c.lieu, lat: geo.lat, lng: geo.lng } : c.type === 'orga' ? null : { lieu: c.lieu, lat: c.lat, lng: c.lng };
    if (!lieuSoiree) { sansLieu++; continue; }
    const texte = p.description || p.post_content?.map?.((x) => x.text).join('\n') || '';
    if (/jeu[\s-]*concours|giveaway|à gagner|tentez de remporter/i.test(texte)) continue; // un jeu concours n'est pas une soirée
    const dates = datesSoiree(texte, aujourdhui); if (!dates.length) { sansDate++; continue; }
    const image = (p.photos && p.photos[0]) || (p.images && p.images[0] && (p.images[0].url || p.images[0])) || p.thumbnail;
    if (!image || p.content_type === 'Video') { sansFlyer++; continue; }
    let flyer = ''; try { flyer = await garderFlyer(image, p.shortcode); } catch (e) { console.warn('flyer non gardé', p.shortcode, e.message); }
    if (!flyer) { sansFlyer++; continue; }
    let dep = c.dep || '';
    if (parGeo && (c.type === 'orga' || !dep || kmEntre(lieuSoiree.lat, lieuSoiree.lng, c.lat ?? lieuSoiree.lat, c.lng ?? lieuSoiree.lng) > 30)) dep = await departementFR(lieuSoiree.lat, lieuSoiree.lng);
    if (!dep) { sansLieu++; continue; } // hors de France ou position inconnue
    const { debut, fin } = heuresSoiree(texte), nom = nomSoiree(texte, c.lieu), url = p.url || `https://www.instagram.com/p/${p.shortcode}/`;
    for (const date of dates) {
      // Même soirée postée par plusieurs comptes : une seule fiche (même lieu, même date)
      const id = `instagram-${lieuSoiree.lieu}-${date}`.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-');
      if (ids.has(id)) continue; ids.add(id); ajoutees++;
      events.push({ id, src: 'instagram', country: 'FR', dep, nom, date, heure: debut, ...(debut && debut < '06:00' ? { debutLendemain: true } : {}), lieu: lieuSoiree.lieu, ville: (parGeo && c.lat != null && kmEntre(lieuSoiree.lat, lieuSoiree.lng, c.lat, c.lng) > 30 ? (geo.ville || '') : c.ville) || (geo && geo.ville) || '', lat: lieuSoiree.lat, lng: lieuSoiree.lng, type: 'club',
        lineup: [], djSet: true, genres: c.genres || 'Généraliste', scheduleNote: fin ? 'Fin annoncée ' + fin : '', prix: '', url, ticketUrl: '', flyerUrl: 'https://banzic-2.vercel.app/' + flyer, verifiedAt: checked,
        evidence: `Post Instagram de @${c.compte} : flyer, date et lieu annoncés par le compte.`, sourceName: 'Instagram', sourceUpdatedAt: p.date_posted || '', sourceLicense: '', sourceRecordUrl: url });
    }
  }
  events.sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure));
  await writeFile('data/radar-instagram.json', JSON.stringify({ updatedAt: checked, sources: [{ id: 'instagram', homepage: 'https://www.instagram.com' }], events }, null, 1) + '\n');
  console.log(`${comptes.length} comptes ; ${lus} posts lus ; ${ajoutees} soirées ajoutées ; ${sansDate} sans date ; ${sansFlyer} sans flyer ; ${sansLieu} sans lieu ; ${events.length} soirées Instagram à venir.`);
}
main().catch((e) => { console.error('Import Instagram non fait :', e.message); process.exitCode = 1; });
