-- Relais : une seule page pour le client, de la signature à la passation. L'espace s'ouvre à la signature, le premier jour est celui de la visio,
-- les demandes, relectures et accès passent par le jeton du projet, la fin se choisit sur la page et la facture suit.

-- deux comptes de plus que ceux de l'Espace : le panneau lumineux et l'application de la commune
alter table public.acces_compte drop constraint if exists acces_compte_canal_check;
alter table public.acces_compte add constraint acces_compte_canal_check check (canal in ('facebook','instagram','linkedin','site','newsletter','google','panneau','appli'));

-- une pièce livrée ne termine pas le relais (elle le notait terminé et lançait sa facture)
do $m$ declare s text := pg_get_functiondef('public.projet_vie_fill()'::regprocedure); n text; begin
  if position('piece_livree' in s) = 0 then
    n := replace(s, $a$  if k is not null then perform projet_noter$a$, $b$  if k = 'livraison' and exists (select 1 from projet where id = p and proc = 'relais') then k := 'piece_livree'; end if;
  if k is not null then perform projet_noter$b$);
    if n = s then raise exception 'projet_vie_fill : motif'; end if; execute n; end if; end $m$;

-- ce que coûte un relais arrêté ou prolongé à une date : la semaine commencée, jamais plus que le mois
create or replace function public.relais_prix(p projet, debut date, fin date, prevue date) returns numeric language plpgsql stable set search_path to 'public' as $$
declare ms numeric := coalesce((p.devis->>'mensuel')::numeric, 0); t numeric := coalesce((p.devis->>'total')::numeric, 0); f formule; n int := 0; d0 date := debut; base numeric := 0; m numeric; r int;
begin
  select * into f from formule where offre_id = offre_active() and id = 'relais'; if debut is null or fin is null or fin < debut then return 0; end if;
  m := case when ms > 0 then ms else f.prix end;
  if ms = 0 then
    if fin <= prevue then return least(ceil((fin - debut + 1) / 7.0) * f.prix_semaine, t); end if;
    base := t; d0 := prevue + 1;
  end if;
  while (d0 + make_interval(months => n + 1))::date - 1 <= fin loop n := n + 1; end loop;
  r := fin - (d0 + make_interval(months => n))::date + 1;
  return base + n * m + case when r > 0 then least(ceil(r / 7.0) * f.prix_semaine, m) else 0 end;
end $$;

