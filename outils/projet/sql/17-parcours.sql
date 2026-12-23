-- Parcours joués comme un client, 23 décembre 2026 : la procédure se lit d'abord dans la formule choisie, le nom et la structure
-- sont séparés, les demandes de fill.studioes.fr arrivent avec leur devis, chaque ligne envoyée dit ce qu'elle comprend.

-- la procédure : la formule ou les lignes d'abord, les mots du message ensuite (« sur le site du port » n'est pas un site internet)
create or replace function public.projet_proc(marque text, t text) returns text language plpgsql immutable set search_path to 'public' as $f$
declare choix text;
begin
  t := coalesce(t,'');
  if marque = 'fill' then return case when t ~ 'Sélection : Formule' then 'fill' when t ~ 'Sélection : Relais' then 'relais' when t ~* 'relais|remplac|absence|congé|\marrêt maladie' then 'relais' when t ~* 'ponctuel|à l.unité|une seule|une affiche' and t !~* 'Formule (Essentiel|Régulier|Soutenu)' then 'unite' else 'fill' end; end if;
  choix := concat_ws(' ', (regexp_match(t, 'Formule [^.\n]+', 'n'))[1], (select string_agg(m[1], ' ') from regexp_matches(t, '^- ([^\n]+)', 'gn') m), (regexp_match(t, '^(?:Message : )?(Saison[ ,:][^\n]*|Audit, [0-9]+ service)', 'n'))[1], (regexp_match(t, 'Métier : ([^.\n]+)'))[1]);
  if choix <> '' then
    return case when choix ~* 'brochure|déclinaison|\msaison\M|culture|pièce à l' then 'saison' when choix ~* 'audit|synthèse' then 'audit'
      when choix ~* 'vitrine|\msites?\M' then 'site' when choix ~* 'outils?\M' then 'outil' when choix ~* 'soirée|journée|festival|photo' then 'photo' when choix ~* 'sur mesure' then 'outil' else 'message' end;
  end if;
  return case when t ~* '\msaison culturelle|brochure|déclinaison' then 'saison' when t ~* '\maudit' then 'audit'
    when t ~* 'photo|reportage' then 'photo'
    when t ~* 'site (internet|web|vitrine)|\m(un|le|mon|notre|nouveau|refaire|créer|refonte)( [a-zéè]+)? site\M(?! d[ue])|refonte' then 'site'
    when t ~* '\moutil|application|logiciel|tableur|automatis' then 'outil' when t ~* 'concert|festival|soirée' then 'photo' else 'message' end;
end $f$;

-- ce que comprend une ligne : les mêmes engagements que sur studioes.fr et fill.studioes.fr
create or replace function public.projet_detail(l text) returns text language sql immutable set search_path to 'public' as $f$
  select case
    when l ~* '^page suppl' then 'Rédigée et mise en page comme la première.'
    when l ~* '^site (vitrine|internet)' then 'À votre identité, rédigé et référencé pour vous, lisible sur téléphone comme sur ordinateur. Deux allers-retours de corrections compris. En ligne sous dix jours une fois vos éléments reçus.'
    when l ~* '^site sur mesure' then 'Plusieurs pages et les modules dont vous avez besoin, rédigées et référencées pour vous. Deux allers-retours de corrections compris.'
    when l ~* '^suivi.*(site|nom de domaine)' then 'Hébergement, nom de domaine, sécurité et sauvegardes. Sans durée minimale, un mois de préavis pour l''arrêter.'
    when l ~* '^suivi' then 'Hébergement, sécurité, mises à jour et sauvegardes. Sans durée minimale, un mois de préavis pour l''arrêter.'
    when l ~* '^outil' then 'Accessible depuis un navigateur, sur ordinateur comme sur téléphone. Vous essayez un premier écran avant la suite, et la prise en main se fait ensemble. Deux allers-retours de corrections compris.'
    when l ~* '^brochure' then 'Jusqu''à 28 pages. Mise en page complète, vos relectures comprises, fichier aux normes de votre imprimeur et suivi du bon à tirer. L''impression n''est pas comprise.'
    when l ~* '^cahier' then 'Quatre pages de plus dans la brochure.'
    when l ~* '^déclinaisons' then 'Pour la saison : affiche, programme de poche, annonce, habillage de vos comptes, bannières du site et de la billetterie. Pour chaque événement : affiche, publication, story, vignette pour le site, visuel pour écran.'
    when l ~* 'événement (de plus|suppl)' then 'Affiche, publication, story, vignette pour le site et visuel pour écran.'
    when l ~* '^livraison le soir' then 'La sélection entière, traitée et livrée le soir même.'
    when l ~* '^(photographie de scène|soirée)' then 'Prise de vue, traitement et trajet. Trois photos le soir même, la sélection sous trois jours, droits d''utilisation compris.'
    when l ~* '^journée' then 'Prise de vue, traitement et trajet. Des images du jour pour vos réseaux, la sélection sous trois jours, droits d''utilisation compris.'
    when l ~* '^audit' then 'Une demi-journée sur place par service, avec les agents. Une fiche par service sous cinq jours ouvrés : les tâches relevées, le temps passé, l''outil proposé et son prix.'
    when l ~* '^synthèse' then 'Une restitution à la direction sous dix jours ouvrés : ce qui revient d''un service à l''autre, et par où commencer.'
    when l ~* '^formule essentiel' then '15 unités par mois, par exemple 9 publications, 3 actualités et une lettre d''information. Premier mois sans engagement, puis six mois au total.'
    when l ~* '^formule régulier' then '35 unités par mois, par exemple 14 publications, 8 actualités, 2 lettres, une affiche et 3 déclinaisons. Premier mois sans engagement, puis six mois au total.'
    when l ~* '^formule soutenu' then '75 unités par mois, 2 urgences comprises, demandes courantes en un jour ouvré. Premier mois sans engagement, puis six mois au total.'
    when l ~* '^relais' then 'Site, réseaux, lettre et supports courants : 85 unités par mois, ou 20 par semaine. Un point de 30 minutes chaque semaine, une passation complète à la fin.'
    when l ~* '^(affiche|flyer|publication|lettre)' then 'Deux allers-retours de corrections compris. Fichier prêt sous cinq jours ouvrés au plus.'
  end $f$;

