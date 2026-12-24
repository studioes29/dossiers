-- Arrêter un abonnement Fill ou le suivi d'un site : la date se calcule d'après les conditions, le client l'arrête
-- lui-même, revient en arrière s'il veut, et tout suit (factures, unités, demandes, alertes, dossier à rendre).

-- première période : à son terme ; ensuite six mois au moins comptés depuis le premier mois, un mois de préavis, fin de période
create or replace function public.abonnement_fin_proche(p_org uuid, p_jour date default null) returns date language plpgsql stable security definer set search_path to 'public' as $f$
declare o organisation; j date := coalesce(p_jour, prive.aujourdhui()); f1 date;
begin
  select * into o from organisation where id = p_org; if o.id is null or o.anniversaire is null or o.formule = 'relais' then return null; end if;
  f1 := fin_periode_org(o.id, periode_org(o.id, o.anniversaire)); if j <= f1 then return f1; end if;
  return fin_periode_org(o.id, periode_org(o.id, greatest((o.anniversaire + make_interval(months => greatest(1, coalesce(o.engagement_mois, 6))))::date - 1, (j + interval '1 month')::date - 1)));
end $f$;

create or replace function public._abonnement_finir(p_org uuid, p_fin date, p_qui text, p_mot text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare o organisation; p projet; f date; trop text;
begin
  select * into o from organisation where id = p_org for update;
  if o.id is null or o.statut <> 'active' then return '{"ok":false,"raison":"cet abonnement n''est pas en cours"}'; end if;
  if o.formule = 'relais' then return '{"ok":false,"raison":"un relais s''arrête déjà à sa date"}'; end if;
  if o.fin is not null then return jsonb_build_object('ok', true, 'fin', o.fin, 'deja', true); end if;
  f := coalesce(p_fin, abonnement_fin_proche(o.id)); if f is null or f < prive.aujourdhui() then return '{"ok":false,"raison":"date de fin invalide"}'; end if;
  update organisation set fin = f where id = o.id;
  select string_agg(e.num, ', ') into trop from facture_emise e where e.cle like 'fill:' || o.id || ':____-__' and e.payee_le is null and debut_periode_org(o.id, right(e.cle, 7)) > f;
  p := _fill_projet(o.id);
  if p.id is not null then
    update projet set suivi = suivi || jsonb_build_object('fin_abo', f), maj = now() where id = p.id;
    insert into projet_mail (projet_id, cle, prevu) values (p.id, 'fin_prevue', now());
    perform projet_noter(p.id, 'resiliation', p_qui, case p_qui when 'client' then 'Il arrête son abonnement' else 'Abonnement arrêté' end || ' : fin le ' || to_char(f, 'DD/MM/YYYY') || '.' || case when trop is not null then ' La facture ' || trop || ' n''a plus lieu d''être : fais un avoir depuis « Mes factures ».' else '' end,
      jsonb_strip_nulls(jsonb_build_object('message', nullif(left(trim(p_mot), 2000), ''))), p_qui = 'client');
  end if;
  perform journaliser(o.id, 'resiliation', o.id::text, jsonb_build_object('fin', f, 'par', p_qui));
  return jsonb_build_object('ok', true, 'fin', f);
end $f$;

create or replace function public._abonnement_garder(p_org uuid, p_qui text) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare o organisation; p projet;
begin
  select * into o from organisation where id = p_org for update;
  if o.id is null or o.formule = 'relais' then return '{"ok":false,"raison":"abonnement introuvable"}'; end if;
  if o.fin is null then return '{"ok":true}'; end if;
  if o.fin < prive.aujourdhui() then return '{"ok":false,"raison":"cet abonnement est déjà terminé"}'; end if;
  update organisation set fin = null where id = o.id; p := _fill_projet(o.id);
  if p.id is not null then
    update projet set suivi = suivi - 'fin_abo', maj = now() where id = p.id;
    update projet_mail set statut = 'annule' where projet_id = p.id and cle = 'fin_prevue' and statut = 'prevu';
    insert into projet_mail (projet_id, cle, prevu) values (p.id, 'fin_annulee', now());
    perform projet_noter(p.id, 'poursuite', p_qui, 'L''abonnement continue, la fin prévue le ' || to_char(o.fin, 'DD/MM/YYYY') || ' est annulée.', '{}', p_qui = 'client');
  end if;
  perform journaliser(o.id, 'poursuite', o.id::text, null);
  return '{"ok":true}';
end $f$;

-- depuis l'Espace Fill, par le référent seulement
create or replace function public.mon_abonnement() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('fin', o.fin, 'proche', abonnement_fin_proche(o.id), 'premier', prive.aujourdhui() <= fin_periode_org(o.id, periode_org(o.id, o.anniversaire)), 'engage', (o.anniversaire + make_interval(months => greatest(1, coalesce(o.engagement_mois, 6))))::date - 1)
  from profil q join organisation o on o.id = q.organisation_id where q.id = auth.uid() and q.actif and q.role = 'referent' and o.statut = 'active' and o.formule <> 'relais' and o.anniversaire is not null $f$;
create or replace function public.arreter_abonnement(p_mot text default null, p_date date default null) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare g uuid; r jsonb;
begin
  select organisation_id into g from profil where id = auth.uid() and actif and role = 'referent'; if g is null then raise exception 'Seul le référent peut arrêter l''abonnement.'; end if;
  -- la date affichée à l'écran doit être celle qui s'applique
  if p_date is not null and p_date is distinct from abonnement_fin_proche(g) then raise exception 'La date a changé : rechargez la page.'; end if;
  r := _abonnement_finir(g, null, 'client', p_mot); if not (r->>'ok')::boolean then raise exception '%', r->>'raison'; end if; return r;
end $f$;
create or replace function public.garder_abonnement() returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare g uuid; r jsonb;
begin
  select organisation_id into g from profil where id = auth.uid() and actif and role = 'referent'; if g is null then raise exception 'Seul le référent peut reprendre l''abonnement.'; end if;
  r := _abonnement_garder(g, 'client'); if not (r->>'ok')::boolean then raise exception '%', r->>'raison'; end if; return r;
end $f$;

-- après la fin, l'espace reste ouvert pour reprendre ses fichiers, mais plus rien ne s'y commande
create or replace function public.demande_apres_fin() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare f date; begin
  select fin into f from organisation where id = new.organisation_id;
  if f is not null and f < prive.aujourdhui() then raise exception 'Votre abonnement s''est terminé le %. Vos fichiers restent dans votre espace. Pour une nouvelle demande, écrivez à contact@studioes.fr.', to_char(f, 'DD/MM/YYYY'); end if;
  return new; end $f$;
drop trigger if exists demande_apres_fin on demande;
create trigger demande_apres_fin before insert on demande for each row execute function public.demande_apres_fin();
drop trigger if exists commande_apres_fin on commande;
create trigger commande_apres_fin before insert on commande for each row execute function public.demande_apres_fin();

-- les fins qui approchent : relais et abonnements
create or replace function public.contrats_fins() returns table(projet uuid, fin date, relais boolean, dossier boolean) language sql stable security definer set search_path to 'public' as $f$
  select p.id, o.fin, p.proc = 'relais', coalesce(o.dossier_url, '') <> '' from projet p join organisation o on o.id = (p.champs->>'organisation')::uuid where p.statut = 'actif' and p.champs ? 'organisation' and o.statut = 'active' and o.fin is not null $f$;

do $g$ declare f text; begin
  foreach f in array array['abonnement_fin_proche(uuid,date)','_abonnement_finir(uuid,date,text,text)','_abonnement_garder(uuid,text)','contrats_fins()','demande_apres_fin()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role'; end loop;
  foreach f in array array['mon_abonnement()','arreter_abonnement(text,date)','garder_abonnement()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated, service_role'; end loop;
end $g$;

-- depuis Hors-champ : arrêter ou reprendre un abonnement, coller le lien du dossier ; le suivi d'un site passe par la fonction « projet » (Stripe)
do $m$ declare s text; n text; begin
  s := pg_get_functiondef('public.projet_agir(uuid,text,jsonb)'::regprocedure);
  if position('''finir''' in s) > 0 then return; end if;
  n := replace(s, $a$  elsif action = 'supprimer' then$a$, $b$  elsif action = 'finir' then
    if pr.marque = 'fill' then return _abonnement_finir((pr.champs->>'organisation')::uuid, (d->>'fin')::date, 'toi', d->>'mot'); end if;
    perform projet_appel(jsonb_build_object('action', 'finir_suivi', 'projet', p, 'fin', d->>'fin')); return '{"ok":true}';
  elsif action = 'garder' then
    if pr.marque = 'fill' then return _abonnement_garder((pr.champs->>'organisation')::uuid, 'toi'); end if;
    perform projet_appel(jsonb_build_object('action', 'garder_suivi', 'projet', p)); return '{"ok":true}';
  elsif action = 'dossier' then
    if coalesce(d->>'lien', '') !~ '^https://\S+$' then return '{"ok":false,"raison":"colle un lien qui commence par https://"}'; end if;
    update organisation set dossier_url = d->>'lien' where id = (pr.champs->>'organisation')::uuid; if not found then return '{"ok":false,"raison":"abonnement introuvable"}'; end if;
    perform projet_noter(p, 'dossier', 'toi', 'Dossier de fin prêt : il part par mail le dernier jour.', '{}', false); return '{"ok":true}';
  elsif action = 'supprimer' then$b$);
  if n = s then raise exception 'action'; end if; execute n;
end $m$;

-- la page studioes.fr/resilier/ : la demande rejoint la fiche du projet suivi par cette adresse. Rien ne s'arrête sans Ewen :
-- n'importe qui peut écrire n'importe quelle adresse dans un formulaire.
do $m$ declare s text; n text; begin
  s := pg_get_functiondef('public.projet_depuis_formulaire()'::regprocedure);
  if position('arret_demande' in s) > 0 then return; end if;
  n := replace(s, $a$  if new.sujet ~* 'ressource ouverte$a$, $b$  if new.sujet ~* '^r[ée]siliation' then
    select x.id into p from projet x where x.marque = 'studio' and lower(x.email) = lower(trim(coalesce(c->>'Email', ''))) and coalesce((x.devis->>'mensuel')::numeric, 0) > 0 and exists (select 1 from projet_evenement e where e.projet_id = x.id and e.cle = 'livraison') and x.suivi->>'suivi_fin' is null order by x.cree desc limit 1;
    if p is not null then perform projet_noter(p, 'arret_demande', 'client', 'Il demande l''arrêt du suivi, depuis la page Résilier.' || coalesce(' Fin annoncée : ' || nullif(c->>'Fin du suivi', '') || '.', ''), jsonb_build_object('message', concat_ws(', ', c->>'Nom', c->>'Contrat')), true); end if;
    return new; end if;
  if new.sujet ~* 'ressource ouverte$b$);
  if n = s then raise exception 'formulaire'; end if; execute n;
end $m$;
