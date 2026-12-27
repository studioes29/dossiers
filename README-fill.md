# Dossiers Fill

Présentation validée le 23 décembre 2026, la seule pour un NOUVEAU dossier, à l'année comme pour un Relais : `_modele-fill/index.html` (à copier tel quel), rendu par `assets/fill3.js` et `.css`. Exemples complets : `exemple-fill/` (entreprise, à l'année), `exemple-fill-relais/` (commune qui recrute). Les dossiers déjà envoyés gardent leur ancienne page (`assets/fill-dossier.js`) : ne pas les convertir ni les modifier sans demande. Prix et unités lus sur https://fill.studioes.fr/assets/offre.js.

## Fabriquer un dossier

1. Hors du dépôt, `/tmp/<slug>/` avec `dossier.json` et `pieces/*.html`, une page par pièce (body de 1080 × 1350 pour une publication, 1080 × 1920 pour une story, 1000 × 1414 pour une affiche, 780 × 1500 pour une lettre).
2. `python3 outils/fill.py pieces /tmp/<slug>` rend les images et une planche. **Regarder la planche** à côté des visuels de `exemple-fill/` : même force, sinon recommencer.
3. `python3 outils/fill.py assembler /tmp/<slug>` contrôle tout (textes, dates, unités, formule recommandée), fabrique la version d'une page en PDF et écrit `pret.json`. Une erreur affichée se corrige, elle ne se contourne pas.
4. `cp _modele-fill/index.html <slug>/`, puis `python3 outils/dossier.py ecrire <slug> /tmp/<slug>/pret.json`. Le lien affiché, avec `#k=`, est le seul à envoyer.
Corriger un dossier existant : `dossier.py lire <slug> --cle K > /tmp/<slug>/pret.json`, `fill.py ouvrir /tmp/<slug>`, modifier `dossier.json`, puis 3 et 4 avec `--cle K`.

## Les pièces : le niveau attendu

Cinq à huit pièces d'un même mois, entièrement rédigées, avec les faits du destinataire (noms, lieux, dates lus sur son site ou sa page) et à SA charte (voir « Charte du prospect »), jamais à celle de Fill. Chacune est une vraie création : une idée propre au sujet avant la mise en page, un mot ou un chiffre très grand, une photo ou un dessin qui le contredit ou le complète, deux à quatre couleurs tenues, une police de titre forte et une sobre (`npm i @fontsource/...`). Code d'exemple : `outils/fill/pieces-exemple.html`. Photos : celles de leur site quand elles sont belles, sinon le dossier `img/` de la branche `photos` du dépôt studioes29/fill, d'accord avec la saison, sans visage reconnaissable ; à défaut, un visuel typographique. Refusés : photo dans un cadre avec un titre dessous, icônes, dégradés, cartes empilées, 3D, gabarit rempli. Le haut de chaque pièce reste libre au centre : la pince à linge couvre les 9 premiers pour cent de la hauteur, aucun texte dessous. S'il n'est pas à ce niveau, pas de dossier.

## `dossier.json`

