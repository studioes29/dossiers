-- Suivi des projets : une ligne par client ou prospect engagé dans une procédure, son journal, ses mails.
-- Lu et piloté par Hors-champ (connecteur Supabase) et par la fonction serveur « projet ». Aucun accès public.
create table if not exists public.projet (
  id uuid primary key default gen_random_uuid(),
  jeton text not null unique default replace(replace(encode(extensions.gen_random_bytes(18), 'base64'), '+', 'x'), '/', 'y'),
  marque text not null default 'studio' check (marque in ('studio','fill')),
  proc text not null, entree text not null default 'form',
  structure text, contact text, fonction text, email text, tel text, adresse text,
  type_client text not null default 'prive' check (type_client in ('prive','public','particulier')),
  siret text, code_service text, engagement text,
  objet text, message text, quand_souhaite text, source text,
  champs jsonb not null default '{}', devis jsonb not null default '{}', suivi jsonb not null default '{}',
  statut text not null default 'actif' check (statut in ('actif','termine','perdu')),
  fiche_hc text, ref text, essai boolean not null default false,
  cree timestamptz not null default now(), maj timestamptz not null default now()
);
create index if not exists projet_email on public.projet (lower(email));
create unique index if not exists projet_ref on public.projet (ref) where ref is not null;

create table if not exists public.projet_evenement (
  id bigint generated always as identity primary key,
  projet_id uuid not null references public.projet(id) on delete cascade,
  cle text not null, qui text not null default 'auto' check (qui in ('client','toi','auto')),
  texte text not null, detail jsonb not null default '{}', alerte boolean not null default true,
  alerte_le timestamptz, le timestamptz not null default now()
);
create index if not exists projet_evenement_p on public.projet_evenement (projet_id, id);

create table if not exists public.projet_mail (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projet(id) on delete cascade,
  cle text not null, prevu timestamptz not null default now(),
  statut text not null default 'prevu' check (statut in ('prevu','envoi','envoye','annule','erreur')),
  objet text, html text, erreur text, envoye_le timestamptz, cree timestamptz not null default now()
);
create index if not exists projet_mail_dus on public.projet_mail (prevu) where statut = 'prevu';

-- circuit de validation des modèles : un mail automatique ne part vers un client qu'une fois son modèle validé par Ewen
create table if not exists public.projet_modele (
  cle text primary key, valide boolean not null default false, valide_le timestamptz, note text
);

alter table public.projet enable row level security;
alter table public.projet_evenement enable row level security;
alter table public.projet_mail enable row level security;
alter table public.projet_modele enable row level security;
revoke all on public.projet, public.projet_evenement, public.projet_mail, public.projet_modele from anon, authenticated;

-- réveille la fonction serveur (envoi des mails dus et des alertes)
create or replace function public.projet_appel(corps jsonb) returns bigint language sql security definer set search_path to 'public','extensions' as $f$
  select net.http_post(url := 'https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/projet',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'jeton_pilote'), 'Content-Type', 'application/json'),
    body := corps, timeout_milliseconds := 30000);
$f$;

create or replace function public.projet_noter(p uuid, p_cle text, p_qui text, p_texte text, p_detail jsonb default '{}', p_alerte boolean default true) returns bigint
language plpgsql security definer set search_path to 'public' as $f$
declare n bigint;
begin
  insert into projet_evenement (projet_id, cle, qui, texte, detail, alerte) values (p, p_cle, p_qui, p_texte, coalesce(p_detail,'{}'), p_alerte) returning id into n;
  update projet set maj = now() where id = p;
  if p_alerte then perform projet_appel('{"action":"tournee"}'); end if;
  return n;
end $f$;

