# Dossier « outil » (Studio ES)

Gabarit et façon de travailler validés par Ewen le 24 décembre 2026. Ils valent pour TOUS les métiers : artisan, commerce, club, loisirs, santé, atelier, hébergement, association, traiteur… Aucun nouvel essai à lui montrer : chaque dossier passe seulement par sa carte dans Hors-champ.
Référence du niveau attendu : le dossier de la carte « 2026-12-24-o1 » (son lien est dans Hors-champ). C'est un niveau à atteindre, pas un dessin à reprendre.

## Les fichiers
- `_modele-outil/index.html` : la page commune à tous les métiers. La copier dans le dossier et y remplacer `outil-reception` par `outil-<métier>` (une feuille de style, un script). Le reste ne change jamais.
- `assets/outil-socle.js` et `.css` : LE SOCLE, commun. Ouverture du dossier chiffré, textes, charte, encoches, barre des étapes, table des documents et grand format, équipe (cadre), prix de studioes.fr, questions, contact. Il ne sait rien du métier. Une correction ici profite à tous.
- `assets/outil-<métier>.js` et `.css` : LE MOTEUR, propre au métier : l'idée, les étapes, les documents, les écrans de l'équipe. Existants : `outil-reception` (traiteurs, salles, domaines) et `outil-cuve` (brasseurs, location de tireuses et de fûts : l'écran est une cuve, la surface de la bière porte chaque réglage) et `outil-train` (petits trains touristiques, visites à départs fixes : un seul train porte le jour, les passagers, l'heure et la demande).
- `<dossier>/data.json` : le contenu du prospect, chiffré par `outils/dossier.py`.
- Aucun nom de prospect dans un fichier de `assets/` ni dans un message de commit : le dépôt est public.

## La façon de travailler, dans l'ordre
1. **Le besoin.** Ouvrir leur site le jour même et trouver UNE tâche refaite à la main : demande de devis par message libre, réservation par téléphone, bon de commande à imprimer, planning en image, carte cadeau en boutique, suivi d'atelier. Relever leurs mots, leurs prestations, leurs prix publiés, leurs horaires. Pas de besoin net : pas de dossier.
2. **La fiche unique.** Écrire ce que le client saisit une seule fois (`d`). Tout le reste en découle par calcul : résumé, documents, écrans de l'équipe, quantités, durées, disponibilités.
3. **L'idée, avant tout écran.** Un objet du métier que tout le monde reconnaît porte TOUT l'outil et change de rôle à chaque étape. Pour le traiteur, une assiette : cadran des jours, cadran des heures, plateau, table qui tourne, table dressée, récapitulatif. Écrire dix pistes, écarter celles qui décorent seulement et celles qui iraient à n'importe qui, garder celle qui se manipule. Un métier nouveau demande sa propre idée : jamais le disque du traiteur recoloré.
4. **La matière.** Leurs vraies images quand elles sont nettes et non signées par un photographe, détourées, en très grand. Sans photos utilisables, l'idée repose sur autre chose que le métier donne : un plan, une grille, une mesure, une étiquette, un outil dessiné avec soin, leurs mots en énorme. Jamais une photo faible agrandie, jamais une image générée.
5. **L'essai côté client**, quatre à six étapes, au doigt et au clavier. Un seul geste principal, une réponse immédiate, un nom énorme, les couleurs de LEUR charte en aplats francs.
6. **Les documents** que la saisie remplit (trois à six, à leur charte, dessinés différemment les uns des autres) et **les écrans de l'équipe** (deux à quatre). Rien d'utile à montrer pour l'un ou l'autre : la rubrique se retire (ne pas donner son titre dans `textes`).
7. **Le contrôle** ci-dessous, puis la publication et la carte.

Refusé par Ewen : un outil simpliste (un formulaire habillé), un téléphone dessiné et penché, des fonds pâles à ombres de fenêtre, des cartes crème arrondies, des interrupteurs, des icônes alignées, des dégradés, une table dessinée façon image générée, tout ce qui « fait IA ».
**Le niveau n'est pas atteint : pas de dossier, pas de carte.** Le dire dans la synthèse de la fournée.

## Qui fait quoi, et combien
La fournée du matin ne fabrique jamais d'outil : elle repère des besoins et les note en réserve. Le rappel « Outils : le dossier du mardi » (dans la conversation, avec un navigateur) en conçoit UN par semaine, du constat à la carte, avec tout le temps qu'il faut. Zéro dossier vaut mieux qu'un dossier moyen.
Il peut ajouter `assets/outil-<métier>.js` et `.css`, son dossier et, dans cette notice, une ligne sur le nouveau moteur. Il ne modifie ni le socle, ni `_modele-outil`, ni le moteur ou le dossier d'un autre.
Un métier déjà fait se reprend pour un autre prospect avec sa charte, ses contenus et ses images, à condition que l'idée tienne avec ce qu'il a. Varier les métiers d'une fournée à l'autre.

## Commencer un moteur
`assets/outil-<métier>.js`, chargé après le socle :

