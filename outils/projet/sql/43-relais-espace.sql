-- Relais : le client qui a signé ouvre son espace, prépare ses demandes, et tout démarre le premier jour (« Prise de relais » notée dans Hors-champ).
create or replace function public._relais_signe(p_jeton text) returns projet language sql stable security definer set search_path to 'public' as $$
  select p.* from projet p where length(coalesce(p_jeton,'')) >= 16 and p.jeton = p_jeton and p.marque = 'fill' and p.proc = 'relais' and p.statut = 'actif' and p.suivi ? 'accord' limit 1 $$;
revoke all on function public._relais_signe(text) from public, anon, authenticated;

create or replace function public.projet_prerempli(p_jeton text) returns jsonb language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object('structure', structure, 'type', case when type_client = 'public' then 'collectivite' else 'entreprise' end, 'siret', siret, 'adresse', adresse, 'nom', contact, 'fonction', fonction, 'email', email, 'tel', tel,
    'formule', case when p.proc = 'relais' and p.suivi ? 'accord' then 'relais' else (select f.id from formule f where f.offre_id = offre_active() and f.id <> 'relais' and (coalesce(p.devis->>'mensuel','0')::numeric = f.prix or lower(p.objet) = f.id) limit 1) end)
  from projet p where length(p_jeton) >= 16 and jeton = p_jeton and marque = 'fill' and statut = 'actif' $function$;

do $m$ declare t text := pg_get_functiondef('public.creer_compte(text,text,text,text,text,text,integer,text,text,text)'::regprocedure); begin
  if position('_relais_signe' in t) = 0 then
    t := replace(t, 'and id = p_formule and id <> ''relais'') then raise', 'and id = p_formule and (id <> ''relais'' or (_relais_signe(p_jeton)).id is not null)) then raise');
    t := replace(t, '  perform journaliser(org, ''inscription''', E'  -- un relais accepté sur devis : à la semaine ou au mois, références de la commande reprises ; il démarre le premier jour\n  if p_formule = ''relais'' then update organisation o set relais_semaine = exists (select 1 from jsonb_array_elements((_relais_signe(p_jeton)).devis->''lignes'') x where x->>''l'' ~* ''semaine''), numero_engagement = coalesce(o.numero_engagement, (_relais_signe(p_jeton)).engagement), code_service = coalesce(o.code_service, (_relais_signe(p_jeton)).code_service) where o.id = org;\n    if exists (select 1 from projet_evenement e where e.projet_id = (_relais_signe(p_jeton)).id and e.cle = ''prise'') then perform _activer(org); end if; end if;\n  perform journaliser(org, ''inscription''');
    if position('_relais_signe' in t) = 0 or position('relais_semaine = exists' in t) = 0 then raise exception 'creer_compte : motif'; end if; execute t; end if; end $m$;

create or replace function public.relais_commence() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare o uuid; begin
  if new.cle <> 'prise' then return null; end if;
  select (p.champs->>'organisation')::uuid into o from projet p where p.id = new.projet_id and p.proc = 'relais' and p.champs ? 'organisation'; if o is not null then perform _activer(o); end if; return null;
exception when others then raise warning 'relais_commence : %', sqlerrm; return null; end $$;
drop trigger if exists relais_commence on public.projet_evenement;
create trigger relais_commence after insert on public.projet_evenement for each row execute function public.relais_commence();

-- un relais a déjà son accord (le devis signé) : l'activation ne le note pas une seconde fois
do $m$ declare t text := pg_get_functiondef('public.projet_depuis_fill()'::regprocedure); begin
  if position('suivi ? ''accord''' in t) = 0 then
    t := replace(t, 'and old.statut is distinct from ''active'' then perform', 'and old.statut is distinct from ''active'' and not exists (select 1 from projet where id = p and suivi ? ''accord'') then perform');
    if position('suivi ? ''accord''' in t) = 0 then raise exception 'projet_depuis_fill : motif'; end if; execute t; end if; end $m$;

-- à la semaine, la place avant le départ est celle d'une semaine
create or replace function public.place_libre(org uuid, sauf uuid default null) returns integer language sql stable security definer set search_path to 'public' as $$
  select coalesce((select case when o.relais_semaine then f.unites_semaine else f.unites end from organisation o join formule f on f.offre_id = offre_active() and f.id = o.formule where o.id = org and o.statut = 'a_activer'), disponible(org, periode_org(org)))
    - coalesce((select sum(unites) from demande where organisation_id = org and statut in ('deposee','accord_requis') and id <> coalesce(sauf, '00000000-0000-0000-0000-000000000000'::uuid)), 0)::int $$;
