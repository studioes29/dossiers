-- Une demande confirmée avant le premier règlement est gardée, puis lancée seule dès que les unités arrivent.
create or replace function public.place_libre(org uuid, sauf uuid default null) returns integer language sql stable security definer set search_path to 'public' as $$
  select coalesce((select f.unites from organisation o join formule f on f.offre_id = offre_active() and f.id = o.formule where o.id = org and o.statut = 'a_activer'), disponible(org, periode_org(org)))
    - coalesce((select sum(unites) from demande where organisation_id = org and statut in ('deposee','accord_requis') and id <> coalesce(sauf, '00000000-0000-0000-0000-000000000000'::uuid)), 0)::int $$;

do $m$ declare t text; begin
  -- Hors-champ ne la présente pas comme « à confirmer » tant que le règlement est attendu, ni dans l'heure qui suit
  select pg_get_functiondef('public._fill_attend(uuid)'::regprocedure) into t;
  if position('a_activer' in t) = 0 then
    t := replace(t, $x$when d.statut = 'deposee' and (exists$x$, $x$when d.statut = 'deposee' and exists (select 1 from organisation o where o.id = d.organisation_id and o.statut = 'a_activer') then null
    when d.statut = 'deposee' and (exists$x$);
    t := replace(t, $x$d.creee < now() - interval '40 minutes'$x$, $x$greatest(d.creee, (select min(r.date) from registre r where r.organisation_id = d.organisation_id)) < now() - interval '40 minutes'$x$);
    if position('a_activer' in t) = 0 or position('min(r.date)' in t) = 0 then raise exception '_fill_attend a changé'; end if; execute t; end if;
  -- le pilote passe tout de suite après l'activation
  select pg_get_functiondef('public._activer(uuid)'::regprocedure) into t;
  if position('functions/v1/pilote' in t) = 0 then
    t := replace(t, 'end $function$', $x$  if exists (select 1 from demande where organisation_id = o.id and statut = 'deposee') then
    delete from demande_arbitrage where demande_id in (select id from demande where organisation_id = o.id and statut = 'deposee');
    perform net.http_post(url := 'https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/pilote', headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'jeton_pilote'), 'Content-Type', 'application/json'), body := '{}'::jsonb, timeout_milliseconds := 60000);
  end if;
end $function$$x$);
    if position('functions/v1/pilote' in t) = 0 then raise exception '_activer a changé'; end if; execute t; end if;
  -- il a ouvert son espace : plus de relance sur la proposition
  select pg_get_functiondef('public.projet_depuis_fill()'::regprocedure) into t;
  if position('relance%' in t) = 0 then
    t := replace(t, $x$  if tg_op = 'INSERT' then perform$x$, $x$  if tg_op = 'INSERT' then update projet_mail set statut = 'annule' where projet_id = p and statut = 'prevu' and cle like 'relance%'; perform$x$);
    if position('relance%' in t) = 0 then raise exception 'projet_depuis_fill a changé'; end if; execute t; end if;
end $m$;
update public.projet_mail m set statut = 'annule' where statut = 'prevu' and cle like 'relance%' and exists (select 1 from public.projet_evenement e where e.projet_id = m.projet_id and e.cle = 'inscription');
