-- Les créations réussies gardées comme modèles : images, idée, site et sources, hors de toute fiche client.
create table if not exists public.modele (id text primary key, titre text not null, genre text not null check (genre in ('site','outil','affiche','saison')), metier text not null, idee text, lien text, site_id text, sources jsonb not null default '[]', cree timestamptz not null default now(), ordre int not null default 0);
alter table public.modele enable row level security;
revoke all on public.modele from anon, authenticated;
alter table public.hc_piece add column if not exists modele_id text references public.modele(id) on delete cascade;
create index if not exists hc_piece_modele on public.hc_piece (modele_id) where modele_id is not null;
/* les images d'une création passent au modèle ; elles quittent la fiche, sauf quand on garde aussi la fiche */
create or replace function public.modele_garder(p_id text, p jsonb, p_creations uuid[], p_detacher boolean, p_images uuid default null) returns jsonb language plpgsql security definer set search_path = public as $f$
declare n int;
begin
  insert into modele (id, titre, genre, metier, idee, lien, site_id, sources, ordre) values (p_id, p->>'titre', p->>'genre', p->>'metier', (select idee from creation where id = coalesce(p_images, p_creations[1])), (select lien from creation where id = p_creations[1]), p->>'site',
    (select coalesce(jsonb_agg(jsonb_build_object('titre', titre, 'dossier', dossier, 'cle', cle) order by maj desc), '[]') from creation where id = any(p_creations) and dossier is not null), coalesce((p->>'ordre')::int, 0))
  on conflict (id) do update set titre = excluded.titre, metier = excluded.metier, idee = excluded.idee, lien = excluded.lien, site_id = excluded.site_id, sources = excluded.sources, ordre = excluded.ordre;
  update hc_piece h set modele_id = p_id, projet_id = case when p_detacher then null else projet_id end, demande_id = case when p_detacher then null else demande_id end, creation_id = case when p_detacher then null else creation_id end
   where h.creation_id = coalesce(p_images, p_creations[1]) and h.genre in ('version','apercu') and h.mime like 'image/%' and h.tour = (select tour from creation c where c.id = h.creation_id);
  get diagnostics n = row_count;
  update site_pret set garde = true, cible = null where id = p->>'site';
  return jsonb_build_object('images', n, 'sources', (select jsonb_array_length(sources) from modele where id = p_id));
end $f$;
create or replace function public.modeles_lire() returns jsonb language sql stable security definer set search_path = public as $f$
  select coalesce(jsonb_agg((to_jsonb(m) - 'sources') || jsonb_build_object('sources', jsonb_array_length(m.sources), 'apercus', (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'nom', h.nom) order by h.ordre), '[]') from hc_piece h where h.modele_id = m.id)) order by m.ordre, m.titre), '[]') from modele m $f$;
revoke all on function public.modele_garder(text, jsonb, uuid[], boolean, uuid), public.modeles_lire() from public, anon, authenticated;
/* la tâche des créations les voit, pour partir d'une base éprouvée quand le métier est proche */
do $d$ declare s text := pg_get_functiondef('public.creation_prendre(uuid)'::regprocedure); begin
  if s not like '%''modeles''%' then execute replace(s, $a$    'commande', (select projet_commande(p)$a$, $a$    'modeles', (select jsonb_agg(jsonb_build_object('titre', m.titre, 'genre', m.genre, 'metier', m.metier, 'idee', m.idee, 'sources', m.sources)) from modele m),
    'commande', (select projet_commande(p)$a$); end if; end $d$;
