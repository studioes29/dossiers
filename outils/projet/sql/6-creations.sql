-- Créations : chaque demande de production (abonné Fill, ou étape d'un projet) reçoit une première version préparée par la
-- tâche « Créations des clients », qu'Ewen valide dans Hors-champ avant que le client la voie. Rien ne part sans lui.
create table if not exists public.hc_piece (
  id uuid primary key default gen_random_uuid(), projet_id uuid references projet(id) on delete cascade, creation_id uuid, demande_id uuid references demande(id) on delete cascade,
  genre text not null check (genre in ('apercu','version','soir','jointe')), nom text not null, mime text not null, octets bytea not null, ordre int not null default 0, livrable text, cree timestamptz not null default now());
create table if not exists public.creation (
  id uuid primary key default gen_random_uuid(), demande_id uuid unique references demande(id) on delete cascade, projet_id uuid references projet(id) on delete cascade, etape text, titre text not null,
  statut text not null default 'a_faire' check (statut in ('a_faire','en_cours','question','a_valider','a_corriger','envoi','livree','a_toi','annulee','echec')),
  tour int not null default 0, manuel text[] not null default '{}', idee text, mot text, question text, manque jsonb not null default '[]', fichiers jsonb not null default '[]',
  consigne text, points jsonb not null default '[]', dossier text, cle text, erreur text, essais int not null default 0, lance_le timestamptz, cree timestamptz not null default now(), maj timestamptz not null default now());
alter table hc_piece add constraint hc_piece_creation foreign key (creation_id) references creation(id) on delete cascade;
create index if not exists hc_piece_c on hc_piece(creation_id); create index if not exists hc_piece_p on hc_piece(projet_id);
alter table hc_piece enable row level security; alter table creation enable row level security;
revoke all on hc_piece, creation from anon, authenticated;

create or replace function public.creation_appel(corps jsonb) returns bigint language sql security definer set search_path to 'public','extensions' as $$
  select net.http_post(url := 'https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/creation',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'jeton_pilote'), 'Content-Type', 'application/json'), body := corps, timeout_milliseconds := 120000) $$;

-- la demande confirmée ouvre une création ; une correction du client la rouvre
create or replace function public.creation_depuis_demande() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare main text[] := array['photo','retouche','montage','videoligne','moder','impression','prestataire','point']; l text[]; sans boolean; m text;
begin
  if new.statut is not distinct from old.statut then return new; end if;
  if new.statut = 'confirmee' then
    select array_agg(prestation) into l from demande_ligne where demande_id = new.id;
    if l is null or l <@ main then return new; end if;
    select sans_ia into sans from organisation where id = new.organisation_id;
    insert into creation (demande_id, titre, statut, manuel) values (new.id, new.titre, case when sans then 'a_toi' else 'a_faire' end, array(select x from unnest(l) x where x = any(main))) on conflict (demande_id) do nothing;
  elsif new.statut = 'correction' then
    select string_agg(texte, E'\n\n' order by creee) into m from message where demande_id = new.id and creee > coalesce((select max(creee) from version_livrable where demande_id = new.id), now() - interval '30 days') and auteur_id is distinct from (select id from profil where role = 'admin' limit 1);
    update creation set statut = case when statut = 'a_toi' then 'a_toi' else 'a_corriger' end, consigne = 'Le client demande : ' || coalesce(m, 'voir ses remarques dans la demande'), points = '[]', essais = 0, lance_le = null, maj = now() where demande_id = new.id;
  elsif new.statut = 'production' and old.statut = 'attente_client' then
    update creation set statut = 'a_faire', question = null, essais = 0, lance_le = null, maj = now() where demande_id = new.id and statut = 'question';
  elsif new.statut = 'annulee' then update creation set statut = 'annulee', maj = now() where demande_id = new.id;
  elsif new.statut in ('a_valider','validee','livree') then update creation set statut = 'livree', maj = now() where demande_id = new.id and statut <> 'livree';
  end if;
  return new;
exception when others then raise warning 'creation_depuis_demande : %', sqlerrm; return new; end $$;
drop trigger if exists creation_demande on demande;
create trigger creation_demande after update of statut on demande for each row execute function creation_depuis_demande();

