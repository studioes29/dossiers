-- Un abonné qui s'arrête : sa facture déjà émise pour la période suivante est annulée par un avoir, toute seule, une fois la fin passée
-- (avant, il peut encore changer d'avis et la même facture redevient bonne).
create or replace function public.fill_avoirs_apres_fin() returns int language plpgsql security definer set search_path = public as $f$
declare e record; n int := 0; r jsonb;
begin
  for e in select f.id, f.num, f.projet_id, f.montant, o.fin from facture_emise f join organisation o on o.id = f.organisation_id
    where o.fin is not null and o.fin < prive.aujourdhui() and f.quoi = 'abonnement' and f.payee_le is null and f.cle like 'fill:' || o.id || ':____-__' and debut_periode_org(o.id, f.periode) > o.fin
      and not exists (select 1 from facture_emise a where a.avoir_de = f.id) loop
    r := facture_avoir(e.id, 'Abonnement arrêté le ' || to_char(e.fin, 'DD/MM/YYYY') || '.');
    if coalesce((r->>'ok')::boolean, false) then n := n + 1; if e.projet_id is not null then perform projet_noter(e.projet_id, 'avoir', 'auto', 'La facture ' || e.num || ' est annulée par un avoir : l''abonnement est arrêté.', '{}', false); end if; end if;
  end loop; return n;
end $f$;
revoke all on function public.fill_avoirs_apres_fin() from public, anon, authenticated;
do $d$ declare s text := pg_get_functiondef('public._abonnement_finir(uuid,date,text,text)'::regprocedure); begin
  execute replace(s, $a$ n''a plus lieu d''être : fais un avoir depuis « Mes factures ».$a$, $a$ n''a plus lieu d''être : elle s''annule seule à cette date.$a$); end $d$;
select cron.schedule('fill-avoirs', '25 23 * * *', 'select public.fill_avoirs_apres_fin()');
