-- Les factures de Studio ES et de Fill, émises par nos soins (elles l'étaient dans Indy jusqu'au 23 décembre 2026).
-- Une seule suite continue de numéros par année, F-2026-001 ; les commandes d'essai prennent ESSAI-001 et n'y touchent pas.
-- Une facture émise ne change plus et ne se supprime pas : elle se corrige par un avoir.
create table if not exists public.facture_emise (
  id uuid primary key default gen_random_uuid(), num text not null unique, cle text not null unique, marque text not null default 'studio',
  projet_id uuid references public.projet(id) on delete set null, essai boolean not null default false,
  quoi text not null check (quoi in ('acompte','solde','commande','echeance','suivi','mois','total','avoir')),
  date date not null, echeance date, montant numeric not null, reste numeric, lignes jsonb not null, totaux jsonb, client jsonb not null, emetteur jsonb not null,
  devis text, devis_le date, payee_le date, moyen text, avoir_de uuid references public.facture_emise(id), pdf bytea, envoyee_le timestamptz, cree timestamptz not null default now());
alter table public.facture_emise enable row level security;
revoke all on public.facture_emise from anon, authenticated;
create index if not exists facture_emise_projet on public.facture_emise(projet_id);

create or replace function public.facture_figee() returns trigger language plpgsql set search_path to 'public' as $f$
begin
  if tg_op = 'DELETE' then if old.essai then return old; end if; raise exception 'Une facture émise ne se supprime pas : faites un avoir.'; end if;
  if (new.num, new.cle, new.marque, new.essai, new.quoi, new.date, new.echeance, new.montant, new.reste, new.lignes, new.totaux, new.client, new.emetteur, new.devis, new.devis_le, new.avoir_de, new.cree)
     is distinct from (old.num, old.cle, old.marque, old.essai, old.quoi, old.date, old.echeance, old.montant, old.reste, old.lignes, old.totaux, old.client, old.emetteur, old.devis, old.devis_le, old.avoir_de, old.cree)
     or (old.pdf is not null and new.pdf is distinct from old.pdf) then raise exception 'Une facture émise ne change plus : faites un avoir.'; end if;
  return new;
end $f$;
drop trigger if exists facture_figee on public.facture_emise;
create trigger facture_figee before update or delete on public.facture_emise for each row execute function public.facture_figee();

