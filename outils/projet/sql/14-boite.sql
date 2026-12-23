-- La boîte d'Hors-champ : toutes les demandes des abonnés Fill, leur conversation telle que le client la voit, leurs unités,
-- et les gestes du compte administrateur. Accord d'Ewen, 23 déc. 2026 : tout se traite dans Hors-champ.
-- Réservé au serveur (connecteur Supabase d'Ewen) : aucune de ces fonctions n'est ouverte aux comptes clients.

-- pourquoi une demande attend Ewen, écrit par le pilote ; hors de portée des clients
create table if not exists public.demande_arbitrage (demande_id uuid primary key references public.demande(id) on delete cascade, motif text not null, date_proposee date, maj timestamptz not null default now());
alter table public.demande_arbitrage enable row level security; revoke all on public.demande_arbitrage from anon, authenticated;

-- quand le client a ouvert sa demande : dans son espace, ou par le lien de relecture
create table if not exists public.demande_vue (demande_id uuid not null references public.demande(id) on delete cascade, qui text not null, voie text not null check (voie in ('espace','lien')), le timestamptz not null default now(), primary key (demande_id, qui, voie));
alter table public.demande_vue enable row level security; revoke all on public.demande_vue from anon, authenticated;

-- appelée par l'Espace du client pendant qu'il regarde sa demande : note son passage et dit si quelque chose a changé
create or replace function public.demande_suivre(p_demande uuid) returns text language plpgsql security definer set search_path to 'public' as $$
declare d demande; p profil;
begin
  select * into p from profil where id = auth.uid() and actif; select * into d from demande where id = p_demande;
  if p.id is null or d.id is null or not (est_equipe() or d.organisation_id = p.organisation_id) then return null; end if;
  if p.role in ('referent','contributeur','lecteur') then insert into demande_vue values (d.id, p.nom, 'espace', now()) on conflict (demande_id, qui, voie) do update set le = now(); end if;
  return md5(concat_ws('|', d.statut, d.maj, (select max(creee) from message where demande_id = d.id), (select max(numero) from version_livrable where demande_id = d.id), (select max(id) from historique where demande_id = d.id)));
end $$;
revoke all on function public.demande_suivre(uuid) from public, anon; grant execute on function public.demande_suivre(uuid) to authenticated, service_role;

create or replace function public._fill_unites(p_org uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('disponible', coalesce(e.disponible,0), 'quota', coalesce(e.quota,0), 'report', coalesce(e.report,0), 'ajout', coalesce(e.ajustements,0), 'reserve', coalesce(e.reserve,0), 'consomme', coalesce(e.consomme,0), 'fin', fin_periode_org(p_org, periode_org(p_org)))
  from (select 1) x left join etat_periode e on e.organisation_id = p_org and e.periode = periode_org(p_org) $$;

-- ce que la demande attend d'Ewen : valider, question, creer, confirmer, finir, repondre, ou rien
create or replace function public._fill_attend(p_demande uuid) returns text language sql stable security definer set search_path to 'public' as $$
  select case
    when c.statut = 'a_valider' and d.statut in ('confirmee','production','correction') then 'valider'
    when c.statut = 'question' then 'question'
    when c.statut in ('a_toi','echec') and d.statut in ('confirmee','production','correction') then 'creer'
    when d.statut = 'deposee' and (exists (select 1 from demande_arbitrage a where a.demande_id = d.id) or d.creee < now() - interval '40 minutes') then 'confirmer'
    when d.statut = 'validee' then 'finir'
    when d.statut not in ('annulee') and coalesce(c.statut,'') not in ('a_faire','en_cours','a_corriger','envoi')
      and (select max(m.creee) from message m join profil f on f.id = m.auteur_id where m.demande_id = d.id and not m.systeme and f.role in ('referent','contributeur'))
        > greatest(d.creee + interval '1 minute', (select max(m.creee) from message m join profil f on f.id = m.auteur_id where m.demande_id = d.id and f.role in ('admin','producteur')), (select max(v.creee) from version_livrable v where v.demande_id = d.id), (select max(h.date) + interval '5 seconds' from historique h where h.demande_id = d.id and h.statut in ('correction','validee','production') and h.type in ('statut','lien'))) then 'repondre' end
  from demande d left join creation c on c.demande_id = d.id where d.id = p_demande $$;

create or replace function public.fill_boite() returns jsonb language sql stable security definer set search_path to 'public' as $$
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
    'orgs', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'nom', o.nom, 'type', o.type, 'essai', o.essai, 'statut', o.statut, 'formule', o.formule, 'engagement', o.numero_engagement, 'bon', o.bon_commande is not null, 'creee', o.creee, 'mail', o.alias_mail, 'unites', case when o.statut = 'active' then _fill_unites(o.id) end, 'equipe', (select jsonb_agg(jsonb_build_object('nom', p.nom, 'fonction', p.fonction, 'email', p.email, 'tel', p.telephone, 'role', p.role) order by p.role = 'referent' desc, p.creee) from profil p where p.organisation_id = o.id and p.actif)) order by o.nom), '[]') from organisation o where o.statut <> 'resiliee')) $$;

