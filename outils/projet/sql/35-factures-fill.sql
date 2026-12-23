-- Les factures de Fill partent seules : premier mois, chaque mois, unités en plus, fin de période pour les collectivités.
-- Une facture par clé (fill:<organisation>:<période>), donc jamais deux fois la même. La fonction « projet » fait le PDF et l'envoi.
alter table public.facture_emise add column if not exists organisation_id uuid references public.organisation(id) on delete set null, add column if not exists periode text;
alter table public.facture_emise drop constraint if exists facture_emise_quoi_check;
alter table public.facture_emise add constraint facture_emise_quoi_check check (quoi = any (array['acompte','solde','commande','echeance','suivi','mois','total','avoir','ouverture','abonnement','unites']));
alter table public.organisation add column if not exists virement_le timestamptz, add column if not exists premier_mode text;

create or replace function public.projet_essai(e text) returns boolean language sql immutable set search_path to 'public' as $$
  select lower(coalesce(e,'')) ~ '^(contact|ewen|verification|fill)@studioes\.fr$|^(studio\.es|ewen\.splt)(\+[a-z0-9]+)?@outlook\.fr$|^studioes29@gmail\.com$|@(test|example)\.|\.example$|^test@' $$;

create or replace function public._du_au(a date, b date) returns text language sql immutable set search_path to 'public' as $$
  with m as (select array['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'] t),
  j as (select case when extract(day from a) = 1 then '1er' else extract(day from a)::int::text end || ' ' || t[extract(month from a)::int] || case when extract(year from a) <> extract(year from b) then ' ' || extract(year from a)::int else '' end x,
    case when extract(day from b) = 1 then '1er' else extract(day from b)::int::text end || ' ' || t[extract(month from b)::int] || ' ' || extract(year from b)::int y from m)
  select 'du ' || x || ' au ' || y from j $$;

-- la fiche de suivi d'une structure
create or replace function public._fill_projet(o uuid) returns projet language sql stable security definer set search_path to 'public' as $$
  select p.* from projet p where p.champs->>'organisation' = o::text order by p.cree desc limit 1 $$;

