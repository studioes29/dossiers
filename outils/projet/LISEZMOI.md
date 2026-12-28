# Page projet : un seul lien pour le client, du devis au dernier fichier

`https://dossiers.studioes.fr/projet/#<jeton>` remplace, pour les nouveaux projets, le devis PDF, la page de signature, la page de paiement et la page client créée à la main. Le jeton n'est jamais dans le dépôt : il est créé dans la base (table `projet`) et part dans le mail du devis.

- `projet/` : la page. `assets/projet.js` et `assets/projet.css` : son rendu, repris tel quel par Hors-champ pour les vignettes.
- `outils/projet/index.ts` : la fonction serveur « projet » (Supabase), déployée par un import figé sur un commit de ce dépôt.
- `outils/projet/mails.js` : tous les mails du suivi, dans le gabarit commun `gabarit.js` (copie de `_partage/courriel.ts` du dépôt « fill »). Hors-champ affiche les mêmes, et l’accusé des formulaires aussi.
- `outils/projet/sql/` : tables, déclencheurs (formulaires, commandes de sites, Espace Fill) et gestes d'Ewen.

Un mail automatique ne part vers un client qu'une fois son modèle validé dans Hors-champ (table `projet_modele`). Les alertes à Ewen partent toujours. Ouvrir la page avec `?moi` avant le `#` évite de compter comme une visite du client.

## Depuis le 23 décembre 2026

- Corrections posées sur l'image : `assets/pointer.js` (même fichier dans fill/espace/relecture/). Les repères sont gardés avec la version (`points`, en pourcentage).
- Calendrier d'une saison : envoyé seul 24 heures après le cadrage, en jour ouvré, sauf si Ewen le change ou le retient (`projet_calendrier_auto`).
- Trois photos le soir même : alerte à 21 heures, rappel le lendemain à 9 heures, dépôt depuis Hors-champ (`hc_piece`, genre « soir »).
- Créations des clients : tables `creation` et `hc_piece`, fonction serveur « creation » (dépôt fill), dépôt chiffré par `outils/creation.py`. Le client ne voit rien avant la validation d'Ewen.

## La conversation d'un projet (23 décembre 2026)

Un seul fil par projet, lu par `projet_fil(uuid)` : sur la page du client (« On en parle »), dans sa fiche et dans l'écran « La conversation » de Hors-champ.
- Le client écrit depuis sa page (action `question`, fichiers compris) ou répond à n'importe quel mail du suivi.
- Ewen répond depuis Hors-champ (réponse préparée, appui long) ou en répondant à l'alerte reçue sur contact@ : son texte part au client.
- `courrier.ts` relève contact@ toutes les cinq minutes (tâche `projet-courrier`), en lecture seule : seuls sont ouverts les mails qui répondent au suivi (identifiant `pj.` signé) et ceux qui viennent de l'adresse d'un client en cours. Chaque mail est traité une fois (`courrier_lu`).
- Un message attend une réponse jusqu'à un message d'Ewen, « Rien à répondre », ou la reprise d'une création qui attendait cette précision.

## Les questions toutes prêtes (28 décembre 2026)

Au-dessus du champ de la conversation, trois questions au plus, choisies selon l'offre et l'étape (`suggestions()` dans `assets/projet.js`). La réponse sort du dossier et porte la mention « Réponse automatique » ; sans information, la question ne s'affiche pas.
- Une question touchée est gardée dans `question_auto` (action `auto`, sans alerte ni mail), relue avec le fil et comptée dans Hors-champ (`questions_stats`). Les projets d'essai et la vue `?moi` ne comptent pas.
- Prix, dates à déplacer, corrections et désaccords restent des messages, lus par Ewen.
- L'Espace Fill a les siennes, dans `espace-src/src/client/client.js` du dépôt « fill ».