create or replace function public.fill_demande(p_id uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  with d as (select * from demande where id = p_id), c as (select * from creation where demande_id = p_id),
  fil as (
    select d.creee le, 'client' qui, 'brief' type, f.nom, d.brief texte, null::jsonb images, null::int numero, null::jsonb fichiers from d left join profil f on f.id = d.auteur_id
    union all select m.creee, case when m.systeme then 'info' when f.role in ('admin','producteur') then 'fill' else 'client' end, 'message', f.nom, m.texte, null, null, null from message m left join profil f on f.id = m.auteur_id where m.demande_id = p_id
    union all select v.creee, 'fill', 'version', null, v.note,
        (select jsonb_agg(jsonb_build_object('id', p.id, 'nom', p.nom) order by p.ordre) from hc_piece p, c where p.creation_id = c.id and p.genre in ('apercu','archive') and p.mime like 'image/%' and p.tour = coalesce((select j.tour from creation_journal j where j.creation_id = c.id and j.cle = 'valide' and j.le <= v.creee order by j.le desc limit 1), c.tour)),
        v.numero, (select jsonb_agg(jsonb_build_object('nom', coalesce(x->>'libelle', x->>'nom'), 'fichier', x->>'nom', 'legende', x->>'legende')) from jsonb_array_elements(v.fichiers) x) from version_livrable v where v.demande_id = p_id
    union all select h.date, 'info', case when h.type = 'statut' or h.type = 'lien' then h.statut else h.type end, f.nom, case when h.type = 'modification' then 'Demande modifiée' when h.type = 'relance' then null when h.statut = 'confirmee' then 'Demande confirmée' || coalesce(', livraison le ' || to_char(d.livraison, 'DD/MM/YYYY'), '') when h.statut = 'validee' then 'Version validée' when h.statut = 'correction' then 'Corrections demandées' when h.statut = 'livree' then 'Demande terminée' when h.statut = 'annulee' then 'Demande annulée' when h.statut = 'accord_requis' then 'Accord du référent demandé' when h.statut = 'attente_client' then 'En attente de votre réponse' end, null, null, null
      from historique h left join profil f on f.id = h.par, d where h.demande_id = p_id and h.statut not in ('deposee','production','a_valider') or h.demande_id = p_id and h.type = 'modification')
  select jsonb_build_object('lu', now(),
    'demande', (select to_jsonb(d) - 'auteur_id' - 'organisation_id' - 'offre_id' from d), 'attend', _fill_attend(p_id),
    'arbitrage', (select jsonb_build_object('motif', a.motif, 'date', a.date_proposee) from demande_arbitrage a where a.demande_id = p_id),
    'org', (select jsonb_build_object('id', o.id, 'nom', o.nom, 'type', o.type, 'essai', o.essai, 'formule', o.formule) from organisation o, d where o.id = d.organisation_id),
    'auteur', (select jsonb_build_object('nom', f.nom, 'fonction', f.fonction, 'email', f.email, 'tel', f.telephone) from profil f, d where f.id = d.auteur_id),
    'lignes', (select jsonb_agg(jsonb_build_object('id', l.prestation, 'nom', q.nom, 'quantite', l.quantite, 'unites', l.unites) order by l.unites desc) from demande_ligne l join prestation q on q.offre_id = l.offre_id and q.id = l.prestation where l.demande_id = p_id),
    'pieces', (select jsonb_agg(jsonb_build_object('nom', p.nom, 'id', (select h.id from hc_piece h where h.demande_id = p_id and h.genre = 'jointe' and h.nom = p.nom limit 1), 'mime', (select h.mime from hc_piece h where h.demande_id = p_id and h.genre = 'jointe' and h.nom = p.nom limit 1)) order by p.creee) from piece_jointe p where p.demande_id = p_id),
    'unites', (select _fill_unites(d.organisation_id) from d),
    'fil', (select jsonb_agg(to_jsonb(fil) order by le) from fil where texte is not null or type = 'version'),
    'vu', (select jsonb_build_object('le', v.le, 'qui', v.qui, 'voie', v.voie) from demande_vue v where v.demande_id = p_id order by v.le desc limit 1),
    'autres', (select jsonb_agg(x) from (select e.id, e.numero, e.titre, e.statut, e.unites, e.creee from demande e, d where e.organisation_id = d.organisation_id and e.id <> d.id order by e.creee desc limit 6) x),
    'creation', (select to_jsonb(c) - 'cle' - 'dossier' || jsonb_build_object('apercus', (select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'nom', h.nom, 'livrable', h.livrable) order by h.ordre), '[]') from hc_piece h where h.creation_id = c.id and h.genre = 'apercu' and h.mime like 'image/%')) from c),
    'histoire', (select creation_histoire(c.id) from c)) $$;