create or replace function public.facture_emettre(d jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r facture_emise; auj date := (now() at time zone 'Europe/Paris')::date; es boolean := coalesce((d->>'essai')::boolean,false); pre text; n int; em jsonb; paye boolean := nullif(d->>'payee_le','') is not null;
begin
  perform pg_advisory_xact_lock(hashtext('facture_emise'));
  select * into r from facture_emise where cle = d->>'cle';
  if found then return to_jsonb(r) - 'pdf' || jsonb_build_object('deja', true, 'pret', r.pdf is not null); end if;
  em := coalesce((select valeur::jsonb from reglage where cle = 'emetteur'), '{}');
  if coalesce(em->>'adresse','') = '' or (not paye and d->>'quoi' <> 'avoir' and coalesce(em->>'iban','') = '') then return jsonb_build_object('manque', 'rib'); end if;
  if coalesce((d->>'montant')::numeric,0) <= 0 then return jsonb_build_object('manque', 'montant'); end if;
  if paye or d->>'quoi' = 'avoir' then em := em - 'iban' - 'bic'; end if;
  pre := case when es then 'ESSAI-' else 'F-' || to_char(auj,'YYYY') || '-' end;
  select coalesce(max(substr(num, length(pre) + 1)::int), 0) + 1 into n from facture_emise where num like pre || '%';
  insert into facture_emise (num, cle, marque, projet_id, essai, quoi, date, echeance, montant, reste, lignes, totaux, client, emetteur, devis, devis_le, payee_le, moyen, avoir_de, organisation_id, periode)
  values (pre || lpad(n::text, greatest(3, length(n::text)), '0'), d->>'cle', coalesce(d->>'marque','studio'), (d->>'projet_id')::uuid, es, d->>'quoi', auj,
    case when not paye and (d->>'jours') is not null then auj + (d->>'jours')::int end, (d->>'montant')::numeric, (d->>'reste')::numeric, coalesce(d->'lignes','[]'), nullif(d->'totaux','null'), d->'client', em,
    d->>'devis', (d->>'devis_le')::date, (nullif(d->>'payee_le',''))::date, d->>'moyen', (d->>'avoir_de')::uuid, (d->>'organisation')::uuid, d->>'periode') returning * into r;
  return to_jsonb(r) - 'pdf' || jsonb_build_object('pret', false);
end $$;

create or replace function public.facture_avoir(p_id uuid, p_motif text default '') returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare o facture_emise; r jsonb;
begin
  select * into o from facture_emise where id = p_id; if not found or o.quoi = 'avoir' then return '{"ok":false}'; end if;
  r := facture_emettre(jsonb_build_object('cle', 'avoir:' || o.id, 'marque', o.marque, 'projet_id', o.projet_id, 'essai', o.essai, 'quoi', 'avoir', 'montant', o.montant, 'client', o.client, 'devis', o.devis, 'devis_le', o.devis_le, 'avoir_de', o.id, 'organisation', o.organisation_id, 'periode', o.periode,
    'lignes', jsonb_build_array(jsonb_build_object('l', 'Annulation de la facture ' || o.num, 'd', concat_ws(' ', 'Facture du ' || to_char(o.date,'DD/MM/YYYY') || ', annulée en totalité.', nullif(trim(p_motif),'')), 'pu', o.montant))));
  perform projet_appel('{"action":"tournee"}'); return r || '{"ok":true}';
end $$;

-- ce qu'il faut facturer maintenant. Sept jours avant chaque échéance pour une entreprise, dès le règlement s'il est déjà là,
-- à la fin de la période pour une collectivité (relevé fait chaque nuit par traiter_echeances).
create or replace function public.fill_facturer(p_org uuid default null, p_jour date default null) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare o organisation; p projet; f formule; rf record; x record; base jsonb; r jsonb; s jsonb := '[]'; j date := coalesce(p_jour, prive.aujourdhui()); per text; prem text; deb date; un text; l jsonb; hf jsonb;
begin
  for o in select * from organisation where not essai and (p_org is null or id = p_org) and (statut = 'active' or statut = 'a_activer' and type = 'entreprise' and virement_le is not null) loop
    p := _fill_projet(o.id); if p.id is null then continue; end if;
    select * into f from formule where offre_id = offre_active() and id = o.formule;
    select nom, email into rf from profil where organisation_id = o.id and actif order by role = 'referent' desc, creee limit 1;
    un := f.unites || ' unités de production';
    base := jsonb_build_object('marque', 'fill', 'projet_id', p.id, 'essai', p.essai or projet_essai(rf.email), 'organisation', o.id, 'client', jsonb_build_object('structure', o.nom, 'contact', rf.nom, 'email', rf.email, 'siret', o.siret,
      'adresse', coalesce(nullif(trim(o.adresse_facturation),''), p.adresse), 'type', case when o.type = 'collectivite' then 'public' else 'prive' end, 'engagement', o.numero_engagement, 'code_service', o.code_service));
    if o.type = 'entreprise' then
      -- le premier mois ; un relais accepté sur devis l'a déjà réglé avec sa commande
      if not (o.formule = 'relais' and p.suivi ? 'accord') then
        r := facture_emettre(base || jsonb_build_object('cle', 'fill:' || o.id || ':premier', 'quoi', 'ouverture', 'montant', f.prix, 'reste', 0, 'jours', 15, 'periode', case when o.statut = 'active' then periode_org(o.id, o.anniversaire) end,
          'payee_le', case when o.statut = 'active' then o.anniversaire end, 'moyen', case when o.statut = 'active' then coalesce(o.premier_mode, 'carte') end,
          'lignes', jsonb_build_array(jsonb_build_object('l', 'Fill, formule ' || f.nom || ', premier mois', 'd', un || case when o.statut = 'active' then ', ' || _du_au(o.anniversaire, fin_periode_org(o.id, periode_org(o.id, o.anniversaire))) else ', à compter du règlement' end || '. Sans engagement au-delà de ce premier mois.', 'q', 1, 'pu', f.prix))));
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
              'lignes', jsonb_build_array(jsonb_build_object('l', 'Fill, formule ' || f.nom, 'd', upper(left(_du_au(deb, fin_periode_org(o.id, per)), 1)) || substr(_du_au(deb, fin_periode_org(o.id, per)), 2) || '. ' || f.unites || ' unités de production.', 'q', 1, 'pu', f.prix))));
            if r ? 'num' and not r ? 'deja' then s := s || jsonb_build_array(r - 'emetteur' - 'client' - 'lignes'); end if;
          end loop;
        end if;
        -- réglé avant d'avoir été facturé
        for x in select * from mensualite m where m.organisation_id = o.id and m.montant > 0 and not exists (select 1 from facture_emise e where e.cle = 'fill:' || o.id || ':' || m.periode) order by m.regle_le loop
          deb := debut_periode_org(o.id, x.periode);
          r := facture_emettre(base || jsonb_build_object('cle', 'fill:' || o.id || ':' || x.periode, 'quoi', 'abonnement', 'periode', x.periode, 'montant', x.montant, 'reste', 0, 'payee_le', (x.regle_le at time zone 'Europe/Paris')::date, 'moyen', x.mode,
            'lignes', jsonb_build_array(jsonb_build_object('l', 'Fill, formule ' || f.nom, 'd', upper(left(_du_au(deb, fin_periode_org(o.id, x.periode)), 1)) || substr(_du_au(deb, fin_periode_org(o.id, x.periode)), 2) || '. ' || case when x.periode ~ 'S' then f.unites_semaine else f.unites end || ' unités de production.', 'q', 1, 'pu', x.montant))));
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
        continue when o.formule = 'relais' and p.suivi ? 'accord';
        select jsonb_agg(jsonb_build_object('l', case when k->>'libelle' like 'Abonnement Fill%' then 'Fill, formule ' || f.nom else k->>'libelle' end, 'q', coalesce((k->>'quantite')::int, 1), 'pu', round((k->>'total')::numeric / greatest(1, coalesce((k->>'quantite')::int, 1)), 2),
          'd', case when k ? 'du' then upper(left(_du_au((k->>'du')::date, (k->>'au')::date), 1)) || substr(_du_au((k->>'du')::date, (k->>'au')::date), 2) || '. ' || f.unites || ' unités de production.' else '' end)) into l from jsonb_array_elements(x.lignes) k where (k->>'total')::numeric > 0;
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
end $$;

