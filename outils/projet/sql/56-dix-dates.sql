-- « Dix dates » (saison sans brochure) : brief prérempli, une date complète, bon à tirer définitif, fichiers ouverts à la signature.
-- 27 décembre 2026. Règle d'Ewen : un bon à tirer signé est définitif, tout changement ensuite se commande chez Fill.

create or replace function public.projet_en_dates(p projet) returns boolean language sql immutable set search_path to 'public' as $f$
  select p.proc = 'saison' and coalesce(p.marque, 'studio') = 'studio' and not (q->>'brochure')::boolean and (q->>'declinaisons')::boolean from (select projet_commande(p) q) x $f$;

-- la photo d'une date : son repère et sa vignette
create or replace function public.piece_dater(p_id uuid, p_livrable text, p_mini text default null) returns void language sql security definer set search_path to 'public' as $f$
  update hc_piece set livrable = p_livrable, mini = case when p_mini is not null then decode(p_mini, 'base64') end where id = p_id and genre = 'jointe' $f$;

create or replace function public.projet_brief_garder(p uuid, p_brief jsonb) returns void language sql security definer set search_path to 'public' as $f$
  update projet set suivi = suivi || jsonb_build_object('brief', p_brief) where id = p and not (suivi ? 'cadrage') $f$;

-- les fichiers d'une création, rangés pour la page du client : une ligne par .zip, avec sa clé et son image
create or replace function public.creation_fichiers(p_id uuid, p_tour int) returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_agg(jsonb_build_object('t', h.nom, 'cle', h.livrable, 'lien', b || h.id, 'taille', h.taille, 'vue', (select b || i.id || '&p=1' from hc_piece i where i.creation_id = p_id and i.genre = 'version' and i.tour = p_tour and i.mime like 'image/%' and i.livrable = h.livrable order by i.ordre limit 1)) order by h.livrable <> 'kit-1', h.livrable, h.ordre)
  from hc_piece h, (select 'https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/projet?i=' b) x where h.creation_id = p_id and h.genre = 'version' and h.tour = p_tour and h.mime not like 'image/%' $f$;

-- ---------- 1. le brief se remplit seul, dès que la fiche est chiffrée
create or replace function public.projet_brief_auto() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare l text; c text;
begin
  if new.statut <> 'actif' or not projet_en_dates(new) or new.suivi ? 'programme' or new.suivi ? 'cadrage' or exists (select 1 from creation where projet_id = new.id and etape = 'brief') then return null; end if;
  select string_agg(distinct x[1], E'\n') into l from sequence s join sequence_message m on m.sequence_id = s.id, regexp_matches(m.corps, '(https://dossiers\.studioes\.fr/[^\s"<>]+)', 'g') x where lower(s.email) = lower(new.email) or (new.fiche_hc is not null and s.fiche = new.fiche_hc);
  c := $c$CE N'EST PAS UNE CRÉATION : aucun visuel à dessiner, aucune idée à chercher, rien à valider par Ewen. Il s'agit de relever la programmation et l'identité de cette salle, pour que le brief du client soit déjà rempli quand il ouvre sa page. Quinze minutes au plus.
Sources, dans cet ordre : ses fichiers (creation_jointes), le dossier déjà préparé pour lui, sa demande, son site public et sa billetterie.
Dossier déjà préparé : $c$ || coalesce(l, 'aucun trouvé') || $c$
Un dossier s'ouvre dans le navigateur avec son lien complet ; ses données chiffrées sont dans le dépôt dossiers, au même nom, et se lisent avec la clé placée après le # (voir outils/saison.py).
RELEVER la programmation à venir : titre exact, date, heure telle qu'écrite, genre. Vérifier le jour de semaine de chaque date. Dates passées exclues. Rien d'inventé : une heure absente reste vide. « on » vaut true pour les dates à garder d'office (les $c$ || coalesce(nullif(projet_commande(new)->>'evenements', '0'), '10') || $c$ premières, ou celles du dossier), false pour les autres.
DÉPÔT par outils/creation.py, comme d'habitude, avec : un fichier sans chemin {"role":"livrable","type":"programme","livrable":"programme","libelle":"Programme","contenu":{"programme":[{"id":"court-et-unique","t":"Titre","d":"2027-10-08","h":"20 h 30","g":"Théâtre","on":true}],"identite":{"couleurs":["#…"],"mot":"nom du lieu"}}} (trois à sept couleurs relevées sur sa brochure ou son site) ; et en « apercu », s'ils existent : la couverture de sa brochure (livrable « brochure »), une photo par date (livrable « photo-<id de la date> », 1 400 px au plus, seulement une photo du spectacle publiée par la salle), et trois affiches du dossier déjà préparé pour lui (livrables « apercu-1 » à « apercu-3 »).
Rien trouvé de fiable : creation_echouer, avec la raison. Le client déposera son programme lui-même. Ne lui pose aucune question.$c$;
  perform creation_demander(new.id, 'brief', 'Brief prérempli', c); return null;