-- lignes chiffrées d'une demande : « - Brochure de saison, 1 490 € », « Formule Vitrine (490 €). », « Audit, 2 services. »
create or replace function public.projet_lignes(t text) returns jsonb language plpgsql immutable set search_path to 'public' as $f$
declare r jsonb := '[]'; m text[]; n int; v numeric;
begin
  t := translate(coalesce(t,''), chr(160) || chr(8239), '  ');
  for m in select regexp_matches(t, '^- (.+?), (?:dès )?([0-9][0-9 ]*(?:,[0-9]+)?) €( par mois)?\s*$', 'gn') loop
    v := replace(replace(m[2],' ',''),',','.')::numeric;
    r := r || jsonb_build_object('l', m[1], 'p', v, 'mois', m[3] is not null);
  end loop;
  if jsonb_array_length(r) > 0 then return r; end if;
  m := regexp_match(t, 'Audit, ([0-9]+) service');
  if m is not null then n := m[1]::int;
    r := r || jsonb_build_object('l', 'Audit de ' || case when n = 1 then 'votre service' else n || ' services' end, 'p', n * 450, 'mois', false);
    if n > 1 then r := r || jsonb_build_object('l','Synthèse et restitution','p',450,'mois',false); end if;
    return r;
  end if;
  m := regexp_match(t, 'Formule ([^(]+) \((?:dès )?([0-9][0-9 ]*) €');
  if m is not null then r := r || jsonb_build_object('l', case trim(m[1]) when 'Vitrine' then 'Site vitrine, une page' when 'Soirée' then 'Soirée, prise de vue et traitement' when 'Journée ou festival' then 'Journée ou festival, prise de vue et traitement' when 'Outil' then 'Outil sur mesure' when 'Sur mesure' then 'Site sur mesure' else trim(m[1]) end, 'p', replace(m[2],' ','')::numeric, 'mois', false);
    if trim(m[1]) in ('Vitrine') then r := r || jsonb_build_object('l','Suivi : hébergement, nom de domaine, sauvegardes','p',9,'mois',true); end if;
  end if;
  return r;
end $f$;

create or replace function public.projet_devis(l jsonb) returns jsonb language sql immutable set search_path to 'public' as $f$
  select jsonb_build_object('lignes', coalesce(l,'[]'),
    'total', coalesce((select sum((x->>'p')::numeric * coalesce((x->>'q')::numeric,1)) from jsonb_array_elements(l) x where not coalesce((x->>'mois')::boolean,false)),0),
    'mensuel', coalesce((select sum((x->>'p')::numeric * coalesce((x->>'q')::numeric,1)) from jsonb_array_elements(l) x where coalesce((x->>'mois')::boolean,false)),0));
$f$;

-- quelle procédure pour cette demande ?
create or replace function public.projet_proc(marque text, t text) returns text language sql immutable set search_path to 'public' as $f$
  select case when marque = 'fill' then case when t ~* 'relais|remplac|absence|congé' then 'relais' when t ~* 'ponctuel|unité|une seule' then 'unite' else 'fill' end
    when t ~* 'saison|brochure|déclinaison|métier : [^.]*culture' then 'saison'
    when t ~* 'audit' then 'audit'
    when t ~* 'vitrine|site ' or t ~* 'métier : [^.]*sites' then 'site'
    when t ~* 'outil|application|tableur' then 'outil'
    when t ~* 'photo|soirée|concert|festival|reportage|journée' then 'photo'
    else 'message' end;
$f$;

create or replace function public.projet_essai(e text) returns boolean language sql immutable as $f$
  select lower(coalesce(e,'')) ~ '^(contact|ewen|verification|fill)@studioes\.fr$|^(studio\.es|ewen\.splt)@outlook\.fr$|^studioes29@gmail\.com$|@(test|example)\.|\.example$|^test@' $f$;

-- une demande arrive par un des sites : la fiche s'ouvre tout de suite, le devis est chiffré quand la demande porte des prix
create or replace function public.projet_depuis_formulaire() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare c jsonb := new.champs; mq text; msg text; em text; nm text; l jsonb; p uuid; quand text; ty text; tout text;
begin
  if new.dest <> 'studio' or new.origine not in ('https://studioes.fr','https://www.studioes.fr','https://fill.studioes.fr') then return new; end if;
  if new.sujet ~* 'ressource ouverte|résiliation|resiliation|accusé de réception|contrôle du site|^\[?test' then return new; end if;
  mq := case when new.origine like '%fill.%' then 'fill' else 'studio' end;
  em := lower(trim(coalesce(c->>'Email', c->>'email', c->>'mail', c->>'E-mail','')));
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return new; end if;
  nm := trim(coalesce(c->>'Nom', c->>'nom', c->>'structure', ''));
  msg := trim(coalesce(c->>'Message', c->>'message', c->>'Besoin', ''));
  tout := new.sujet || E'\n' || (select coalesce(string_agg(k || ' : ' || v, E'\n'),'') from jsonb_each_text(c) x(k,v));
  l := projet_lignes(msg);
  quand := (regexp_match(msg, 'Délai : ([^.\n]+)'))[1];
  ty := case when coalesce(c->>'structure', c->>'Structure','') ~* 'collectivit' or nm ~* '^(mairie|ville|commune|communauté|syndicat|département|région|agglomération)' or em ~ '@(mairie|ville)' then 'public' else 'prive' end;
  insert into projet (marque, proc, entree, structure, contact, email, tel, type_client, objet, message, quand_souhaite, source, champs, devis, ref, essai)
  values (mq, projet_proc(mq, tout), 'form', nm, nm, em, nullif(trim(coalesce(c->>'Téléphone', c->>'tel', c->>'telephone','')),''), ty,
    null, msg, quand, replace(new.origine,'https://',''), c, projet_devis(l), 'form:' || new.id, projet_essai(em))
  returning id into p;
  perform projet_noter(p, 'demande', 'client', case when jsonb_array_length(l) > 0 then 'Demande de devis reçue, ' || replace(to_char((projet_devis(l)->>'total')::numeric,'FM999G999G990'),',',' ') || ' €.' else 'Demande reçue.' end, jsonb_build_object('sujet', new.sujet), false);
  perform projet_noter(p, 'accuse', 'auto', 'Accusé de réception envoyé.', '{}', false);
  -- le formulaire prévient déjà Ewen par mail : l'alerte ne part que si un devis est prêt à relire
  perform projet_noter(p, 'fiche', 'auto', 'Fiche ouverte' || case when jsonb_array_length(l) > 0 then ', devis prêt à relire.' else '.' end, '{}', jsonb_array_length(l) > 0);
  return new;