-- les factures Fill pas encore envoyées, avec ce que le mail doit dire
create or replace function public.fill_a_envoyer(p_org uuid default null) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'num', e.num, 'quoi', e.quoi, 'montant', e.montant, 'echeance', e.echeance, 'payee_le', e.payee_le, 'moyen', e.moyen, 'cree', e.cree, 'projet', e.projet_id, 'org', o.id, 'nom', o.nom, 'type', o.type,
      'email', e.client->>'email', 'contact', e.client->>'contact', 'formule', f.nom, 'unites', case when e.quoi = 'unites' then (e.lignes->0->>'q')::int else f.unites end, 'plus', e.cle like '%:plus',
      'du', case when e.periode is not null then debut_periode_org(o.id, e.periode) end, 'au', case when e.periode is not null then fin_periode_org(o.id, e.periode) end,
      'deuxieme', e.quoi = 'abonnement' and o.type = 'entreprise' and o.anniversaire is not null and e.periode = prive._mois_suivant(periode_org(o.id, o.anniversaire)),
      'lien', case when e.quoi = 'abonnement' and o.type = 'entreprise' and e.payee_le is null then 'https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/mensualite?o=' || o.jeton_paiement || '&p=' || e.periode end) order by e.cree), '[]')
  from facture_emise e join organisation o on o.id = e.organisation_id left join formule f on f.offre_id = offre_active() and f.id = o.formule
  where e.envoyee_le is null and e.quoi <> 'avoir' and (p_org is null or o.id = p_org) and not exists (select 1 from facture_emise a where a.avoir_de = e.id) $$;

-- un règlement arrive : sa facture est marquée réglée
create or replace function public.facture_fill_reglee() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  update facture_emise set payee_le = (now() at time zone 'Europe/Paris')::date, moyen = new.mode where organisation_id = new.organisation_id and periode = new.periode and quoi = 'abonnement' and payee_le is null;
  return new;
end $$;
drop trigger if exists facture_fill_reglee on public.mensualite;
create trigger facture_fill_reglee after insert on public.mensualite for each row execute function facture_fill_reglee();