exception when others then raise warning 'projet_brief_auto : %', sqlerrm; return null; end $f$;
drop trigger if exists projet_brief_auto on public.projet;
create trigger projet_brief_auto after insert or update of devis, proc on public.projet for each row execute function public.projet_brief_auto();

-- le relevé rejoint la fiche tout seul ; si le client avait envoyé son programme en fichier, ses dates sont posées et la première part
create or replace function public.projet_brief_ranger() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare x jsonb; pg jsonb; b text := 'https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/projet?i='; pr projet; n int; dt jsonb;
begin
  if new.etape is distinct from 'brief' or new.statut <> 'a_valider' or old.statut = 'a_valider' then return null; end if;
  select f->'contenu' into x from jsonb_array_elements(new.fichiers) f where f->>'livrable' = 'programme' limit 1;
  update hc_piece set genre = 'version' where creation_id = new.id and genre = 'apercu';
  select jsonb_agg(q || jsonb_build_object('photo', (select b || h.id || '&p=1' from hc_piece h where h.creation_id = new.id and h.genre = 'version' and h.livrable = 'photo-' || (q->>'id') limit 1)) order by q->>'d') into pg
    from jsonb_array_elements(coalesce(x->'programme', '[]')) q where q->>'d' ~ '^\d{4}-\d{2}-\d{2}$' and coalesce(q->>'t', '') <> '' and q->>'id' ~ '^[A-Za-z0-9_-]{1,40}$';
  select * into pr from projet where id = new.projet_id for update;
  pr.suivi := pr.suivi || jsonb_strip_nulls(jsonb_build_object('programme', pg, 'apercu', (select jsonb_agg(b || h.id order by h.livrable) from hc_piece h where h.creation_id = new.id and h.genre = 'version' and h.livrable ~ '^apercu-[1-3]$'),
    'identite', coalesce(pr.suivi->'identite', '{}') || jsonb_strip_nulls(jsonb_build_object('couleurs', coalesce(x->'identite'->'couleurs', pr.suivi->'identite'->'couleurs', '[]'), 'mot', x->'identite'->'mot', 'img', (select b || h.id from hc_piece h where h.creation_id = new.id and h.genre = 'version' and h.livrable = 'brochure' limit 1)))));
  if pr.suivi ? 'cadrage' and jsonb_array_length(coalesce(nullif(pr.suivi->'dates', 'null'), '[]')) = 0 and pg is not null then
    n := coalesce(nullif((projet_commande(pr)->>'evenements')::int, 0), 10);
    select jsonb_agg(q - 'on' order by q->>'d') into dt from (select q from jsonb_array_elements(pg) q where coalesce((q->>'on')::boolean, true) order by q->>'d' limit n) y; pr.suivi := pr.suivi || jsonb_build_object('dates', dt);
  end if;
  update projet set suivi = pr.suivi, maj = now() where id = pr.id;
  update creation set statut = 'livree', maj = now() where id = new.id;
  if pr.suivi ? 'cadrage' and pg is null then perform projet_noter(pr.id, 'erreur', 'auto', 'Son programme n''a pas pu être lu : ses dates sont à relever.'); end if;
  if dt is not null and not exists (select 1 from creation where projet_id = pr.id and etape = 'direction') then perform projet_creation(pr.id, 'direction'); end if;
  return null; end $f$;
drop trigger if exists projet_brief_ranger on public.creation;
create trigger projet_brief_ranger after update of statut on public.creation for each row when (new.etape = 'brief') execute function public.projet_brief_ranger();

