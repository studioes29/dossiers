# Page projet : un seul lien pour le client, du devis au dernier fichier

`https://dossiers.studioes.fr/projet/#<jeton>` remplace, pour les nouveaux projets, le devis PDF, la page de signature, la page de paiement et la page client créée à la main. Le jeton n'est jamais dans le dépôt : il est créé dans la base (table `projet`) et part dans le mail du devis.

- `projet/` : la page. `assets/projet.js` et `assets/projet.css` : son rendu, repris tel quel par Hors-champ pour les vignettes.
- `outils/projet/index.ts` : la fonction serveur « projet » (Supabase), déployée par un import figé sur un commit de ce dépôt.
- `outils/projet/mails.js` : tous les mails du suivi, dans le gabarit commun `gabarit.js` (copie de `_partage/courriel.ts` du dépôt « fill »). Hors-champ affiche les mêmes, et l’accusé des formulaires aussi.
- `outils/projet/sql/` : tables, déclencheurs (formulaires, commandes de sites, Espace Fill) et gestes d'Ewen.

Un mail automatique ne part vers un client qu'une fois son modèle validé dans Hors-champ (table `projet_modele`). Les alertes à Ewen partent toujours. Ouvrir la page avec `?moi` avant le `#` évite de compter comme une visite du client.
