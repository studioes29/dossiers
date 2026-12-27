-- Relais : la visio devient facultative. Un brief rempli sur la page fixe le premier jour ; la page propose les prochains jours ouvrés.
create or replace function public.relais_tot(p projet) returns date language sql stable set search_path to 'public' as $$ select greatest(ajouter_ouvres(prive.aujourdhui(), 1), nullif(p.suivi->>'debut_signe','')::date) $$;
create or replace function public.relais_jour_possible(p_projet uuid, p_jour date) returns boolean language sql stable security definer set search_path to 'public' as $$
  select p_jour is not null and p_jour >= relais_tot(p) and p_jour <= relais_tot(p) + 120 and (est_ouvre(p_jour) or p_jour = nullif(p.suivi->>'debut_signe','')::date) from projet p where p.id = p_projet and p.proc = 'relais' $$;
do $m$ declare s text := pg_get_functiondef('public.relais_vue(uuid)'::regprocedure); n text; begin
  if position('''tot''' in s) = 0 then
    n := replace(s, $a$'pieces', pc, 'acces', ac,$a$, $b$'pieces', pc, 'acces', ac, 'tot', relais_tot(p), 'jours', (select jsonb_agg(x order by x) from (select x from (select relais_tot(p) x union select ajouter_ouvres(relais_tot(p), g) from generate_series(1, 4) g) q) y),$b$);
    if n = s then raise exception 'relais_vue : motif'; end if; execute n; end if; end $m$;
do $m$ declare s text := pg_get_functiondef('public.relais_depuis_commande()'::regprocedure); n text; begin
  n := replace(s, $a$Il choisit maintenant l''heure de la visio, sur sa page.$a$, $b$Il remplit maintenant son brief sur sa page, ou choisit une visio.$b$);
  if n <> s then execute n; elsif position('remplit maintenant son brief' in s) = 0 then raise exception 'relais_depuis_commande : motif'; end if; end $m$;
-- les logos, la charte et les fichiers déposés avec le brief suivent chaque création de son relais
create or replace function public.creation_jointes(p_id uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'nom', h.nom, 'livrable', h.livrable, 'mime', h.mime, 'taille', length(h.octets)) order by h.ordre, h.cree), '[]') from hc_piece h
  where h.genre = 'jointe' and (h.creation_id = p_id or h.projet_id = (select projet_id from creation where id = p_id)
    or h.projet_id in (select p.id from creation c join demande d on d.id = c.demande_id join projet p on p.champs->>'organisation' = d.organisation_id::text and p.proc = 'relais' where c.id = p_id)) $$;
insert into projet_modele (cle, valide) values ('relais_pret', false) on conflict do nothing;
do $r$ declare q record; begin for q in select oid::regprocedure s from pg_proc where pronamespace = 'public'::regnamespace and proname in ('relais_tot','relais_jour_possible','creation_jointes') loop
  execute format('revoke all on function %s from public, anon, authenticated', q.s); execute format('grant execute on function %s to service_role', q.s); end loop; end $r$;

-- ouvrir un compte n'est plus noté comme le brief d'un relais
do $m$ declare s text := pg_get_functiondef('public.projet_vie_fill()'::regprocedure); n text; begin
  if position('acces_ouvert' in s) = 0 then
    n := replace(s, $a$  if k is not null then perform projet_noter$a$, $b$  if k = 'cadrage' and exists (select 1 from projet where id = p and proc = 'relais') then k := 'acces_ouvert'; end if;
  if k is not null then perform projet_noter$b$);
    if n = s then raise exception 'projet_vie_fill : motif'; end if; execute n; end if; end $m$;