-- ---------- 2. la saison suivante : une fiche neuve, son devis repris de la précédente, le programme rangé dedans
create or replace function public.projet_saison_suivante(p uuid, p_piece uuid) returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare a projet; n uuid;
begin
  select * into a from projet where id = p for update;
  n := nullif(a.suivi->>'suite_projet', '')::uuid;
  if n is null or not exists (select 1 from projet where id = n) then
    insert into projet (marque, proc, entree, structure, contact, fonction, email, tel, adresse, type_client, siret, code_service, objet, message, source, devis, fiche_hc, essai, suivi)
    values (a.marque, a.proc, 'suite', a.structure, a.contact, a.fonction, a.email, a.tel, a.adresse, a.type_client, a.siret, a.code_service, 'votre saison ' || coalesce(a.suivi->>'suivante', 'prochaine'), 'Saison suivante demandée depuis sa page. Son programme est joint.', 'espace client', projet_devis(coalesce(a.devis->'lignes', '[]')), a.fiche_hc, a.essai, jsonb_strip_nulls(jsonb_build_object('identite', a.suivi->'identite'))) returning id into n;
    update projet set suivi = suivi || jsonb_build_object('suite_projet', n, 'suite_recu', now()), maj = now() where id = p;
    perform projet_noter(p, 'programmation', 'client', 'Il a déposé sa prochaine programmation : une nouvelle fiche est ouverte.', '{}', false);
  end if;
  update hc_piece set projet_id = n where id = p_piece and projet_id = p;
  if not exists (select 1 from projet_evenement where projet_id = n and cle = 'demande') then perform projet_noter(n, 'demande', 'client', 'Il prépare sa saison suivante : programme joint, devis à relire.'); end if;
  return n; end $f$;

