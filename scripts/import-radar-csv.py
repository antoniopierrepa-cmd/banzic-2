"""Importe les tableaux « radar soirées » (France + Monde) dans les fichiers du radar Banzic.

Usage : python3 scripts/import-radar-csv.py <dossier_tableaux> <AAAAMMJJ>
  <dossier_tableaux>/France/soirees_france_mois.csv          (soirées retenues du mois)
  <dossier_tableaux>/France/nouvelles_balayage_*.csv         (nouvelles du dernier balayage, facultatif)
  <dossier_tableaux>/Monde/soirees_monde.csv                 (facultatif)
Écrit data/radar-csv-france.json et data/radar-csv-monde.json, puis lancer : node scripts/radar.mjs

Positions : lieu déjà connu de Banzic (position exacte) sinon centre de la ville (positionApproximate).
Aucune donnée n'est inventée : une soirée sans lien https, sans date, sans heure de début/fin ou
sans position de ville trouvée est écartée et listée dans le rapport.
"""
import csv, glob, hashlib, json, os, re, sys, unicodedata

DOSSIER, JOUR = sys.argv[1], sys.argv[2]
VERIF = f'{JOUR[:4]}-{JOUR[4:6]}-{JOUR[6:]}T05:00:00Z'
SRC = f'radar-csv-{JOUR}'
PAYS = {'Allemagne': 'DE', 'Autriche': 'AT', 'Belgique': 'BE', 'Brésil': 'BR', 'Chine': 'CN', 'Corée du Sud': 'KR', 'Danemark': 'DK',
        'Espagne': 'ES', 'Grèce': 'GR', 'Hong Kong': 'HK', 'Hongrie': 'HU', 'Inde': 'IN', 'Indonésie': 'ID', 'Irlande': 'IE', 'Italie': 'IT',
        'Japon': 'JP', 'Malaisie': 'MY', 'Mexique': 'MX', 'Norvège': 'NO', 'Pays-Bas': 'NL', 'Philippines': 'PH', 'Pologne': 'PL',
        'Portugal': 'PT', 'Roumanie': 'RO', 'Royaume-Uni': 'GB', 'Serbie': 'RS', 'Singapour': 'SG', 'Suisse': 'CH', 'Suède': 'SE',
        'Tchéquie': 'CZ', 'Thaïlande': 'TH', 'Turquie': 'TR', 'Vietnam': 'VN', 'Émirats arabes unis': 'AE', 'États-Unis': 'US', 'France': 'FR'}
# Départements d'outre-mer : code pays GeoNames
DOM = {'971': 'GP', '972': 'MQ', '973': 'GF', '974': 'RE', '976': 'YT'}

def cle(s):
    s = str(s or '').replace('œ', 'oe').replace('Œ', 'Oe').replace('æ', 'ae')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    s = re.sub(r'\b(saint|st)\b', 'st', s)
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

# --- Villes du monde (GeoNames cities1000, fourni hors ligne par le paquet pip reverse_geocoder)
import reverse_geocoder
VILLES = {}
with open(os.path.join(os.path.dirname(reverse_geocoder.__file__), 'rg_cities1000.csv'), encoding='utf-8') as f:
    for r in csv.DictReader(f):
        for k in {(r['cc'], cle(r['name'])), (r['cc'], cle(r['name'])) + (cle(r['admin1']),)}:
            VILLES.setdefault(k, (float(r['lat']), float(r['lon'])))
ALIAS = {'new york city': 'new york city', 'new york': 'new york city', 'nyc': 'new york city', 'manhattan': 'manhattan', 'brooklyn': 'brooklyn', 'londres': 'london',
         'rome': 'rome', 'roma': 'rome', 'milano': 'milan', 'napoli': 'naples', 'torino': 'turin', 'firenze': 'florence', 'lisboa': 'lisbon',
         'munchen': 'munich', 'koln': 'cologne', 'praha': 'prague', 'warszawa': 'warsaw', 'krakow': 'krakow', 'bruxelles': 'brussels',
         'sao paulo': 'sao paulo', 'mexico city': 'mexico city', 'cdmx': 'mexico city', 'ciudad de mexico': 'mexico city', 'bangkok': 'bangkok',
         'bengaluru': 'bengaluru', 'bangalore': 'bengaluru', 'mumbai': 'mumbai', 'new delhi': 'new delhi', 'dubai': 'dubai', 'washington': 'washington d c',
         'washington dc': 'washington d c', 'las vegas': 'las vegas', 'kobenhavn': 'copenhagen', 'goteborg': 'gothenburg', 'wien': 'vienna',
         'zurich': 'zurich', 'geneve': 'geneva', 'athina': 'athens', 'hong kong': 'hong kong', 'kuala lumpur': 'kuala lumpur', 'ho chi minh city': 'ho chi minh city',
         'paris': 'paris', 'marseille': 'marseille', 'lyon': 'lyon'}

