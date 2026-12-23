-- Photos Unsplash pour la création en cours : demandées par la tâche, rangées par la fonction serveur « creation », effacées au dépôt.
alter table public.hc_piece drop constraint if exists hc_piece_genre_check;
alter table public.hc_piece add constraint hc_piece_genre_check check (genre in ('apercu','version','soir','jointe','photo'));
create or replace function public.creation_photo(p_id uuid, p_url text, p_nom text) returns text language plpgsql security definer set search_path to 'public' as $$
begin
  if p_url !~ '^https://images\.unsplash\.com/' then return 'refus : seules les photos de images.unsplash.com sont acceptées'; end if;
  if not exists (select 1 from creation where id = p_id and statut = 'en_cours') then return 'refus : la création n''est pas en cours'; end if;
  perform creation_appel(jsonb_build_object('action','photo','id',p_id,'url',p_url,'nom',p_nom)); return 'ok, lire creation_photos dans quinze secondes';
end $$;
create or replace function public.creation_photos(p_id uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nom', nom, 'mime', mime, 'taille', length(octets)) order by ordre), '[]') from hc_piece where creation_id = p_id and genre = 'photo' $$;
revoke all on function public.creation_photo(uuid,text,text), public.creation_photos(uuid) from public, anon, authenticated;
grant execute on function public.creation_photo(uuid,text,text), public.creation_photos(uuid) to service_role;