-- les demandes de fill.studioes.fr : la formule ou le relais choisi devient une ligne de devis
create or replace function public.projet_lignes_fill(c jsonb) returns jsonb language plpgsql immutable set search_path to 'public' as $f$
declare s text := translate(coalesce(c->>'Sélection',''), chr(160) || chr(8239), '  '); e text := translate(coalesce(c->>'Estimation',''), chr(160) || chr(8239), '  '); x text := translate(coalesce(c->>'Détail',''), chr(160) || chr(8239), '  '); m text[]; p numeric; deb text; app text;
begin
  m := regexp_match(e, '^([0-9][0-9 ]*(?:,[0-9]+)?) €'); if m is null then return '[]'; end if; p := replace(replace(m[1],' ',''),',','.')::numeric;
  if s ~ '^Formule ' and e ~ 'par mois$' then
    return jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('l', s, 'p', p, 'mois', true, 'd', case when x ~ ' × ' then concat_ws(' ', (regexp_match(projet_detail(s), '^[0-9]+ unités par mois'))[1] || '. Ce que vous avez composé : ' || replace(replace(x,' ; ',', '),'× ','') || '.', 'Premier mois sans engagement, puis six mois au total.') end)));
  elsif s ~ '^Relais ' and e ~ 'au total$' then
    deb := (regexp_match(x, 'Démarrage le ([^;]+)'))[1]; app := case when s ~ 'appui' then ' Puis trois mois d''appui, formule Essentiel, à 490 € par mois.' else '' end;
    s := trim(regexp_replace(regexp_replace(s, ' \+.*$', ''), '^Relais ', 'Relais, '));
    m := regexp_match(x, '([0-9]+) × ([0-9][0-9 ]*) € par mois');
    if m is null and s ~ '1 mois|un mois' then m := array['1', '2490']; end if;
    if m is not null then return jsonb_build_array(jsonb_build_object('l', s, 'p', replace(m[2],' ','')::numeric, 'mois', true, 'd', concat_ws(' ', case when deb is not null then 'À partir du ' || trim(deb) || '.' end, projet_detail('Relais')) || app)); end if;
    return jsonb_build_array(jsonb_build_object('l', s, 'p', case when app <> '' then p - 1470 else p end, 'mois', false, 'd', concat_ws(' ', case when deb is not null then 'À partir du ' || trim(deb) || '.' end, projet_detail('Relais')) || app));
  end if;
  return '[]';
end $f$;