-- l'état d'un relais : ses dates, son prix, les fins possibles
create or replace function public.relais_etat(p_projet uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare p projet; o organisation; j date := prive.aujourdhui(); deb date; fi date; pv date; l jsonb := '[]'; n int; f date; cur numeric; x int;
begin
  select * into p from projet where id = p_projet; select * into o from organisation where id = (p.champs->>'organisation')::uuid;
  deb := coalesce(o.anniversaire, nullif(p.suivi->>'debut','')::date);
  pv := coalesce(nullif(p.suivi->>'relais_prevu','')::date, relais_fin(p, deb)); fi := coalesce(o.fin, pv);
  if deb is null or fi is null then return jsonb_build_object('debut', deb, 'fin', fi, 'auj', j, 'fins', l); end if;
  cur := relais_prix(p, deb, fi, pv);
  for n in 2..60 loop f := deb + 7 * n - 1; exit when f >= fi; if f >= j and relais_prix(p, deb, f, pv) < cur then l := l || jsonb_build_object('f', f, 'p', relais_prix(p, deb, f, pv), 'n', n, 'av', 1); end if; end loop;
  l := l || jsonb_build_object('f', fi, 'p', cur, 'ok', 1);
  foreach x in array array[7, 14] loop l := l || jsonb_build_object('f', fi + x, 'p', relais_prix(p, deb, fi + x, pv), 'plus', case x when 7 then 'une semaine' else 'deux semaines' end); end loop;
  f := (fi + 1 + interval '1 month')::date - 1; l := l || jsonb_build_object('f', f, 'p', relais_prix(p, deb, f, pv), 'plus', 'un mois');
  return jsonb_build_object('debut', deb, 'fin', fi, 'prevue', pv, 'auj', j, 'prix', cur, 'signe', relais_prix(p, deb, pv, pv), 'fins', l);
end $$;

-- le compte du référent, sans connexion obligatoire : la page suffit, l'Espace reste ouvert à qui s'y connecte
create or replace function public.relais_compte(p_email text) returns uuid language sql stable security definer set search_path to 'public' as $$ select id from auth.users where lower(email) = lower(p_email) limit 1 $$;
create or replace function public.relais_ouvrir(p_projet uuid, p_user uuid) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare p projet; org uuid; q profil;
begin
  select * into p from projet where id = p_projet for update;
  if p.proc <> 'relais' or p.statut <> 'actif' or not p.suivi ? 'accord' then raise exception 'relais non signé'; end if;
  if p.champs ? 'organisation' then return (p.champs->>'organisation')::uuid; end if;
  select * into q from profil where id = p_user;
  if q.id is not null and (q.role in ('admin','producteur') or exists (select 1 from organisation where id = q.organisation_id and statut <> 'resiliee' and coalesce(fin, prive.aujourdhui()) >= prive.aujourdhui())) then raise exception 'cette adresse a déjà un espace Fill ouvert'; end if;
  insert into organisation (nom, type, formule, debut, engagement_mois, statut, siret, numero_engagement, code_service, adresse_facturation, essai, relais_semaine)
    values (coalesce(nullif(trim(p.structure),''), p.contact, 'Relais'), case when p.type_client = 'public' then 'collectivite' else 'entreprise' end, 'relais', prive.aujourdhui(), 6, 'a_activer', p.siret, p.engagement, p.code_service, p.adresse, p.essai, coalesce((p.devis->>'mensuel')::numeric, 0) = 0)
    returning id into org;
  update projet set champs = champs || jsonb_build_object('organisation', org), suivi = suivi || jsonb_build_object('passation', coalesce(suivi->>'passation', replace(gen_random_uuid()::text,'-',''))), maj = now() where id = p.id;
  if q.id is null then insert into profil (id, nom, email, fonction, telephone, role, organisation_id) values (p_user, coalesce(nullif(trim(p.contact),''), p.suivi->'accord'->>'nom', p.structure), lower(p.email), p.fonction, p.tel, 'referent', org);
  else update profil set organisation_id = org, role = 'referent', actif = true where id = q.id; end if;
  if exists (select 1 from projet_evenement where projet_id = p.id and cle = 'prise') then perform _activer(org); update organisation set fin = relais_fin(p, coalesce(anniversaire, prive.aujourdhui())) where id = org and fin is null; end if;
  return org;
end $$;

-- le premier jour : la date de fin signée est gardée, pour savoir ensuite si le relais a été raccourci ou prolongé
create or replace function public.relais_commence() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare o uuid; pr projet; d date; begin
  if new.cle <> 'prise' then return null; end if;
  select * into pr from projet p where p.id = new.projet_id and p.proc = 'relais'; if pr.id is null then return null; end if; o := (pr.champs->>'organisation')::uuid;
  if o is not null then perform _activer(o); update organisation set fin = relais_fin(pr, coalesce(anniversaire, prive.aujourdhui())) where id = o and fin is null; select anniversaire into d from organisation where id = o; end if;
  d := coalesce(d, prive.aujourdhui()); update projet set suivi = suivi || jsonb_build_object('debut', d, 'relais_prevu', relais_fin(pr, d)) where id = pr.id; return null;
exception when others then raise warning 'relais_commence : %', sqlerrm; return null; end $function$;

-- une demande écrite depuis la page, au nom du référent
create or replace function public.relais_demander(p_projet uuid, p_titre text, p_lignes jsonb, p_urgente boolean, p_parution date, p_brief text) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare moi profil; org organisation; off text := offre_active(); u int; urg record; nouvel uuid;
begin
  select o.* into org from organisation o join projet p on o.id = (p.champs->>'organisation')::uuid where p.id = p_projet and p.proc = 'relais' and o.statut <> 'resiliee';
  select * into moi from profil where organisation_id = org.id and role = 'referent' and actif order by creee limit 1; if moi.id is null then raise exception 'Votre page s''ouvre, réessayez dans une minute.'; end if;
  if (select count(*) from demande where organisation_id = org.id and creee > now() - interval '1 day') >= 25 then raise exception 'Vos demandes sont bien arrivées. Pour la suite, appelez-nous.'; end if;
  insert into demande (organisation_id, auteur_id, titre, offre_id, urgente, parution, brief) values (org.id, moi.id, p_titre, off, p_urgente, p_parution, coalesce(p_brief, '')) returning id into nouvel;
  u := _ecrire_lignes(nouvel, org, off, p_lignes); select * into urg from _urgence(org, off, p_urgente, nouvel);
  perform _verifier_place(org.id, nouvel, u + urg.unites);
  update demande set unites = u + urg.unites, urgence_incluse = urg.incluse where id = nouvel;
  insert into historique (demande_id, organisation_id, statut, par) values (nouvel, org.id, 'deposee', moi.id);
  insert into journal (organisation_id, acteur, action, cible, details) values (org.id, moi.id, 'depot', nouvel::text, jsonb_build_object('unites', u + urg.unites, 'canal', 'page'));
  return nouvel;
end $$;

create or replace function public.relais_acces(p_projet uuid, p_canal text, p_statut text, p_note text default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare org uuid; ref uuid;
begin
  if p_statut not in ('a_donner','donne','sans_objet') then raise exception 'Statut inconnu'; end if;
  select (champs->>'organisation')::uuid into org from projet where id = p_projet and proc = 'relais'; if org is null then raise exception 'Votre page s''ouvre, réessayez dans une minute.'; end if;
  select id into ref from profil where organisation_id = org and role = 'referent' and actif order by creee limit 1;
  insert into acces_compte (organisation_id, canal, statut, note, par, maj) values (org, p_canal, p_statut, nullif(left(coalesce(p_note, ''), 300), ''), ref, now())
  on conflict (organisation_id, canal) do update set statut = excluded.statut, note = coalesce(excluded.note, acces_compte.note), par = excluded.par, maj = now();
end $$;

-- arrêter plus tôt, ou prolonger : une date de la liste, un nom, et tout suit
create or replace function public.relais_choisir_fin(p_projet uuid, p_fin date, p_nom text, p_engagement text default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare p projet; o organisation; e jsonb; c jsonb; a jsonb; d numeric; j date := prive.aujourdhui(); t text;
begin
  select * into p from projet where id = p_projet for update; select * into o from organisation where id = (p.champs->>'organisation')::uuid for update;
  if o.id is null or o.statut <> 'active' or o.fin is null or p.proc <> 'relais' then raise exception 'La fin se choisit une fois le relais commencé.'; end if;
  if o.fin < j then raise exception 'Ce relais est terminé.'; end if; if length(trim(coalesce(p_nom,''))) < 3 then raise exception 'Indiquez votre nom.'; end if;
  e := relais_etat(p.id); select x into c from jsonb_array_elements(e->'fins') x where (x->>'f')::date = p_fin; select x into a from jsonb_array_elements(e->'fins') x where x ? 'ok';
  if c is null then raise exception 'Cette date n''est plus disponible : rechargez la page.'; end if; if c ? 'ok' then return e; end if;
  d := (c->>'p')::numeric - (a->>'p')::numeric; update organisation set fin = p_fin, numero_engagement = coalesce(nullif(trim(p_engagement),''), numero_engagement) where id = o.id;
  update projet set suivi = suivi || jsonb_build_object('fins', coalesce(suivi->'fins','[]') || jsonb_build_object('le', now(), 'nom', trim(p_nom), 'de', o.fin, 'a', p_fin, 'prix', c->'p', 'ecart', d)), engagement = coalesce(nullif(trim(p_engagement),''), engagement), maj = now() where id = p.id;
  delete from projet_evenement where projet_id = p.id and cle in ('rappel_fin','rappel_passation');
  t := case when d < 0 then 'Relais raccourci' else 'Relais prolongé' end || ' par ' || trim(p_nom) || ' : fin le ' || to_char(p_fin, 'DD/MM/YYYY') || ', ' || replace(to_char(abs(d),'FM999G990'),',',' ') || ' € de ' || case when d < 0 then 'moins' else 'plus' end || '.'
    || case when p.type_client = 'public' then ' Sa facture suit toute seule.' when d < 0 then ' Il a payé d''avance : ' || replace(to_char(abs(d),'FM999G990'),',',' ') || ' € à lui rendre, par un avoir.' else ' Il paie d''avance : une facture de ' || replace(to_char(d,'FM999G990'),',',' ') || ' € à lui envoyer.' end;
  perform projet_noter(p.id, 'fin_choisie', 'client', t, jsonb_build_object('fin', p_fin, 'ecart', d)); perform journaliser(o.id, 'relais_fin', o.id::text, jsonb_build_object('de', o.fin, 'a', p_fin, 'par', p_nom));
  return relais_etat(p.id);
end $$;

-- tout ce que montre la page (les fichiers y sont en chemins : la fonction « projet » les signe)
create or replace function public.relais_vue(p_projet uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare p projet; org uuid; j date := prive.aujourdhui(); pc jsonb; ac jsonb;
begin
  select * into p from projet where id = p_projet; org := (p.champs->>'organisation')::uuid;
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'jour', coalesce(d.parution, d.livraison, (d.creee at time zone 'Europe/Paris')::date), 'titre', d.titre, 'statut', d.statut, 'parution', d.parution, 'livraison', d.livraison, 'brief', d.brief, 'corrections', d.corrections,
      'depose', (d.creee at time zone 'Europe/Paris')::date, 'fait_le', (select (max(h.date) at time zone 'Europe/Paris')::date from historique h where h.demande_id = d.id and h.statut in ('validee','livree')),
      'version', (select jsonb_build_object('id', v.id, 'n', v.numero, 'note', v.note, 'fichiers', v.fichiers) from version_livrable v where v.demande_id = d.id order by v.numero desc limit 1)) order by coalesce(d.parution, d.livraison, (d.creee at time zone 'Europe/Paris')::date), d.numero), '[]') into pc from demande d where d.organisation_id = org and d.statut <> 'annulee';
  select coalesce(jsonb_agg(jsonb_build_object('canal', canal, 'statut', statut, 'note', note, 'le', (maj at time zone 'Europe/Paris')::date)), '[]') into ac from acces_compte where organisation_id = org;
  return relais_etat(p.id) || jsonb_build_object('statut', (select statut from organisation where id = org), 'pieces', pc, 'acces', ac,
    'factures', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'num', num, 'montant', montant, 'payee_le', payee_le, 'echeance', echeance) order by cree) from facture_emise where projet_id = p.id and quoi <> 'avoir'), '[]'));
