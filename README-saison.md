# Dossier de saison (modèle validé le 23 décembre 2026, déroulé, prix et devis validés le 27 décembre 2026)

Remplace `_modele-saison/` pour tout nouveau dossier. Exemple en clair : `exemple-saison/`.

- `_modele-saison3/index.html`, `assets/saison3.css`, `assets/saison3.js`, `assets/saison3/` : la page, commune à tous. Le sélecteur de dates est en tuiles au-dessus de la table (nombre par rangée : `--n`, posé par le script).
- `outils/saison.py <slug> <source> --cle K` : contrôle les dates et les pièces, puis écrit le dossier chiffré. Les textes sont dans `data.json`, les supports de chaque date dans `d0.json`, `d1.json`… (chargés au moment où on les regarde).
- La source reste hors du dépôt : `lieu.json`, `gabarit.html` (le dessin du lieu, une fonction `faire(p, d, format)`), photos, `pieces/`.

## Règles
- Chaque lieu garde son identité : ses couleurs, ses caractères, sa façon d'écrire une date. Une idée graphique tirée de son site ou de sa brochure, jamais un gabarit commun recoloré.
- Dates, horaires et titres relevés sur le site ou la billetterie du lieu. Six dates au moins, dix de préférence. La première date tombe au moins trois semaines après l'envoi prévu du mail : le déroulé annonce trois semaines. L'outil refuse un jour de semaine faux.
- Cinq pièces par date : affiche A3, publication 4:5, story 9:16, bannière 3:1, visuel d'écran 16:9. Plus le gabarit vide, l'affiche avec une erreur à corriger et la couverture de la saison suivante.
- Aucun texte ni tampon sur un visage. Photos : droits réservés, préparées pour le dossier et non diffusées.
- Les introductions se lisent sous leur titre.

## Du dossier à la commande (validé par Ewen le 27 décembre 2026)
Le destinataire peut tout lancer depuis son dossier, sans attendre Ewen : ses dates, son devis, sa signature. L'appel reste proposé à côté.
- **Savoir qui règle AVANT d'envoyer.** `lieu.json`, champ `client` : `{"type":"public" ou "prive", "nom":"Ville de…", "siret":"14 chiffres", "adresse":"…", "contact":"Prénom Nom", "fonction":"…", "email":"…"}`. Payeur : mentions légales, contrat ou délibération (régie municipale : la commune ; association : l'association ; établissement public : lui-même). SIRET vérifié sur l'annuaire des entreprises, siège du payeur. Un champ introuvable reste vide, jamais deviné : la page le demande (sans `nom` ou sans `type`, elle repose la question « Qui règle ? »). Public : facture après livraison sur Chorus Pro. Privé : acompte de 30 %.
- **`contact` et `email`** sont ceux de la carte Hors-champ. Le mail du devis y part.
- **Garder les visuels.** La salle peut garder ceux du dossier (choix coché d'office) : pas de première date à valider, le bon à tirer suit le brief. Donc chaque visuel du dossier doit pouvoir être imprimé tel quel : textes, horaires et tarifs justes, composition finie, aucune partie bouche-trou. Conserver la source (dessin et photos en grand) : le bon à tirer la reprend.
- **Correction montrée** (`correction`) : une vraie information, lisible de près, car la vignette « Vous dites ce qui change » zoome dessus. La placer à plus de 150 points des bords gauche et droit de l'affiche.
- **Trois affiches de `pile` et trois de `ouverture`**, différentes si possible : elles illustrent « Nous faisons les autres » et le prix.
- **Un seul prix en vue** : 1 490 € pour dix dates. La saison suivante vient dessous, avec son calcul (brochure 1 490 €, dix dates 1 490 €). Ne jamais écrire « 2 980 € » sans ce détail, ni dans le message.
- Aucun mot de métier sans son explication : on dit « Nous dessinons la première », pas « le gabarit ».
- Contrôle avant la carte : ouvrir le dossier sur téléphone, aller jusqu'à « C'est bien vous ? », vérifier le nom, le mail et le payeur. Toujours ajouter `?moi` avant `#k=` pour relire : la visite n'est pas comptée et le mail proposé devient contact@studioes.fr, donc un devis ouvert par mégarde ne part jamais chez le destinataire.

## Dossier d'audit (modèle validé le 23 décembre 2026)
Page `_modele-audit3/`, styles `saison3.css` puis `audit3.css`, script `audit3.js`. Assemblage : `python3 outils/audit.py <slug> <source> --cle K`.
La source, hors du dépôt, contient `commune.json` : thème, police, tâches ; pour chaque tâche `docs` (web, fb, ig, li_, mag, page, acte, cou, gr, pho) et `outil` (h, x, s). Disposition choisie par le nombre de documents, ou par `p` (r, f).

### Audit : supports et réglages (déc. 2026)
- Supports disponibles dans `docs` : web, fb, ig, li_, sto, yt, app, nl, pan, mel, mag, page, acte, frm, cou, gr, pho. Un vrai document se place avec `pho` : `ra` (largeur / hauteur) et `o` (zone entourée, en %). `z:1` : document sans numéro.
- Dispositions `p` : 3p, 3b, 3c, 3e, 4m, 4d, 4p, 5a, 5b, r, f ; sans `p`, selon le nombre de documents.
- `theme.clair` : logo en couleurs sur fond blanc (sans lui, logo en négatif).
- Le prix : les cinq services relevés, puis autant de services ajoutés que voulu, nommés ou non.
- La somme des `mois` doit retomber sur les heures annoncées dans le titre et dans le message.

## Identité de la salle : contrôle avant toute mise en ligne (27 décembre 2026)

- Le **vrai logo** de la salle (ou de la ville quand la salle n'en a pas) figure sur **les cinq formats** (affiche, publication, story, bannière, écran), sur le gabarit et sur la couverture 27/28. Jamais son nom réécrit dans une police à la place du logo.
- Logo détouré, posé entièrement sur l'aplat (rien à cheval sur la photo), version claire sur fond sombre.
- Couleurs, caractères et motifs relevés sur leur brochure 26/27, pas seulement sur leur site.
- Date et titre lisibles sur chaque photo, y compris en story.
- Regarder toutes les pièces des dix dates en planche avant de pousser.
- Garder les sources (`g.py`, `lieu.json`, images d'origine) dans un dossier de travail par salle.