exception when others then
  raise warning 'projet_depuis_formulaire : %', sqlerrm; return new;
end $f$;
drop trigger if exists projet_formulaire on public.formulaire_message;
create trigger projet_formulaire after insert on public.formulaire_message for each row execute function public.projet_depuis_formulaire();

-- un site prêt est commandé et payé : la fiche passe en client
create or replace function public.projet_depuis_site() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare s record; p uuid; k jsonb := coalesce(new.client,'{}');
begin
  if new.statut <> 'paye' or old.statut is not distinct from 'paye' then return new; end if;
  select nom, fiche_hc into s from site_pret where id = new.site;
  insert into projet (marque, proc, entree, structure, contact, email, tel, adresse, objet, champs, devis, fiche_hc, ref, essai)
  values ('studio','pret','commande', coalesce(s.nom,new.site), k->>'nom', lower(k->>'email'), k->>'telephone', nullif(concat_ws(', ', k->'adresse'->>'line1', concat_ws(' ', k->'adresse'->>'postal_code', k->'adresse'->>'city')),''),
    'votre site', jsonb_build_object('site', new.site, 'domaine', k->>'domaine', 'devis', new.devis, 'fois', new.fois),
    projet_devis(jsonb_build_array(jsonb_build_object('l','Site internet','p',new.prix,'mois',false), jsonb_build_object('l','Suivi du site','p',new.suivi,'mois',true))), s.fiche_hc, 'site:' || new.id, projet_essai(k->>'email'))
  on conflict (ref) where ref is not null do nothing returning id into p;
  if p is not null then
    perform projet_noter(p, 'acompte', 'client', 'Site commandé et payé en ligne : ' || new.premier || ' €.', '{}', false);
    perform projet_noter(p, 'confirme', 'auto', 'Confirmation envoyée.', '{}', false);
    perform projet_noter(p, 'fiche', 'auto', 'Fiche passée en client, coordonnées reprises de la commande.', '{}', true);
  end if;
  return new;
exception when others then raise warning 'projet_depuis_site : %', sqlerrm; return new;
end $f$;
drop trigger if exists projet_site on public.site_commande;
create trigger projet_site after update of statut on public.site_commande for each row execute function public.projet_depuis_site();

-- un compte s'ouvre dans l'Espace Fill
create or replace function public.projet_depuis_fill() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare r record; p uuid;
begin
  if new.essai then return new; end if;
  select nom, email, telephone, fonction into r from profil where organisation_id = new.id order by (role = 'referent') desc, creee limit 1;
  select id into p from projet where marque = 'fill' and statut = 'actif' and lower(email) = lower(r.email) order by cree desc limit 1;
  if p is null then
    insert into projet (marque, proc, entree, structure, contact, fonction, email, tel, siret, type_client, objet, champs, ref)
    values ('fill', case when new.formule = 'relais' then 'relais' else 'fill' end, 'espace', new.nom, r.nom, r.fonction, lower(r.email), r.telephone, new.siret, case when new.type = 'collectivite' then 'public' else 'prive' end, new.formule, jsonb_build_object('organisation', new.id), 'org:' || new.id)
    on conflict (ref) where ref is not null do update set maj = now() returning id into p;
  end if;
  if tg_op = 'INSERT' then perform projet_noter(p, 'inscription', 'client', new.nom || ' a ouvert son espace Fill.', '{}', false);
  elsif new.statut = 'active' and old.statut is distinct from 'active' then perform projet_noter(p, 'accord', 'client', 'Abonnement actif : ' || coalesce(new.formule,'') || '.', '{}', false); end if;
  return new;
