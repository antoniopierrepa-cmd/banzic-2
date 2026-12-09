# Radar Soirées — données (branche `radar-soirees-data`)

Branche orpheline : elle ne contient **aucun code du site** et n'a aucun lien avec `main`.

## Contenu

- `zips/` — archives de soirées au format Banzic (chaque zip est autonome, < 24 Mo) :
  - `radar_banzic_TOUT_part01..15.zip` — 5 486 soirées (balayage national du 8 déc. 2026)
  - `radar_banzic_balayage_08dec_v3_part01..02.zip`, `radar_banzic_00_tableaux_complets.zip`
  - `radar_soirees_6_zones_part1..8_*.zip` — 218 soirées (Santa Catarina, Toulon, Miami, Ibiza, Dubaï)
- `flyers/live/` — flyers des 87 soirées « live » (octets d'origine) + `evenements_master.csv`.
  Les URLs de flyers de la table Supabase `evenements` pointent ici.

## Format Banzic (dans chaque zip)

- `soirees.csv` à la racine
- dossier `flyers/` à la racine
- colonne `flyer_fichier` = nom du fichier seul (ex. `127194.png`), images non recompressées

## Règle de qualité

Chaque soirée doit avoir : un vrai flyer, une heure de début, une heure de fin et un lieu exact
(nom, adresse, ville). Artiste/DJ optionnel. Les soirées incomplètes sont rejetées.