```js
Outil({textes:{docs:['Trois documents','pour une seule saisie'],equipe:['La semaine','sur un seul écran'],service:'Trente minutes suffisent pour régler vos créneaux.'}},async S=>{
const {L,I,$,$$,e,eur,ty,calme,seul,LO,long,Maj,pl}=S;      // outils du socle : textes, dates, prix, logo
const d={...L.depart};                                       // la fiche unique
// préparer les images du métier ici, puis :
S.pret();                                                    // la page s'affiche, on peut mesurer
const zone=$('#o4'),E=['Date','Prestation','Envoi'];let et=0;
const dessine=()=>{zone.textContent=E[et]},va=i=>{et=i;$$('#pas button').forEach((b,j)=>b.setAttribute('aria-pressed',j==i));dessine();S.docs()};
await S.monte({etapes:E,va,
 docs:{devis:['Devis',.707,x=>`<div class="hb">${LO}<h4>Devis</h4><p>${e(x.nom)}</p></div>`]},   // nom, largeur sur hauteur, contenu
 fiches:()=>[d,...L.exemples],fiche:(x,i)=>[Maj(long(x.d,0)),x.r,i?x.nom:'Votre essai'],resume:x=>[x.r,x.nom],
 vues:['<span class="vt"></span>','<span class="vm"></span>'],   // les deux images de la rubrique prix
 prix:[['Vos clients demandent',['Les étapes, à votre charte']],['Votre équipe s’organise',['Tout ce que comprend l’outil']]],suivi:[19,39],
 ouvre(a,W,H,mobile){},                                      // la grande image de couverture, dans #ta
 debut:dessine,apres(){},                                    // apres : l'écran de l'équipe, dans #bd
 taille:dessine});
});
```

Dans `outil-<métier>.css` : la mise en scène de `#o4`, la place de chaque document sur la table (`.q-devis{left:3%;top:5%;width:25%}`), le détail des documents (`.d-devis`) et des écrans de l'équipe (`#bd`). Unités des documents : `1em` = un quarante-quatrième de la largeur (`--u`).

## Ce que contient `data.json`
`expire`, `titre`, `nom`, `mail`, `h1`, `h1b`, `bref`, `dl` (quatre lignes : où, pour qui, ce qu'ils reçoivent, leur équipe), `essai`, `docs`, `equipe`, `prix`, `qu` (quatre questions), `mention`, `theme.v` (`ca` accent, `cb` boutons, `cn` encre, lus sur leur site), `polices` (`PH` titres, `PT` texte, incorporées), `images.logo` (détouré), `depart`, `exemples` (annoncés comme des exemples), puis ce que demande le moteur.
Moteur « réception » : `images` `a_*` (assiettes vues de dessus, 900 px, blanc neutre), `a_vide`, `p_*` (pièces détourées, 230 px), `pieces`, `plats`, `allergenes`, `vege`, `regimes`, `moments`, `receptions`, `equipes`, `stock`, `ouverture`. Ce moteur-là demande cinq vraies assiettes au moins.
Moteur « train » : `villes` (nom, lieu de départ, saisons avec leurs horaires, durée), `places` (par train), `max`, `min`, `tarif` (enfant, adulte), `depart` (le groupe affiché à l'ouverture), `exemples`. Aucune photo : leur logo et leurs couleurs ; le décor de chaque train suit la ville.
Moteur « cuve » : `fut` (litres), `tireuses`, `stock`, `regle` (verres de 25 cl par heure, part de bière, seuil de la deuxième tireuse), `types`, `parts`, `bieres` (trois : nom, goût, couleur), `depart`, `exemples`, `samedi`, `semaine`. Aucune photo : seulement leur logo détouré et leurs couleurs.

## Règles
- Prix : ceux de studioes.fr, écrits dans le socle (outil dès 490 €, sur mesure sur devis, suivi 9, 19 ou 39 €). Le moteur ne choisit que le suivi : 9 € sans compte ni base, 19 € quand les demandes sont enregistrées, 39 € avec plusieurs profils ou des envois automatiques.
- Rien d'inventé : prestations, prix, allergènes, tailles, délais viennent de chez eux ; un montant inconnu reste à remplir par eux.
- La saison des images et la date de départ s'accordent.
- Textes : sobres, vouvoiement, ni « je » ni nom d'Ewen, aucun tiret long, jamais un reproche sur leur site.
- Augmenter `?v=` dans le modèle et dans chaque dossier du même moteur à chaque changement publié.

## Le contrôle, à chaque dossier
- 360, 390, 768, 1024, 1440 et 1920 px : aucune erreur, aucun débordement, aucun texte coupé ou superposé.
- Tout le parcours joué au doigt, à la souris et au clavier, y compris les cas à zéro, au maximum et sans une étape.
- Chaque document ouvert en grand, chaque écran de l'équipe ; les totaux recalculés à la main sur un exemple.
- Chromium et WebKit (Safari), animations réduites comprises.
- Regarder chaque écran en grand et se demander : une agence reconnue le signerait-elle ? Dirait-on « c'est de l'IA » ? Le prospect y reconnaît-il son métier en trois secondes ? Une mauvaise réponse : reprendre à l'étape 3.