-- les gestes de l'administrateur, au nom du compte d'Ewen ; le client reçoit les mêmes mails que depuis l'Espace
create or replace function public.fill_agir(action text, d jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare adm uuid; dem demande; cmd commande; q bigint; t text := nullif(trim(d->>'texte'), ''); n jsonb; i uuid := (d->>'id')::uuid; r text;
begin
  select id into adm from profil where role = 'admin' and actif order by creee limit 1; if adm is null then raise exception 'compte administrateur introuvable'; end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  if action in ('message','confirmer','annuler','question','reprendre','finir','fait') then select * into dem from demande where id = i; if dem.id is null then raise exception 'demande introuvable'; end if; end if;
  if action = 'message' then
    if t is null then raise exception 'le message est vide'; end if;
    insert into message (demande_id, organisation_id, auteur_id, texte) values (dem.id, dem.organisation_id, adm, t); n := jsonb_build_object('evenement','message','demande',i);
  elsif action = 'confirmer' then
    if t is not null then insert into message (demande_id, organisation_id, auteur_id, texte) values (dem.id, dem.organisation_id, adm, t); end if;
    r := confirmer_demande(i, (d->>'unites')::int, nullif(trim(d->>'motif'),''), (d->>'livraison')::date); delete from demande_arbitrage where demande_id = i; n := jsonb_build_object('evenement','statut','demande',i);
  elsif action in ('annuler','question','reprendre','finir') then
    r := changer_statut(i, case action when 'question' then 'suspendre' when 'finir' then 'livrer' else action end, t); delete from demande_arbitrage where demande_id = i; if action <> 'reprendre' then n := jsonb_build_object('evenement','statut','demande',i); end if;
  elsif action = 'fait' then -- rien à remettre (point de suivi, modération, impression) : une version sans fichier
    insert into version_livrable (demande_id, organisation_id, numero, note, fichiers) values (dem.id, dem.organisation_id, 1 + coalesce((select max(numero) from version_livrable where demande_id = i), 0), t, '[]');
    r := changer_statut(i, 'livrer_version', null); n := jsonb_build_object('evenement','statut','demande',i);
  elsif action = 'commande' then
    select * into cmd from commande where id = i for update; if cmd.statut = 'a_valider' then perform valider_commande(i); elsif cmd.statut = 'a_payer' then perform commande_virement(i); else raise exception 'commande déjà traitée'; end if; n := jsonb_build_object('evenement','credit','commande',i);
  elsif action = 'commande_annuler' then
    update commande set statut = 'annulee' where id = i and statut in ('a_valider','a_payer') returning * into cmd; if cmd.id is null then raise exception 'commande déjà traitée'; end if; perform journaliser(cmd.organisation_id, 'commande_annulee', i::text, jsonb_build_object('unites', cmd.unites));
  elsif action = 'unites' then
    perform ajuster_unites(i, (d->>'unites')::int, d->>'source', d->>'motif'); if (d->>'unites')::int > 0 and coalesce((d->>'prevenir')::boolean, true) then n := jsonb_build_object('evenement','credit','organisation',i); end if;
  elsif action = 'activer' then perform activer_organisation(i); n := jsonb_build_object('evenement','credit','organisation',i);
  elsif action = 'acces' then perform verifier_acces(i, d->>'canal', (d->>'ok')::boolean, t); if not (d->>'ok')::boolean then n := jsonb_build_object('evenement','acces','organisation',i,'canal',d->>'canal'); end if;
  else raise exception 'action inconnue'; end if;
  perform set_config('request.jwt.claims', '', true);
  if n is not null then q := creation_appel(n || '{"action":"notifier"}'); end if;
  return jsonb_build_object('ok', true, 'statut', r, 'envoi', q);
exception when others then return jsonb_build_object('ok', false, 'raison', sqlerrm); end $$;

-- le mail est-il parti ? (réponse de la fonction serveur)
create or replace function public.fill_envoi(p_q bigint) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce((select jsonb_build_object('ok', status_code = 200, 'code', status_code) from net._http_response where id = p_q), '{"attente":true}') $$;

-- une pièce fabriquée par Ewen : déposée depuis Hors-champ, puis rangée dans l'espace du client par la fonction « creation » (action « main »)
alter table public.hc_piece drop constraint if exists hc_piece_genre_check;
alter table public.hc_piece add constraint hc_piece_genre_check check (genre in ('apercu','version','soir','jointe','photo','archive','main','bon'));
create or replace function public.creation_fichier(p_id uuid, p_genre text, p_nom text, p_mime text, p_b64 text, p_livrable text, p_ordre int default 0) returns uuid language plpgsql security definer set search_path to 'public' as $$
declare c creation; r uuid;
begin
  select * into c from creation where id = p_id; if c.id is null or c.demande_id is null or p_genre not in ('main','apercu') then raise exception 'dépôt impossible'; end if;
  insert into hc_piece (creation_id, demande_id, genre, nom, mime, octets, ordre, livrable, tour) values (c.id, c.demande_id, case p_genre when 'main' then 'main' else 'photo' end, left(p_nom,120), p_mime, decode(p_b64,'base64'), p_ordre, p_livrable, null) returning id into r; return r;
end $$;
create or replace function public.creation_main(p_id uuid) returns bigint language sql security definer set search_path to 'public' as $$ select creation_appel(jsonb_build_object('action','main','id',p_id)) $$;
create or replace function public.commande_bon(p_commande uuid) returns bigint language sql security definer set search_path to 'public' as $$ select creation_appel(jsonb_build_object('action','bon','commande',p_commande)) $$;

-- une demande confiée entièrement à Ewen (reportage, impression…) ouvre aussi sa carte
do $m$ declare s text := pg_get_functiondef('public.creation_depuis_demande()'::regprocedure); a text := 'if l is null or l <@ main then return new; end if;'; b text := 'case when sans then ''a_toi'' else ''a_faire'' end';
begin if position(a in s) = 0 then return; end if; if position(b in s) = 0 then raise exception 'creation_depuis_demande a changé'; end if;
  s := replace(s, a, 'if l is null then return new; end if;'); s := replace(s, b, 'case when sans or l <@ main then ''a_toi'' else ''a_faire'' end'); execute s; end $m$;

do $$ declare f text; begin for f in select oid::regprocedure::text from pg_proc where pronamespace = 'public'::regnamespace and proname in ('_fill_unites','_fill_attend','fill_boite','fill_demande','fill_agir','fill_envoi','creation_fichier','creation_main','commande_bon') loop execute 'revoke all on function ' || f || ' from public, anon, authenticated'; execute 'grant execute on function ' || f || ' to service_role'; end loop; end $$;
