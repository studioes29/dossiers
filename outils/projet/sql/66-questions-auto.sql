-- Les questions touchées dans la messagerie (Studio ES et Fill), avec la réponse automatique donnée.
-- Gardées pour deux raisons : le client les retrouve dans son fil, et Hors-champ compte ce que les clients cherchent. Aucune alerte, aucun mail.
create table if not exists public.question_auto (
  id bigint generated always as identity primary key,
  projet_id uuid references public.projet(id) on delete cascade,
  organisation_id uuid references public.organisation(id) on delete cascade,
  auteur_id uuid,
  offre text not null default '' check (length(offre) <= 40),
  etape text not null default '' check (length(etape) <= 40),
  cle text not null check (cle ~ '^[a-z_]{2,40}$'),
  question text not null check (length(question) between 2 and 200),
  reponse text not null check (length(reponse) between 2 and 700),
  le timestamptz not null default now(),
  check ((projet_id is null) <> (organisation_id is null))
);
create index if not exists question_auto_projet on public.question_auto (projet_id, id);
create index if not exists question_auto_org on public.question_auto (organisation_id, id);
alter table public.question_auto enable row level security;
revoke all on public.question_auto from public, anon, authenticated;
grant select on public.question_auto to authenticated;
grant insert (organisation_id, auteur_id, offre, etape, cle, question, reponse) on public.question_auto to authenticated;
grant all on public.question_auto to service_role;
drop policy if exists lecture on public.question_auto; drop policy if exists ecriture on public.question_auto;
create policy lecture on public.question_auto for select to authenticated using (est_equipe() or organisation_id = mon_organisation());
create policy ecriture on public.question_auto for insert to authenticated with check (auteur_id = (select auth.uid()) and organisation_id = mon_organisation() and mon_role() = any (array['referent','contributeur']));

-- l'espace effacé emporte aussi ses questions
do $g$ declare f text := pg_get_functiondef('public.espace_effacer(uuid,int)'::regprocedure); a text := 'delete from question where organisation_id = p_org;';
begin if f not like '%question_auto%' then if position(a in f) = 0 then raise exception 'espace_effacer : repère introuvable'; end if;
  execute replace(f, a, a || E'\n  delete from question_auto where organisation_id = p_org;'); end if; end $g$;

-- ce que Hors-champ affiche ; les projets et espaces d'essai ne comptent pas
create or replace function public.questions_stats(p_jours int) returns jsonb language sql stable security definer set search_path to 'public' as $f$
  with q as (select a.*, coalesce(p.marque, 'fill') marque, coalesce(p.structure, o.nom, '') structure, coalesce(a.projet_id, a.organisation_id) qui
      from question_auto a left join projet p on p.id = a.projet_id left join organisation o on o.id = a.organisation_id
     where a.le > now() - make_interval(days => p_jours) and not coalesce(p.essai, o.essai, false)),
  m as (select e.projet_id qui from projet_evenement e join projet p on p.id = e.projet_id where e.cle = 'question' and p.marque = 'studio' and not p.essai and e.le > now() - make_interval(days => p_jours)
    union all select x.organisation_id from question x join organisation o on o.id = x.organisation_id join profil f on f.id = x.auteur_id where f.role not in ('admin','producteur') and not coalesce(o.essai, false) and x.creee > now() - make_interval(days => p_jours))
  select jsonb_build_object('n', (select count(*) from q), 'clients', (select count(distinct qui) from q), 'ecrits', (select count(*) from m),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('m', marque, 't', t, 'n', n) order by n desc, t), '[]') from (select marque, (array_agg(question order by id desc))[1] t, count(*) n from q group by marque, cle) x),
    'etapes', (select coalesce(jsonb_agg(jsonb_build_object('m', marque, 'e', etape, 'n', n) order by n desc, etape), '[]') from (select marque, etape, count(*) n from q group by marque, etape) x),
    'derniers', (select coalesce(jsonb_agg(jsonb_build_object('m', marque, 's', structure, 't', question, 'le', le) order by id desc), '[]') from (select * from q order by id desc limit 12) x)) $f$;
revoke all on function public.questions_stats(int) from public, anon, authenticated; grant execute on function public.questions_stats(int) to service_role;
