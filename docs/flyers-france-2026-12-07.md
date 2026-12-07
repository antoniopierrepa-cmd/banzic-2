# Dossier France du 7 décembre 2026

Import du tableau et des images fournis par le propriétaire dans `flyers_france_2026-12-07`.

- 197 annonces datées importées ; 169 annonces disposent d’une image dans le dossier, complétées lorsque les pages sources en proposent.
- 66 lignes sans annonce datée (« rien trouvé », etc.) ignorées.
- « Moonlight — Retour Aux Sources » reste à examiner : ville inconnue.
- 148 pages sources ont été contrôlées : 93 accessibles, 84 annonces rapprochées par titre et date. Parmi elles, 60 programmations, 80 liens de billetterie et 66 adresses ont été complétés. Les autres informations du tableau ne constituent pas une vérification indépendante des annonces. La provenance est affichée comme « Dossier fourni » ; les artistes, horaires et prix inconnus restent vides.
- Les nouvelles positions sont des centres de communes issus de l’API officielle Découpage administratif (geo.api.gouv.fr), et sont indiquées comme approximatives.
- Certaines images fournies sont des visuels de lieux ou des modèles récurrents, et non des affiches propres à une date.
- Les liens génériques Shotgun sont conservés comme sources, sans être transformés en liens de billetterie d’un événement précis.

Les données sont réparties dans `data/flyers-france/`. Le générateur `scripts/radar.mjs` les recharge lors des actualisations automatiques et utilise le rapprochement commun pour les doublons. Les annonces déjà connues conservent leurs identifiants et leurs informations.

Les images utilisent les URL publiques d’origine du tableau. Vercel génère les fichiers de l’agenda et les zones à chaque déploiement avec `node scripts/radar.mjs`.
