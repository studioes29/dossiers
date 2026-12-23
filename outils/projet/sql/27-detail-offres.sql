-- Texte de base de chaque offre sur les devis et factures (validé par Ewen le 23 décembre 2026). Ce n'est qu'un point de départ :
-- le détail d'une ligne s'adapte au projet du client dans Hors-champ, et c'est alors lui qui part sur le devis puis la facture.
create or replace function public.projet_detail(l text) returns text language sql immutable set search_path to 'public' as $f$
  select case
    when l ~* '^page suppl' then 'Rédigée et mise en page comme la première.'
    when l ~* '^site (vitrine|internet)' then E'Cadrage\n• Vos besoins, le calendrier, le suivi du projet\nTextes\n• Rédigés à partir de vos réponses\n• Préparés et déclarés pour Google\nConception\n• Mise en page sur mesure, à votre identité\n• Lisible sur téléphone comme sur ordinateur\nMise en ligne\n• Deux allers-retours de corrections\n• À votre adresse, sous dix jours une fois vos éléments reçus'
    when l ~* '^site sur mesure' then E'Cadrage\n• Vos besoins, les pages et les modules, le calendrier\nTextes\n• Rédigés à partir de vos réponses\n• Préparés et déclarés pour Google\nConception\n• Plusieurs pages et vos modules, à votre identité\n• Lisible sur téléphone comme sur ordinateur\nMise en ligne\n• Deux allers-retours de corrections\n• À votre adresse'
    when l ~* '^suivi.*(site|nom de domaine)' then 'Hébergement, nom de domaine, sécurité et sauvegardes. Sans durée minimale, un mois de préavis pour l''arrêter.'
    when l ~* '^suivi' then 'Hébergement, sécurité, mises à jour et sauvegardes. Sans durée minimale, un mois de préavis pour l''arrêter.'
    when l ~* '^outil' then E'Cadrage\n• Ce qui vous prend du temps, qui l''utilise, quelles données\nConception\n• Un premier écran à essayer avant la suite\n• Dans un navigateur, sur ordinateur et téléphone\nCorrections\n• Deux allers-retours de corrections\nMise en service\n• Hébergement ouvert à votre nom\n• Prise en main faite ensemble'
    when l ~* '^brochure' then E'Suivi\n• Coordination, calendrier, bon à tirer\nCréation\n• Univers graphique de la saison et couverture\nMise en page\n• Jusqu''à 28 pages, textes, photos et crédits\n• Deux allers-retours de corrections\nLivraison\n• Fichier aux normes de votre imprimeur\n• Impression non comprise'
    when l ~* '^cahier' then 'Quatre pages de plus dans la brochure.'
    when l ~* '^déclinaisons' then E'Pour la saison\n• Affiche, programme de poche, annonce\n• Habillage des comptes, bannières du site et de la billetterie\nPour chaque événement\n• Affiche, publication, story\n• Vignette pour le site, visuel pour écran'
    when l ~* 'événement (de plus|suppl)' then 'Affiche, publication, story, vignette pour le site et visuel pour écran.'
    when l ~* '^livraison le soir' then 'La sélection entière, traitée et livrée le soir même.'
    when l ~* '^(photographie de scène|soirée)' then E'Prise de vue\n• La soirée, sur le vif, trajet compris\nTraitement\n• Chaque image retenue est traitée une à une\nLivraison\n• Trois photos le soir même\n• La sélection sous trois jours\nUtilisation\n• Droits compris pour toute votre communication\n• Crédit à indiquer : Studio ES'
    when l ~* '^journée' then E'Prise de vue\n• La journée, scène, public et coulisses, trajet compris\nTraitement\n• Chaque image retenue est traitée une à une\nLivraison\n• Des images du jour pour vos réseaux\n• La sélection sous trois jours\nUtilisation\n• Droits compris pour toute votre communication\n• Crédit à indiquer : Studio ES'
    when l ~* '^audit' then E'Observation\n• Une demi-journée sur place par service, avec les agents\nRestitution\n• Une fiche par service, sous cinq jours ouvrés\nContenu de la fiche\n• Les tâches relevées et le temps passé\n• L''outil proposé et son prix'
    when l ~* '^synthèse' then 'Une restitution à la direction sous dix jours ouvrés : ce qui revient d''un service à l''autre, et par où commencer.'
    when l ~* '^formule essentiel' then E'Volume\n• 15 unités par mois\n• Par exemple 9 publications, 3 actualités, une lettre\nEngagement\n• Premier mois sans engagement\n• Puis six mois au total'
    when l ~* '^formule régulier' then E'Volume\n• 35 unités par mois\n• Par exemple 14 publications, 8 actualités, 2 lettres, une affiche et 3 déclinaisons\nEngagement\n• Premier mois sans engagement\n• Puis six mois au total'
    when l ~* '^formule soutenu' then E'Volume\n• 75 unités par mois, 2 urgences comprises\n• Demandes courantes en un jour ouvré\nEngagement\n• Premier mois sans engagement\n• Puis six mois au total'
    when l ~* '^relais' then E'Site et réseaux\n• Publications, actualités, agenda\nLettre et supports\n• Lettre d''information, affiches et flyers courants\nVolume\n• 85 unités par mois, ou 20 par semaine\nSuivi\n• Un point de 30 minutes chaque semaine\n• Une passation complète à la fin'
    when l ~* '^(affiche|flyer|publication|lettre)' then 'Deux allers-retours de corrections compris. Fichier prêt sous cinq jours ouvrés au plus.'
  end $f$;

