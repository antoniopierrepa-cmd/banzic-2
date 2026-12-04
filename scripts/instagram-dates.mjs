// Lecture des dates et heures dans le texte d'un post Instagram (français, anglais, espagnol).
// Renvoie les dates de soirée trouvées (AAAA-MM-JJ), à partir d'aujourd'hui et sur six mois, et l'heure de début/fin si elle est écrite.
const MOIS = { janv: 1, janvier: 1, jan: 1, january: 1, enero: 1, fevr: 2, fevrier: 2, fev: 2, feb: 2, february: 2, febrero: 2, mars: 3, mar: 3, march: 3, marzo: 3,
  avr: 4, avril: 4, apr: 4, april: 4, abril: 4, mai: 5, may: 5, mayo: 5, juin: 6, june: 6, jun: 6, junio: 6, juil: 7, juillet: 7, jul: 7, july: 7, julio: 7,
  aout: 8, aug: 8, august: 8, agosto: 8, sept: 9, septembre: 9, sep: 9, september: 9, septiembre: 9, oct: 10, octobre: 10, october: 10, octubre: 10,
  nov: 11, novembre: 11, november: 11, noviembre: 11, dec: 12, decembre: 12, december: 12, diciembre: 12 };
const norm = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// L'année : la prochaine occurrence de ce jour (on accepte la veille, pour les posts publiés après minuit)
function annee(m, d, aujourdhui, y) {
  if (y) return y < 100 ? 2000 + y : y;
  const a = aujourdhui.getUTCFullYear(), essai = new Date(Date.UTC(a, m - 1, d));
  return essai < new Date(aujourdhui.getTime() - 2 * 864e5) ? a + 1 : a;
}
export function datesSoiree(texte, aujourdhui = new Date()) {
  const t = norm(texte).replace(/ /g, ' '), trouvees = new Set();
  const ajoute = (y, m, d) => {
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return;
    const an = annee(m, d, aujourdhui, y), dt = new Date(Date.UTC(an, m - 1, d));
    if (dt.getUTCMonth() !== m - 1) return; // 31 février, etc.
    const ecart = (dt - aujourdhui) / 864e5;
    if (ecart >= -1.5 && ecart <= 183) trouvees.add(iso(an, m, d));
  };
  // « 13 décembre », « sam. 13 déc 2026 », « 13 & 14 décembre », « 12, 13 et 14 déc »
  const noms = Object.keys(MOIS).sort((a, b) => b.length - a.length).join('|');
  const reNom = new RegExp(`((?:\\b\\d{1,2}(?:er)?\\s*(?:,|&|et|and|y|-|/|au|a)\\s*)*)\\b(\\d{1,2})(?:er)?\\s+(${noms})\\.?(?:\\s+(20\\d{2}))?\\b`, 'g');
  for (const m of t.matchAll(reNom)) {
    const mois = MOIS[m[3]], y = m[4] ? +m[4] : 0;
    ajoute(y, mois, +m[2]);
    for (const d of (m[1] || '').match(/\d{1,2}/g) || []) ajoute(y, mois, +d);
  }
  // « december 13 » (anglais)
  const reEn = new RegExp(`\\b(${noms})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'g');
  for (const m of t.matchAll(reEn)) ajoute(0, MOIS[m[1]], +m[2]);
  // « 13/12 », « 13.12.26 », « 13-12-2026 » (jour puis mois) ; pas les heures ni les prix
  for (const m of t.matchAll(/(?<![\d:.,€$h])(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?(?![\d:€$%h])/g)) {
    const y = m[3] ? +m[3] : 0; ajoute(y, +m[2], +m[1]);
  }
  return [...trouvees].sort();
}
// « 23h », « 23h30 », « 22:00 », « de 23h à 5h », « 23h-5h », « 11pm »
export function heuresSoiree(texte) {
  const t = norm(texte);
  const h = (x, mn, pm) => { let v = +x; if (pm === 'pm' && v < 12) v += 12; if (v > 23 || (mn && +mn > 59)) return ''; return String(v).padStart(2, '0') + ':' + (mn || '00'); };
  const plage = t.match(/\b(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*(am|pm)?\s*(?:-|–|a|au|jusqu'?a|until|till|>|→)\s*(\d{1,2})\s*(?:h|:)?\s*(\d{2})?\s*(am|pm)?\b/);
  if (plage) { const d = h(plage[1], plage[2], plage[3]), f = h(plage[4], plage[5], plage[6]); if (d && f) return { debut: d, fin: f }; }
  const seule = t.match(/\b(\d{1,2})\s*(?:h|:)\s*(\d{2})?\b|\b(\d{1,2})\s*(pm)\b/);
  if (seule) { const d = seule[4] ? h(seule[3], '', 'pm') : h(seule[1], seule[2]); if (d) return { debut: d, fin: '' }; }
  return { debut: '', fin: '' };
}
// Nom de la soirée : la première ligne parlante du texte, sans émojis ni mots-dièse
export function nomSoiree(texte, defaut) {
  for (const l of String(texte || '').split(/\n+/)) {
    const x = l.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/#[\p{L}\d_]+/gu, '').replace(/@[\w.]+/g, '')
      .replace(/\b(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|ce|lun|mar|mer|jeu|ven|sam|dim|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b\.?/giu, '')
      .replace(/\b\d{1,2}(er)?\s+(janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre|janv|févr|fevr|avr|juil|sept|oct|nov|déc|dec)\.?(\s+20\d{2})?/giu, '')
      .replace(/\b\d{1,2}[/.]\d{1,2}([/.]\d{2,4})?\b/g, '').replace(/\s+/g, ' ').replace(/^[\s:–—|,.-]+|[\s:–—|,.-]+$/g, '').trim();
    if (x.length >= 4 && /\p{L}{3}/u.test(x)) return x.length > 70 ? x.slice(0, 67).trim() + '…' : x;
  }
  return defaut;
}
