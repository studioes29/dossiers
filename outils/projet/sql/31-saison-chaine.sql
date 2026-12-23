-- Une saison s'enchaîne seule : réponses du client, direction, brochure, bon à tirer, déclinaisons. 23 décembre 2026.
-- Chaque étape se prépare dès l'accord du client sur la précédente, et Ewen valide tout avant l'envoi. Une correction demandée relance la même création.
alter table public.hc_piece add column if not exists chemin text;   -- gros fichiers (PDF, zip) : rangés dans l'espace privé « fichiers », octets vide
alter table public.hc_piece add column if not exists taille bigint;

create or replace function public.projet_commande(p projet) returns jsonb language sql immutable set search_path to 'public' as $$
  with l as (select coalesce(string_agg(x->>'l', E'\n'), '') t from jsonb_array_elements(case when jsonb_typeof(p.devis->'lignes') = 'array' then p.devis->'lignes' else '[]' end) x)
  select jsonb_build_object('brochure', t = '' or t ~* 'brochure|cahier' or t !~* 'd[ée]clinaison|[ée]v[ée]nement', 'declinaisons', t ~* 'd[ée]clinaison|[ée]v[ée]nement', 'evenements', coalesce((regexp_match(t, '([0-9]+)\s+[ée]v[ée]nement', 'i'))[1]::int, 0)) from l $$;

-- la consigne de chaque étape, la même qu'elle parte seule ou d'un bouton ; p_plus : ce qu'Ewen ajoute
create or replace function public.projet_creation(p_projet uuid, p_etape text, p_plus text default null) returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare p projet; q jsonb; t text; c text;
begin
  select * into p from projet where id = p_projet; if p.id is null then raise exception 'projet introuvable'; end if; q := projet_commande(p);
  if p_etape = 'direction' then t := 'Direction graphique'; c := $c$Direction graphique de la saison, avant de monter le reste. À montrer, et rien de plus : $c$ || case when (q->>'brochure')::boolean then $c$la couverture (première et quatrième, dos compris) et une double page intérieure qui présente deux événements de sa programmation, aussi différents que possible (un pour adultes et un jeune public s'il y en a).$c$ else $c$l'affiche de la saison, et l'affiche de deux événements de sa programmation, aussi différents que possible (un pour adultes et un jeune public s'il y en a).$c$ end || $c$
Partir de sa demande, de son devis et de ses réponses de cadrage : le lieu, le public, ce qu'il a demandé expressément, le format et le nombre de pages prévus. S'il ne précise pas le format, choisir et le dire dans le mot.
L'idée graphique est propre à ce lieu et doit tenir sur toute la saison, brochure, affiches et publications. Reprendre son logo et ses couleurs s'il les a envoyés ; sans logo, son nom écrit, sans lui en inventer un.
Ses fichiers sont dans creation_jointes(id de cette création) : les regarder avant de commencer. Pour un spectacle sans photo, la direction doit montrer comment elle s'en passe.
Reprendre les textes, dates, durées, âges et prix exactement. Rien d'inventé : s'il manque la programmation ou si son lien ne s'ouvre pas, poser une question plutôt que remplir.
Livrer un PDF des pages et des aperçus lisibles sur téléphone.$c$;
  elsif p_etape = 'brochure' then t := 'Brochure complète'; c := $c$La brochure entière, toutes les pages. Le client a validé la direction graphique : ses sources sont dans deja_livre (étape direction, « creation.py reprendre »). La suivre fidèlement, sans la redessiner ; tenir compte des remarques qui accompagnent son accord.