-- les demandes de fill.studioes.fr : ce que le client a composé, et sa date de démarrage, entrent dans le détail
do $x$ declare s text; n text; begin
  select prosrc into s from pg_proc where oid = 'public.projet_lignes_fill(jsonb)'::regprocedure; n := s;
  n := replace(n, $a$concat_ws(' ', (regexp_match(projet_detail(s), '^[0-9]+ unités par mois'))[1] || '. Ce que vous avez composé : ' || replace(replace(x,' ; ',', '),'× ','') || '.', 'Premier mois sans engagement, puis six mois au total.')$a$,
    $b$regexp_replace(projet_detail(s), '• Par exemple [^\n]+', '• Votre composition : ' || replace(replace(replace(x,' ; ',', '),'× ',''),'\','\\'))$b$);
  n := replace(n, $a$' Puis trois mois d''appui, formule Essentiel, à 490 € par mois.'$a$, $b$E'\nEnsuite\n• Trois mois d''appui, formule Essentiel, à 490 € par mois'$b$);
  n := replace(n, $a$concat_ws(' ', case when deb is not null then 'À partir du ' || trim(deb) || '.' end, projet_detail('Relais'))$a$, $b$concat_ws(E'\n', case when deb is not null then E'Démarrage\n• Le ' || trim(deb) end, projet_detail('Relais'))$b$);
  if n = s or n not like '%Démarrage\n%' and position('Votre composition' in n) = 0 then raise exception 'projet_lignes_fill non trouvée'; end if;
  execute 'create or replace function public.projet_lignes_fill(c jsonb) returns jsonb language plpgsql immutable set search_path to ''public'' as $f$' || n || '$f$';
end $x$;

-- Hors-champ lit le détail de base de chaque ligne, marqué « std » tant qu'il n'a pas été adapté
create or replace function public.projet_devis_lu(d jsonb) returns jsonb language sql stable set search_path to 'public' as $f$
  select case when jsonb_typeof(d->'lignes') = 'array' then d || jsonb_build_object('lignes', (select coalesce(jsonb_agg(case when coalesce(x->>'d','') = '' and projet_detail(x->>'l') is not null then x || jsonb_build_object('d', projet_detail(x->>'l'), 'std', true) else x end order by n), '[]') from jsonb_array_elements(d->'lignes') with ordinality y(x, n))) else d end $f$;
do $x$ declare s text; begin
  select prosrc into s from pg_proc where oid = 'public.projets_lire()'::regprocedure;
  if position('projet_devis_lu' in s) = 0 then
    s := replace(s, 'to_jsonb(p) || jsonb_build_object(', 'to_jsonb(p) || jsonb_build_object(''devis'', projet_devis_lu(p.devis),');
    if position('projet_devis_lu' in s) = 0 then raise exception 'projets_lire non trouvée'; end if;
    execute 'create or replace function public.projets_lire() returns jsonb language sql stable security definer set search_path to ''public'' as $f$' || s || '$f$'; end if;
end $x$;
revoke all on function public.projet_devis_lu(jsonb) from public, anon, authenticated; grant execute on function public.projet_devis_lu(jsonb) to service_role;