create or replace function public.activer_organisation(p_organisation uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare m text := case when auth.role() = 'service_role' then 'carte' else 'virement' end;
begin
  if not est_admin() and auth.role() <> 'service_role' then raise exception 'Réservé à l''administrateur'; end if;
  update organisation set premier_mode = m where id = p_organisation and statut = 'a_activer';
  perform _activer(p_organisation);
  update facture_emise e set payee_le = o.anniversaire, moyen = o.premier_mode, periode = periode_org(o.id, o.anniversaire) from organisation o where o.id = p_organisation and o.statut = 'active' and e.organisation_id = o.id and e.quoi = 'ouverture' and e.payee_le is null;
end $$;

-- dans l'Espace : payer le premier mois par virement, retrouver ses factures
create or replace function public.ouverture_virement() returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare moi profil; o organisation;
begin
  select * into moi from profil where id = auth.uid() and actif; if moi is null or moi.role <> 'referent' then raise exception 'Le règlement est réservé au référent'; end if;
  update organisation set virement_le = coalesce(virement_le, now()) where id = moi.organisation_id and statut = 'a_activer' and type = 'entreprise' returning * into o;
  if o is null then raise exception 'Votre premier mois est déjà réglé'; end if;
  perform journaliser(o.id, 'virement_demande', o.id::text, '{}'); perform projet_appel('{"action":"tournee"}');
  return jsonb_build_object('email', moi.email);
end $$;
create or replace function public.mes_factures() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'num', e.num, 'quoi', e.quoi, 'date', e.date, 'montant', e.montant, 'echeance', e.echeance, 'payee_le', e.payee_le, 'du', case when e.periode is not null then debut_periode_org(e.organisation_id, e.periode) end, 'au', case when e.periode is not null then fin_periode_org(e.organisation_id, e.periode) end) order by e.cree desc), '[]')
  from facture_emise e where e.organisation_id = mon_organisation() and mon_role() = 'referent' and e.pdf is not null $$;