-- ---------- 3. les consignes et l'enchaînement
do $x$ declare s text; n text;
begin
  s := pg_get_functiondef('public.projet_creation(uuid,text,text)'::regprocedure);
  if s not like '%projet_en_dates%' then
    n := replace(s, $a$  if p.proc = 'site' and p_etape = 'version' then$a$, $b$  if projet_en_dates(p) and p_etape = 'direction' then t := coalesce(p.suivi->'dates'->0->>'t', 'Première date'); c := $c$La PREMIÈRE DATE de sa saison, complète, dans ses cinq formats : elle décide du style de toutes les autres. La première de projet.dates (id, titre, date, heure, genre, photo), et elle seule.
L'identité de la salle d'abord : projet.identite, sa brochure, ses fichiers (creation_jointes : « livrable » photo-<id> désigne la photo d'une date, le reste est son logo, sa charte, ses partenaires). Tenir compte de ses envies et de ce qu'il veut éviter (cadrage). L'habillage prolonge ce que la salle a déjà, il ne la redessine pas.
Une règle graphique propre à ce lieu, assez forte pour qu'on reconnaisse la salle de l'autre côté de la rue, assez souple pour ses autres dates : l'essayer en brouillon sur deux autres dates, dont une sans photo, avant de déposer. Ne montrer que la première.
Cinq formats, chacun avec son cadrage et sa quantité de texte : affiche A3, publication 1080 × 1350, story 1080 × 1920 (250 px libres en haut et en bas), bannière du site 1500 × 500, écran du hall 1920 × 1080 (ou la taille donnée dans le cadrage).
Titre, jour, date, heure, compagnie, durée, âge et tarifs exacts, jamais inventés.
DÉPÔT : un PDF de l'affiche en « livrable » (clé date-01), et cinq « apercu » dans cet ordre, tous avec livrable « date-01 » et pour libellé : Affiche, Publication, Story, Bannière du site, Écran du hall. Le mot au client : deux phrases, dont la règle graphique dite simplement.$c$;
  elsif projet_en_dates(p) and p_etape = 'bat' then t := 'Bon à tirer'; c := $c$Le BON À TIRER de toute sa saison : chaque date dans ses cinq formats, prête à imprimer et à publier. Le client relit, signe, et reçoit ces fichiers tels quels, sans autre passage : tout doit être définitif.
La première date est validée : ses sources sont dans deja_livre (étape direction, « creation.py reprendre »). Reprendre sa règle à l'identique, avec les remarques qui accompagnent son accord. Dates : projet.dates, dans l'ordre ; photos : creation_jointes (« livrable » photo-<id>), puis le champ photo de la date. Une date sans photo garde la règle graphique, jamais une image de banque pour un spectacle réel.
Chaque date a son cadrage et sa couleur ; aucune ne paraît remplie par une machine. Vérifier une à une date, jour de semaine, heure, titre, compagnie et tarifs avec la programmation. Un doute va dans « manque », genre client.
Formats : affiche A3 (PDF, fonds perdus de 3 mm et traits de coupe, polices incorporées, images à 300 points par pouce), publication 1080 × 1350, story 1080 × 1920, bannière du site 1500 × 500, écran du hall 1920 × 1080 ou la taille donnée. Plus, pour la saison, tout ce que le devis annonce et rien d'autre (affiche de la saison, programme de poche, annonce, habillage des comptes, bannières), avec les gabarits vides des cinq formats, modifiables.
DÉPÔT, différent des autres étapes : en « livrable », un .zip par date (clés date-01, date-02… dans l'ordre de projet.dates, libellé : le titre de la date, nom : 2027-01-15-titre.zip) et un .zip pour la saison (clé kit-1, libellé « Le kit de la saison », ou « Vos gabarits » s'il ne contient qu'eux), 25 Mo au plus chacun. En « apercu », pour CHAQUE date et avec sa clé, cinq images de 1 400 px au plus dans cet ordre, libellées « <titre de la date>, affiche », « …, publication », « …, story », « …, bannière du site », « …, écran du hall » ; puis une image par pièce du kit, clé kit-1, libellées « Kit, affiche », « Kit, programme », « Kit, gabarits »…
Le mot : une phrase, ce qu'il doit vérifier.$c$;
  elsif p.proc = 'site' and p_etape = 'version' then$b$);
    if n = s then raise exception 'projet_creation'; end if; execute n;
  end if;

  s := pg_get_functiondef('public.projet_creation_auto()'::regprocedure);
  if s not like '%projet_en_dates%' then
    n := replace(s, $a$  if p.proc <> 'saison' then return null; end if;
  q := projet_commande(p);$a$, $b$  if p.proc <> 'saison' then return null; end if;
  q := projet_commande(p);
  -- dix dates : le brief lance la première date, son accord lance le bon à tirer, sa signature ouvre les fichiers
  if projet_en_dates(p) then
    if new.cle in ('cadrage','fichiers') then
      if not (p.suivi ? 'cadrage') then return null; end if;
      if jsonb_array_length(coalesce(nullif(p.suivi->'dates','null'),'[]')) = 0 then
        -- pas de dates : son programme est à lire d'abord, le relevé lancera la première date
        update creation set statut = 'a_faire', essais = 0, lancers = 0, lance_le = null, erreur = null, maj = now() where projet_id = p.id and etape = 'brief' and statut in ('echec','livree','question'); return null; end if;
      et := 'direction'; r := '^(direction|bat|livraison)(_ok)?$';
    elsif new.cle = 'direction_ok' then et := 'bat'; r := '^(bat|livraison)(_ok)?$';
    elsif new.cle = 'bat_ok' then
      if exists (select 1 from projet_evenement where projet_id = p.id and cle = 'livraison') then return null; end if;
      select * into c from creation where projet_id = p.id and etape = 'bat' and statut = 'livree' order by cree desc limit 1;
      v := creation_fichiers(c.id, c.tour);
      if v is null then perform projet_noter(p.id, 'erreur', 'auto', 'Bon à tirer signé, mais aucun fichier à ouvrir : envoie la livraison toi-même.'); return null; end if;
      update projet set suivi = suivi || jsonb_build_object('livraison', jsonb_build_object('fichiers', v, 'le', (now() at time zone 'Europe/Paris')::date)), maj = now() where id = p.id;
      insert into projet_mail (projet_id, cle, prevu) values (p.id, 'livraison', now());
      perform projet_noter(p.id, 'livraison', 'auto', 'Fichiers ouverts dès sa signature.', '{}', false); return null;
    else return null; end if;
    if exists (select 1 from creation where projet_id = p.id and etape = et) or exists (select 1 from projet_evenement where projet_id = p.id and cle ~ r) then return null; end if;
    perform projet_creation(p.id, et); return null;
  end if;$b$);
    if n = s then raise exception 'projet_creation_auto'; end if; execute n;
  end if;

  s := pg_get_functiondef('public.creation_agir(uuid,text,jsonb)'::regprocedure);
  if s not like '%''cles''%' then
    n := replace(s, $a$'note', coalesce(d->>'mot', c.mot));$a$, $b$'note', coalesce(d->>'mot', c.mot)) || case when projet_en_dates(pr) then jsonb_build_object('cles', (select jsonb_agg(livrable order by ordre) from hc_piece where creation_id = p_id and genre = 'version' and tour = c.tour and mime like 'image/%')) else '{}' end;$b$);
    if n = s then raise exception 'creation_agir cles'; end if;
    s := n; n := replace(n, $a$jsonb_build_object('t', h.nom, 'lien', base || h.id,$a$, $b$jsonb_build_object('t', h.nom, 'cle', h.livrable, 'lien', base || h.id,$b$); if n = s then raise exception 'creation_agir cle'; end if;
    -- un bon à tirer sans fichiers ne part pas : ils s'ouvrent seuls à la signature
    s := n; n := replace(n, $a$    if c.etape = 'livraison' then$a$, $b$    if c.etape = 'bat' and projet_en_dates(pr) and creation_fichiers(p_id, c.tour) is null then update hc_piece set genre = 'apercu' where creation_id = p_id and genre = 'version' and tour = c.tour; return '{"ok":false,"raison":"les fichiers des dates manquent dans cette version"}'; end if;
    if c.etape = 'livraison' then$b$); if n = s then raise exception 'creation_agir bat'; end if;
    execute n;
  end if;

  s := pg_get_functiondef('public.creation_prendre(uuid)'::regprocedure);
  if s not like '%''dates''%' then
    n := replace(s, $a$'cadrage', p.suivi->'cadrage', 'versions'$a$, $b$'cadrage', p.suivi->'cadrage', 'dates', p.suivi->'dates', 'identite', p.suivi->'identite', 'versions'$b$); if n = s then raise exception 'creation_prendre'; end if; execute n;
  end if;

  s := pg_get_functiondef('public.creation_jointes(uuid)'::regprocedure);
  if s not like '%livrable%' then
    n := replace(s, $a$'nom', h.nom, 'mime'$a$, $b$'nom', h.nom, 'livrable', h.livrable, 'mime'$b$); if n = s then raise exception 'creation_jointes'; end if; execute n;
  end if;

  s := pg_get_functiondef('public.projet_calendrier_auto(uuid)'::regprocedure);
  if s not like '%projet_en_dates%' then
    n := replace(s, $a$case when pr.proc = 'saison' then$a$, $b$case when pr.proc = 'saison' and not projet_en_dates(pr) then$b$); if n = s then raise exception 'projet_calendrier_auto'; end if; execute n;
  end if;

  -- le relevé d'un brief n'est ni une version à valider, ni un échec à traiter
  s := pg_get_functiondef('public.creation_noter()'::regprocedure);
  if s not like '%''brief''%' then
    n := replace(s, $a$  if de is not distinct from new.statut then return null; end if;$a$, $b$  if de is not distinct from new.statut or new.etape = 'brief' then return null; end if;$b$); if n = s then raise exception 'creation_noter'; end if; execute n;
  end if;
  -- relevé impossible : un seul essai, et une alerte seulement si le client attend
  s := pg_get_functiondef('public.creation_echouer(uuid,text)'::regprocedure);
  if s not like '%''brief''%' then
    n := replace(s, $a$begin
  update creation$a$, $b$begin
  if exists (select 1 from creation where id = p_id and etape = 'brief') then
    update creation set statut = 'echec', erreur = p_erreur, maj = now() where id = p_id and statut = 'en_cours';
    perform projet_noter(p.id, 'erreur', 'auto', 'Son programme n''a pas pu être lu : ses dates sont à relever.', jsonb_build_object('message', p_erreur)) from projet p join creation c on c.projet_id = p.id where c.id = p_id and p.suivi ? 'cadrage'; return 'ok';
  end if;
  update creation$b$); if n = s then raise exception 'creation_echouer'; end if; execute n;
  end if;
  s := pg_get_functiondef('public.creations_lire()'::regprocedure);
  if s not like '%''brief''%' then
    n := replace(s, $a$where c.statut <> 'annulee' and$a$, $b$where c.statut <> 'annulee' and c.etape is distinct from 'brief' and$b$); if n = s then raise exception 'creations_lire'; end if; execute n;
  end if;
end $x$;

revoke all on function public.projet_en_dates(projet), public.piece_dater(uuid,text,text), public.projet_brief_garder(uuid,jsonb), public.creation_fichiers(uuid,int), public.projet_brief_auto(), public.projet_brief_ranger(), public.projet_saison_suivante(uuid,uuid) from public, anon, authenticated;
grant execute on function public.projet_en_dates(projet), public.piece_dater(uuid,text,text), public.projet_brief_garder(uuid,jsonb), public.creation_fichiers(uuid,int), public.projet_saison_suivante(uuid,uuid) to service_role;