-- les lignes de studioes.fr : « dès » marque un prix de départ, à confirmer avant l'envoi
create or replace function public.projet_lignes(t text) returns jsonb language plpgsql immutable set search_path to 'public' as $f$
declare r jsonb := '[]'; m text[]; n int; v numeric; f text;
begin
  t := translate(coalesce(t,''), chr(160) || chr(8239), '  ');
  for m in select regexp_matches(t, '^- (.+?), (dès )?([0-9][0-9 ]*(?:,[0-9]+)?) €( par mois)?\s*$', 'gn') loop
    v := replace(replace(m[3],' ',''),',','.')::numeric;
    r := r || jsonb_strip_nulls(jsonb_build_object('l', m[1], 'p', v, 'mois', m[4] is not null, 'des', case when m[2] is not null then true end));
  end loop;
  if jsonb_array_length(r) > 0 then return r; end if;
  m := regexp_match(t, 'Audit, ([0-9]+) service');
  if m is not null then n := m[1]::int;
    r := r || jsonb_build_object('l', 'Audit de ' || case when n = 1 then 'votre service' else n || ' services' end, 'p', n * 450, 'mois', false);
    if n > 1 then r := r || jsonb_build_object('l','Synthèse et restitution','p',450,'mois',false); end if;
    return r;
  end if;
  m := regexp_match(t, 'Formule ([^(]+) \((dès )?([0-9][0-9 ]*) €');
  if m is not null then f := trim(m[1]);
    r := r || jsonb_strip_nulls(jsonb_build_object('l', case f when 'Vitrine' then 'Site vitrine, une page' when 'Soirée' then 'Soirée, prise de vue et traitement' when 'Journée ou festival' then 'Journée ou festival, prise de vue et traitement' when 'Outil' then 'Outil sur mesure' when 'Sur mesure' then 'Site sur mesure' else f end, 'p', replace(m[3],' ','')::numeric, 'mois', false, 'des', case when m[2] is not null then true end));
    if f in ('Vitrine','Sur mesure','Site sur mesure') then r := r || jsonb_build_object('l','Suivi du site','p',9,'mois',true); end if;
    if f = 'Outil' then r := r || jsonb_build_object('l','Suivi de l''outil','p',9,'mois',true,'des',true); end if;
  end if;
  return r;
end $f$;

-- « Anne Kermoal, Fleurs des Halles » : une personne et sa structure
create or replace function public.projet_noms(n text) returns text[] language plpgsql immutable set search_path to 'public' as $f$
declare a text; b text; s text := '^(mairie|ville|commune|communauté|syndicat|office|association|asso|salle|théâtre|centre|festival|société|sarl|sas|eurl|mjc|médiathèque|cinéma|hôtel|restaurant|garage|atelier|l''|la |le |les )'; m text[];
begin
  n := trim(regexp_replace(coalesce(n,''), '\s+', ' ', 'g'));
  m := regexp_match(n, '^([^,;/|]{2,60}?)\s*(?:[,;/|]|\s[-–—·]\s)\s*(.{2,120})$'); if m is null then return array[n, n]; end if;
  a := trim(m[1]); b := trim(m[2]);
  if a ~* s and b !~* s then return array[b, a]; end if;
  return array[a, b];
end $f$;