-- émettre : le numéro est pris sous verrou, la même « cle » ne donne jamais deux factures
create or replace function public.facture_emettre(d jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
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
  insert into facture_emise (num, cle, marque, projet_id, essai, quoi, date, echeance, montant, reste, lignes, totaux, client, emetteur, devis, devis_le, payee_le, moyen, avoir_de)
  values (pre || lpad(n::text, greatest(3, length(n::text)), '0'), d->>'cle', coalesce(d->>'marque','studio'), (d->>'projet_id')::uuid, es, d->>'quoi', auj,
    case when not paye and (d->>'jours') is not null then auj + (d->>'jours')::int end, (d->>'montant')::numeric, (d->>'reste')::numeric, coalesce(d->'lignes','[]'), d->'totaux', d->'client', em,
    d->>'devis', (d->>'devis_le')::date, (nullif(d->>'payee_le',''))::date, d->>'moyen', (d->>'avoir_de')::uuid) returning * into r;
  return to_jsonb(r) - 'pdf' || jsonb_build_object('pret', false);
end $f$;

create or replace function public.facture_ranger(p_id uuid, p_b64 text) returns void language sql security definer set search_path to 'public' as $f$
  update facture_emise set pdf = decode(p_b64,'base64') where id = p_id and pdf is null $f$;
create or replace function public.facture_pdf(p_id uuid) returns jsonb language sql security definer set search_path to 'public' as $f$
  select jsonb_build_object('nom', case when quoi = 'avoir' then 'Avoir ' else 'Facture ' end || num || '.pdf', 'b64', translate(encode(pdf,'base64'), E'\n', '')) from facture_emise where id = p_id $f$;

-- un avoir annule la facture entière ; le PDF se fabrique à la tournée suivante
create or replace function public.facture_avoir(p_id uuid, p_motif text default '') returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare o facture_emise; r jsonb;
begin
  select * into o from facture_emise where id = p_id; if not found or o.quoi = 'avoir' then return '{"ok":false}'; end if;
  r := facture_emettre(jsonb_build_object('cle', 'avoir:' || o.id, 'marque', o.marque, 'projet_id', o.projet_id, 'essai', o.essai, 'quoi', 'avoir', 'montant', o.montant, 'client', o.client, 'devis', o.devis, 'devis_le', o.devis_le, 'avoir_de', o.id,
    'lignes', jsonb_build_array(jsonb_build_object('l', 'Annulation de la facture ' || o.num, 'd', concat_ws(' ', 'Facture du ' || to_char(o.date,'DD/MM/YYYY') || ', annulée en totalité.', nullif(trim(p_motif),'')), 'pu', o.montant))));
  perform projet_appel('{"action":"tournee"}'); return r || '{"ok":true}';
end $f$;

-- ses coordonnées, saisies par lui dans Hors-champ : relues masquées
create or replace function public.facture_reglages(d jsonb default null) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare em jsonb := coalesce((select valeur::jsonb from reglage where cle = 'emetteur'), '{}'); i text; b text; ch text; m int := 0; c text;
begin
  if d is not null then
    if d ? 'iban' then
      i := upper(regexp_replace(d->>'iban','[^A-Za-z0-9]','','g')); b := upper(regexp_replace(coalesce(d->>'bic',''),'[^A-Za-z0-9]','','g'));
      if i !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$' or (i like 'FR%' and length(i) <> 27) then return '{"ok":false,"raison":"L''IBAN n''a pas la bonne longueur."}'; end if;
      foreach c in array regexp_split_to_array(substr(i,5) || left(i,4), '') loop ch := case when c ~ '[0-9]' then c else (ascii(c) - 55)::text end; m := ((m::text || ch)::bigint % 97)::int; end loop;
      if m <> 1 then return '{"ok":false,"raison":"L''IBAN comporte une erreur : vérifie chaque chiffre."}'; end if;
      if b !~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$' then return '{"ok":false,"raison":"Le BIC compte 8 ou 11 caractères."}'; end if;
      em := em || jsonb_build_object('iban', i, 'bic', b);
    end if;
    if coalesce(trim(d->>'adresse'),'') <> '' then em := em || jsonb_build_object('adresse', trim(d->>'adresse')); end if;
    insert into reglage (cle, valeur) values ('emetteur', em::text) on conflict (cle) do update set valeur = excluded.valeur;
    perform projet_appel('{"action":"tournee"}');
  end if;
  return jsonb_build_object('ok', true, 'adresse', em->>'adresse', 'rib', case when coalesce(em->>'iban','') <> '' then right(em->>'iban',4) end);
end $f$;

create or replace function public.factures_lire() returns jsonb language sql security definer set search_path to 'public' as $f$
  select facture_reglages() || jsonb_build_object('factures', coalesce((select jsonb_agg(to_jsonb(f) - 'pdf' - 'emetteur' - 'lignes' - 'totaux' || jsonb_build_object('pret', f.pdf is not null, 'annulee', exists (select 1 from facture_emise a where a.avoir_de = f.id)) order by f.cree desc) from facture_emise f), '[]')) $f$;

-- le règlement noté dans une fiche règle aussi sa facture
create or replace function public.facture_reglee() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if new.cle in ('acompte','regle') then update facture_emise set payee_le = (now() at time zone 'Europe/Paris')::date, moyen = coalesce(moyen, 'virement')
    where projet_id = new.projet_id and payee_le is null and quoi = any (case when new.cle = 'acompte' then array['acompte','commande'] else array['solde','total','mois'] end); end if;
  return new;
end $f$;
drop trigger if exists facture_reglee on public.projet_evenement;
create trigger facture_reglee after insert on public.projet_evenement for each row execute function public.facture_reglee();

insert into public.reglage (cle, valeur) values ('emetteur', '{"adresse":"Ewen Soupault, Lieu-dit Kerdavid, 29390 Leuhan"}') on conflict (cle) do nothing;

create or replace function public.projets_lire() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('lu', now(), 'rib', exists (select 1 from reglage where cle = 'emetteur' and coalesce(valeur::jsonb->>'iban','') <> ''), 'modeles', (select coalesce(jsonb_object_agg(cle, valide),'{}') from projet_modele),
   'projets', coalesce((select jsonb_agg(to_jsonb(p) || jsonb_build_object(
      'evenements', (select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'cle',e.cle,'qui',e.qui,'texte',e.texte,'detail',e.detail,'le',e.le) order by e.id),'[]') from projet_evenement e where e.projet_id = p.id),
      'mails', (select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'cle',m.cle,'prevu',m.prevu,'statut',m.statut,'objet',m.objet,'envoye_le',m.envoye_le,'erreur',m.erreur) order by m.prevu),'[]') from projet_mail m where m.projet_id = p.id),
      'factures', (select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'num',f.num,'quoi',f.quoi,'montant',f.montant,'date',f.date,'echeance',f.echeance,'payee_le',f.payee_le,'moyen',f.moyen,'pret',f.pdf is not null) order by f.cree),'[]') from facture_emise f where f.projet_id = p.id),
      'fichiers', (select coalesce(jsonb_agg(jsonb_build_object('id',h.id,'nom',h.nom) order by h.cree),'[]') from hc_piece h where h.projet_id = p.id and h.genre = 'jointe')) order by p.maj desc)
      from projet p where p.statut = 'actif' or p.maj > now() - interval '18 months'),'[]'));
$f$;

do $d$ declare f text; begin
  foreach f in array array['facture_emettre(jsonb)','facture_ranger(uuid,text)','facture_pdf(uuid)','facture_avoir(uuid,text)','facture_reglages(jsonb)','factures_lire()','facture_reglee()','facture_figee()','projets_lire()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role'; end loop; end $d$;