# Communes françaises par code postal (données seules du paquet npm @etalab/decoupage-administratif, dossier ETALAB)
CP = {}
ETALAB = os.environ.get('ETALAB', '/home/claude/tools/package/data/communes.json')
if os.path.exists(ETALAB):
    for c in json.load(open(ETALAB, encoding='utf-8')):
        for code in c.get('codesPostaux') or []: CP.setdefault(code, []).append(c['nom'])
ARTICLES = r'^(le|la|les|l)\s+'

def candidats(ville):
    v = cle(ville); yield ALIAS.get(v, v)
    for morceau in re.split(r'[/()]|\s-\s', ville):
        m = cle(morceau)
        if m: yield ALIAS.get(m, m); yield re.sub(ARTICLES, '', m)
        for art in ('le ', 'la ', 'les '): yield art + re.sub(ARTICLES, '', m)
    yield re.sub(r'\s+\d+.*$', '', v); yield re.sub(r'\b(cedex|arrondissement)\b.*$', '', v).strip()

# Villes absentes du fichier GeoNames ou écrites autrement (centre approximatif, positionApproximate)
MANUEL = {'milan': (45.4642, 9.19), 'goa': (15.4909, 73.8278), 'bali': (-8.6905, 115.1683), 'delhi ncr': (28.6139, 77.209),
          'bengaluru': (12.9716, 77.5946), 'antwerp': (51.2194, 4.4025), 'osaka': (34.6937, 135.5023), 'geneva': (46.2044, 6.1432),
          'pattaya': (12.9236, 100.8825), 'koh samui': (9.512, 100.0136), 'leytonstone': (51.5689, 0.0087), 'stoke newington': (51.5617, -0.0763),
          'archway': (51.5653, -0.1349), 'grt manchester': (53.4808, -2.2426), 'canary wharf': (51.5054, -0.0235), 'notting hill': (51.5096, -0.1967),
          'stratford': (51.5413, -0.0036), 'inchicore': (53.3405, -6.3206), 'otsu': (35.0045, 135.8686), 'amphoe cha am': (12.8, 99.9667),
          'phu quoc': (10.2899, 103.984), 'tregueux': (48.4886, -2.7364), 'le carbet': (14.7083, -61.1778), 'les anses d arlet': (14.4889, -61.0806),
          'anses d arlet': (14.4889, -61.0806), 'chalezeule': (47.2639, 6.0703), 'schoelcher': (14.6147, -61.0889), 'barberey st sulpice': (48.3236, 4.0325),
          'st ouen sur seine': (48.9119, 2.3339), 'goyave': (16.1333, -61.5667), 'riviere salee': (14.5281, -60.9686), 'le morne vert': (14.7031, -61.1336),
          'case pilote': (14.6431, -61.1381), 'nogent l artaud': (48.9658, 3.3208), 'brunstatt didenheim': (47.7208, 7.3217)}
MANUEL_CC = {('FR', 'colombiers'): (43.3147, 3.1389), ('MQ', 'ste anne'): (14.4356, -60.8811), ('MQ', 'sainte anne'): (14.4356, -60.8811)}

def ville_pos(cc, ville, region=''):
    v = cle(ville)
    if (cc, v) in MANUEL_CC: return MANUEL_CC[(cc, v)]
    if v in MANUEL: return MANUEL[v]
    return ville_pos_geonames(cc, ville, region)

def ville_pos_geonames(cc, ville, region=''):
    for cand in candidats(ville):
        if not cand: continue
        if region and (cc, cand, cle(region)) in VILLES: return VILLES[(cc, cand, cle(region))]
        if (cc, cand) in VILLES: return VILLES[(cc, cand)]
    return None

# --- Lieux déjà connus de Banzic, position exacte
CONNUS = {}
t = open('agenda-radar.js', encoding='utf-8').read()
for l in json.loads(t.split('window.AGENDA_RADAR = ', 1)[1].rstrip().rstrip(';'))['lieux'].values():
    if not l.get('approx') and l.get('lat'):
        CONNUS.setdefault((cle(l['nom']), cle(l['ville'])), (l['lat'], l['lng']))

def https(*vals):
    for v in vals:
        m = re.search(r'https://[^\s,;"]+', v or '')
        if m: return m.group(0)
    return ''

HEURE = re.compile(r'^([01]\d|2[0-3]):[0-5]\d$')
DEJA = {}
rejets, stats = [], {'exact': 0, 'ville': 0}

