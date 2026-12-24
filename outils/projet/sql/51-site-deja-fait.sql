-- Site « déjà fait » : après l'achat, le client reçoit sa page tout de suite, ses rappels sont programmés, son abonnement Stripe est relié
-- (sans lui, « arrêter le suivi » n'arrêtait pas le prélèvement), et ses ajustements se préparent seuls, comme pour un site sur devis.
create or replace function public.projet_depuis_site() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare s record; p uuid; k jsonb := coalesce(new.client,'{}'); auj date := (now() at time zone 'Europe/Paris')::date;
begin
  if new.statut <> 'paye' or old.statut is not distinct from 'paye' then return new; end if;
  select nom, fiche_hc into s from site_pret where id = new.site;
  insert into projet (marque, proc, entree, structure, contact, email, tel, adresse, objet, champs, devis, suivi, fiche_hc, ref, essai)
  values ('studio','pret','commande', coalesce(s.nom,new.site), k->>'nom', lower(k->>'email'), k->>'telephone', nullif(concat_ws(', ', k->'adresse'->>'line1', concat_ws(' ', k->'adresse'->>'postal_code', k->'adresse'->>'city')),''),
    'votre site', jsonb_build_object('site', new.site, 'domaine', k->>'domaine', 'devis', new.devis, 'fois', new.fois),
    projet_devis(projet_lignes_detaillees(jsonb_build_array(jsonb_build_object('l','Site internet','p',new.prix,'mois',false), jsonb_build_object('l','Suivi du site','p',new.suivi,'mois',true)))) || jsonb_build_object('num', new.devis, 'date', auj),
    jsonb_strip_nulls(jsonb_build_object('paye', new.premier, 'paye_le', coalesce(new.paye_le, now()), 'suivi_abo', new.stripe_abonnement)), s.fiche_hc, 'site:' || new.id, projet_essai(k->>'email'))
  on conflict (ref) where ref is not null do nothing returning id into p;
  if p is not null then
    perform projet_noter(p, 'acompte', 'client', 'Site commandé et payé en ligne : ' || replace(new.premier::text, '.', ',') || ' €.', '{}', false);
    perform projet_noter(p, 'confirme', 'auto', 'Confirmation envoyée, avec le lien de sa page pour donner ses ajustements.', '{}', false);
    insert into projet_mail (projet_id, cle, prevu) values (p, 'rappel_cadrage1', (ajouter_ouvres(auj, 3) + time '10:07') at time zone 'Europe/Paris'), (p, 'rappel_cadrage2', (ajouter_ouvres(auj, 8) + time '10:07') at time zone 'Europe/Paris');
    perform projet_noter(p, 'fiche', 'auto', 'Fiche passée en client, coordonnées reprises de la commande.', '{}', true);
  end if;
  return new;
exception when others then raise warning 'projet_depuis_site : %', sqlerrm; return new;
end $f$;
do $do$ declare s text; n text; begin
  s := pg_get_functiondef('public.projet_creation(uuid,text,text)'::regprocedure);
  if position('Ajustements du site' in s) = 0 then
    n := replace(s, $a$  elsif p.proc = 'outil' and p_etape = 'essai' then$a$, $a$  elsif p.proc = 'pret' and p_etape = 'version' then t := 'Site ajusté'; c := $c$Ajustements du site que le client vient d'acheter. Son site existe déjà et il l'a choisi tel quel : on reprend sa page, on ne la redessine pas. La lire avec : select html from site_pret where id = '$c$ || coalesce(p.champs->>'site','') || $c$'. Garder les repères de commentaire qu'elle contient (SES, ES).
Reprendre un par un ses ajustements (réponses de cadrage) et ses fichiers (creation_jointes) : textes, photos, couleurs, horaires, coordonnées, exactement comme il les donne. Ce qu'il ne demande pas ne change pas.
Les photos et les avis repris de sa fiche Google ne partent jamais en ligne : mettre ses photos à lui partout où il en a envoyé. S'il en manque, laisser les autres en place dans cette version à relire, pour qu'il ne reçoive pas un site troué ; demander les siennes dans « manque », genre client (une seule question, la liste des images avec leur sens, largeur ou hauteur), et ajouter dans « manque », genre regler, « Photos et avis Google à remplacer avant la mise en ligne ».
Une demande qui dépasse une page (boutique, réservation, page en plus) ne se fait pas en silence : la mettre dans « manque », genre regler, pour qu'elle soit chiffrée à part.
Une seule page HTML autonome, en rôle « site », vérifiée à 390 et à 1440 de large : le module principal marche toujours, aucun texte coupé, contrastes et textes de remplacement tenus. Aperçus : l'accueil sur ordinateur et sur téléphone, puis une capture de chaque endroit modifié.
Le mot au client : trois phrases au plus, avec la liste de ce qui a changé.$c$;
  elsif p.proc = 'outil' and p_etape = 'essai' then$a$); if n = s then raise exception 'projet_creation'; end if; execute n; end if;
  s := pg_get_functiondef('public.projet_creation_auto()'::regprocedure);
  if position('''pret''' in s) = 0 then
    n := replace(replace(s, $a$if p.proc in ('site','outil') then$a$, $a$if p.proc in ('site','pret','outil') then$a$), $a$case p.proc when 'site' then 'version' else 'essai' end$a$, $a$case p.proc when 'outil' then 'essai' else 'version' end$a$);
    if n = s then raise exception 'projet_creation_auto'; end if; execute n; end if;
  s := pg_get_functiondef('public.projet_calendrier_auto(uuid)'::regprocedure);
  if position('''pret''' in s) = 0 then
    n := replace(s, $a$pr.proc not in ('saison','site','outil')$a$, $a$pr.proc not in ('saison','site','pret','outil')$a$); if n = s then raise exception 'projet_calendrier_auto'; end if; execute n; end if;
end $do$;
