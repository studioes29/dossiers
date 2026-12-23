-- facture faite à la main dans Hors-champ : numérotée comme les autres, PDF fabriqué à la tournée qui suit
create or replace function public.facture_manuelle(d jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare r jsonb; begin
  r := facture_emettre(d || jsonb_build_object('essai', coalesce((d->>'essai')::boolean, false)));
  if r ? 'num' then perform projet_appel('{"action":"tournee"}'); end if; return r; end $f$;
revoke all on function public.facture_manuelle(jsonb) from public, anon, authenticated; grant execute on function public.facture_manuelle(jsonb) to service_role;