exception when others then raise warning 'projet_depuis_fill : %', sqlerrm; return new;
end $f$;
drop trigger if exists projet_fill on public.organisation;
create trigger projet_fill after insert or update of statut on public.organisation for each row execute function public.projet_depuis_fill();

-- la personne a répondu : ses relances s'arrêtent
create or replace function public.projet_repondu(p_email text) returns int language plpgsql security definer set search_path to 'public' as $f$
declare n int := 0; x uuid;
begin
  for x in select distinct m.projet_id from projet_mail m join projet p on p.id = m.projet_id where m.statut = 'prevu' and m.cle ~ 'relance|rappel' and lower(p.email) = lower(trim(p_email)) loop
    update projet_mail set statut = 'annule' where projet_id = x and statut = 'prevu' and cle ~ 'relance|rappel'; n := n + 1;
    perform projet_noter(x, 'reponse', 'client', 'Il a répondu par mail : les relances prévues sont arrêtées.');
  end loop;
  return n;
end $f$;
create or replace function public.sequence_repondu(p_email text) returns integer language sql security definer set search_path to 'public' as $f$
  select public.projet_repondu(p_email); select public.sequence_arreter(p_email, 'repondu', 'a répondu') $f$;

-- tout ce que Hors-champ affiche, en une lecture
create or replace function public.projets_lire() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('lu', now(), 'modeles', (select coalesce(jsonb_object_agg(cle, valide),'{}') from projet_modele),
   'projets', coalesce((select jsonb_agg(to_jsonb(p) || jsonb_build_object(
      'evenements', (select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'cle',e.cle,'qui',e.qui,'texte',e.texte,'detail',e.detail,'le',e.le) order by e.id),'[]') from projet_evenement e where e.projet_id = p.id),
      'mails', (select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'cle',m.cle,'prevu',m.prevu,'statut',m.statut,'objet',m.objet,'envoye_le',m.envoye_le,'erreur',m.erreur) order by m.prevu),'[]') from projet_mail m where m.projet_id = p.id)) order by p.maj desc)
      from projet p where p.statut = 'actif' or p.maj > now() - interval '18 months'),'[]'));
$f$;