- `marque` "fill" ; `nom` ; `type` "collectivite" ou "entreprise" ; `ville` ; `date`, `expire` (AAAA-MM-JJ : 45 jours, ou la prise de poste pour un Relais) ; `contact` {`rdv`, `mail`}
- `formule` : "relais", ou la formule **recommandée**, toujours la plus petite qui contient le mois préparé. L'outil refuse une formule trop grande : les offres plus fournies sont mises en avant à côté, avec ce qu'elles ajouteraient.
- `accroche` : une ou deux phrases courtes qui disent ce qu'il y a en dessous. `titre`, `sousTitre` facultatifs (« Votre mois de mai / est déjà prêt », « Pendant le recrutement / rien ne s'arrête »).
- `compris` : {`source` (« D'après votre site, lu le … »), `lignes` : trois [titre court, phrase]} ; leur besoin tel qu'on le lit, jamais un reproche.
- `mois` : {`items` : [{`type`, `n`, `img` ("affiche.webp"), `jour`, `titre`, `texte` (texte complet, paragraphes séparés par une ligne vide), `cadre` (facultatif, "72%" : partie visible dans le calendrier)}], `sansVisuel` : {"actu": 1, "agenda": 1} pour ce qui part sans visuel}. Types et unités : post, story, actu, agenda, annonce, gabarit, majpage, bandeau (1), presse, habillage, invitation, cartevisite, signature, couverture, objet (tampon, plaque, vitrine, véhicule), signaletique (2), bulletin (2, par page), entete (3), grandformat (4), depliant, plan (6), news, page, flyer (3), affiche (4), photo (13). Ce qui reste à fixer avec eux s'écrit entre crochets : `[heure]`.
- `besoin` (sauf Relais) : total des unités du mois, `sansVisuel` compris.
- `annee` (sauf Relais) : {`c` : cinq couleurs de leur charte, `mois` : douze ["Mai", "Les portes ouvertes", 15], à partir du mois préparé}. Des estimations honnêtes à partir de leurs temps forts ; l'outil vérifie que l'année tient dans la formule avec le report d'un mois sur l'autre.
- `fourni` (sauf Relais) : ce que les formules plus grandes ajouteraient chez eux, pour les unités restantes : {"regulier": "un reportage photo et sept publications"}. Le reportage photo n'existe qu'à partir de Régulier.
- `charte` : {`couleurs`} ; `faq` (facultatif) : [{`q`, `r`}]

## Publication

- Un dossier est toujours publié chiffré ; la clé ne figure que dans le lien envoyé et dans la carte Hors-champ.
- Slug : nom de la structure plus un suffixe aléatoire de 6 caractères (`mairie-huelgoat-p4x8nd`) ; `python3 outils/dossier.py slug "<nom>"`.
- `expire` : date du dossier plus 45 jours pour un abonnement ; pour Relais, la date de prise de poste ou de vacance du poste lue dans `signal`. Le dossier est retiré automatiquement après cette date (voir `README.md`, « Expiration »).

## Ancienne présentation (dossiers envoyés avant le 23 décembre 2026) : champs de `data.json`

- `marque` : "fill" ; `nom` ; `type` : "collectivite" ou "entreprise" ; `ville` ; `date` (AAAA-MM-JJ) ; `expire` (AAAA-MM-JJ)
- `titre`, `sousTitre` (facultatifs, sinon « Votre communication, / sans perdre le fil. »)
- `accroche` : 2 phrases, constat sur eux, sans « je »
- `signal` (facultatif) : {`type`: "recrutement" | "autre", `titre`, `texte`, `lien`}
- `introConstats` (facultatif) ; `constats` : 3 ou 4 {`titre`, `etat`: bien | moyen | absent, `texte`, `lien`}
- `mois` (facultatif, absent pour Relais) : {`intro` (une phrase sur leur actualité, sans parler d'unités : le dossier traduit le mois en formule), `note`, `items`: [{`type`, `n`, `titre`, `texte`, `semaine`}]}
  types : post, actu, agenda, presse, news, page, gabarit, affiche, flyer, bulletin, photo, point, moder (jamais video)
- `formule` : essentiel | regulier | soutenu | relais (sinon calculée sur les unités du mois) ; `pourquoi` : 1 à 2 phrases
- `faq` (facultatif) : [{`q`, `r`}] ; `contact` : {`rdv`, `mail`}

## Ancienne présentation : dossier avec première commande : les pièces d'abord (9 décembre 2026)

Dès que `premiereCommande` : {`prix`, `texte`, `objet` (facultatif, objet du mail « oui »)} est présent, la page change d'ordre : couverture courte (titre, une phrase, les pièces en raccourcis et le prix), **les pièces entières**, le prix et « Répondre oui par e-mail », puis les constats, l'abonnement en une rubrique, les questions du dossier. Les rubriques « Comment ça marche », « Un mois avec Fill », la carte de formule et le cadre n'apparaissent plus.

Règle : le message dit « j'ai préparé… », le dossier doit donc montrer chaque pièce **entièrement rédigée**, lisible sans cliquer, avec les faits de la structure (noms, lieux, chantiers, rendez-vous lus sur leur site). Une phrase d'exemple entre guillemets ou la description d'une pièce (« une lettre à vos clients : les vœux, l'anniversaire… ») n'est pas une pièce. `accroche` : une seule phrase qui dit ce qu'il y a en dessous.

Chaque élément de `mois.items` est une pièce : `type`, `n`, `titre`, plus
- `genre` (facultatif) : le nom affiché au-dessus du titre (« Carte de vœux », « Invitation ») à la place du nom du type ;
- `note` (facultatif) : une ligne sous le titre (à quoi sert la pièce, ce qu'il reste à fournir) ;
- `forme` : "carte" (visuel sombre) ou "invitation" (visuel clair), avec `sur` (petite ligne du haut), `gros` (le grand mot), `sous` (ligne en italique), `corps` (paragraphes séparés par une ligne vide), `signature` ;
- `forme` "post" (par défaut pour le type post) : `canal` (« Facebook », « Instagram », « LinkedIn ») et `posts` : [{`quand`, `texte`}], une entrée par publication, texte complet ;
- `forme` "article" (par défaut pour actu, news, presse, page, bulletin) : `rubrique`, `titreTexte`, `corps` (texte complet, paragraphes séparés par une ligne vide) ;
- sans ces champs, `texte` est affiché tel quel (anciens dossiers).

Ce qui reste à fixer avec eux s'écrit entre crochets dans n'importe quel texte de pièce : `[date]`, `[heure]`, `[salle]`. La page l'affiche en pastille orange ; `mois.note` l'explique en une ligne. `page` (facultatif) : nom du compte affiché sur les publications (sinon `nom`). Modèle : `mairie-de-ploudaniel-243uhc`.

## Charte du prospect (9 décembre 2026)

**Règle du 27 décembre 2026, avant tout dessin.** Validée par Ewen sur les sept dossiers repris ce jour-là (« ils vont se reconnaître directement »), à garder pour tout ce qui se construit dans le même genre : dossiers Fill, saisons, outils, sites d'essai, candidatures. Il avait refusé des pièces dans un style inventé, sans le logo du prospect, et des dossiers qui se ressemblaient.

1. **Regarder d'abord ce qu'ils publient** : leur page d'accueil, leur page Facebook ou Instagram, leur magazine. Noter le logo, les couleurs vraiment utilisées, la police des titres (prendre la plus proche en `@fontsource`), la façon de poser la photo, les signes qui reviennent (macaron, surlignage, bandeau). Les couleurs relevées par `charte_lire` ne suffisent pas : Bénesse-Maremne sortait violet, sa vraie couleur est le vert.
2. **Le vrai logo sur chaque pièce**, pas seulement sur l'affiche, lisible, dans une version prévue pour le fond (couleur, ou blanc uni). Jamais le nom recomposé en texte. Le site bloque depuis le shell : ouvrir l'adresse directe du logo dans le navigateur et le capturer en grand. Logo introuvable : le dire à Ewen, ne pas en inventer un. Le site ne suffit pas toujours : Languidic y sort bleu marine et orange, alors que ses affiches sont vert menthe avec des étiquettes noires penchées. Chercher une affiche ou un post récent.
3. **Un système tiré de leur identité, propre au dossier.** Exemples : le « z » de Muzillac qui devient chemin, queue ou N de Noé ; les formes découpées du logo d'Ardentes ; le grand carré et le petit carré orange de Bénesse ; le macaron de promo du Leclerc qui affiche des kilomètres.
4. **Comparer avant de publier** : poser la planche à côté de celles des dossiers récents. Même recette (aplat, gros titre en haut, objet détouré au milieu, bandeau en bas), même police de titre ou même photo : on recommence.

Les pièces d'un dossier sont habillées à l'identité actuelle du prospect, jamais à celle de Fill : `charte` : {`logo` (adresse https de leur logo), `couleurs` (une à trois couleurs hexadécimales), `police` (facultatif, nom d'une police Google de titrage, jamais une manuscrite)}. La page prend la plus sombre pour les aplats, la plus claire en accent, met le logo en pied de carte et en avatar des publications, et ajoute seule la mention « Pièces réalisées à partir de l'identité actuelle de votre site ».

Relevé par la base, sans lecture de page : `select public.charte_demander('<id de la carte>', '<adresse du site>')` pour toutes les cartes à dossier de la fournée, puis 40 secondes plus tard `select public.charte_lire('<id de la carte>')`, qui rend {etat, logo, couleurs, police, source}. `source` « logo » ou « icône » : couleurs tirées des pixels du logo, sûres. « feuilles de style » : moins sûr, à ne garder que si elles concordent avec le nom ou le métier. Contrôles avant d'écrire `charte` : le nom du fichier du logo désigne bien leur logo (pas un label, un partenaire, une icône de réseau ni une image technique), sinon `charte` sans `logo` ; aucune couleur sûre : pas de `couleurs` (les pièces restent en noir et blanc) ; état « echec » : pas de `charte`.

## Bon de commande (`signer/`, et `<slug>/commande/` pour un cas à part)

Validé le 23 décembre 2026. Styles et script : `assets/signer.css`, `assets/signer.js` ; PDF : `outils/pdf/` (voir son LISEZMOI).

**Cas courant : rien à créer.** Le bouton « Bon de commande » d'un dossier ouvre `signer/?d=<slug>&f=<formule>` (Relais : `&f=relais&s=<semaines>` ou `&m=<mois>`), suivi du même `#k=`. La page lit le `data.json` du dossier, prend le nom et la formule choisie, et se signe tout de suite. Elle utilise aussi, s'ils sont donnés dans le dossier, `client` : {`adresse`, `siret`, `mail`, `signataire`: {`nom`, `fonction`}}. Le SIRET manquant est demandé au client. La référence se déduit du dossier et de la formule. Une fois signée, la passe du soir ajoute `signee` : {`ref`, `date`, `nom`, `fonction`, `empreinte`} au `data.json` du dossier : la page s'affiche signée partout, pour cette référence seulement.

**Cas à part** (autres prix, précisions, durée négociée) : copier `_modele-commande/index.html` dans `<slug>/commande/index.html`, puis écrire `<slug>/commande/data.json` (chiffré : `python3 outils/dossier.py ecrire <slug>/commande /tmp/commande.json --cle <clé du dossier>`, même clé que le dossier). Le bouton du dossier mène alors à cette page.

- `marque`, `ref`, `fiche`, `public`, `date`, `expire`
- `client` : {`nom`, `adresse`, `siret`, `mail`, `signataire`: {`nom`, `fonction`}}
- Abonnement : `formule` (`essentiel`, `regulier`, `soutenu`), `engagement` (6 par défaut). Relais : `formule: "relais"`, `duree` : {`semaines`} ou {`mois`}, `debut`. Prix, unités, étapes et conditions s'écrivent seuls, d'après l'offre de fill.studioes.fr. `precisions` : [{`t`, `texte`}] ajoute des conditions en tête.
- Commande libre, sans `formule` : `objet`, `lignes` : [{`l`, `detail`, `p`, `u`}], `total` : {`ponctuel`, `mensuel`}, `articles` : [{`t`, `texte`}], `annexe` : {`titre`, `texte`}
- `cgv` (URL) et `cgvVersion` (« 27 décembre 2026 » par défaut) : la version entre dans le texte signé. Les conditions affichées suivent fill.studioes.fr/conditions : modifier les deux ensemble, ainsi que `espace-src/src/ui/bon-de-commande.js` dans le dépôt fill.
- `signee` : {`date`, `nom`, `fonction`} reporté après signature : la commande s'affiche signée sur tous les appareils.
- `exemple: true` : rien n'est envoyé.
- Règlement : collectivité, facture mensuelle à terme échu sur Chorus Pro ; entreprise, réglé à l'avance, par virement ou par carte. La page écrit la mention qui convient. Jamais d'IBAN ici, aucun prélèvement.
- La signature envoie à la fonction `formulaire` : nom, fonction, date et heure, référence, empreinte du texte et image du tracé ; le client reçoit la confirmation.
- `sansAnnee` : true quand un seul mois suffit (changement de nom, ouverture d'un lieu) ; `annee` disparaît alors de la page.
- `planche` (facultatif) : {`img` : "serie.webp", `texte`}. La planche longue de la série, repliée sous un bouton. 1 200 px de large, moins de 900 Ko.
- `identite` (facultatif) : la phrase de bas de page sur l'origine des visuels (« Visuels réalisés à partir de votre nouveau logo. »).
