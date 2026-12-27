-- Une seule plateforme : Fill à l'année et Fill Relais ouvrent le même espace, par lien personnel, avec le même brief.
alter table public.organisation add column if not exists brief jsonb, add column if not exists valideur jsonb, add column if not exists accord text;
comment on column public.organisation.brief is 'Réponses du brief de lancement, telles que l''espace les affiche.';
comment on column public.organisation.valideur is 'Personne qui valide à la place du référent : nom, email. Elle reçoit les pièces à relire, sans compte.';
comment on column public.organisation.accord is 'Comment la commande a été acceptée : signature, bon, virement, carte. Vide pour un compte ouvert en ligne.';

-- l'espace s'ouvre à la signature (ou au premier règlement par carte), sans mot de passe ; relais ou formule à l'année
create or replace function public.espace_ouvrir(p_projet uuid, p_user uuid) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare p projet; org uuid; q profil; fo text; md text;
begin
  select * into p from projet where id = p_projet for update;
  if p.marque <> 'fill' or p.proc not in ('relais','fill') or p.statut <> 'actif' or not p.suivi ? 'accord' then raise exception 'commande non signée'; end if;
  if p.champs ? 'organisation' then return (p.champs->>'organisation')::uuid; end if;
  md := p.suivi->'accord'->>'mode'; if p.proc = 'fill' and md = 'carte' and not p.suivi ? 'paye' then raise exception 'premier mois non réglé'; end if;
  fo := case when p.proc = 'relais' then 'relais' else (select f.id from formule f where f.offre_id = offre_active() and f.id <> 'relais' and (coalesce((p.devis->>'mensuel')::numeric, 0) = f.prix or lower(p.objet) = f.id) limit 1) end;
  if fo is null then raise exception 'formule introuvable sur le devis'; end if;
  select * into q from profil where id = p_user;
  if q.id is not null and (q.role in ('admin','producteur') or exists (select 1 from organisation where id = q.organisation_id and statut <> 'resiliee' and coalesce(fin, prive.aujourdhui()) >= prive.aujourdhui())) then raise exception 'cette adresse a déjà un espace Fill ouvert'; end if;
  insert into organisation (nom, type, formule, debut, engagement_mois, statut, siret, numero_engagement, code_service, adresse_facturation, essai, relais_semaine, accord, virement_le)
    values (coalesce(nullif(trim(p.structure),''), p.contact, 'Fill'), case when p.type_client = 'public' then 'collectivite' else 'entreprise' end, fo, prive.aujourdhui(), 6, 'a_activer', p.siret, p.engagement, p.code_service, p.adresse, p.essai, fo = 'relais' and coalesce((p.devis->>'mensuel')::numeric, 0) = 0, md, case when fo <> 'relais' and md = 'virement' and p.type_client <> 'public' then now() end)
    returning id into org;
  update projet set champs = champs || jsonb_build_object('organisation', org), maj = now(), suivi = case when fo = 'relais' then suivi || jsonb_build_object('passation', coalesce(suivi->>'passation', replace(gen_random_uuid()::text,'-',''))) else suivi end where id = p.id;
  if fo = 'relais' then update organisation set dossier_url = 'https://dossiers.studioes.fr/relais/#' || (select suivi->>'passation' from projet where id = p.id) || '.f' where id = org; end if;
  if q.id is null then insert into profil (id, nom, email, fonction, telephone, role, organisation_id) values (p_user, coalesce(nullif(trim(p.contact),''), p.suivi->'accord'->>'nom', p.structure), lower(p.email), p.fonction, p.tel, 'referent', org);
  else update profil set organisation_id = org, role = 'referent', actif = true where id = q.id; end if;
  if fo = 'relais' and exists (select 1 from projet_evenement where projet_id = p.id and cle = 'prise') then perform _activer(org); update organisation set fin = relais_fin(p, coalesce(anniversaire, prive.aujourdhui())) where id = org and fin is null; end if;
  return org;
end $$;

