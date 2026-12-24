# Dossier « outil » (Studio ES)

Page commune : `_modele-outil/index.html` + `assets/outil3.css` + `assets/outil3.js` (par-dessus `saison3.css`). Contenu propre au prospect : `data.json`, chiffré par `outils/dossier.py`.

## Le moteur « réception » (traiteurs, salles, domaines), version 4 validée le 24 décembre 2026
Fichiers : `assets/outil4.css`, `assets/outil4.js` (l'ancienne version 3 n'est plus utilisée).
L'idée : un seul disque qui tourne d'une étape à l'autre. La date est un cadran de jours, le déroulé un cadran de 24 heures, le cocktail un plateau, le repas une table qui tourne, la salle une table dressée, l'envoi une assiette vide qui récapitule. À chaque étape, une couleur de la charte sort de sous le disque. Aplats francs, photos en très grand, un nom énorme. Pas de cartes, d'arrondis, de téléphone dessiné ni de décor.
Une seule fiche par réception (`d`), tout le reste est calculé :
- `F` : les six étapes (couleurs, titre, réglages, dessin du disque) ;
- `DO` : six documents (devis, menu, plan de salle, fiche cuisine, feuille de route, étiquettes d'allergènes) ;
- `P0` : quatre écrans côté équipe (planning, devis, cuisine du week-end, matériel) ;
- `NI` : les deux formules de studioes.fr (l'outil dès 490 €, le sur mesure sur devis, suivi 9, 19 ou 39 €). Jamais un prix absent du site.

Photos : des assiettes vues de dessus ou redressées en cercle, blanc neutre, 900 px ; une assiette vide (`a_vide`) ; des pièces détourées d'environ 230 px. Sans photos de cette qualité chez le prospect, ne pas faire le dossier.

## Ce qui change d'un prospect à l'autre (`data.json`)
`theme.v` (couleurs lues sur son site), `polices`, `images` (`logo` détouré, `a_*` assiettes, `a_vide`, `p_*` pièces), noms courts en un mot (`m` pour les plats, `t` pour les pièces), `pieces`, `plats` et leurs allergènes (lus chez lui, jamais inventés), `regimes`, `receptions`, `equipes`, `stock` et `exemples` (annoncés comme des exemples), `mention`.

## Règles
- Rien d'inventé sur ses prix : les montants restent vides tant qu'il ne les tape pas.
- La saison des plats et la date de départ doivent s'accorder.
- Augmenter `?v=` dans le modèle et dans chaque dossier à chaque changement publié.
- Un autre métier (réservation, bon de commande, carte cadeau) demande son propre moteur, pas un habillage de celui-ci.
