# Dossier de saison (modèle validé le 23 décembre 2026)

Remplace `_modele-saison/` pour tout nouveau dossier. Exemple en clair : `exemple-saison/`.

- `_modele-saison3/index.html`, `assets/saison3.css`, `assets/saison3.js`, `assets/saison3/` : la page, commune à tous. Le sélecteur de dates est en tuiles au-dessus de la table (nombre par rangée : `--n`, posé par le script).
- `outils/saison.py <slug> <source> --cle K` : contrôle les dates et les pièces, puis écrit le dossier chiffré. Les textes sont dans `data.json`, les supports de chaque date dans `d0.json`, `d1.json`… (chargés au moment où on les regarde).
- La source reste hors du dépôt : `lieu.json`, `gabarit.html` (le dessin du lieu, une fonction `faire(p, d, format)`), photos, `pieces/`.

## Règles
- Chaque lieu garde son identité : ses couleurs, ses caractères, sa façon d'écrire une date. Une idée graphique tirée de son site ou de sa brochure, jamais un gabarit commun recoloré.
- Dates, horaires et titres relevés sur le site ou la billetterie du lieu. Six dates au moins, dix de préférence. L'outil refuse un jour de semaine faux.
- Cinq pièces par date : affiche A3, publication 4:5, story 9:16, bannière 3:1, visuel d'écran 16:9. Plus le gabarit vide, l'affiche avec une erreur à corriger et la couverture de la saison suivante.
- Aucun texte ni tampon sur un visage. Photos : droits réservés, préparées pour le dossier et non diffusées.
- Les introductions se lisent sous leur titre.

## Dossier d'audit (modèle du 23 décembre 2026, à l'essai)
Page `_modele-audit3/`, styles `saison3.css` puis `audit3.css`, script `audit3.js`. Assemblage : `python3 outils/audit.py <slug> <source> --cle K`.
La source, hors du dépôt, contient `commune.json` : thème, police, tâches ; pour chaque tâche `docs` (web, fb, ig, li_, mag, page, acte, cou, gr, pho) et `outil` (h, x, s). Disposition choisie par le nombre de documents, ou par `p` (r, f).

### Audit : supports et réglages (déc. 2026)
- Supports disponibles dans `docs` : web, fb, ig, li_, sto, yt, app, nl, pan, mel, mag, page, acte, frm, cou, gr, pho. Un vrai document se place avec `pho` : `ra` (largeur / hauteur) et `o` (zone entourée, en %). `z:1` : document sans numéro.
- Dispositions `p` : 3p, 3b, 3c, 3e, 4m, 4d, 4p, 5a, 5b, r, f ; sans `p`, selon le nombre de documents.
- `theme.clair` : logo en couleurs sur fond blanc (sans lui, logo en négatif).
- Le prix : les cinq services relevés, puis autant de services ajoutés que voulu, nommés ou non.
- La somme des `mois` doit retomber sur les heures annoncées dans le titre et dans le message.