-- les gestes d'Ewen depuis Hors-champ
create or replace function public.projet_agir(p uuid, action text, d jsonb default '{}') returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare pr projet; auj date := (now() at time zone 'Europe/Paris')::date; h time := '10:07'; r1 date; r2 date; dv jsonb;
begin
  select * into pr from projet where id = p for update; if not found then return '{"ok":false,"raison":"fiche introuvable"}'; end if;
  if action = 'maj' then
    update projet set structure = coalesce(d->>'structure',structure), contact = coalesce(d->>'contact',contact), fonction = coalesce(d->>'fonction',fonction), email = coalesce(lower(d->>'email'),email), tel = coalesce(d->>'tel',tel),
      adresse = coalesce(d->>'adresse',adresse), type_client = coalesce(d->>'type_client',type_client), proc = coalesce(d->>'proc',proc), objet = coalesce(d->>'objet',objet), statut = coalesce(d->>'statut',statut),
      fiche_hc = coalesce(d->>'fiche_hc',fiche_hc), devis = case when d ? 'lignes' then devis || projet_devis(d->'lignes') else devis end, suivi = suivi || coalesce(d->'suivi','{}'), maj = now() where id = p;
    if d->>'statut' in ('perdu','termine') then update projet_mail set statut = 'annule' where projet_id = p and statut = 'prevu'; end if;
    return '{"ok":true}';
  elsif action = 'devis' then
    if coalesce(pr.email,'') !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then return '{"ok":false,"raison":"adresse mail à compléter"}'; end if;
    if coalesce(jsonb_array_length(pr.devis->'lignes'),0) = 0 then return '{"ok":false,"raison":"le devis n''a aucune ligne"}'; end if;
    dv := pr.devis || jsonb_build_object('num', coalesce(pr.devis->>'num', to_char(auj,'YYMMDD') || '-' || upper(substr(md5(random()::text),1,4))), 'date', auj, 'jusquau', auj + 30);
    update projet set devis = dv, maj = now() where id = p;
    update projet_mail set statut = 'annule' where projet_id = p and statut = 'prevu';
    r1 := ajouter_ouvres(auj, 5); r2 := ajouter_ouvres(auj, 12);
    insert into projet_mail (projet_id, cle, prevu) values (p, 'devis', now());
    if coalesce((d->>'relances')::boolean, true) then
      insert into projet_mail (projet_id, cle, prevu) values (p, 'relance1', (r1 + h) at time zone 'Europe/Paris'), (p, 'relance2', (r2 + h) at time zone 'Europe/Paris');
    end if;
    perform projet_noter(p, 'devis', 'toi', 'Devis envoyé' || case when coalesce((d->>'relances')::boolean, true) then ', relances prévues le ' || to_char(r1,'DD/MM') || ' et le ' || to_char(r2,'DD/MM') || '.' else '.' end);
    return jsonb_build_object('ok', true, 'relances', jsonb_build_array(r1, r2));
  elsif action = 'mail' then
    if coalesce(pr.email,'') !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then return '{"ok":false,"raison":"adresse mail à compléter"}'; end if;
    update projet set suivi = suivi || coalesce(d->'suivi','{}'), maj = now() where id = p;
    insert into projet_mail (projet_id, cle, prevu) values (p, d->>'cle', now());
    if d ? 'rappels' then
      insert into projet_mail (projet_id, cle, prevu) select p, x->>'cle', (ajouter_ouvres(auj, (x->>'j')::int) + h) at time zone 'Europe/Paris' from jsonb_array_elements(d->'rappels') x;
    end if;
    perform projet_noter(p, d->>'etape', 'toi', d->>'texte');
    return '{"ok":true}';
  elsif action = 'fait' then
    update projet set suivi = suivi || coalesce(d->'suivi','{}'), maj = now() where id = p;
    perform projet_noter(p, d->>'etape', coalesce(d->>'qui','toi'), d->>'texte', '{}', coalesce((d->>'alerte')::boolean, false));
    return '{"ok":true}';
  elsif action = 'arreter' then
    update projet_mail set statut = 'annule' where projet_id = p and statut = 'prevu' and cle ~ 'relance|rappel';
    perform projet_noter(p, 'reponse', 'toi', 'Relances arrêtées.', '{}', false); return '{"ok":true}';
  elsif action = 'supprimer' then
    delete from projet where id = p; return '{"ok":true}';
  end if;
  return '{"ok":false,"raison":"action inconnue"}';
end $f$;

create or replace function public.projet_creer(d jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare p uuid; x text;
begin
  insert into projet (marque, proc, entree, structure, contact, fonction, email, tel, adresse, type_client, objet, message, source, devis, fiche_hc, essai)
  values (coalesce(d->>'marque','studio'), d->>'proc', coalesce(d->>'entree','main'), d->>'structure', d->>'contact', d->>'fonction', lower(nullif(d->>'email','')), nullif(d->>'tel',''), nullif(d->>'adresse',''), coalesce(d->>'type_client','prive'), d->>'objet', d->>'message', d->>'source', projet_devis(coalesce(d->'lignes','[]')), d->>'fiche_hc', projet_essai(d->>'email'))
  returning id into p;
  for x in select jsonb_array_elements_text(coalesce(d->'faites','[]')) loop
    insert into projet_evenement (projet_id, cle, qui, texte, alerte) values (p, x, 'toi', 'Déjà fait avant l''ouverture de la fiche.', false);
  end loop;
  return jsonb_build_object('ok', true, 'id', p);
end $f$;

create or replace function public.projet_valider_modele(p_cle text, p_oui boolean) returns void language sql security definer set search_path to 'public' as $f$
  insert into projet_modele (cle, valide, valide_le) values (p_cle, p_oui, now()) on conflict (cle) do update set valide = excluded.valide, valide_le = now() $f$;

do $$ declare f text; begin
  foreach f in array array['projet_appel(jsonb)','projet_noter(uuid,text,text,text,jsonb,boolean)','projet_lignes(text)','projet_devis(jsonb)','projet_proc(text,text)','projet_essai(text)','projet_depuis_formulaire()','projet_depuis_site()','projet_depuis_fill()','projet_repondu(text)','sequence_repondu(text)','projets_lire()','projet_agir(uuid,text,jsonb)','projet_creer(jsonb)','projet_valider_modele(text,boolean)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role'; end loop;
end $$;
