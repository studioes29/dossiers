-- Plus de passages réguliers « pour vérifier » (25 décembre 2026) : Hors-champ lance une tâche quand il y a quelque chose, une seule fois.
create table if not exists public.tache_lancement (cle text primary key, le timestamptz not null default now(), n int not null default 1);
alter table public.tache_lancement enable row level security;
revoke all on public.tache_lancement from anon, authenticated;
-- rend les clés qu'on a le droit de lancer maintenant : jamais lancées, ou lancées il y a plus de 24 heures sans résultat, quatre fois au plus
create or replace function public.tache_reserver(p_cles text[]) returns jsonb language sql security definer set search_path = public as $f$
  with r as (insert into tache_lancement as t (cle) select distinct unnest(p_cles) on conflict (cle) do update set le = now(), n = t.n + 1 where t.le < now() - interval '24 hours' and t.n < 4 returning cle)
  select coalesce(jsonb_agg(cle), '[]') from r;
$f$;
create or replace function public.tache_liberer(p_cles text[]) returns jsonb language sql security definer set search_path = public as $f$
  with r as (delete from tache_lancement where cle = any(p_cles) returning 1) select jsonb_build_object('ok', true, 'n', (select count(*) from r));
$f$;
revoke all on function public.tache_reserver(text[]) from public, anon, authenticated;
revoke all on function public.tache_liberer(text[]) from public, anon, authenticated;
