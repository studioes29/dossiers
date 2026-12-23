-- Le client peut publier lui-même : ouvrir ses comptes n'est plus une condition, seulement un choix.
alter table acces_compte drop constraint acces_compte_statut_check;
alter table acces_compte add constraint acces_compte_statut_check check (statut = any (array['a_donner','donne','verifie','sans_objet','client']));

create or replace function public.declarer_acces(p_canal text, p_statut text, p_note text default null)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare org uuid := mon_organisation();
begin
  if org is null or mon_role() is distinct from 'referent' then raise exception 'Seul le référent gère les accès aux comptes'; end if;
  if p_statut not in ('a_donner','donne','sans_objet','client') then raise exception 'Statut inconnu'; end if;
  if p_canal = 'tous' then -- « on publie nous-mêmes » : tout ce qui n'est pas déjà réglé
    if p_statut <> 'client' then raise exception 'Statut inconnu'; end if;
    insert into acces_compte (organisation_id, canal, statut, par, maj)
    select org, c, 'client', auth.uid(), now() from unnest(array['facebook','instagram','linkedin','site','newsletter','google']) c
    on conflict (organisation_id, canal) do update set statut = 'client', note = null, par = excluded.par, maj = now() where acces_compte.statut = 'a_donner';
  else
    insert into acces_compte (organisation_id, canal, statut, note, par, maj)
    values (org, p_canal, p_statut, nullif(left(coalesce(p_note, ''), 300), ''), auth.uid(), now())
    on conflict (organisation_id, canal) do update set statut = excluded.statut, note = excluded.note, par = excluded.par, maj = now();
  end if;
  perform journaliser(org, 'acces', null, jsonb_build_object('canal', p_canal, 'statut', p_statut));
end $function$;

-- la fiche d'une demande dit à Hors-champ sur quels comptes Fill peut publier
do $m$ declare t text; begin
  t := pg_get_functiondef('public.fill_demande(uuid)'::regprocedure);
  if position('''acces''' in t) = 0 then
    t := replace(t, '''attend'', _fill_attend(p_id),', '''attend'', _fill_attend(p_id), ''acces'', (select coalesce(jsonb_object_agg(a.canal, a.statut), ''{}'') from acces_compte a, d where a.organisation_id = d.organisation_id),');
    if position('''acces''' in t) = 0 then raise exception 'fill_demande : motif introuvable'; end if;
    execute t;
  end if;
end $m$;
