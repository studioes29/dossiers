-- Trois mois après la fin d'un abonnement ou d'un relais, l'espace s'efface (conditions, article 12). Restent les factures et les bons de commande.
-- Ewen est prévenu une semaine avant. Rien ne s'efface tant que le dossier de fin n'a pas été remis au client.
alter table organisation add column if not exists efface_le timestamptz;
alter table commande alter column auteur_id drop not null;   -- le bon reste avec sa commande, le compte qui l'a passée disparaît

create or replace function public.espace_echeance(f date) returns date language sql immutable set search_path to 'public' as $f$ select (f + interval '3 months')::date $f$;

-- le dossier est-il entre les mains du client ?
create or replace function public.espace_dossier_remis(o organisation) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select o.essai or (not o.mails_auto and coalesce(o.dossier_url, '') <> '') or exists (select 1 from mail_envoi m where m.cle in ('fin_relais:' || o.id || ':' || o.fin, 'fin_abonnement:' || o.id || ':' || o.fin) and m.statut = 'envoye') $f$;

-- tout se revérifie au moment d'effacer : c'est cette réponse, et elle seule, qui autorise la suppression des fichiers
create or replace function public.espace_effacable(p_org uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare o organisation; p projet; j date := prive.aujourdhui();
begin
  select * into o from organisation where id = p_org;
  if o.id is null then return '{"ok":false,"raison":"espace introuvable"}'; end if;
  if o.efface_le is not null then return '{"ok":false,"raison":"déjà effacé"}'; end if;
  if o.fin is null or j < espace_echeance(o.fin) then return '{"ok":false,"raison":"trop tôt"}'; end if;
  if not espace_dossier_remis(o) then return '{"ok":false,"raison":"dossier de fin non remis"}'; end if;
  p := _fill_projet(o.id);
  if p.id is null or not exists (select 1 from projet_evenement e where e.projet_id = p.id and e.cle = 'effacement_prevu' and e.detail->>'fin' = o.fin::text and (e.le at time zone 'Europe/Paris')::date <= j - 7) then return '{"ok":false,"raison":"Ewen n''est pas prévenu depuis une semaine"}'; end if;
  return jsonb_build_object('ok', true, 'fin', o.fin,
    'garder', (select coalesce(jsonb_agg(distinct x), '[]') from (select o.bon_commande x union select bon_commande from commande where organisation_id = o.id) q where x is not null),
    'comptes', (select coalesce(jsonb_agg(id), '[]') from profil where organisation_id = o.id and role not in ('admin','producteur')));
end $f$;

create or replace function public.espace_effacer(p_org uuid, p_fichiers int) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare v jsonb := espace_effacable(p_org); p projet; nd int; nc int;
begin
  if not (v->>'ok')::boolean then return v; end if;
  perform 1 from organisation where id = p_org for update; p := _fill_projet(p_org);
  select count(*) into nd from demande where organisation_id = p_org; select count(*) into nc from profil where organisation_id = p_org and role not in ('admin','producteur');
  delete from registre where organisation_id = p_org;
  delete from mail_recu where organisation_id = p_org;
  delete from question where organisation_id = p_org;
  delete from lien_relecture where organisation_id = p_org;
  delete from demande where organisation_id = p_org;            -- messages, versions, pièces, créations et brouillons suivent
  delete from acces_compte where organisation_id = p_org;
  delete from bilan where organisation_id = p_org;
  delete from periode_preelectorale where organisation_id = p_org;
  delete from journal where organisation_id = p_org;
  update commande set auteur_id = null where organisation_id = p_org;
  delete from profil where organisation_id = p_org and role not in ('admin','producteur');
  update organisation set efface_le = now(), statut = 'resiliee', brief = null, valideur = null, jeton_paiement = null, dossier_url = null, mails_auto = false where id = p_org;
  if p.id is not null then
    delete from hc_piece where projet_id = p.id and genre = 'jointe';
    update projet_evenement set detail = detail - 'message' where projet_id = p.id and cle = 'cadrage';
    perform projet_noter(p.id, 'efface', 'auto', 'Espace effacé : ' || nd || ' demande' || case when nd > 1 then 's' else '' end || ', ' || p_fichiers || ' fichier' || case when p_fichiers > 1 then 's' else '' end || ' et ' || nc || ' compte' || case when nc > 1 then 's' else '' end || '. Les factures restent.', jsonb_build_object('fin', v->>'fin'), false);
  end if;
  perform journaliser(p_org, 'effacement', p_org::text, jsonb_build_object('demandes', nd, 'fichiers', p_fichiers, 'comptes', nc));
  return jsonb_build_object('ok', true, 'demandes', nd, 'fichiers', p_fichiers, 'comptes', nc);
end $f$;

-- chaque nuit : prévenir une semaine avant, puis effacer
create or replace function public.espaces_effacement() returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare o organisation; p projet; j date := prive.aujourdhui(); jour date; nd int; imp text; prevenus int := 0; bloques int := 0; lances int := 0;
begin
  for o in select * from organisation where fin is not null and efface_le is null and espace_echeance(fin) - 7 <= j loop
    p := _fill_projet(o.id); if p.id is null then continue; end if;
    if not espace_dossier_remis(o) then
      if not exists (select 1 from projet_evenement where projet_id = p.id and cle = 'effacement_bloque' and detail->>'fin' = o.fin::text) then
        perform projet_noter(p.id, 'effacement_bloque', 'auto', 'Son espace devrait s''effacer le ' || to_char(espace_echeance(o.fin), 'DD/MM/YYYY') || ', mais son dossier de fin ne lui a pas été remis. Rien ne s''efface tant qu''il ne l''a pas : colle le lien dans sa fiche, le mail part seul.', jsonb_build_object('fin', o.fin), true); bloques := bloques + 1; end if;
      continue; end if;
    if not exists (select 1 from projet_evenement where projet_id = p.id and cle = 'effacement_prevu' and detail->>'fin' = o.fin::text) then
      jour := greatest(espace_echeance(o.fin), j + 7); select count(*) into nd from demande where organisation_id = o.id;
      select string_agg(num, ', ' order by num) into imp from facture_emise where organisation_id = o.id and payee_le is null and avoir_de is null and quoi <> 'avoir' and not exists (select 1 from facture_emise a where a.avoir_de = facture_emise.id);
      perform projet_noter(p.id, 'effacement_prevu', 'auto', 'Son espace s''efface le ' || to_char(jour, 'DD/MM/YYYY') || ', trois mois après la fin : ' || nd || ' demande' || case when nd > 1 then 's' else '' end || ', les messages, les fichiers et les comptes. Les factures et les bons de commande restent. Tu n''as rien à faire.'
        || case when imp is not null then ' Attention, il reste à régler : ' || imp || '. Garde une copie de ce qui prouve le travail.' else '' end, jsonb_build_object('fin', o.fin, 'jour', jour), true); prevenus := prevenus + 1; continue; end if;
    if (espace_effacable(o.id)->>'ok')::boolean then perform creation_appel(jsonb_build_object('action', 'effacer_espace', 'organisation', o.id)); lances := lances + 1; end if;
  end loop;
  return jsonb_build_object('prevenus', prevenus, 'bloques', bloques, 'lances', lances);
end $f$;

do $g$ declare f text; begin
  foreach f in array array['espace_echeance(date)','espace_dossier_remis(organisation)','espace_effacable(uuid)','espace_effacer(uuid,int)','espaces_effacement()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role'; end loop;
end $g$;
select cron.schedule('fill-effacement', '10 4 * * *', 'select public.espaces_effacement()');
