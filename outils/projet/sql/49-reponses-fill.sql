-- Un abonné répond par mail à un message de l'Espace Fill : sa réponse rejoint le fil de la demande.
-- p_demande vient de l'étiquette signée du mail ; sans elle, on cherche par l'adresse (sans « +étiquette ») et le titre dans l'objet.
create or replace function public.demande_de_mail(p_email text, p_sujet text) returns uuid language sql stable security definer set search_path to 'public' as $f$
  select d.id from profil q join demande d on d.organisation_id = q.organisation_id
   where q.actif and q.role in ('referent','contributeur') and regexp_replace(lower(q.email), '\+[^@]*@', '@') = regexp_replace(lower(p_email), '\+[^@]*@', '@')
     and length(d.titre) > 3 and position(lower(d.titre) in lower(p_sujet)) > 0
   order by d.creee desc limit 1 $f$;

create or replace function public.demande_reponse_mail(p_demande uuid, p_email text, p_nom text, p_texte text, p_pieces jsonb default '[]') returns text language plpgsql security definer set search_path to 'public' as $f$
declare d demande; q profil; t text := left(trim(p_texte), 6000); n int;
begin
  select * into d from demande where id = p_demande; if d.id is null then return 'inconnu'; end if;
  select * into q from profil where organisation_id = d.organisation_id and actif and role in ('referent','contributeur') order by regexp_replace(lower(email), '\+[^@]*@', '@') = regexp_replace(lower(p_email), '\+[^@]*@', '@') desc, role = 'referent' desc limit 1;
  if q.id is null then return 'inconnu'; end if;
  -- quelqu'un d'autre répond (mail transféré) : on dit qui
  if regexp_replace(lower(q.email), '\+[^@]*@', '@') <> regexp_replace(lower(p_email), '\+[^@]*@', '@') then t := coalesce(nullif(trim(p_nom), '') || ' (' || p_email || ')', p_email) || ' : ' || t; end if;
  insert into piece_jointe (demande_id, organisation_id, nom, chemin) select d.id, d.organisation_id, left(x->>'nom', 200), x->>'chemin' from jsonb_array_elements(coalesce(p_pieces, '[]')) x where x->>'chemin' like d.organisation_id::text || '/%';
  get diagnostics n = row_count;
  if t = '' then if n = 0 then return 'vide'; end if; t := case when n > 1 then n || ' fichiers joints par mail.' else 'Un fichier joint par mail.' end; end if;
  insert into message (demande_id, organisation_id, auteur_id, texte) values (d.id, d.organisation_id, q.id, t);
  update demande set maj = now() where id = d.id;
  return 'demande';
end $f$;

-- les adresses des abonnés, à relever avec celles des projets
create or replace function public.abonnes_adresses() returns setof text language sql stable security definer set search_path to 'public' as $f$
  select distinct regexp_replace(lower(q.email), '\+[^@]*@', '@') from profil q join organisation o on o.id = q.organisation_id where q.actif and o.statut <> 'resiliee' and q.email is not null $f$;
do $g$ declare f text; begin foreach f in array array['demande_de_mail(text,text)','demande_reponse_mail(uuid,text,text,text,jsonb)','abonnes_adresses()'] loop
  execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role'; end loop; end $g$;