create or replace function public.projet_depuis_formulaire() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare c jsonb := new.champs; mq text; msg text; em text; nm text; st text; ct text; l jsonb; p uuid; quand text; ty text; tout text; s jsonb := '{}'; m text[]; lieu text; dv jsonb; des boolean; prix text;
begin
  if new.dest <> 'studio' or new.origine not in ('https://studioes.fr','https://www.studioes.fr','https://fill.studioes.fr') then return new; end if;
  if new.sujet ~* 'ressource ouverte|résiliation|resiliation|accusé de réception|contrôle du site|^\[?(test|essai)\M' then return new; end if;
  mq := case when new.origine like '%fill.%' then 'fill' else 'studio' end;
  em := lower(trim(coalesce(c->>'Email', c->>'email', c->>'mail', c->>'E-mail','')));
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return new; end if;
  st := trim(coalesce(c->>'structure', c->>'Structure', '')); if st ~* '^(collectivité|entreprise|association)$' then st := ''; end if;
  nm := trim(coalesce(nullif(c->>'Nom',''), nullif(c->>'nom',''), nullif(st,''), ''));
  if st <> '' and st <> nm then ct := nm; else ct := (projet_noms(nm))[1]; st := (projet_noms(nm))[2]; end if;
  msg := trim(coalesce(c->>'Message', c->>'message', c->>'Besoin', ''));
  tout := new.sujet || E'\n' || (select coalesce(string_agg(k || ' : ' || v, E'\n'),'') from jsonb_each_text(c) x(k,v));
  if mq = 'fill' then l := projet_lignes_fill(c);
    if coalesce(c->>'Sélection','Aucune') <> 'Aucune' then msg := trim(concat_ws(E'\n', c->>'Sélection' || coalesce(', ' || nullif(c->>'Estimation',''), '') || '.', nullif(c->>'Détail','') || '.', case when coalesce(c->>'Canaux souhaités','non précisé') <> 'non précisé' then 'Canaux : ' || (c->>'Canaux souhaités') || '.' end, nullif(E'\n' || msg, E'\n'))); end if;
    quand := nullif(c->>'demarrage',''); if quand ~ '^\d{4}-\d{2}-\d{2}$' then quand := to_char(quand::date,'DD/MM/YYYY'); end if; quand := coalesce(quand, trim((regexp_match(c->>'Détail', 'Démarrage le ([^;]+)'))[1]));
  else l := projet_lignes_nommees(msg); end if;
  quand := coalesce(quand, (regexp_match(msg, 'Délai : ([^.\n]+)'))[1]);
  m := regexp_match(msg, 'Date : ([0-9]{2})/([0-9]{2})/([0-9]{4})');
  if m is not null then begin s := s || jsonb_build_object('date', to_char(make_date(m[3]::int, m[2]::int, m[1]::int), 'YYYY-MM-DD')); quand := m[1] || '/' || m[2] || '/' || m[3]; exception when others then null; end; end if;
  lieu := trim(trailing '. ' from (regexp_match(msg, 'Lieu : ([^\n]+)'))[1]);
  if lieu <> '' then s := s || jsonb_build_object('lieu', left(lieu, 160)); end if;
  ty := case when concat_ws(' ', c->>'structure', c->>'Structure', c->>'Type') ~* 'collectivit' or st ~* '^(mairie|ville de|commune|communauté|syndicat|département|région|agglomération|office de tourisme|ccas)' or em ~ '@(mairie|ville)' then 'public' else 'prive' end;
  dv := projet_devis(l); des := exists (select 1 from jsonb_array_elements(l) x where (x->>'des')::boolean);
  prix := case when (dv->>'total')::numeric > 0 then replace(to_char((dv->>'total')::numeric,'FM999G999G990'),',',' ') || ' €' else replace(to_char((dv->>'mensuel')::numeric,'FM999G999G990'),',',' ') || ' € par mois' end;
  insert into projet (marque, proc, entree, structure, contact, email, tel, type_client, objet, message, quand_souhaite, source, champs, devis, suivi, ref, essai)
  values (mq, projet_proc(mq, tout), 'form', st, ct, em, nullif(trim(coalesce(c->>'Téléphone', c->>'tel', c->>'telephone','')),''), ty,
    null, msg, quand, replace(new.origine,'https://',''), c, dv, s, 'form:' || new.id, projet_essai(em))
  returning id into p;
  perform projet_noter(p, 'demande', 'client', case when jsonb_array_length(l) > 0 then 'Demande de devis reçue, ' || case when des then 'dès ' else '' end || prix || '.' else 'Demande reçue.' end, jsonb_build_object('sujet', new.sujet), false);
  perform projet_noter(p, 'accuse', 'auto', 'Accusé de réception envoyé.', '{}', false);
  -- le formulaire prévient déjà Ewen par mail : l'alerte ne part que si un devis est prêt à relire
  perform projet_noter(p, 'fiche', 'auto', 'Fiche ouverte' || case when des then ', prix de départ à confirmer avant l''envoi.' when jsonb_array_length(l) > 0 then ', devis prêt à relire.' else '.' end, '{}', jsonb_array_length(l) > 0);
  return new;
exception when others then
  raise warning 'projet_depuis_formulaire : %', sqlerrm; return new;
end $function$;

-- à l'envoi, chaque ligne du devis dit ce qu'elle comprend
create or replace function public.projet_lignes_detaillees(l jsonb) returns jsonb language sql immutable set search_path to 'public' as $f$
  select coalesce(jsonb_agg(jsonb_strip_nulls((x - 'des') || jsonb_build_object('d', coalesce(nullif(x->>'d',''), projet_detail(x->>'l')))) order by n), '[]') from jsonb_array_elements(coalesce(l,'[]')) with ordinality y(x, n) $f$;
do $x$ declare s text; begin
  select pg_get_functiondef('public.projet_agir(uuid,text,jsonb)'::regprocedure) into s;
  if s !~ 'projet_lignes_detaillees' then
    s := replace(s, 'dv := pr.devis || jsonb_build_object(', 'dv := pr.devis || jsonb_build_object(''lignes'', projet_lignes_detaillees(pr.devis->''lignes''), ');
    if s !~ 'projet_lignes_detaillees' then raise exception 'projet_agir : point d''insertion introuvable'; end if;
    execute s;
  end if;
end $x$;
revoke all on function public.projet_lignes_fill(jsonb), public.projet_noms(text), public.projet_detail(text), public.projet_lignes_detaillees(jsonb) from public, anon, authenticated;