create or replace function public.ma_facture(p_id uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select facture_pdf(e.id) from facture_emise e where e.id = p_id and e.organisation_id = mon_organisation() and mon_role() = 'referent' $$;

-- un client qui arrive de sa proposition ne retape rien
create or replace function public.projet_prerempli(p_jeton text) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('structure', structure, 'type', case when type_client = 'public' then 'collectivite' else 'entreprise' end, 'siret', siret, 'adresse', adresse, 'nom', contact, 'fonction', fonction, 'email', email, 'tel', tel,
    'formule', (select f.id from formule f where f.offre_id = offre_active() and f.id <> 'relais' and (coalesce(p.devis->>'mensuel','0')::numeric = f.prix or lower(p.objet) = f.id) limit 1))
  from projet p where length(p_jeton) >= 16 and jeton = p_jeton and marque = 'fill' and statut = 'actif' $$;

drop function if exists public.creer_compte(text, text, text, text, text, text, integer, text);
create or replace function public.creer_compte(p_structure text, p_type text, p_siret text, p_nom text, p_fonction text, p_formule text, p_engagement integer, p_telephone text default null, p_adresse text default null, p_jeton text default null) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare org uuid; mail text; ref text;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if exists (select 1 from profil where id = auth.uid()) then raise exception 'Ce compte est déjà rattaché à une structure'; end if;
  if p_type not in ('collectivite','entreprise') then raise exception 'Type de structure inconnu'; end if;
  if not exists (select 1 from formule where offre_id = offre_active() and id = p_formule and id <> 'relais') then raise exception 'Formule inconnue'; end if;
  if p_engagement not in (6, 12) then raise exception 'Engagement de 6 ou 12 mois'; end if;
  if length(trim(p_structure)) < 2 or length(trim(p_nom)) < 2 then raise exception 'Nom manquant'; end if;
  if regexp_replace(coalesce(p_siret, ''), '\D', '', 'g') !~ '^\d{14}$' then raise exception 'SIRET invalide'; end if;
  select email into mail from auth.users where id = auth.uid();
  select nullif(fm.champs->>'reference', '') into ref from formulaire_message fm
    where fm.origine = 'https://dossiers.studioes.fr' and fm.champs->>'source' = 'commande' and fm.champs->>'marque' = 'fill'
      and lower(fm.champs->>'email') = lower(mail) and fm.recu_le > now() - interval '90 days'
    order by fm.recu_le desc limit 1;
  insert into organisation (nom, type, formule, debut, engagement_mois, statut, siret, numero_engagement, adresse_facturation)
    values (trim(p_structure), p_type, p_formule, prive.aujourdhui(), p_engagement, 'a_activer', regexp_replace(p_siret, '\D', '', 'g'), ref, nullif(left(trim(coalesce(p_adresse, '')), 200), ''))
    returning id into org;
  insert into profil (id, nom, email, fonction, telephone, role, organisation_id) values (auth.uid(), trim(p_nom), mail, p_fonction, nullif(trim(coalesce(p_telephone, '')), ''), 'referent', org);
  -- arrivé depuis sa proposition : même fiche de suivi, même si l'adresse mail diffère
  if length(coalesce(p_jeton, '')) >= 16 then update projet set champs = champs || jsonb_build_object('organisation', org), siret = regexp_replace(p_siret, '\D', '', 'g'), adresse = coalesce(nullif(trim(coalesce(p_adresse, '')), ''), adresse) where jeton = p_jeton and marque = 'fill' and statut = 'actif' and not champs ? 'organisation'; end if;
  perform journaliser(org, 'inscription', org::text, jsonb_build_object('formule', p_formule, 'engagement', p_engagement, 'commande_signee', ref));
  return org;
end $$;

create or replace function public.projet_depuis_fill() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare r record; p uuid;
begin
  if new.essai then return new; end if;
  select nom, email, telephone, fonction into r from profil where organisation_id = new.id order by (role = 'referent') desc, creee limit 1;
  select id into p from projet where champs->>'organisation' = new.id::text limit 1;
  if p is null then select id into p from projet where marque = 'fill' and statut = 'actif' and proc in ('fill','relais','message') and not champs ? 'organisation' and lower(email) = lower(r.email) order by cree desc limit 1; end if;
  if p is null then
    insert into projet (marque, proc, entree, structure, contact, fonction, email, tel, siret, adresse, type_client, objet, champs, ref, essai)
    values ('fill', case when new.formule = 'relais' then 'relais' else 'fill' end, 'espace', new.nom, r.nom, r.fonction, lower(r.email), r.telephone, new.siret, new.adresse_facturation, case when new.type = 'collectivite' then 'public' else 'prive' end, new.formule, jsonb_build_object('organisation', new.id), 'org:' || new.id, projet_essai(r.email))
    on conflict (ref) where ref is not null do update set maj = now() returning id into p;
  else
    update projet set champs = champs || jsonb_build_object('organisation', new.id), siret = coalesce(siret, new.siret), adresse = coalesce(adresse, new.adresse_facturation), proc = case when proc = 'message' then 'fill' else proc end where id = p and (not champs ? 'organisation' or siret is null or adresse is null);
  end if;
  if tg_op = 'INSERT' then perform projet_noter(p, 'inscription', 'client', new.nom || ' a ouvert son espace Fill.', '{}', false);
  elsif new.statut = 'active' and old.statut is distinct from 'active' then perform projet_noter(p, 'accord', 'client', 'Abonnement actif : ' || coalesce((select nom from formule where offre_id = offre_active() and id = new.formule), new.formule, '') || '.', '{}', false); end if;
  return new;
exception when others then raise warning 'projet_depuis_fill : %', sqlerrm; return new;
end $$;

-- Hors-champ : « Virement reçu » sur une facture Fill
do $m$ declare t text; begin
  select pg_get_functiondef('public.fill_agir(text,jsonb)'::regprocedure) into t;
  if position($x$action = 'facture'$x$ in t) = 0 then
    t := replace(t, 'declare adm uuid;', 'declare adm uuid; fe facture_emise;');
    t := replace(t, $x$  else raise exception 'action inconnue'; end if;$x$, $x$  elsif action = 'facture' then -- le virement d'une facture Fill est arrivé
    select * into fe from facture_emise where id = i for update; if fe.id is null or fe.organisation_id is null then raise exception 'facture introuvable'; end if; if fe.payee_le is not null then raise exception 'facture déjà réglée'; end if;
    if fe.quoi = 'ouverture' then perform activer_organisation(fe.organisation_id); n := jsonb_build_object('evenement','credit','organisation',fe.organisation_id);
    elsif fe.quoi = 'abonnement' and (select type from organisation where id = fe.organisation_id) = 'entreprise' then perform mensualite_virement(fe.organisation_id, fe.periode); n := jsonb_build_object('evenement','credit','organisation',fe.organisation_id);
    else update facture_emise set payee_le = prive.aujourdhui(), moyen = 'virement' where id = i; if fe.projet_id is not null then perform projet_noter(fe.projet_id, 'regle', 'client', 'Facture ' || fe.num || ' réglée par virement.', '{}', false); end if; end if;
  else raise exception 'action inconnue'; end if;$x$);
    execute t; end if;
end $m$;

do $m$ declare f text; begin
  foreach f in array array['_fill_projet(uuid)','fill_facturer(uuid,date)','fill_a_envoyer(uuid)','facture_emettre(jsonb)','facture_avoir(uuid,text)','fill_agir(text,jsonb)','facture_fill_reglee()','projet_depuis_fill()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f); end loop;
  foreach f in array array['ouverture_virement()','mes_factures()','ma_facture(uuid)','activer_organisation(uuid)','creer_compte(text,text,text,text,text,text,integer,text,text,text)'] loop
    execute format('revoke all on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated, service_role', f); end loop;
end $m$;
grant execute on function public.projet_prerempli(text) to anon, authenticated;