-- ce qui attend la tâche ; une création restée en route plus de trois heures est reprise, deux fois au plus
create or replace function public.creations_a_faire() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'titre', c.titre, 'statut', c.statut, 'livraison', d.livraison, 'urgente', d.urgente) order by d.urgente desc nulls last, d.livraison nulls last, c.cree), '[]')
  from creation c left join demande d on d.id = c.demande_id where c.essais < 3 and (c.statut in ('a_faire','a_corriger') or (c.statut = 'en_cours' and c.lance_le < now() - interval '3 hours')) $$;

create or replace function public.creation_prendre(p_id uuid) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare c creation; r jsonb; org uuid;
begin
  select * into c from creation where id = p_id for update;
  if c.id is null or not (c.statut in ('a_faire','a_corriger') or (c.statut = 'en_cours' and c.lance_le < now() - interval '3 hours')) or c.essais >= 3 then return jsonb_build_object('ok', false, 'raison', 'déjà prise ou terminée'); end if;
  select organisation_id into org from demande where id = c.demande_id;
  if c.demande_id is not null then perform creation_appel(jsonb_build_object('action','jointes','id',c.id)); end if;
  update creation set statut = 'en_cours', essais = essais + 1, lance_le = now(), erreur = null, maj = now() where id = c.id;
  r := jsonb_build_object('ok', true, 'creation', to_jsonb(c) - 'erreur', 'corriger', c.statut = 'a_corriger',
    'demande', (select to_jsonb(d) - 'auteur_id' from demande d where d.id = c.demande_id),
    'structure', coalesce((select jsonb_build_object('nom', o.nom, 'type', o.type, 'dossier', o.dossier_url, 'essai', o.essai) from organisation o where o.id = org), (select jsonb_build_object('nom', p.structure, 'type', p.type_client, 'essai', p.essai) from projet p where p.id = c.projet_id)),
    'livrables', (select jsonb_agg(jsonb_build_object('prestation', l.prestation, 'nom', p.nom, 'quantite', l.quantite, 'a_ewen', l.prestation = any(c.manuel))) from demande_ligne l join prestation p on p.offre_id = l.offre_id and p.id = l.prestation where l.demande_id = c.demande_id),
    'messages', (select jsonb_agg(jsonb_build_object('le', m.creee, 'texte', m.texte, 'systeme', m.systeme) order by m.creee) from message m where m.demande_id = c.demande_id),
    'brouillon', (select contenu from brouillon b where b.demande_id = c.demande_id),
    'projet', (select jsonb_build_object('objet', p.objet, 'message', p.message, 'champs', p.champs, 'devis', p.devis->'lignes', 'cadrage', p.suivi->'cadrage', 'versions', p.suivi->'versions', 'proc', p.proc, 'marque', p.marque) from projet p where p.id = c.projet_id),
    'fiche', (select jsonb_build_object('champs', p.champs, 'cadrage', p.suivi->'cadrage', 'email', split_part(p.email,'@',2)) from projet p where p.champs->>'organisation' = org::text limit 1),
    'deja_livre', (select jsonb_agg(jsonb_build_object('titre', d2.titre, 'idee', c2.idee, 'dossier', c2.dossier, 'cle', c2.cle) order by c2.maj desc) from creation c2 join demande d2 on d2.id = c2.demande_id where d2.organisation_id = org and c2.id <> c.id and c2.statut = 'livree' and c2.dossier is not null));
  return r;
end $$;

