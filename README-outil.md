# Dossier « outil » (Studio ES)

Page commune : `_modele-outil/index.html` + `assets/outil3.css` + `assets/outil3.js` (par-dessus `saison3.css`). Contenu propre au prospect : `data.json`, chiffré par `outils/dossier.py`.

## Le moteur « réception » (traiteurs, salles, domaines)
Une seule fiche par réception (`d`) : moments (heure, invités), pièces par invité, menu, tables, régimes. Tout le reste est calculé :
- six étapes côté client, chacune avec sa surface (carton, chemin de table, plateau, couvert, salle, documents) ;
- six documents (`DO`) : devis, menu, plan de salle, fiche cuisine, feuille de route, étiquettes d'allergènes ;
- quatre écrans côté équipe (`P0`) : planning, devis, cuisine du week-end, matériel ;
- deux formules (`NI`), celles de studioes.fr : l’outil dès 490 €, le sur mesure sur devis, suivi 9, 19 ou 39 €. Ne jamais afficher un prix absent du site.

## Ce qui change d'un prospect à l'autre (`data.json`)
`theme.v` (couleurs lues sur son site), `polices`, `images` (`logo`, `mono`, `assis`, `cocktail`, `mixte`, `a_*` assiettes vues de dessus, `p_*` pièces détourées), `pieces`, `plats` et leurs allergènes (lus chez lui, jamais inventés), `regimes`, `receptions`, `equipes`, `stock` et `exemples` (annoncés comme des exemples), `mention`.

## Règles
- Rien d'inventé sur ses prix : les montants restent vides tant qu'il ne les tape pas.
- La saison des plats et la date de départ doivent s'accorder.
- Augmenter `?v=` dans le modèle et dans chaque dossier à chaque changement publié.
- Un autre métier (réservation, bon de commande, carte cadeau) demande son propre moteur, pas un habillage de celui-ci.
