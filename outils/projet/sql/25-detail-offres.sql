-- Détail des offres sur les devis et les factures : un intitulé, puis des lignes « • ». Textes validés par Ewen le 23 décembre 2026
-- pour le site, son suivi, la brochure et les déclinaisons ; les autres offres gardent leur phrase en attendant sa relecture.
do $x$ declare s text; begin
  select prosrc into s from pg_proc where oid = 'public.projet_detail(text)'::regprocedure;
  if s like '%Cadrage%' then return; end if;
  s := replace(s, '''À votre identité, rédigé et référencé pour vous, lisible sur téléphone comme sur ordinateur. Deux allers-retours de corrections compris. En ligne sous dix jours une fois vos éléments reçus.''',
    'E''Cadrage\n• Vos besoins, le calendrier, le suivi du projet\nTextes\n• Rédigés à partir de vos réponses\n• Préparés et déclarés pour Google\nConception\n• Mise en page sur mesure, à votre identité\n• Lisible sur téléphone comme sur ordinateur\nMise en ligne\n• Deux allers-retours de corrections\n• À votre adresse, sous dix jours une fois vos éléments reçus''');
  s := replace(s, '''Jusqu''''à 28 pages. Mise en page complète, vos relectures comprises, fichier aux normes de votre imprimeur et suivi du bon à tirer. L''''impression n''''est pas comprise.''',
    'E''Suivi\n• Coordination, calendrier, bon à tirer\nCréation\n• Univers graphique de la saison et couverture\nMise en page\n• Jusqu\''à 28 pages, textes, photos et crédits\n• Deux allers-retours de corrections\nLivraison\n• Fichier aux normes de votre imprimeur\n• Impression non comprise''');
  s := replace(s, '''Pour la saison : affiche, programme de poche, annonce, habillage de vos comptes, bannières du site et de la billetterie. Pour chaque événement : affiche, publication, story, vignette pour le site, visuel pour écran.''',
    'E''Pour la saison\n• Affiche, programme de poche, annonce\n• Habillage des comptes, bannières du site et de la billetterie\nPour chaque événement\n• Affiche, publication, story\n• Vignette pour le site, visuel pour écran''');
  if s not like '%Cadrage%' or s not like '%Univers graphique%' or s not like '%programme de poche, annonce\n%' then raise exception 'texte non trouvé'; end if;
  execute 'create or replace function public.projet_detail(l text) returns text language sql immutable set search_path to ''public'' as $f$' || s || '$f$';
end $x$;
