-- 27 déc. 2026, décision d'Ewen : rien de ce qu'on produit ne s'efface. Seule la page de gestion d'un projet se ferme.
-- Studio ES : aucune suppression, aucun passage de nuit. La page se ferme d'elle-même à sa date (fonction « projet », fermeture()).
drop function if exists public.projets_effacement();
drop function if exists public.projet_effacer(uuid, int);
drop function if exists public.projet_effacable(uuid);
drop function if exists public.stockage_orphelins();
drop function if exists public._lien_mort(text);
drop function if exists public.projet_fermeture(projet);
drop function if exists public.projet_echeance(projet);
do $$ begin perform cron.unschedule('creations-purge'); exception when others then null; end $$;  -- les fichiers sources d'une création livrée restent

-- Fill : trois mois après la fin, l'espace se ferme. Partent les comptes, les messages, le brief et ce que le client a envoyé (conditions, article 12).
-- Restent les demandes, les créations livrées et leurs sources, les factures et les bons de commande.
alter table demande alter column auteur_id drop not null;

create or replace function public.espace_effacable(p_org uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare o organisation; p projet; j date := prive.aujourdhui();
begin
  select * into o from organisation where id = p_org;
  if o.id is null then return '{"ok":false,"raison":"espace introuvable"}'; end if;
  if o.efface_le is not null then return '{"ok":false,"raison":"déjà fermé"}'; end if;
  if o.fin is null or j < espace_echeance(o.fin) then return '{"ok":false,"raison":"trop tôt"}'; end if;
  if not espace_dossier_remis(o) then return '{"ok":false,"raison":"dossier de fin non remis"}'; end if;
  p := _fill_projet(o.id);
  if p.id is null or not exists (select 1 from projet_evenement e where e.projet_id = p.id and e.cle = 'effacement_prevu' and e.detail->>'fin' = o.fin::text and (e.le at time zone 'Europe/Paris')::date <= j - 7) then return '{"ok":false,"raison":"Ewen n''est pas prévenu depuis une semaine"}'; end if;
  return jsonb_build_object('ok', true, 'fin', o.fin,
    -- la liste exacte de ce que le client a envoyé : rien d'autre ne se retire du stockage
    'retirer', (select coalesce(jsonb_agg(distinct c), '[]') from (
        select chemin c from piece_jointe where organisation_id = o.id
        union select x->>'chemin' from mail_recu r, jsonb_array_elements(case when jsonb_typeof(r.pieces) = 'array' then r.pieces else '[]' end) x where r.organisation_id = o.id
        union select x->>'c' from jsonb_each(case when jsonb_typeof(o.brief->'f') = 'object' then o.brief->'f' else '{}' end) k, jsonb_array_elements(case when jsonb_typeof(k.value) = 'array' then k.value else '[]' end) x) q
      where c like o.id || '/%' and c is distinct from o.bon_commande and not exists (select 1 from commande m where m.organisation_id = o.id and m.bon_commande = c)
        and not exists (select 1 from version_livrable v where v.organisation_id = o.id and strpos(v.fichiers::text, c) > 0)),
    'comptes', (select coalesce(jsonb_agg(id), '[]') from profil where organisation_id = o.id and role not in ('admin','producteur')));
end $f$;

create or replace function public.espace_effacer(p_org uuid, p_fichiers int) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare v jsonb := espace_effacable(p_org); p projet; nd int; nc int;
begin
  if not (v->>'ok')::boolean then return v; end if;
  perform 1 from organisation where id = p_org for update; p := _fill_projet(p_org);
  select count(*) into nd from demande where organisation_id = p_org; select count(*) into nc from profil where organisation_id = p_org and role not in ('admin','producteur');
  delete from message where organisation_id = p_org;
  delete from question where organisation_id = p_org;
  delete from mail_recu where organisation_id = p_org;
  delete from lien_relecture where organisation_id = p_org;
  delete from piece_jointe where organisation_id = p_org;
  delete from brouillon where demande_id in (select id from demande where organisation_id = p_org);
  delete from demande_vue where demande_id in (select id from demande where organisation_id = p_org);
  delete from acces_compte where organisation_id = p_org;
  delete from journal where organisation_id = p_org;
  update creation set dossier = null where demande_id in (select id from demande where organisation_id = p_org);
  update historique set par = null, detail = null where organisation_id = p_org;
  update demande set auteur_id = null, brief = '' where organisation_id = p_org;
  update commande set auteur_id = null where organisation_id = p_org;
  delete from profil where organisation_id = p_org and role not in ('admin','producteur');
  update organisation set efface_le = now(), statut = 'resiliee', brief = null, valideur = null, jeton_paiement = replace(gen_random_uuid()::text, '-', ''), dossier_url = null, mails_auto = false where id = p_org;
  if p.id is not null then
    delete from hc_piece where projet_id = p.id and genre = 'jointe';
    update projet_evenement set detail = detail - 'message' where projet_id = p.id and cle = 'cadrage';
    perform projet_noter(p.id, 'efface', 'auto', 'Espace fermé : comptes, messages et pièces envoyées retirés. ' || case when nd > 1 then 'Ses ' || nd || ' demandes et leurs créations sont gardées.' when nd = 1 then 'Sa demande et ses créations sont gardées.' else '' end, jsonb_build_object('fin', v->>'fin'), false);
  end if;
  perform journaliser(p_org, 'fermeture', p_org::text, jsonb_build_object('demandes', nd, 'fichiers', p_fichiers, 'comptes', nc));
  return jsonb_build_object('ok', true, 'demandes_gardees', nd, 'fichiers_retires', p_fichiers, 'comptes', nc);
end $f$;

do $m$ declare s text; n text; begin
  s := pg_get_functiondef('public.espaces_effacement()'::regprocedure);
  n := replace(s, 'l''''espace ne s''''effacera pas le', 'l''''espace ne se fermera pas le');
  n := replace(n, $a$'Son espace s''efface le ' || to_char(jour, 'DD/MM/YYYY') || ' : ' || nd || ' demande' || case when nd > 1 then 's' else '' end || ', les fichiers et les comptes. Les factures restent, tu n''as rien à faire.'$a$, $b$'Son espace se ferme le ' || to_char(jour, 'DD/MM/YYYY') || '. Tes créations restent, tu n''as rien à faire.'$b$);
  n := replace(n, ' : garde une copie du travail livré.', '.');
  if n !~ 'se ferme le' or n !~ 'fermera' then raise exception 'textes introuvables'; end if; execute n;
end $m$;