create or replace function public.creation_jointes(p_id uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nom', nom, 'mime', mime, 'taille', length(octets)) order by ordre), '[]') from hc_piece where creation_id = p_id and genre = 'jointe' $$;
create or replace function public.piece_morceau(p_id uuid, p_n int default 0) returns text language sql stable security definer set search_path to 'public' as $$
  select encode(substring(octets from p_n * 3000000 + 1 for 3000000), 'base64') from hc_piece where id = p_id $$;

-- la tâche dépose : fichiers chiffrés pris dans le dépôt des dossiers par la fonction serveur « creation »
create or replace function public.creation_deposer(p jsonb) returns text language plpgsql security definer set search_path to 'public' as $$
begin
  update creation set dossier = p->>'dossier', cle = p->>'cle', idee = p->>'idee', mot = p->>'mot', manque = coalesce(p->'manque','[]'), maj = now() where id = (p->>'id')::uuid and statut = 'en_cours';
  if not found then return 'cette création n''est pas en cours'; end if;
  perform creation_appel(p || '{"action":"importer"}'); return 'ok, relire « statut » dans une minute';
end $$;
create or replace function public.creation_questionner(p_id uuid, p_question text) returns text language plpgsql security definer set search_path to 'public' as $$
begin update creation set statut = 'question', question = p_question, maj = now() where id = p_id and statut = 'en_cours'; perform creation_appel(jsonb_build_object('action','alerte','id',p_id)); return 'ok'; end $$;
create or replace function public.creation_echouer(p_id uuid, p_erreur text) returns text language plpgsql security definer set search_path to 'public' as $$
begin update creation set statut = case when essais >= 2 then 'echec' when tour > 0 then 'a_corriger' else 'a_faire' end, erreur = p_erreur, maj = now() where id = p_id and statut = 'en_cours'; perform creation_appel(jsonb_build_object('action','alerte','id',p_id)); return 'ok'; end $$;

-- Hors-champ
create or replace function public.creations_lire() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg((to_jsonb(c) - 'cle' - 'dossier') || jsonb_build_object('nom', coalesce(o.nom, p.structure), 'essai', coalesce(o.essai, p.essai, false), 'projet', coalesce(c.projet_id, (select x.id from projet x where x.champs->>'organisation' = o.id::text limit 1)), 'brief', d.brief, 'livraison', d.livraison, 'parution', d.parution, 'corrections', d.corrections, 'urgente', d.urgente,
     'livrables', (select jsonb_agg(q.nom || case when l.quantite > 1 then ' × ' || l.quantite else '' end) from demande_ligne l join prestation q on q.offre_id = l.offre_id and q.id = l.prestation where l.demande_id = d.id),
     'apercus', (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'nom', h.nom, 'livrable', h.livrable) order by h.ordre), '[]') from hc_piece h where h.creation_id = c.id and h.genre = 'apercu')) order by c.maj desc), '[]')
  from creation c left join demande d on d.id = c.demande_id left join organisation o on o.id = d.organisation_id left join projet p on p.id = c.projet_id
  where c.statut <> 'annulee' and (c.statut <> 'livree' or c.maj > now() - interval '45 days') $$;
