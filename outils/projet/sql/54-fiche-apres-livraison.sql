-- Une livraison Studio ES notée dans Hors-champ demande aussi sa page sur studioes.fr (25 décembre 2026).
-- La tâche « Pages studioes.fr » la construit en essai (non référencée), Ewen valide dans Réseaux, elle passe en ligne.
create table if not exists public.site_fiche (
  id uuid primary key references public.projet(id) on delete cascade, genre text not null check (genre in ('projet','reportage')), metier text not null, titre text not null,
  statut text not null default 'a_produire' check (statut in ('a_produire','a_valider','a_corriger','validee','en_ligne','ecartee')),
  liens jsonb not null default '[]', pages text[] not null default '{}', notes text, commentaire text,
  cree timestamptz not null default now(), maj timestamptz not null default now(), valide_le timestamptz, en_ligne_le timestamptz);
alter table public.site_fiche enable row level security;
revoke all on public.site_fiche from anon, authenticated;
create or replace function public.fiche_apres_livraison() returns trigger language plpgsql security definer set search_path = public as $f$
declare pr projet;
begin
  if new.cle <> 'livraison' then return null; end if;
  select * into pr from projet where id = new.projet_id;
  if pr.marque <> 'studio' or coalesce(pr.essai, false) or pr.proc not in ('photo','festival','site','pret','outil','saison') then return null; end if;
  insert into site_fiche (id, genre, metier, titre) values (pr.id, case when pr.proc in ('photo','festival') then 'reportage' else 'projet' end,
    case when pr.proc in ('photo','festival') then 'Photographie' when pr.proc in ('site','pret') then 'Sites' when pr.proc = 'outil' then 'Outils' else 'Culture' end,
    coalesce(nullif(pr.structure, ''), nullif(pr.objet, ''), 'Projet livré')) on conflict (id) do nothing;
  return null;
exception when others then raise warning 'fiche_apres_livraison : %', sqlerrm; return null; end $f$;
revoke all on function public.fiche_apres_livraison() from public, anon, authenticated;
drop trigger if exists fiche_apres_livraison on public.projet_evenement;
create trigger fiche_apres_livraison after insert on public.projet_evenement for each row execute function public.fiche_apres_livraison();
create or replace function public.site_fiche_agir(p_id uuid, p_action text, p_mot text default null) returns jsonb language sql security definer set search_path = public as $f$
  update site_fiche set maj = now(), statut = case p_action when 'valider' then 'validee' when 'corriger' then 'a_corriger' when 'ecarter' then 'ecartee' end,
    commentaire = case when p_action = 'corriger' then p_mot else commentaire end, valide_le = case when p_action = 'valider' then now() else valide_le end
  where id = p_id and (p_action = 'valider' and statut = 'a_valider' and jsonb_array_length(liens) > 0 or p_action = 'corriger' and statut = 'a_valider' and coalesce(p_mot, '') <> '' or p_action = 'ecarter' and statut in ('a_produire','a_valider','a_corriger'))
  returning jsonb_build_object('ok', true, 'id', id);
$f$;
revoke all on function public.site_fiche_agir(uuid, text, text) from public, anon, authenticated;
create or replace function public.reseaux_tableau() returns jsonb language sql stable security definer set search_path = public as $f$
  select jsonb_build_object(
    'posts', coalesce((select jsonb_agg(to_jsonb(p) - 'buffer' || jsonb_build_object('programme', (select coalesce(bool_and(v ? 'id'), false) from jsonb_each(p.buffer) x(k,v))) order by p.date, p.heure) from public.reseaux_post p where p.date >= (now() - interval '120 days')::date), '[]'::jsonb),
    'fiches', coalesce((select jsonb_agg(to_jsonb(f) order by f.cree desc) from public.site_fiche f where f.maj > now() - interval '120 days'), '[]'::jsonb),
    'stats', coalesce((select jsonb_agg(to_jsonb(s)) from public.reseaux_stat s), '[]'::jsonb),
    'canaux', coalesce((select jsonb_agg(to_jsonb(c)) from public.reseaux_canal c), '[]'::jsonb),
    'maj', now());
$f$;
