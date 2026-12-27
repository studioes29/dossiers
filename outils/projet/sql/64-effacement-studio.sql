-- Studio ES : les fichiers d'un projet s'effacent douze mois après la dernière livraison au client (devis, article 5), dix-huit pour une saison,
-- pour que ses gabarits servent encore à la suivante. Devis, accords, bon à tirer signé, messages et factures restent.
-- Une demande jamais signée s'efface trois ans après le dernier échange (mentions légales).

-- le jour où un projet pourrait s'effacer, pris seul
create or replace function public.projet_echeance(p projet) returns date language sql stable security definer set search_path to 'public' as $f$
  select (max(d) + make_interval(months => case when p.proc = 'saison' then 18 else 12 end))::date from (
    select (max(e.le) at time zone 'Europe/Paris')::date d from projet_evenement e where e.projet_id = p.id and e.cle = 'livraison'
    union all select (p.maj at time zone 'Europe/Paris')::date where p.statut = 'perdu'
    union all select left(x, 10)::date from (select p.suivi->>'date' x union all select p.suivi->>'suivi_fin' union all select q->>'d' from jsonb_array_elements(case when jsonb_typeof(p.suivi->'dates') = 'array' then p.suivi->'dates' else '[]' end) q) y where x ~ '^\d{4}-\d{2}-\d{2}') z
  where p.statut = 'perdu' or exists (select 1 from projet_evenement e where e.projet_id = p.id and e.cle = 'livraison') $f$;

-- la date qui compte : la plus tardive de tous les projets de ce client. Vide tant qu'un projet est en cours ou qu'un suivi mensuel tourne.
create or replace function public.projet_fermeture(p projet) returns date language sql stable security definer set search_path to 'public' as $f$
  select case when bool_or(projet_echeance(x) is null and x.suivi ? 'accord' or x.statut <> 'perdu' and coalesce((x.devis->>'mensuel')::numeric, 0) > 0 and x.suivi ? 'accord' and x.suivi->>'suivi_fin' is null) then null else max(projet_echeance(x)) end
  from projet x where x.id = p.id or (x.marque = 'studio' and x.essai = p.essai and nullif(trim(x.email), '') is not null and lower(x.email) = lower(p.email)) $f$;