-- une entreprise à l'année : ses unités arrivent quand le premier mois est réglé et le brief reçu, dans n'importe quel ordre
create or replace function public.fill_demarrer(p_projet uuid) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare o organisation;
begin
  select o2.* into o from projet p join organisation o2 on o2.id = (p.champs->>'organisation')::uuid where p.id = p_projet and p.proc = 'fill' and p.suivi ? 'accord' and o2.statut = 'a_activer' for update of o2;
  if o.id is null or o.type <> 'entreprise' or o.brief is null or not exists (select 1 from projet_evenement where projet_id = p_projet and cle = 'acompte') then return false; end if;
  update organisation set premier_mode = case when o.accord = 'carte' then 'carte' else 'virement' end where id = o.id;
  perform _activer(o.id); perform creation_appel(jsonb_build_object('action', 'notifier', 'evenement', 'paiement', 'organisation', o.id)); return true;
end $$;
create or replace function public.fill_demarre_seul() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin perform fill_demarrer(new.projet_id); return null; exception when others then raise warning 'fill_demarre_seul : %', sqlerrm; return null; end $$;
drop trigger if exists fill_demarre_seul on public.projet_evenement;
create trigger fill_demarre_seul after insert on public.projet_evenement for each row when (new.cle in ('acompte','cadrage')) execute function public.fill_demarre_seul();

-- une ligne du brief devient une demande, au nom du référent
create or replace function public.brief_demander(p_org uuid, p_titre text, p_lignes jsonb, p_parution date, p_brief text) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare moi profil; org organisation; off text := offre_active(); u int; urg record; nouvel uuid;
begin
  select * into org from organisation where id = p_org and statut <> 'resiliee'; select * into moi from profil where organisation_id = org.id and role = 'referent' and actif order by creee limit 1;
  if moi.id is null then raise exception 'espace introuvable'; end if;
  insert into demande (organisation_id, auteur_id, titre, offre_id, urgente, parution, brief) values (org.id, moi.id, p_titre, off, false, p_parution, coalesce(p_brief, '')) returning id into nouvel;
  u := _ecrire_lignes(nouvel, org, off, p_lignes); select * into urg from _urgence(org, off, false, nouvel); perform _verifier_place(org.id, nouvel, u + urg.unites);
  update demande set unites = u + urg.unites, urgence_incluse = urg.incluse where id = nouvel;
  insert into historique (demande_id, organisation_id, statut, par) values (nouvel, org.id, 'deposee', moi.id);
  insert into journal (organisation_id, acteur, action, cible, details) values (org.id, moi.id, 'depot', nouvel::text, jsonb_build_object('unites', u + urg.unites, 'canal', 'brief'));
  return nouvel;
end $$;

