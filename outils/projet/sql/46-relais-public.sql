-- Relais d'une collectivité, accepté sur devis au mois : une facture à la fin de chaque période (elle n'était jamais émise), au prix signé.
-- Le relais a une fin : elle se calcule le premier jour d'après le devis, plus rien n'est facturé après.
do $m$ declare s text; n text; begin
  s := pg_get_functiondef('public.fill_facturer(uuid,date)'::regprocedure);
  if position('prix signé' in s) = 0 then
    n := replace(s, $a$continue when o.formule = 'relais' and p.suivi ? 'accord';$a$, $b$continue when o.formule = 'relais' and p.suivi ? 'accord' and coalesce((p.devis->>'total')::numeric, 0) > 0;$b$);
    if n = s then raise exception 'saut'; end if; s := n;
    n := replace(s, $a$        r := facture_emettre(base || jsonb_build_object('cle', 'fill:' || o.id || ':' || x.periode, 'quoi', 'abonnement', 'periode', x.periode, 'montant', x.total_ht,$a$, $b$        -- au prix signé
        if o.formule = 'relais' and p.suivi ? 'accord' and coalesce((p.devis->>'mensuel')::numeric, 0) > 0 and (l->0->>'pu')::numeric = f.prix then
          x.total_ht := x.total_ht - f.prix + (p.devis->>'mensuel')::numeric; l := jsonb_set(l, '{0,pu}', p.devis->'mensuel'); end if;
        r := facture_emettre(base || jsonb_build_object('cle', 'fill:' || o.id || ':' || x.periode, 'quoi', 'abonnement', 'periode', x.periode, 'montant', x.total_ht,$b$);
    if n = s then raise exception 'prix'; end if; s := n;
    n := replace(replace(s, $a$'engagement', o.numero_engagement, 'code_service', o.code_service$a$, $b$'engagement', coalesce(o.numero_engagement, p.engagement), 'code_service', coalesce(o.code_service, p.code_service)$b$), $a$'siret', o.siret,$a$, $b$'siret', coalesce(o.siret, p.siret),$b$);
    if n = s then raise exception 'références'; end if; execute n;
  end if;
  s := pg_get_functiondef('prive._facturer(organisation,text)'::regprocedure);
  if position('o.fin' in s) = 0 then
    n := replace(s, $a$  if exists (select 1 from facture where organisation_id = o.id and periode = per) then return false; end if;$a$, $b$  if o.fin is not null and debut_periode_org(o.id, per) > o.fin then return false; end if;
  if exists (select 1 from facture where organisation_id = o.id and periode = per) then return false; end if;$b$);
    if n = s then raise exception 'fin'; end if; execute n;
  end if;
end $m$;
-- la durée signée, en jours ou en mois, d'après la ligne « Relais, … » du devis
create or replace function public.relais_fin(p projet, debut date) returns date language sql immutable set search_path to 'public' as $$
  select case when m[2] ~* 'mois' then (debut + make_interval(months => case when m[1] ~ '^\d+$' then m[1]::int else 1 end))::date - 1
              else debut + 7 * case when m[1] ~ '^\d+$' then m[1]::int else 1 end - 1 end
  from (select regexp_match(string_agg(x->>'l', ' '), 'Relais,?\s+(\d+|un|une)\s+(mois|semaines?)', 'i') m from jsonb_array_elements(case when jsonb_typeof(p.devis->'lignes') = 'array' then p.devis->'lignes' else '[]' end) x) q where m is not null $$;
create or replace function public.relais_commence() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare o uuid; pr projet; begin
  if new.cle <> 'prise' then return null; end if;
  select * into pr from projet p where p.id = new.projet_id and p.proc = 'relais' and p.champs ? 'organisation'; o := (pr.champs->>'organisation')::uuid;
  if o is not null then perform _activer(o); update organisation set fin = relais_fin(pr, coalesce(anniversaire, prive.aujourdhui())) where id = o and fin is null; end if; return null;
exception when others then raise warning 'relais_commence : %', sqlerrm; return null; end $function$;
-- ce que la tournée surveille : la fin de chaque relais
create or replace function public.relais_fins() returns table(projet uuid, fin date) language sql stable security definer set search_path to 'public' as $$
  select p.id, o.fin from projet p join organisation o on o.id = (p.champs->>'organisation')::uuid where p.proc = 'relais' and p.statut = 'actif' and p.champs ? 'organisation' and o.statut = 'active' and o.fin is not null $$;
revoke all on function public.relais_fins() from public, anon, authenticated; revoke all on function public.relais_fin(projet, date) from public, anon, authenticated;
grant execute on function public.relais_fins() to service_role;