create or replace function public.piece_lire(p_id uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$ select jsonb_build_object('mime', mime, 'b64', translate(encode(octets,'base64'), E'\n', '')) from hc_piece where id = p_id and length(octets) < 1500000 $$;
create or replace function public.piece_ajouter(p_projet uuid, p_genre text, p_nom text, p_mime text, p_b64 text, p_ordre int default 0) returns uuid language sql security definer set search_path to 'public' as $$
  insert into hc_piece (projet_id, genre, nom, mime, octets, ordre) values (p_projet, p_genre, left(p_nom,120), p_mime, decode(p_b64,'base64'), p_ordre) returning id $$;
create or replace function public.creation_marquer_lancee(p_ids uuid[]) returns void language sql security definer set search_path to 'public' as $$ update creation set lance_le = now() where id = any(p_ids) and statut in ('a_faire','a_corriger') $$;

create or replace function public.creation_agir(p_id uuid, action text, d jsonb default '{}') returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare c creation; v jsonb; pr projet; im uuid; li uuid; base text := 'https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/projet?i=';
begin
  select * into c from creation where id = p_id for update; if c.id is null then return '{"ok":false,"raison":"création introuvable"}'; end if;
  if action = 'corriger' then
    update creation set statut = 'a_corriger', consigne = nullif(trim(d->>'texte'),''), points = coalesce(d->'points','[]'), essais = 0, lance_le = null, maj = now() where id = p_id and statut in ('a_valider','echec','question'); 
    return jsonb_build_object('ok', found);
  elsif action = 'valider' then
    if c.statut <> 'a_valider' then return '{"ok":false,"raison":"rien à valider"}'; end if;
    if c.demande_id is not null then
      update creation set statut = 'envoi', mot = coalesce(d->>'mot', mot), maj = now() where id = p_id;
      perform creation_appel(jsonb_build_object('action','livrer','id',p_id)); return '{"ok":true}';
    end if;
    select * into pr from projet where id = c.projet_id;
    update hc_piece set genre = 'version', projet_id = c.projet_id where creation_id = p_id and genre = 'apercu';
    select id into im from hc_piece where creation_id = p_id and genre = 'version' and mime like 'image/%' order by ordre limit 1;
    select id into li from hc_piece where creation_id = p_id and genre = 'version' and mime = 'application/pdf' order by ordre limit 1;
    v := jsonb_build_object('id', left(replace(gen_random_uuid()::text,'-',''),8), 't', c.titre, 'etape', c.etape, 'lien', base || coalesce(li, im), 'img', case when im is not null then base || im end, 'imgs', (select jsonb_agg(base || id order by ordre) from hc_piece where creation_id = p_id and genre = 'version' and mime like 'image/%'), 'note', coalesce(d->>'mot', c.mot));
    v := projet_agir(c.projet_id, 'mail', jsonb_build_object('cle','version','etape',c.etape,'texte','À relire : ' || c.titre || '.','suivi',jsonb_build_object('versions', coalesce(pr.suivi->'versions','[]') || jsonb_build_array(v)),'rappels','[{"cle":"rappel_version","j":3}]'::jsonb));
    if (v->>'ok')::boolean then update creation set statut = 'livree', mot = coalesce(d->>'mot', mot), maj = now() where id = p_id; end if; return v;
  elsif action = 'questionner' then
    update creation set question = coalesce(nullif(trim(d->>'texte'),''), question), maj = now() where id = p_id and statut = 'question';
    perform creation_appel(jsonb_build_object('action','questionner','id',p_id)); return '{"ok":true}';
  elsif action = 'reprendre' then update creation set statut = case when tour > 0 then 'a_corriger' else 'a_faire' end, essais = 0, lance_le = null, maj = now() where id = p_id; return '{"ok":true}';
  elsif action = 'moi' then update creation set statut = 'a_toi', maj = now() where id = p_id; return '{"ok":true}';
  end if;
  return '{"ok":false,"raison":"action inconnue"}';
end $$;
create or replace function public.creation_demander(p_projet uuid, p_etape text, p_titre text, p_consigne text) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare i uuid;
begin
  select id into i from creation where projet_id = p_projet and etape = p_etape and statut in ('a_faire','en_cours','a_valider','a_corriger','echec','question') limit 1;
  if i is not null then update creation set statut = case when tour > 0 then 'a_corriger' else 'a_faire' end, titre = p_titre, consigne = p_consigne, essais = 0, lance_le = null, maj = now() where id = i; return i; end if;
  insert into creation (projet_id, etape, titre, consigne) values (p_projet, p_etape, p_titre, p_consigne) returning id into i; return i;
end $$;

-- livraison à l'abonné : appelée par la fonction serveur « creation », qui prévient ensuite le client
create or replace function public.creation_livrer(p_id uuid) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare c creation; d demande; admin uuid;
begin
  select * into c from creation where id = p_id for update; select * into d from demande where id = c.demande_id for update;
  if c.statut <> 'envoi' then raise exception 'création déjà livrée'; end if;
  if d.statut not in ('confirmee','production','correction') then update creation set statut = 'a_valider', erreur = 'La demande est « ' || d.statut || ' » : elle n''attend pas de version.' where id = p_id; return null; end if;
  select id into admin from profil where role = 'admin' and actif limit 1;
  insert into version_livrable (demande_id, organisation_id, numero, note, fichiers) values (d.id, d.organisation_id, 1 + coalesce((select max(numero) from version_livrable where demande_id = d.id), 0), nullif(c.mot,''), c.fichiers);
  update registre set etat = 'consomme' where demande_id = d.id and etat = 'reserve';
  update demande set statut = 'a_valider', maj = now() where id = d.id;
  insert into historique (demande_id, organisation_id, statut, par) values (d.id, d.organisation_id, 'a_valider', admin);
  perform journaliser(d.organisation_id, 'statut', d.id::text, jsonb_build_object('de', d.statut, 'vers', 'a_valider'));
  update creation set statut = 'livree', maj = now() where id = p_id; return d.id;
end $$;
create or replace function public.creation_attendre(p_id uuid) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare c creation; d demande; admin uuid;
begin
  select * into c from creation where id = p_id; select * into d from demande where id = c.demande_id for update; select id into admin from profil where role = 'admin' and actif limit 1;
  if c.statut <> 'question' or d.statut not in ('confirmee','production','correction') then return null; end if;
  insert into message (demande_id, organisation_id, auteur_id, texte) values (d.id, d.organisation_id, admin, c.question);
  update demande set statut = 'attente_client', maj = now() where id = d.id;
  insert into historique (demande_id, organisation_id, statut, par) values (d.id, d.organisation_id, 'attente_client', admin); return d.id;
end $$;
do $$ declare f text; begin for f in select oid::regprocedure::text from pg_proc where pronamespace = 'public'::regnamespace and proname ~ '^(creations?_|piece_)' loop execute 'revoke all on function ' || f || ' from public, anon, authenticated'; execute 'grant execute on function ' || f || ' to service_role'; end loop; end $$;
