-- À APPLIQUER (accord d'Ewen attendu) : la vie d'un abonnement dans l'Espace Fill coche les étapes de sa fiche.
-- Ces étapes ont déjà leur mail à Ewen : aucune seconde alerte.
create or replace function public.projet_vie_fill() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare p uuid; k text; t text; em text;
begin
  select id into p from projet where champs->>'organisation' = new.organisation_id::text limit 1;
  if p is null then
    select lower(email) into em from profil where organisation_id = new.organisation_id order by (role = 'referent') desc, creee limit 1;
    select id into p from projet where marque = 'fill' and statut = 'actif' and lower(email) = em order by cree desc limit 1;
    if p is null then return new; end if;
    update projet set champs = champs || jsonb_build_object('organisation', new.organisation_id) where id = p;
  end if;
  if tg_table_name = 'acces_compte' then
    if new.statut in ('donne','verifie') and (tg_op = 'INSERT' or old.statut is distinct from new.statut) then k := 'cadrage'; t := 'Accès ' || case new.statut when 'donne' then 'donné' else 'vérifié' end || ' : ' || new.canal || '.'; end if;
  elsif tg_table_name = 'mensualite' then
    if new.regle_le is not null and (tg_op = 'INSERT' or old.regle_le is null) then k := 'regle'; t := 'Mois réglé : ' || new.montant || ' €.'; end if;
  elsif tg_op = 'INSERT' then k := 'premiere'; t := 'Demande déposée : ' || new.titre || '.';
  elsif new.statut is distinct from old.statut then
    k := case new.statut when 'a_valider' then 'version' when 'validee' then 'version_ok' when 'correction' then 'corrections' when 'livree' then 'livraison' end;
    t := case new.statut when 'a_valider' then 'Version à relire : ' when 'validee' then 'Validé : ' when 'correction' then 'Corrections demandées : ' else 'Livré : ' end || new.titre || '.';
  end if;
  if k is not null then perform projet_noter(p, k, case when k in ('version','livraison') then 'toi' else 'client' end, t, '{}', false); end if;
  return new;
exception when others then raise warning 'projet_vie_fill : %', sqlerrm; return new;
end $f$;
create trigger projet_vie_fill after insert or update of statut on public.demande for each row execute function public.projet_vie_fill();
create trigger projet_vie_fill after insert or update of statut on public.acces_compte for each row execute function public.projet_vie_fill();
create trigger projet_vie_fill after insert or update of regle_le on public.mensualite for each row execute function public.projet_vie_fill();
revoke all on function public.projet_vie_fill() from public, anon, authenticated;