end $$;

-- la fin d'un mois écourté se compte à la semaine commencée, sur la facture de la période
do $m$ declare s text := pg_get_functiondef('public.fill_facturer(uuid,date)'::regprocedure); n text; begin
  if position('mois écourté' in s) = 0 then
    n := replace(s, $a$        select jsonb_agg(jsonb_build_object('l', case when k->>'libelle' like 'Abonnement Fill%'$a$, $b$        -- mois écourté : la date de fin, et la semaine commencée
        if o.formule = 'relais' and o.fin is not null and o.fin < fin_periode_org(o.id, x.periode) then x.lignes := jsonb_set(x.lignes, '{0,au}', to_jsonb(o.fin)); p.devis := p.devis || jsonb_build_object('mensuel', least(ceil((o.fin - debut_periode_org(o.id, x.periode) + 1) / 7.0) * f.prix_semaine, coalesce(nullif((p.devis->>'mensuel')::numeric, 0), f.prix))); end if;
        select jsonb_agg(jsonb_build_object('l', case when k->>'libelle' like 'Abonnement Fill%'$b$);
    if n = s then raise exception 'fill_facturer : motif'; end if; execute n; end if; end $m$;

-- un relais signé sur le bon de commande d'un dossier ouvre son projet : il n'arrivait jusqu'ici que par mail
create or replace function public.relais_depuis_commande() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare c jsonb := new.champs; p uuid; sm int := least(12, coalesce(nullif(regexp_replace(coalesce(c->>'semaines',''),'\D','','g'),'')::int, 0)); mo int := least(12, coalesce(nullif(regexp_replace(coalesce(c->>'mois',''),'\D','','g'),'')::int, 0)); f formule; dv jsonb; em text := lower(trim(coalesce(c->>'email',''))); ty text; du text; deb date; es boolean;
begin
  if new.origine <> 'https://dossiers.studioes.fr' or c->>'source' is distinct from 'commande' or c->>'marque' is distinct from 'fill' or c->>'formule' is distinct from 'relais' or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return new; end if;
  if exists (select 1 from projet where ref = 'commande:' || (c->>'reference')) then return new; end if;
  select * into f from formule where offre_id = offre_active() and id = 'relais'; ty := case when c->>'type' = 'entreprise' then 'prive' else 'public' end; es := projet_essai(em);
  if mo > 0 then sm := 0; elsif sm < 2 then mo := 1; sm := 0; end if;
  du := case when mo > 0 then mo || ' mois' else sm || ' semaines' end; if c->>'debut' ~ '^\d{4}-\d{2}-\d{2}$' then deb := (c->>'debut')::date; end if;
  dv := jsonb_build_object('num', c->>'reference', 'date', prive.aujourdhui(), 'lignes', jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('l', 'Relais, ' || du, 'd', case when mo > 0 then f.unites || ' unités par mois, passation comprise.' else f.unites_semaine || ' unités par semaine, passation comprise.' end,
      'p', case when mo > 0 then f.prix else f.prix_semaine end, 'q', case when mo > 0 then 1 else sm end, 'mois', case when mo > 0 then true end))), 'total', case when mo > 0 then 0 else sm * f.prix_semaine end, 'mensuel', case when mo > 0 then f.prix else 0 end);
  insert into projet (marque, proc, entree, structure, contact, fonction, email, siret, code_service, engagement, type_client, source, champs, devis, suivi, fiche_hc, ref, essai)
  values ('fill', 'relais', 'dossier', left(c->>'structure',120), left(c->>'nom',120), left(c->>'fonction',120), em, nullif(regexp_replace(coalesce(c->>'siret',''),'\D','','g'),''), nullif(left(c->>'code_service',60),''), nullif(left(c->>'engagement',60),''), ty, 'dossier:' || coalesce(c->>'dossier',''), jsonb_build_object('reference', c->>'reference', 'commande', new.id), dv,
    jsonb_strip_nulls(jsonb_build_object('debut_signe', deb, 'bon', c->>'page', 'accord', jsonb_build_object('nom', c->>'nom', 'fonction', c->>'fonction', 'mode', case when ty = 'public' then 'signature' else 'virement' end, 'le', new.recu_le, 'cgv', c->>'cgv_version', 'email', em, 'ip', new.ip, 'empreinte', c->>'empreinte', 'devis', c->>'reference', 'agent', left(c->>'navigateur',160)))),
    nullif(c->>'fiche',''), 'commande:' || (c->>'reference'), es) returning id into p;
  perform projet_noter(p, 'devis', 'auto', 'Commande préparée dans son dossier.', '{}', false);
  insert into projet_mail (projet_id, cle, prevu) values (p, 'relais_ouvert', now()), (p, 'relais_visio', (ajouter_ouvres(prive.aujourdhui(), 2) + time '09:07') at time zone 'Europe/Paris');
  perform projet_noter(p, 'accord', 'client', 'Relais de ' || du || ' signé en ligne par ' || (c->>'nom') || '. Il choisit maintenant l''heure de la visio, sur sa page.', '{}', false);
  perform projet_appel('{"action":"tournee"}'); -- le formulaire prévient déjà Ewen par mail
  return new;
exception when others then raise warning 'relais_depuis_commande : %', sqlerrm; return new; end $$;
drop trigger if exists relais_commande on public.formulaire_message;
create trigger relais_commande after insert on public.formulaire_message for each row execute function public.relais_depuis_commande();

insert into projet_modele (cle, valide) values ('relais_ouvert', false), ('relais_visio', false), ('relais_point', false), ('relais_apres', false) on conflict do nothing;
do $r$ declare q record; begin for q in select oid::regprocedure s from pg_proc where pronamespace = 'public'::regnamespace and proname in ('relais_prix','relais_etat','relais_compte','relais_ouvrir','relais_demander','relais_acces','relais_choisir_fin','relais_vue','relais_depuis_commande','relais_commence') loop
  execute format('revoke all on function %s from public, anon, authenticated', q.s); execute format('grant execute on function %s to service_role', q.s); end loop; end $r$;

-- le client répond à une question posée sur une demande : la production reprend
create or replace function public.relais_repondre(p_projet uuid, p_demande uuid, p_texte text) returns void language plpgsql security definer set search_path to 'public' as $$
declare d demande; org uuid; ref uuid; begin
  select (champs->>'organisation')::uuid into org from projet where id = p_projet and proc = 'relais'; select * into d from demande where id = p_demande and organisation_id = org for update;
  if d.id is null then raise exception 'Demande introuvable'; end if; if length(trim(coalesce(p_texte,''))) < 2 then raise exception 'Écrivez votre réponse.'; end if;
  select id into ref from profil where organisation_id = org and role = 'referent' and actif order by creee limit 1;
  insert into message (demande_id, organisation_id, auteur_id, texte) values (d.id, org, ref, left(trim(p_texte), 4000));
  if d.statut = 'attente_client' then update demande set statut = 'production', maj = now() where id = d.id;
    insert into historique (demande_id, organisation_id, statut, par) values (d.id, org, 'production', ref); perform journaliser(org, 'statut', d.id::text, jsonb_build_object('de', d.statut, 'vers', 'production')); end if;
end $$;
revoke all on function public.relais_repondre(uuid, uuid, text) from public, anon, authenticated; grant execute on function public.relais_repondre(uuid, uuid, text) to service_role;
do $m$ declare s text := pg_get_functiondef('public.relais_vue(uuid)'::regprocedure); n text; begin
  if position('''question''' in s) = 0 then
    n := replace(s, $a$      'version', ($a$, $b$      'question', case when d.statut = 'attente_client' then (select m.texte from message m join profil f on f.id = m.auteur_id where m.demande_id = d.id and f.role in ('admin','producteur') order by m.creee desc limit 1) end,
      'version', ($b$);
    if n = s then raise exception 'relais_vue : motif'; end if; execute n; end if; end $m$;

-- le dossier de passation est la page elle-même, en lecture : le mail de fin de relais (fonction « parcours ») part donc tout seul le dernier jour
do $m$ declare s text := pg_get_functiondef('public.relais_ouvrir(uuid,uuid)'::regprocedure); n text; begin
  if position('dossier_url' in s) = 0 then n := replace(s, $a$  if q.id is null then insert into profil$a$, $b$  update organisation set dossier_url = 'https://dossiers.studioes.fr/relais/#' || (select suivi->>'passation' from projet where id = p.id) || '.f' where id = org;
  if q.id is null then insert into profil$b$); if n = s then raise exception 'relais_ouvrir : motif'; end if; execute n; end if; end $m$;