Le nombre de pages est celui du devis (multiple de 4) et du format retenu. Au sommaire : ouverture, saison d'un coup d'œil avec toutes les dates, chaque événement de la programmation, tarifs et réservation, venir et accès, mentions et crédits. Une page utile qui manque d'informations se remplace par une autre plutôt que par du remplissage.
Chaque double page a sa composition ; le rythme change, la règle graphique reste. Ses photos sont dans creation_jointes(id de cette création), utilisées avec leur crédit. Un spectacle sans photo garde le parti prévu par la direction ; aucune photo de banque d'images ne représente un spectacle réel.
Comparer un par un titres, compagnies, jours, dates, heures, âges, durées et tarifs avec la programmation ; vérifier que chaque jour de semaine tombe juste. Ce qui manque (texte, édito, crédit, logo de partenaire) est listé dans « manque » et demandé au client dans le mot, jamais inventé.
Livrer un seul PDF (moins de 20 Mo, pages simples dans l'ordre) et un aperçu par page, nommé « Page 1 », « Page 2 »…$c$;
  elsif p_etape = 'bat' then t := 'Bon à tirer'; c := $c$Le bon à tirer : le fichier exact que recevra l'imprimeur. La brochure est validée par le client : ses sources sont dans deja_livre (étape brochure). Aucun changement de contenu ni de mise en page, sauf une remarque écrite avec son accord ou une faute sûre, signalée dans le mot.
Fichier d'impression : format fini exact, fonds perdus de 5 mm, traits de coupe, pages simples dans l'ordre, polices incorporées, couleurs en CMJN (profil PSO Coated v3 ou FOGRA39 si disponible), textes noirs en noir seul, images à 300 points par pouce à la taille d'impression, taux d'encrage de 300 % au plus. Suivre les exigences de son imprimeur si le cadrage en donne. Si une norme ne peut pas être tenue, l'écrire dans « manque ».
Relire toute la brochure une dernière fois contre la programmation : dates, jours, heures, noms, prix, adresses, téléphone, crédits.
Le mot dit au client ce qu'il doit vérifier avant d'imprimer (dates, noms, prix, coordonnées) et rappelle le tirage et l'imprimeur s'ils sont connus.
Livrer le PDF d'impression (un seul, moins de 28 Mo, nommé « brochure-impression.pdf ») et un aperçu par page au format fini, nommé « Page 1 », « Page 2 »…$c$;
  elsif p_etape = 'livraison' then t := 'Déclinaisons de la saison'; c := $c$Les visuels de toute la saison, prêts à publier et à imprimer. La direction et la brochure sont validées : leurs sources sont dans deja_livre. Même univers, sans copier la page de brochure telle quelle : chaque format a son cadrage et sa quantité de texte.
Pour CHAQUE événement de la programmation : affiche A3 (PDF, fonds perdus et traits de coupe), publication 1080 × 1350, story 1080 × 1920 (250 px libres en haut et en bas), bannière de site 1920 × 640, visuel d'écran 1920 × 1080.
Pour la saison (le kit) : affiche de la saison, programme de poche, annonce presse, gabarits vides modifiables pour une date ajoutée, habillage des comptes (profil et couvertures), bannières du site et de la billetterie. S'en tenir à ce que décrit le devis.
Monter un gabarit par format, puis le remplir par script à partir de la programmation, et corriger à la main ce qui tombe mal. Vérifier chaque date avec son jour, chaque titre, chaque heure. Un événement sans photo garde le parti validé.
DÉPÔT, différent des autres étapes : plusieurs fichiers « livrable », un .zip par événement et un .zip pour le kit, 25 Mo au plus chacun. « livrable » : kit-1 pour le kit, puis date-01, date-02… dans l'ordre des dates. « libelle » du .zip : « Kit de la saison », ou la date et le titre (« 25 septembre 2027, Les Marées basses »). « nom » du fichier : la date puis le titre (2027-09-25-les-marees-basses.zip). Un aperçu par .zip, avec la même clé « livrable » et le même libellé : une planche qui montre tous ses formats côte à côte.
Le mot accompagne la livraison finale : ce qui est livré, comment c'est rangé, en deux ou trois phrases.$c$;
  else raise exception 'étape sans création : %', p_etape; end if;
  if nullif(trim(coalesce(p_plus,'')),'') is not null then c := c || E'\n\nCe qu''Ewen demande en plus, et qui passe avant le reste :\n' || trim(p_plus); end if;
  return creation_demander(p.id, p_etape, t, c);
end $f$;

create or replace function public.projet_creation_auto() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare p projet; q jsonb; prog text; et text; r text; v jsonb; c creation; pts jsonb; n int;
begin
  if new.qui <> 'client' and not (new.cle ~ '_ok$' and new.qui = 'toi' and new.texte not like 'Déjà fait%') then return null; end if;
  select * into p from projet where id = new.projet_id; if p.marque = 'fill' or p.statut <> 'actif' then return null; end if;

  -- le client demande des corrections sur une version préparée ici : la reprise part seule, deux fois au plus (les allers-retours compris)
  if new.cle = 'corrections' then
    v := p.suivi->'versions'->-1; if v is null or v->>'reponse' <> 'corriger' then return null; end if;
    select * into c from creation where projet_id = p.id and etape = v->>'etape' and statut = 'livree' order by cree desc limit 1; if c.id is null then return null; end if;
    select count(*) into n from jsonb_array_elements(p.suivi->'versions') x where x->>'etape' = c.etape and x->>'reponse' = 'corriger';
    if n > 2 then return null; end if;
    select coalesce(jsonb_agg(jsonb_build_object('t', x->>'t', 'x', x->'x', 'y', x->'y', 'apercu', coalesce((select h.nom from hc_piece h where h.id::text = right(v->'imgs'->>((x->>'i')::int), 36)), 'Page ' || ((x->>'i')::int + 1)))), '[]') into pts from jsonb_array_elements(coalesce(v->'points','[]')) x;
    insert into creation_journal (creation_id, cle, qui, texte, detail, points, tour) values (c.id, 'corrections', 'client', 'Le client demande des corrections.', v->>'remarque', pts, c.tour);
    update creation set statut = 'a_corriger', consigne = 'Le client demande : ' || coalesce(v->>'remarque',''), points = pts, essais = 0, lancers = 0, lance_le = null, erreur = null, maj = now() where id = c.id;
    return null;
  end if;

  if p.proc <> 'saison' then return null; end if;
  q := projet_commande(p);
  if new.cle in ('cadrage','fichiers') then
    if not (p.suivi ? 'cadrage') then return null; end if;
    select value into prog from jsonb_each_text(p.suivi->'cadrage') where key ~* 'programmation' limit 1;
    if length(coalesce(prog,'')) < 60 and coalesce(prog,'') !~* 'https?://' and not exists (select 1 from hc_piece where projet_id = p.id and genre = 'jointe') then return null; end if;
    et := 'direction'; r := '^(direction|brochure|bat|livraison)(_ok)?$';
  elsif new.cle = 'direction_ok' then et := case when (q->>'brochure')::boolean then 'brochure' else 'livraison' end; r := '^(brochure|bat|livraison)(_ok)?$';
  elsif new.cle = 'brochure_ok' then et := 'bat'; r := '^(bat|livraison)(_ok)?$';
  elsif new.cle = 'bat_ok' and (q->>'declinaisons')::boolean then et := 'livraison'; r := '^livraison$';
  else return null; end if;
  -- jamais deux fois la même étape, ni une étape qu'Ewen a déjà faite lui-même
  if exists (select 1 from creation where projet_id = p.id and etape = et) or exists (select 1 from projet_evenement where projet_id = p.id and cle ~ r) then return null; end if;
  perform projet_creation(p.id, et);
  return null;
exception when others then raise warning 'projet_creation_auto : %', sqlerrm; return null; end $$;
drop trigger if exists projet_direction_auto on public.projet_evenement; drop function if exists public.projet_direction_auto();
drop trigger if exists projet_creation_auto on public.projet_evenement;
create trigger projet_creation_auto after insert on public.projet_evenement for each row execute function public.projet_creation_auto();

-- validation d'Ewen : seules les pages de cette version partent (les précédentes restent dans l'historique) ; à la dernière étape, c'est la livraison
create or replace function public.creation_agir(p_id uuid, action text, d jsonb default '{}') returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare c creation; v jsonb; pr projet; im uuid; li uuid; fi jsonb; b jsonb; base text := 'https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/projet?i=';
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
    if coalesce(pr.email,'') !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' then return '{"ok":false,"raison":"adresse mail à compléter"}'; end if;
    update hc_piece set genre = 'version', projet_id = c.projet_id where creation_id = p_id and genre = 'apercu';
    if c.etape = 'livraison' then
      select jsonb_agg(jsonb_build_object('t', h.nom, 'lien', base || h.id, 'taille', h.taille, 'vue', (select base || i.id || '&p=1' from hc_piece i where i.creation_id = p_id and i.genre = 'version' and i.tour = c.tour and i.mime like 'image/%' and i.livrable = h.livrable order by i.ordre limit 1)) order by h.livrable <> 'kit-1', h.livrable, h.ordre) into fi
        from hc_piece h where h.creation_id = p_id and h.genre = 'version' and h.tour = c.tour and h.mime not like 'image/%';
      if fi is null then return '{"ok":false,"raison":"aucun fichier à livrer dans cette version"}'; end if;
      select x into b from jsonb_array_elements(coalesce(pr.suivi->'versions','[]')) x where x->>'etape' = 'bat' and x->>'reponse' = 'ok' limit 1;
      if b->>'lien' is not null then fi := jsonb_build_array(jsonb_build_object('t', 'Brochure, fichier d''impression', 'lien', b->>'lien', 'vue', case when b->>'img' like base || '%' then (b->>'img') || '&p=1' end)) || fi; end if;
      v := projet_agir(c.projet_id, 'mail', jsonb_build_object('cle','livraison','etape','livraison','texte','Livraison envoyée.','suivi',jsonb_build_object('livraison', jsonb_build_object('fichiers', fi, 'mot', coalesce(d->>'mot', c.mot), 'le', (now() at time zone 'Europe/Paris')::date))));
    else
      select id into im from hc_piece where creation_id = p_id and genre = 'version' and tour = c.tour and mime like 'image/%' order by ordre limit 1;
      select id into li from hc_piece where creation_id = p_id and genre = 'version' and tour = c.tour and mime = 'application/pdf' order by ordre limit 1;
      v := jsonb_build_object('id', left(replace(gen_random_uuid()::text,'-',''),8), 't', c.titre, 'etape', c.etape, 'lien', coalesce(c.lien, base || coalesce(li, im)), 'img', case when im is not null then base || im end, 'imgs', (select jsonb_agg(base || id order by ordre) from hc_piece where creation_id = p_id and genre = 'version' and tour = c.tour and mime like 'image/%'), 'note', coalesce(d->>'mot', c.mot));
      v := projet_agir(c.projet_id, 'mail', jsonb_build_object('cle','version','etape',c.etape,'texte','À relire : ' || c.titre || '.','suivi',jsonb_build_object('versions', coalesce(pr.suivi->'versions','[]') || jsonb_build_array(v)),'rappels','[{"cle":"rappel_version","j":3}]'::jsonb));
    end if;
    if (v->>'ok')::boolean then update creation set statut = 'livree', mot = coalesce(d->>'mot', mot), maj = now() where id = p_id; end if; return v;
  elsif action = 'questionner' then
    update creation set question = coalesce(nullif(trim(d->>'texte'),''), question), maj = now() where id = p_id and statut = 'question';
    perform creation_appel(jsonb_build_object('action','questionner','id',p_id)); return '{"ok":true}';
  elsif action = 'reprendre' then update creation set statut = case when tour > 0 then 'a_corriger' else 'a_faire' end, essais = 0, lance_le = null, maj = now() where id = p_id; return '{"ok":true}';
  elsif action = 'moi' then update creation set statut = 'a_toi', maj = now() where id = p_id; return '{"ok":true}';
  end if;
  return '{"ok":false,"raison":"action inconnue"}';
