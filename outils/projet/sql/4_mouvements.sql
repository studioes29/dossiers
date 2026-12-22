-- Ce qui a bougé depuis la dernière visite d'Ewen dans Hors-champ (toutes étapes, tous supports).
create table if not exists public.hc_visite (id text primary key default 'ewen', le timestamptz not null default now());
alter table public.hc_visite enable row level security;
revoke all on public.hc_visite from anon, authenticated;
insert into public.hc_visite (id, le) values ('ewen', now() - interval '1 day') on conflict do nothing;

create or replace function public.mouvements(p_depuis timestamptz default null) returns jsonb language sql stable security definer set search_path to 'public' as $f$
  with d as (select coalesce(p_depuis, (select le from hc_visite where id = 'ewen'), now() - interval '7 days') as x),
  m as (
    select e.le, 'suivi' g, coalesce(nullif(p.structure,''), p.contact, p.email) nom, e.texte, p.id::text projet, null::text fiche, p.marque, e.qui, e.cle, p.essai
      from projet_evenement e join projet p on p.id = e.projet_id, d where e.le > d.x and e.qui <> 'toi'
    union all select s.dossier_vu, 'vu', s.nom, 'A ouvert le dossier que tu lui as envoyé.', null, s.fiche, s.marque, 'client', 'dossier_vu', false from sequence s, d where s.dossier_vu > d.x and s.fiche not like 'test%'
    union all select s.maj, 'reponse', s.nom, case s.statut when 'repondu' then 'A répondu à ton message.' else 'Ne veut plus recevoir de messages.' end, null, s.fiche, s.marque, 'client', s.statut, false
      from sequence s, d where s.statut in ('repondu','desinscrit','stop') and s.maj > d.x and s.fiche not like 'test%'
    union all select i.vu_le, 'incident', i.email, case i.genre when 'rebond' then 'Adresse en erreur' when 'quarantaine' then 'Mail retenu par leur antispam' when 'adresse_changee' then 'Adresse changée' else 'Incident d''envoi' end || coalesce(' : ' || i.detail, '') || '.', null, null, null, 'auto', i.genre, false from prospection_incident i, d where i.vu_le > d.x and i.regle_le is null
    union all select x.vu_le, 'vu', x.nom, 'A ouvert le site que tu lui as préparé.', null, x.fiche_hc, 'studio', 'client', 'site_vu', false from site_pret x, d where x.vu_le > d.x
    union all select r.cree, 'ressource', r.email, 'A débloqué la ressource « ' || replace(r.ressource, '-', ' ') || ' » de Fill.', null, null, 'fill', 'client', 'ressource', false from ressource_acces r, d where r.cree > d.x
    union all select a.paye_le, 'paiement', coalesce(nullif(a.structure,''), a.nom), 'A réglé ' || replace(trim(to_char(case when a.montant > 0 then a.montant else a.mensuel end, 'FM999990D00')), '.', ',') || ' € (devis ' || a.devis || ').', null, null, 'studio', 'client', 'acompte', false
      from acompte a, d where a.paye_le > d.x and coalesce(a.dossier,'') <> 'projet' and coalesce(a.structure,'') not ilike 'test%'
    union all select f.recu_le, 'demande', coalesce(f.champs->>'Nom', f.champs->>'nom', f.sujet), 'Demande la résiliation de son suivi.', null, null, 'studio', 'client', 'resiliation', false from formulaire_message f, d where f.recu_le > d.x and f.dest = 'studio' and f.sujet ~* 'r[ée]siliation' and f.sujet !~* '^\[?test'
    union all select p.publie_le, 'reseaux', case p.marque when 'fill' then 'Réseaux de Fill' else 'Réseaux de Studio ES' end, 'Publié : ' || p.titre || '.', null, null, p.marque, 'auto', 'post', false from reseaux_post p, d where p.publie_le > d.x and p.publie_le <= now() and p.statut = 'publie'
    union all select a.publie_le, 'reseaux', 'Ressources de Fill', 'Article en ligne : ' || a.titre || '.', null, null, 'fill', 'auto', 'article', false from ressources_article a, d where a.publie_le > d.x and a.publie_le <= now() and a.statut = 'publie'
    union all select max(q.envoye_le), 'envois', 'Prospection', count(*) || case when count(*) > 1 then ' messages partis' else ' message parti' end || case when count(*) filter (where q.rang > 1) > 0 then ', dont ' || count(*) filter (where q.rang > 1) || ' relance' || case when count(*) filter (where q.rang > 1) > 1 then 's' else '' end else '' end || '.', null, null, null, 'auto', 'envois', false
      from sequence_message q join sequence s on s.id = q.sequence_id, d where q.envoye_le > d.x and s.type = 'prospection' and s.fiche not like 'test%' having count(*) > 0
  )
  select jsonb_build_object('depuis', (select x from d), 'lu', now(), 'liste', coalesce((select jsonb_agg(to_jsonb(m) order by m.le desc) from m), '[]'));
$f$;
create or replace function public.mouvements_vus(p_jusqu timestamptz default now()) returns void language sql security definer set search_path to 'public' as $f$
  insert into hc_visite (id, le) values ('ewen', p_jusqu) on conflict (id) do update set le = greatest(hc_visite.le, excluded.le) $f$;
revoke all on function public.mouvements(timestamptz), public.mouvements_vus(timestamptz) from public, anon, authenticated;
grant execute on function public.mouvements(timestamptz), public.mouvements_vus(timestamptz) to service_role;