-- les canaux déclarés dans le brief ; un accès déjà donné ou vérifié n'est jamais défait
create or replace function public.brief_canaux(p_org uuid, p_can text[], p_pub text, p_par uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare c text; s text;
begin
  if coalesce(array_length(p_can, 1), 0) = 0 then return; end if;
  foreach c in array array['facebook','instagram','linkedin','site','newsletter','google','panneau','appli'] loop
    continue when c in ('panneau','appli') and not c = any(p_can);
    s := case when not c = any(p_can) then 'sans_objet' when p_pub = 'client' then 'client' else 'a_donner' end;
    insert into acces_compte (organisation_id, canal, statut, par, maj) values (p_org, c, s, p_par, now())
    on conflict (organisation_id, canal) do update set statut = excluded.statut, par = excluded.par, maj = now() where acces_compte.statut not in ('donne','verifie') and acces_compte.statut <> excluded.statut;
  end loop;
end $$;

-- ce que l'espace lit et change lui-même (le référent, connecté)
create or replace function public.mon_projet() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('jeton', p.jeton, 'devis', p.devis->>'num', 'signe', p.suivi ? 'accord') from projet p where p.id = (_fill_projet(mon_organisation())).id and mon_role() = 'referent' $$;
create or replace function public.mon_relais() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select relais_etat(p.id) from projet p where p.id = (_fill_projet(mon_organisation())).id and p.proc = 'relais' and mon_role() = 'referent' $$;
create or replace function public.mon_relais_fin(p_fin date) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare p projet; begin if mon_role() is distinct from 'referent' then raise exception 'La date de fin se choisit avec le référent'; end if;
  p := _fill_projet(mon_organisation()); if p.id is null or p.proc <> 'relais' then raise exception 'Relais introuvable'; end if;
  return relais_choisir_fin(p.id, p_fin, (select nom from profil where id = auth.uid())); end $$;
create or replace function public.regler_valideur(p_nom text default null, p_email text default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare n text := left(trim(coalesce(p_nom, '')), 120); m text := lower(left(trim(coalesce(p_email, '')), 160)); o uuid := mon_organisation();
begin if mon_role() is distinct from 'referent' then raise exception 'Seul le référent choisit qui valide'; end if;
  if m <> '' and (length(n) < 3 or m !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$') then raise exception 'Indiquez son nom et son adresse mail'; end if;
  update organisation set valideur = case when m = '' then null else jsonb_build_object('nom', n, 'email', m) end where id = o;
  perform journaliser(o, 'valideur', o::text, jsonb_build_object('nom', nullif(n, ''))); end $$;

-- une seule conversation : ce qui s'écrit dans l'espace arrive dans Hors-champ, et la réponse revient dans l'espace
create or replace function public.question_vers_projet() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare a profil; p uuid;
begin
  if pg_trigger_depth() > 1 then return null; end if;
  select * into a from profil where id = new.auteur_id; if a.role not in ('referent','contributeur') then return null; end if;
  p := (_fill_projet(new.organisation_id)).id; if p is null then return null; end if;
  perform projet_noter(p, 'question', 'client', 'Il t''a écrit depuis son espace.', jsonb_strip_nulls(jsonb_build_object('message', left(new.texte, 6000), 'par', 'espace', 'de', case when a.role <> 'referent' then a.nom || ' (' || a.email || ')' end))); return null;
exception when others then raise warning 'question_vers_projet : %', sqlerrm; return null; end $$;
drop trigger if exists question_vers_projet on public.question;
create trigger question_vers_projet after insert on public.question for each row execute function public.question_vers_projet();
create or replace function public.projet_vers_question() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare o uuid; a uuid; t text := trim(coalesce(new.detail->>'message', ''));
begin
  if t = '' or new.detail->>'par' = 'espace' then return null; end if;
  select (champs->>'organisation')::uuid into o from projet where id = new.projet_id and marque = 'fill'; if o is null then return null; end if;
  if new.cle = 'question' then select id into a from profil where organisation_id = o and role = 'referent' and actif order by creee limit 1; else select id into a from profil where role = 'admin' and actif order by creee limit 1; end if; if a is null then return null; end if;
  insert into question (organisation_id, auteur_id, texte) values (o, a, left(t || case when jsonb_typeof(new.detail->'pieces') = 'array' then E'\n\n' || (select 'Joint : ' || string_agg(x->>'nom', ', ') from jsonb_array_elements(new.detail->'pieces') x) else '' end, 8000)); return null;
exception when others then raise warning 'projet_vers_question : %', sqlerrm; return null; end $$;
drop trigger if exists projet_vers_question on public.projet_evenement;
create trigger projet_vers_question after insert on public.projet_evenement for each row when (new.cle = 'question' or new.qui = 'toi' and new.detail->>'fil' = '1') execute function public.projet_vers_question();

CREATE OR REPLACE FUNCTION public.fill_facturer(p_org uuid DEFAULT NULL::uuid, p_jour date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o organisation; p projet; f formule; rf record; x record; base jsonb; r jsonb; s jsonb := '[]'; j date := coalesce(p_jour, prive.aujourdhui()); per text; prem text; deb date; un text; l jsonb; hf jsonb;
begin
  for o in select * from organisation where not essai and (p_org is null or id = p_org) and (statut = 'active' or statut = 'a_activer' and type = 'entreprise' and virement_le is not null) loop
    p := _fill_projet(o.id); if p.id is null then continue; end if;
    select * into f from formule where offre_id = offre_active() and id = o.formule;
    select nom, email into rf from profil where organisation_id = o.id and actif order by role = 'referent' desc, creee limit 1;
    un := f.unites || ' unités de production';
    base := jsonb_build_object('marque', 'fill', 'projet_id', p.id, 'essai', p.essai or projet_essai(rf.email), 'organisation', o.id, 'client', jsonb_build_object('structure', o.nom, 'contact', rf.nom, 'email', rf.email, 'siret', coalesce(o.siret, p.siret),
      'adresse', coalesce(nullif(trim(o.adresse_facturation),''), p.adresse), 'type', case when o.type = 'collectivite' then 'public' else 'prive' end, 'engagement', coalesce(o.numero_engagement, p.engagement), 'code_service', coalesce(o.code_service, p.code_service)));
    if o.type = 'entreprise' then
      -- le premier mois ; une commande passée sur devis l'a déjà facturé (fonction « projet »)
      if not (p.suivi ? 'accord') then
        r := facture_emettre(base || jsonb_build_object('cle', 'fill:' || o.id || ':premier', 'quoi', 'ouverture', 'montant', f.prix, 'reste', 0, 'jours', 15, 'periode', case when o.statut = 'active' then periode_org(o.id, o.anniversaire) end,
          'payee_le', case when o.statut = 'active' then o.anniversaire end, 'moyen', case when o.statut = 'active' then coalesce(o.premier_mode, 'carte') end,
          'lignes', jsonb_build_array(jsonb_build_object('l', 'Fill, formule ' || f.nom || ', premier mois', 'd', _fill_detail(o.formule, f.unites, case when o.statut = 'active' then _du_au(o.anniversaire, fin_periode_org(o.id, periode_org(o.id, o.anniversaire))) else 'un mois, à compter du règlement' end, 'Sans engagement au-delà de ce premier mois'), 'q', 1, 'pu', f.prix))));
        if r ? 'num' and not r ? 'deja' then s := s || jsonb_build_array(r - 'emetteur' - 'client' - 'lignes'); end if;
      end if;
      if o.statut = 'active' then
        prem := periode_org(o.id, o.anniversaire);
        -- les mois suivants
        if not o.relais_semaine and o.formule <> 'relais' then
          for per in select distinct q from unnest(array[periode_org(o.id, j), periode_org(o.id, j + 7)]) q order by q loop
            deb := debut_periode_org(o.id, per);
            continue when per = prem or (o.fin is not null and deb > o.fin) or exists (select 1 from mensualite where organisation_id = o.id and periode = per);
            r := facture_emettre(base || jsonb_build_object('cle', 'fill:' || o.id || ':' || per, 'quoi', 'abonnement', 'periode', per, 'montant', f.prix, 'reste', 0, 'jours', greatest(0, deb - prive.aujourdhui()),
              'lignes', jsonb_build_array(jsonb_build_object('l', 'Fill, formule ' || f.nom, 'd', _fill_detail(o.formule, f.unites, _du_au(deb, fin_periode_org(o.id, per))), 'q', 1, 'pu', f.prix))));
            if r ? 'num' and not r ? 'deja' then s := s || jsonb_build_array(r - 'emetteur' - 'client' - 'lignes'); end if;
          end loop;
        end if;
        -- réglé avant d'avoir été facturé
        for x in select * from mensualite m where m.organisation_id = o.id and m.montant > 0 and not exists (select 1 from facture_emise e where e.cle = 'fill:' || o.id || ':' || m.periode) order by m.regle_le loop
          deb := debut_periode_org(o.id, x.periode);
          r := facture_emettre(base || jsonb_build_object('cle', 'fill:' || o.id || ':' || x.periode, 'quoi', 'abonnement', 'periode', x.periode, 'montant', x.montant, 'reste', 0, 'payee_le', (x.regle_le at time zone 'Europe/Paris')::date, 'moyen', x.mode,
            'lignes', jsonb_build_array(jsonb_build_object('l', 'Fill, formule ' || f.nom, 'd', _fill_detail(o.formule, case when x.periode ~ 'S' then f.unites_semaine else f.unites end, _du_au(deb, fin_periode_org(o.id, x.periode))), 'q', 1, 'pu', x.montant))));
          if r ? 'num' and not r ? 'deja' then s := s || jsonb_build_array(r - 'emetteur' - 'client' - 'lignes'); end if;
        end loop;
        for x in select c.* from commande c where c.organisation_id = o.id and c.statut = 'payee' and not exists (select 1 from facture_emise e where e.cle = 'fill:cmd:' || c.id) order by c.creee loop
          r := facture_emettre(base || jsonb_build_object('cle', 'fill:cmd:' || x.id, 'quoi', 'unites', 'montant', x.total, 'reste', 0, 'payee_le', j, 'moyen', case when x.stripe_session is null then 'virement' else 'carte' end,
            'lignes', jsonb_build_array(jsonb_build_object('l', 'Fill, unités supplémentaires', 'd', 'Créditées dès le règlement.', 'q', x.unites, 'pu', x.prix_unitaire))));
          if r ? 'num' and not r ? 'deja' then s := s || jsonb_build_array(r - 'emetteur' - 'client' - 'lignes'); end if;
        end loop;
      end if;
    end if;
    -- relevés de fin de période : tout pour une collectivité, seulement ce qui a dépassé le forfait pour une entreprise
    for x in select * from facture q where q.organisation_id = o.id and q.date > '2026-12-23' order by q.periode loop
      if o.type = 'collectivite' then
        continue when o.formule = 'relais' and p.suivi ? 'accord' and coalesce((p.devis->>'total')::numeric, 0) > 0;
        -- mois écourté : la date de fin, et la semaine commencée
        if o.formule = 'relais' and o.fin is not null and o.fin < fin_periode_org(o.id, x.periode) then x.lignes := jsonb_set(x.lignes, '{0,au}', to_jsonb(o.fin)); p.devis := p.devis || jsonb_build_object('mensuel', least(ceil((o.fin - debut_periode_org(o.id, x.periode) + 1) / 7.0) * f.prix_semaine, coalesce(nullif((p.devis->>'mensuel')::numeric, 0), f.prix))); end if;
        select jsonb_agg(jsonb_build_object('l', case when k->>'libelle' like 'Abonnement Fill%' then 'Fill, formule ' || f.nom else k->>'libelle' end, 'q', coalesce((k->>'quantite')::int, 1), 'pu', round((k->>'total')::numeric / greatest(1, coalesce((k->>'quantite')::int, 1)), 2),
          'd', case when k ? 'du' then _fill_detail(o.formule, f.unites, _du_au((k->>'du')::date, (k->>'au')::date)) else '' end)) into l from jsonb_array_elements(x.lignes) k where (k->>'total')::numeric > 0;
        -- au prix signé
        if o.formule = 'relais' and p.suivi ? 'accord' and coalesce((p.devis->>'mensuel')::numeric, 0) > 0 and (l->0->>'pu')::numeric = f.prix then
          x.total_ht := x.total_ht - f.prix + (p.devis->>'mensuel')::numeric; l := jsonb_set(l, '{0,pu}', p.devis->'mensuel'); end if;
        r := facture_emettre(base || jsonb_build_object('cle', 'fill:' || o.id || ':' || x.periode, 'quoi', 'abonnement', 'periode', x.periode, 'montant', x.total_ht, 'reste', 0, 'jours', 30, 'lignes', l));
      else
        select k into hf from jsonb_array_elements(x.lignes) k where k->>'libelle' = 'Unités hors forfait' limit 1; continue when hf is null;
        r := facture_emettre(base || jsonb_build_object('cle', 'fill:' || o.id || ':' || x.periode || ':plus', 'quoi', 'unites', 'periode', x.periode, 'montant', (hf->>'total')::numeric, 'reste', 0, 'jours', 15,
          'lignes', jsonb_build_array(jsonb_build_object('l', 'Fill, unités au-delà du forfait', 'd', 'Accordées en cours de période, ' || _du_au(debut_periode_org(o.id, x.periode), fin_periode_org(o.id, x.periode)) || '.', 'q', (hf->>'quantite')::int, 'pu', round((hf->>'total')::numeric / (hf->>'quantite')::int, 2)))));
      end if;
      if r ? 'num' and not r ? 'deja' then s := s || jsonb_build_array(r - 'emetteur' - 'client' - 'lignes'); end if;
    end loop;
  end loop;
  return s;
end $function$;

CREATE OR REPLACE FUNCTION public.creation_jointes(p_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'nom', h.nom, 'livrable', h.livrable, 'mime', h.mime, 'taille', length(h.octets)) order by h.ordre, h.cree), '[]') from hc_piece h
  where h.genre = 'jointe' and (h.creation_id = p_id or h.projet_id = (select projet_id from creation where id = p_id)
    or h.projet_id in (select p.id from creation c join demande d on d.id = c.demande_id join projet p on p.champs->>'organisation' = d.organisation_id::text and p.proc in ('relais','fill') where c.id = p_id)) $function$;

CREATE OR REPLACE FUNCTION public.fill_boite()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object('lu', now(),
    'demandes', (select coalesce(jsonb_agg(x order by x.maj desc), '[]') from (
      select d.id, d.numero, d.titre, d.statut, d.unites, d.urgente, d.livraison, d.parution, d.creee, greatest(d.maj, (select max(m.creee) from message m where m.demande_id = d.id)) maj, o.id org, o.nom, o.essai, f.nom auteur, _fill_attend(d.id) attend, a.motif, c.id creation, c.statut cr, c.tour,
        (select h.id from hc_piece h where h.creation_id = c.id and h.genre = 'apercu' and h.mime like 'image/%' order by h.ordre limit 1) apercu,
        (select jsonb_agg(q.nom || case when l.quantite > 1 then ' × ' || l.quantite else '' end order by l.unites desc) from demande_ligne l join prestation q on q.offre_id = l.offre_id and q.id = l.prestation where l.demande_id = d.id) livrables,
        (select max(v.le) from demande_vue v where v.demande_id = d.id) vu
      from demande d join organisation o on o.id = d.organisation_id left join profil f on f.id = d.auteur_id left join creation c on c.demande_id = d.id left join demande_arbitrage a on a.demande_id = d.id
      where d.maj > now() - interval '120 days' or d.statut not in ('livree','annulee')) x),
    'commandes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'org', o.id, 'nom', o.nom, 'type', o.type, 'essai', o.essai, 'unites', c.unites, 'total', c.total, 'statut', c.statut, 'creee', c.creee, 'engagement', c.numero_engagement, 'bon', c.bon_commande is not null, 'auteur', f.nom) order by c.creee desc), '[]') from commande c join organisation o on o.id = c.organisation_id left join profil f on f.id = c.auteur_id where c.statut in ('a_valider','a_payer') or c.creee > now() - interval '60 days'),
    'acces', (select coalesce(jsonb_agg(jsonb_build_object('org', o.id, 'nom', o.nom, 'essai', o.essai, 'canal', a.canal, 'statut', a.statut, 'note', a.note, 'maj', a.maj) order by a.maj desc), '[]') from acces_compte a join organisation o on o.id = a.organisation_id where a.statut = 'donne'),
    'orgs', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'nom', o.nom, 'type', o.type, 'essai', o.essai, 'statut', o.statut, 'formule', o.formule, 'engagement', o.numero_engagement, 'bon', o.bon_commande is not null or o.accord in ('signature','bon'), 'accord', o.accord, 'brief', o.brief is not null, 'creee', o.creee, 'regle', exists (select 1 from mensualite m where m.organisation_id = o.id and m.periode = case when o.relais_semaine then semaine_org(o.id) else periode_org(o.id) end), 'prix', (select case when o.relais_semaine then f.prix_semaine else f.prix end from formule f where f.offre_id = offre_active() and f.id = o.formule), 'mail', o.alias_mail, 'unites', case when o.statut = 'active' then _fill_unites(o.id) end, 'equipe', (select jsonb_agg(jsonb_build_object('nom', p.nom, 'fonction', p.fonction, 'email', p.email, 'tel', p.telephone, 'role', p.role) order by p.role = 'referent' desc, p.creee) from profil p where p.organisation_id = o.id and p.actif)) order by o.nom), '[]') from organisation o where o.statut <> 'resiliee')) $function$;