end $$;

-- ce que la création reçoit : pour un projet, les étapes déjà faites (avec leurs sources), et ce qu'Ewen a commandé
do $x$ declare s text; n text; begin
  s := pg_get_functiondef('public.creation_prendre(uuid)'::regprocedure);
  if s !~ 'c2\.projet_id' then
    n := replace(s, $a$'deja_livre', (select$a$, $a$'commande', (select projet_commande(p) from projet p where p.id = c.projet_id),
    'deja_livre', case when c.projet_id is not null then (select jsonb_agg(jsonb_build_object('etape', c2.etape, 'titre', c2.titre, 'idee', c2.idee, 'dossier', c2.dossier, 'cle', c2.cle, 'remarques', (select x->>'remarque' from projet p2, jsonb_array_elements(coalesce(p2.suivi->'versions','[]')) with ordinality y(x,o) where p2.id = c2.projet_id and x->>'etape' = c2.etape order by o desc limit 1)) order by c2.maj desc) from creation c2 where c2.projet_id = c.projet_id and c2.id <> c.id and c2.dossier is not null) else (select$a$);
    n := replace(n, $a$and c2.statut = 'livree' and c2.dossier is not null));$a$, $a$and c2.statut = 'livree' and c2.dossier is not null) end);$a$);
    if n = s or n !~ 'is not null\) end\);' then raise exception 'creation_prendre : point d''insertion introuvable'; end if; execute n;
  end if;
  s := pg_get_functiondef('public.creation_histoire(uuid)'::regprocedure);
  if s !~ '''version''\)\) end images' then
    n := replace(s, $a$p.genre in ('apercu','archive')) end images$a$, $a$p.mime like 'image/%' and p.genre in ('apercu','archive','version')) end images$a$); if n = s then raise exception 'creation_histoire'; end if; execute n;
  end if;
  s := pg_get_functiondef('public.creations_lire()'::regprocedure);
  if s !~ 'telecharger' then
    n := replace(s, $a$from hc_piece h where h.creation_id = c.id and h.genre = 'apercu')$a$, $a$from hc_piece h where h.creation_id = c.id and h.genre = 'apercu' and h.mime like 'image/%'),
     'telecharger', (select jsonb_agg(jsonb_build_object('id', h.id, 'nom', h.nom, 'mime', h.mime, 'taille', coalesce(h.taille, length(h.octets))) order by h.livrable <> 'kit-1', h.livrable, h.ordre) from hc_piece h where h.creation_id = c.id and h.genre = 'apercu' and h.mime not like 'image/%')$a$); if n = s then raise exception 'creations_lire'; end if; execute n;
  end if;
end $x$;

-- le calendrier ne parle que de ce qui est commandé
do $x$ declare s text; n text; begin
  s := pg_get_functiondef('public.projet_calendrier_auto(uuid)'::regprocedure);
  if s !~ 'projet_commande' then
    n := replace(s, $a$  update projet set suivi = suivi || jsonb_build_object('calendrier_propose'$a$, $a$  select jsonb_agg(case when x->>'t' = 'Brochure complète' and not (projet_commande(pr)->>'brochure')::boolean then x || '{"t":"Déclinaisons"}' else x end order by o) into c from jsonb_array_elements(c) with ordinality y(x,o)
    where ((projet_commande(pr)->>'declinaisons')::boolean or x->>'t' <> 'Déclinaisons') and ((projet_commande(pr)->>'brochure')::boolean or x->>'t' in ('Direction graphique','Brochure complète'));
  update projet set suivi = suivi || jsonb_build_object('calendrier_propose'$a$); if n = s then raise exception 'calendrier'; end if; execute n;
  end if;
end $x$;

revoke all on function public.projet_creation(uuid,text,text), public.projet_creation_auto(), public.projet_commande(projet), public.creation_agir(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.projet_creation(uuid,text,text), public.creation_agir(uuid,text,jsonb) to service_role;
