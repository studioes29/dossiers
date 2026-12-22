-- clé de l'adresse que cal.com appelle à chaque réservation (webhook), gardée dans le coffre
select vault.create_secret(encode(extensions.gen_random_bytes(18), 'hex'), 'cal_webhook', 'Clé du webhook cal.com vers la fonction projet')
where not exists (select 1 from vault.secrets where name = 'cal_webhook');
create or replace function public.projet_cle_cal(p text) returns boolean language sql stable security definer set search_path to 'public','vault' as $f$
  select exists (select 1 from vault.decrypted_secrets where name = 'cal_webhook' and decrypted_secret = p) $f$;
create or replace function public.projet_adresse_cal() returns text language sql stable security definer set search_path to 'public','vault' as $f$
  select 'https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/projet?cal=' || decrypted_secret from vault.decrypted_secrets where name = 'cal_webhook' $f$;
revoke all on function public.projet_cle_cal(text), public.projet_adresse_cal() from public, anon, authenticated;
grant execute on function public.projet_cle_cal(text) to service_role;
-- le nombre d'événements annoncé est repris dans la ligne « Déclinaisons »
create or replace function public.projet_lignes_nommees(t text) returns jsonb language sql immutable set search_path to 'public' as $f$
  select coalesce(jsonb_agg(case when x->>'l' = 'Déclinaisons' and m is not null then x || jsonb_build_object('l', 'Déclinaisons, ' || m || ' événements') else x end), '[]')
  from jsonb_array_elements(projet_lignes(t)) x, lateral (select (regexp_match(t, 'Saison, ([0-9]+) événement'))[1] m) z $f$;
revoke all on function public.projet_lignes_nommees(text) from public, anon, authenticated;
do $$ declare d text; begin
  select pg_get_functiondef('public.projet_depuis_formulaire()'::regprocedure) into d;
  execute replace(d, 'l := projet_lignes(msg);', 'l := projet_lignes_nommees(msg);');
end $$;
-- toutes les dix minutes : alertes, mails dus, paiements à confirmer, rappels à Ewen
select cron.schedule('projet-tournee', '*/10 * * * *', $c$ select public.projet_appel('{"action":"tournee"}') where exists (select 1 from public.projet where statut = 'actif') $c$);
