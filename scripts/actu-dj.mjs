// Actualités DJ du monde entier, une fois par jour (18/12/2026).
// Lit les flux RSS publics de médias de musique électronique, garde le titre, la date, la source et le lien
// (jamais le texte de l'article), repère les DJ cités qui ont une fiche Banzic, et écrit actu-dj.js.
// Gratuit : aucune clé, aucun service payant. Un flux qui ne répond pas est ignoré, sans bloquer les autres.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const FLUX = [
  { id: 'mixmag', nom: 'Mixmag', url: 'https://mixmag.net/rss.xml', lang: 'en' },
  { id: 'edm', nom: 'EDM.com', url: 'https://edm.com/.rss/full/', lang: 'en' },
  { id: 'dancingastronaut', nom: 'Dancing Astronaut', url: 'https://www.dancingastronaut.com/feed/', lang: 'en' },
  { id: 'magnetic', nom: 'Magnetic Magazine', url: 'https://www.magneticmag.com/feed/', lang: 'en' },
  { id: 'djmag', nom: 'DJ Mag', url: 'https://djmag.com/feeds/news.xml', lang: 'en' },
  { id: 'youredm', nom: 'Your EDM', url: 'https://www.youredm.com/feed/', lang: 'en' },
  { id: 'tsugi', nom: 'Tsugi', url: 'https://www.tsugi.fr/feed/', lang: 'fr' },
  { id: 'trax', nom: 'Trax Magazine', url: 'https://www.traxmag.com/feed/', lang: 'fr' },
];
const JOURS = 14, MAX = 60, PAR_SOURCE = 15;
// Banzic est une appli de fête : on laisse de côté les drames (décès, accidents, procès…)
const SOMBRE = /\b(dead|death|dies|died|killed|overdose|tragedy|tragic|stabb|shooting|arrest|lawsuit|sued|sexual|assault|abuse|rip\b|passed away|obituary|mort|meurt|décès|décéd|drame|tué|agression|plainte|procès|viol)\b/i;

const entites = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç' };
const decode = (s) => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&([a-z]+);/gi, (m, n) => entites[n.toLowerCase()] ?? m)
  .replace(/\s+/g, ' ').trim();