CREATE OR REPLACE FUNCTION public.mes_factures()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'num', e.num, 'quoi', e.quoi, 'date', e.date, 'montant', e.montant, 'echeance', e.echeance, 'payee_le', e.payee_le, 'du', case when e.periode is not null then debut_periode_org(e.organisation_id, e.periode) end, 'au', case when e.periode is not null then fin_periode_org(e.organisation_id, e.periode) end) order by e.cree desc), '[]')
  from facture_emise e where (e.organisation_id = mon_organisation() or e.projet_id = (_fill_projet(mon_organisation())).id) and mon_role() = 'referent' and e.pdf is not null $function$;

CREATE OR REPLACE FUNCTION public.ma_facture(p_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select facture_pdf(e.id) from facture_emise e where e.id = p_id and (e.organisation_id = mon_organisation() or e.projet_id = (_fill_projet(mon_organisation())).id) and mon_role() = 'referent' $function$;

CREATE OR REPLACE FUNCTION public.relais_depuis_commande()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c jsonb := new.champs; p uuid; sm int := least(12, coalesce(nullif(regexp_replace(coalesce(c->>'semaines',''),'\D','','g'),'')::int, 0)); mo int := least(12, coalesce(nullif(regexp_replace(coalesce(c->>'mois',''),'\D','','g'),'')::int, 0)); f formule; dv jsonb; em text := lower(trim(coalesce(c->>'email',''))); ty text; du text; deb date; es boolean;
begin
  if new.origine <> 'https://dossiers.studioes.fr' or c->>'source' is distinct from 'commande' or c->>'marque' is distinct from 'fill' or coalesce(c->>'formule','') not in ('relais','essentiel','regulier','soutenu') or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return new; end if;
  if exists (select 1 from projet where ref = 'commande:' || (c->>'reference')) then return new; end if;
  select * into f from formule where offre_id = offre_active() and id = c->>'formule'; if f.id is null then return new; end if; ty := case when c->>'type' = 'entreprise' then 'prive' else 'public' end; es := projet_essai(em);
  if mo > 0 then sm := 0; elsif sm < 2 then mo := 1; sm := 0; end if;
  du := case when mo > 0 then mo || ' mois' else sm || ' semaines' end; if c->>'debut' ~ '^\d{4}-\d{2}-\d{2}$' then deb := (c->>'debut')::date; end if;
  dv := jsonb_build_object('num', c->>'reference', 'date', prive.aujourdhui(), 'lignes', jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('l', 'Relais, ' || du, 'd', case when mo > 0 then f.unites || ' unités par mois, passation comprise.' else f.unites_semaine || ' unités par semaine, passation comprise.' end,
      'p', case when mo > 0 then f.prix else f.prix_semaine end, 'q', case when mo > 0 then 1 else sm end, 'mois', case when mo > 0 then true end))), 'total', case when mo > 0 then 0 else sm * f.prix_semaine end, 'mensuel', case when mo > 0 then f.prix else 0 end);
  if f.id <> 'relais' then du := f.nom; dv := jsonb_build_object('num', c->>'reference', 'date', prive.aujourdhui(), 'total', 0, 'mensuel', f.prix, 'lignes', jsonb_build_array(jsonb_build_object('l', 'Fill, formule ' || f.nom, 'd', f.unites || ' unités par mois.', 'p', f.prix, 'q', 1, 'mois', true))); end if;
  insert into projet (marque, proc, entree, structure, contact, fonction, email, siret, code_service, engagement, type_client, source, champs, devis, suivi, fiche_hc, ref, essai)
  values ('fill', case when f.id = 'relais' then 'relais' else 'fill' end, 'dossier', left(c->>'structure',120), left(c->>'nom',120), left(c->>'fonction',120), em, nullif(regexp_replace(coalesce(c->>'siret',''),'\D','','g'),''), nullif(left(c->>'code_service',60),''), nullif(left(c->>'engagement',60),''), ty, 'dossier:' || coalesce(c->>'dossier',''), jsonb_build_object('reference', c->>'reference', 'commande', new.id), dv,
    jsonb_strip_nulls(jsonb_build_object('debut_signe', deb, 'bon', c->>'page', 'accord', jsonb_build_object('nom', c->>'nom', 'fonction', c->>'fonction', 'mode', case when ty = 'public' then 'signature' else 'virement' end, 'le', new.recu_le, 'cgv', c->>'cgv_version', 'email', em, 'ip', new.ip, 'empreinte', c->>'empreinte', 'devis', c->>'reference', 'agent', left(c->>'navigateur',160)))),
    nullif(c->>'fiche',''), 'commande:' || (c->>'reference'), es) returning id into p;
  perform projet_noter(p, 'devis', 'auto', 'Commande préparée dans son dossier.', '{}', false);
  if f.id <> 'relais' then
    insert into projet_mail (projet_id, cle, prevu) values (p, case when ty = 'public' then 'confirme' else 'virement' end, now()), (p, 'rappel_cadrage1', (ajouter_ouvres(prive.aujourdhui(), 3) + time '09:07') at time zone 'Europe/Paris'), (p, 'rappel_cadrage2', (ajouter_ouvres(prive.aujourdhui(), 8) + time '09:07') at time zone 'Europe/Paris');
    perform projet_noter(p, 'accord', 'client', 'Formule ' || f.nom || ' signée en ligne par ' || (c->>'nom') || '. Il remplit maintenant son brief dans son espace.', '{}', false);
    perform projet_appel('{"action":"tournee"}'); return new;
  end if;
  insert into projet_mail (projet_id, cle, prevu) values (p, 'relais_ouvert', now()), (p, 'relais_visio', (ajouter_ouvres(prive.aujourdhui(), 2) + time '09:07') at time zone 'Europe/Paris');
  perform projet_noter(p, 'accord', 'client', 'Relais de ' || du || ' signé en ligne par ' || (c->>'nom') || '. Il remplit maintenant son brief dans son espace, ou choisit une visio.', '{}', false);
  perform projet_appel('{"action":"tournee"}');
  return new;
exception when others then raise warning 'relais_depuis_commande : %', sqlerrm; return new; end $function$;

revoke all on function public.espace_ouvrir(uuid,uuid), public.fill_demarrer(uuid), public.fill_demarre_seul(), public.brief_demander(uuid,text,jsonb,date,text), public.brief_canaux(uuid,text[],text,uuid), public.mon_projet(), public.mon_relais(), public.mon_relais_fin(date), public.regler_valideur(text,text), public.question_vers_projet(), public.projet_vers_question() from public, anon, authenticated;
grant execute on function public.espace_ouvrir(uuid,uuid), public.fill_demarrer(uuid), public.brief_demander(uuid,text,jsonb,date,text), public.brief_canaux(uuid,text[],text,uuid) to service_role;
grant execute on function public.mon_projet(), public.mon_relais(), public.mon_relais_fin(date), public.regler_valideur(text,text) to authenticated, service_role;