def convertir(r, pays_fr):
    cc = 'FR' if pays_fr else PAYS.get(r.get('pays', ''), '')
    dep = (r.get('departement') or '').strip()
    if pays_fr and len(dep) == 1: dep = '0' + dep
    url = https(r.get('source'), r.get('remarques'), r.get('note'))
    hd, hf = (r.get('heure_debut') or '').strip(), (r.get('heure_fin') or '').strip()
    raison = (not cc and 'pays inconnu') or (not url and 'pas de lien https') or (not re.match(r'^\d{4}-\d{2}-\d{2}$', r.get('date', '')) and 'date') \
        or (not (HEURE.match(hd) and HEURE.match(hf)) and 'heure début/fin') or (not r.get('lieu', '').strip() and 'lieu')
    if raison: rejets.append((r.get('nom'), raison)); return None
    pos, approx = CONNUS.get((cle(r['lieu']), cle(r['ville']))), False
    if pos: stats['exact'] += 1
    else:
        geo_cc = DOM.get(dep, cc) if pays_fr else cc
        pos = ville_pos(geo_cc, r['ville'], r.get('region_etat', ''))
        if not pos and pays_fr:  # code postal de l'adresse → communes de ce code postal
            for code in re.findall(r'\b(\d{5})\b', r.get('adresse') or ''):
                for nom in CP.get(code, []):
                    pos = pos or ville_pos(geo_cc, nom)
        if not pos: pos = DEJA.get(cle(r['lieu']))  # même lieu déjà placé plus haut dans le tableau
        if not pos: rejets.append((r.get('nom'), 'ville introuvable : ' + r['ville'] + ' (' + (geo_cc if pays_fr else cc) + ')')); return None
        approx = True; stats['ville'] += 1
    DEJA.setdefault(cle(r['lieu']), pos)
    lineup = [a.strip() for a in re.split(r'[,;]', r.get('artiste') or '') if a.strip()][:12]
    e = {'id': 'csv-' + hashlib.sha1((r['nom'] + r['date'] + r['lieu'] + url).encode()).hexdigest()[:16], 'src': SRC,
         'nom': r['nom'].strip(), 'date': r['date'], 'heure': hd, 'heureFin': hf, 'lieu': r['lieu'].strip(), 'adresse': (r.get('adresse') or '').strip(),
         'ville': r['ville'].strip(), 'country': cc, 'lat': round(pos[0], 6), 'lng': round(pos[1], 6), 'positionApproximate': approx,
         'type': 'soiree', 'lineup': lineup, 'genres': (r.get('genre') or '').strip(), 'url': url, 'ticketUrl': url,
         'flyerUrl': (r.get('flyer_url') or '').strip() if (r.get('flyer_url') or '').startswith('https://') else '',
         'scheduleNote': f"De {hd.replace(':', 'h')} à {hf.replace(':', 'h')}" + ('' if (r.get('fuseau') or 'Europe/Paris') == 'Europe/Paris' else ' (heure locale)'),
         'verifiedAt': VERIF, 'sourceName': 'Radar Banzic · balayage du ' + f'{JOUR[6:]}/{JOUR[4:6]}/{JOUR[:4]}',
         'evidence': 'Tableau radar Banzic : flyer, date, heures de début et de fin et lieu relevés sur la page source. Les champs absents ne sont pas inventés.'}
    if pays_fr: e['dep'] = dep
    if r.get('fuseau'): e['fuseau'] = r['fuseau']
    return e

def lire(chemin):
    return list(csv.DictReader(open(chemin, encoding='utf-8-sig')))

def ecrire(nom, events):
    vus, out = set(), []
    for e in events:
        if e and e['id'] not in vus: vus.add(e['id']); out.append(e)
    json.dump({'sources': [{'id': SRC, 'homepage': 'https://banzic-2.vercel.app/'}], 'events': out},
              open(nom, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    return len(out)

fr = [convertir(r, True) for r in lire(os.path.join(DOSSIER, 'France/soirees_france_mois.csv'))]
for p in sorted(glob.glob(os.path.join(DOSSIER, 'France/nouvelles_balayage_*.csv'))):
    fr += [convertir(r, True) for r in lire(p)]
print('France :', ecrire('data/radar-csv-france.json', fr), 'soirées')
pm = os.path.join(DOSSIER, 'Monde/soirees_monde.csv')
if os.path.exists(pm):
    print('Monde :', ecrire('data/radar-csv-monde.json', [convertir(r, False) for r in lire(pm)]), 'soirées')
print('Positions : %(exact)d lieux connus (exactes), %(ville)d au centre de la ville' % stats)
from collections import Counter
print('Écartées :', len(rejets), Counter(x[1].split(' :')[0] for x in rejets).most_common())
for n, r in []: print('  -', n, '→', r)