const balise = (bloc, nom) => { const m = bloc.match(new RegExp(`<${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</${nom}>`, 'i')); return m ? m[1] : ''; };
const sansAccent = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Noms de DJ connus de Banzic (stars et fiches), pour relier une actu à la fiche du DJ
function chargerJs(fichier) {
  if (!existsSync(fichier)) return {};
  const ctx = { window: {} }; vm.createContext(ctx);
  try { vm.runInContext(readFileSync(fichier, 'utf8'), ctx, { timeout: 5000 }); } catch { /* fichier ignoré */ }
  return ctx.window;
}
const stars = new Set([
  ...((chargerJs('djmag2026.js').DJMAG2026 || {}).djs || []).map((x) => x[0]),
  ...Object.keys(chargerJs('agenda-djs.js').AGENDA_DJS || {}),
  ...Object.keys(chargerJs('photos-dj.js').PHOTOS_DJ || {}),
]);
const index = chargerJs('djs-index.js').DJS_INDEX || [];
const MOTS_COMMUNS = new Set(['music', 'house', 'techno', 'friends', 'live', 'love', 'party', 'night', 'dance', 'disco', 'summer', 'festival', 'remix', 'records', 'family', 'future', 'legacy', 'stage', 'world', 'together', 'paradise', 'heaven', 'circus', 'ultra', 'tomorrow', 'pacha', 'ibiza', 'boiler room', 'cercle', 'resistance', 'demon', 'abel', 'romy']);
const candidats = [...new Set([...stars, ...index])]
  .map((n) => String(n).trim())
  .filter((n) => n.length >= 4 && !/\(|\d{4}/.test(n) && !MOTS_COMMUNS.has(sansAccent(n)))
  .filter((n) => stars.has(n) || n.length >= 7 || /\s/.test(n))
  .map((n) => ({ nom: n, re: new RegExp(`(^|[^\\p{L}\\p{N}])${sansAccent(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'u'), star: stars.has(n) }));

function djsCites(titre, resume) {
  const t = sansAccent(titre), r = sansAccent(resume).slice(0, 400), vus = [];
  for (const c of candidats) {
    // Dans le titre, tous les noms ; dans le chapeau, seulement les stars (moins de faux positifs)
    if (c.re.test(t) || (c.star && c.nom.length >= 5 && c.re.test(r))) vus.push(c.nom);
  }
  // « Solomun » et « Solomun b2b X » : garder le nom le plus long quand l'un contient l'autre
  return vus.filter((n) => !vus.some((m) => m !== n && sansAccent(m).includes(sansAccent(n)))).slice(0, 4);
}

async function lireFlux(f) {
  const ctrl = new AbortController(); const minuteur = setTimeout(() => ctrl.abort(), 20000);
  try {
    const rep = await fetch(f.url, { signal: ctrl.signal, headers: { 'user-agent': 'Mozilla/5.0 (compatible; BanzicActu/1.0; +https://www.banzic.com)', accept: 'application/rss+xml, application/xml, text/xml' } });
    if (!rep.ok) throw new Error('HTTP ' + rep.status);
    const xml = await rep.text();
    const blocs = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
    const limite = Date.now() - JOURS * 864e5;
    const items = blocs.map((b) => {
      const titre = decode(balise(b, 'title'));
      const lien = decode(balise(b, 'link')) || (b.match(/<link[^>]*href="([^"]+)"/i) || [])[1] || '';
      const date = new Date(decode(balise(b, 'pubDate')) || decode(balise(b, 'dc:date')));
      const resume = decode(balise(b, 'description'));
      return { titre, lien, date, resume };
    }).filter((x) => x.titre && /^https:\/\//.test(x.lien) && !isNaN(x.date) && +x.date >= limite && +x.date <= Date.now() + 864e5 && !SOMBRE.test(x.titre))
      .slice(0, PAR_SOURCE)
      .map((x) => ({ id: f.id + '-' + Buffer.from(x.lien).toString('base64url').slice(-16), t: x.titre.slice(0, 180), u: x.lien, s: f.nom, l: f.lang, d: x.date.toISOString(), djs: djsCites(x.titre, x.resume) }));
    console.log(`${f.nom} : ${items.length} actus`);
    return items;
  } catch (e) {
    console.log(`${f.nom} : ignoré (${e.message})`);
    return [];
  } finally { clearTimeout(minuteur); }
}

const lots = await Promise.all(FLUX.map(lireFlux));
let items = lots.flat();
// Actus écrites à la main par Banzic (data/actu-dj-manuel.json), gardées 14 jours comme les autres
if (existsSync('data/actu-dj-manuel.json')) {
  const limite = Date.now() - JOURS * 864e5;
  for (const m of JSON.parse(readFileSync('data/actu-dj-manuel.json', 'utf8')).items || []) {
    if (m.t && /^https:\/\//.test(m.u) && +new Date(m.d) >= limite) items.push({ ...m, djs: m.djs || djsCites(m.t, m.r || '') });
  }
}
// Doublons (même titre repris par deux médias) : on garde le premier publié
const vus = new Set();
items = items.sort((a, b) => a.d.localeCompare(b.d)).filter((x) => { const k = sansAccent(x.t).replace(/[^a-z0-9]/g, '').slice(0, 60); if (vus.has(k)) return false; vus.add(k); return true; })
  .sort((a, b) => b.d.localeCompare(a.d)).slice(0, MAX);

const ancien = existsSync('actu-dj.js') ? readFileSync('actu-dj.js', 'utf8') : '';
if (!items.length && ancien) { console.log('Aucune actu récupérée : on garde le fichier précédent.'); process.exit(0); }
const sortie = `// Généré par scripts/actu-dj.mjs (titre, date, source et lien seulement ; l'article se lit chez le média).\nwindow.BANZIC_ACTU = ${JSON.stringify({ maj: new Date().toISOString(), items })};\n`;
writeFileSync('actu-dj.js', sortie);
console.log(`${items.length} actus écrites dans actu-dj.js (${items.filter((x) => x.djs.length).length} reliées à une fiche DJ)`);