create or replace function public.projet_effacable(p_id uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare p projet; f date; j date := prive.aujourdhui();
begin
  select * into p from projet where id = p_id;
  if p.id is null or p.marque <> 'studio' then return '{"ok":false,"raison":"projet introuvable"}'; end if;
  if p.suivi ? 'efface_le' then return '{"ok":false,"raison":"déjà effacé"}'; end if;
  f := projet_fermeture(p); if f is null or j < f then return '{"ok":false,"raison":"trop tôt"}'; end if;
  if not exists (select 1 from projet_evenement e where e.projet_id = p.id and e.cle = 'effacement_prevu' and e.detail->>'ferme' = f::text and (e.le at time zone 'Europe/Paris')::date <= j - 7) then return '{"ok":false,"raison":"Ewen n''est pas prévenu depuis une semaine"}'; end if;
  return jsonb_build_object('ok', true, 'garder', (select coalesce(jsonb_agg(chemin), '[]') from hc_piece where projet_id = p.id and chemin is not null and livrable in ('bat-signe','bat-fini')));
end $f$;

-- un lien vers une pièce qui n'existe plus ne doit rester nulle part sur sa page
create or replace function public._lien_mort(l text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select l ~ '/functions/v1/projet\?i=' and not exists (select 1 from hc_piece where id::text = substring(l from '\?i=([0-9a-f-]{36})')) $f$;

create or replace function public.projet_effacer(p_id uuid, p_fichiers int) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare v jsonb := projet_effacable(p_id); s jsonb; n int;
begin
  if not (v->>'ok')::boolean then return v; end if;
  select suivi into s from projet where id = p_id for update;
  delete from hc_piece where (projet_id = p_id or creation_id in (select id from creation where projet_id = p_id)) and livrable is distinct from 'bat-signe' and livrable is distinct from 'bat-fini'; get diagnostics n = row_count;
  update creation set dossier = null, consigne = null where projet_id = p_id;
  s := s - 'apercu' - 'soir';
  if jsonb_typeof(s->'identite') = 'object' then s := jsonb_set(s, '{identite}', (s->'identite') - 'img'); end if;
  if jsonb_typeof(s->'versions') = 'array' then s := jsonb_set(s, '{versions}', (select coalesce(jsonb_agg(case when _lien_mort(q->>'lien') then q - 'lien' else q end - 'img' - 'imgs' - 'cles' - 'noms' order by o), '[]') from jsonb_array_elements(s->'versions') with ordinality a(q, o))); end if;
  if jsonb_typeof(s->'documents') = 'array' then s := jsonb_set(s, '{documents}', (select coalesce(jsonb_agg(q order by o), '[]') from jsonb_array_elements(s->'documents') with ordinality a(q, o) where not coalesce(_lien_mort(q->>'lien'), false))); end if;
  if jsonb_typeof(s->'dates') = 'array' then s := jsonb_set(s, '{dates}', (select coalesce(jsonb_agg(case when _lien_mort(q->>'photo') then q - 'photo' else q end order by o), '[]') from jsonb_array_elements(s->'dates') with ordinality a(q, o))); end if;
  if jsonb_typeof(s->'livraison'->'fichiers') = 'array' then s := jsonb_set(s, '{livraison,fichiers}', (select coalesce(jsonb_agg(q order by o), '[]') from jsonb_array_elements(s->'livraison'->'fichiers') with ordinality a(q, o) where not coalesce(_lien_mort(q->>'lien'), false))); end if;
  if _lien_mort(s->'livraison'->>'lien') then s := s #- '{livraison,lien}'; end if;
  update projet set suivi = s || jsonb_build_object('efface_le', prive.aujourdhui()) where id = p_id;
  perform projet_noter(p_id, 'efface', 'auto', 'Fichiers effacés : ' || (n + p_fichiers) || '. Devis, accords, messages et factures restent.', '{}', false);
  return jsonb_build_object('ok', true, 'fichiers', p_fichiers, 'pieces', n);
end $f$;

-- les dossiers de stockage dont le projet ou l'espace a été supprimé
create or replace function public.stockage_orphelins() returns uuid[] language sql stable security definer set search_path to 'public' as $f$
  select coalesce(array_agg(d::uuid), '{}') from (select split_part(name, '/', 1) d from storage.objects where bucket_id = 'fichiers' group by 1 having max(created_at) < now() - interval '7 days') x
  where d ~ '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' and not exists (select 1 from projet where id::text = d) and not exists (select 1 from organisation where id::text = d) and not exists (select 1 from hc_piece where chemin like d || '/%') $f$;

create or replace function public.projets_effacement() returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare p projet; j date := prive.aujourdhui(); f date; n int; prevenus int := 0; lances int := 0; vieux int; orph uuid[];
begin
  for p in select * from projet x where x.marque = 'studio' and not x.suivi ? 'efface_le' and (x.statut = 'perdu' or exists (select 1 from projet_evenement e where e.projet_id = x.id and e.cle = 'livraison')) loop
    f := projet_fermeture(p); if f is null or f - 7 > j then continue; end if;
    if not exists (select 1 from projet_evenement where projet_id = p.id and cle = 'effacement_prevu' and detail->>'ferme' = f::text) then
      select count(*) into n from hc_piece where projet_id = p.id and livrable is distinct from 'bat-signe' and livrable is distinct from 'bat-fini';
      if n = 0 then continue; end if;   -- rien de déposé ici : rien à annoncer
      perform projet_noter(p.id, 'effacement_prevu', 'auto', 'Ses fichiers s''effacent le ' || to_char(greatest(f, j + 7), 'DD/MM/YYYY') || '. Le reste ne bouge pas. Télécharge avant ce que tu veux réutiliser.', jsonb_build_object('ferme', f), true); prevenus := prevenus + 1; continue; end if;
    if (projet_effacable(p.id)->>'ok')::boolean then perform creation_appel(jsonb_build_object('action', 'effacer_projet', 'projet', p.id)); lances := lances + 1; end if;
  end loop;
  -- jamais signé, sans facture, et plus un mot depuis trois ans
  delete from projet x where not x.suivi ? 'accord' and not exists (select 1 from facture_emise e where e.projet_id = x.id) and not x.champs ? 'organisation' and not exists (select 1 from projet_evenement e where e.projet_id = x.id and e.cle in ('accord','acompte','livraison'))
    and greatest(x.cree, (select max(e.le) from projet_evenement e where e.projet_id = x.id and e.qui in ('client','toi')), (select max(m.envoye_le) from projet_mail m where m.projet_id = x.id)) < now() - interval '3 years'; get diagnostics vieux = row_count;
  orph := stockage_orphelins(); if cardinality(orph) > 0 then perform creation_appel(jsonb_build_object('action', 'vider_orphelins')); end if;
  return jsonb_build_object('prevenus', prevenus, 'lances', lances, 'demandes', vieux, 'orphelins', cardinality(orph));
end $f$;

do $g$ declare f text; begin
  foreach f in array array['projet_echeance(projet)','projet_fermeture(projet)','projet_effacable(uuid)','_lien_mort(text)','projet_effacer(uuid,int)','stockage_orphelins()','projets_effacement()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role'; end loop;
end $g$;
-- pas encore programmé : à lancer après l'accord d'Ewen
-- select cron.schedule('studio-effacement', '30 4 * * *', 'select public.projets_effacement()');
