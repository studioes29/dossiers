do $m$
declare s text; a text; b text;
begin
  -- 1. les fichiers ouverts au client : jamais les deux PDF du bon à tirer, rangés à part
  s := pg_get_functiondef('public.creation_fichiers(uuid,integer)'::regprocedure);
  a := $q$h.mime not like 'image/%' $q$; b := $q$h.mime not like 'image/%' and coalesce(h.livrable,'') not like 'bat-%' $q$;
  if position(a in s) = 0 then raise exception 'creation_fichiers'; end if; execute replace(s, a, b);

  -- 2. la version envoyée au client pointe sur le bon à tirer à relire, jamais sur celui à signer
  s := pg_get_functiondef('public.creation_agir(uuid,text,jsonb)'::regprocedure);
  a := $q$and tour = c.tour and mime = 'application/pdf' order by ordre limit 1;$q$; b := $q$and tour = c.tour and mime = 'application/pdf' and livrable is distinct from 'bat-signe' order by (livrable is not distinct from 'bat-1') desc, ordre limit 1;$q$;
  if position(a in s) = 0 then raise exception 'creation_agir pdf'; end if; s := replace(s, a, b); execute s;

  -- 3. la signature : le lien de la version devient celui du document signé
  s := pg_get_functiondef('public.projet_creation_auto()'::regprocedure);
  a := $q$      update projet set suivi = suivi || jsonb_build_object('livraison', jsonb_build_object('fichiers', v,$q$;
  b := $q$      update projet set suivi = jsonb_set(suivi, array['versions', (jsonb_array_length(suivi->'versions') - 1)::text, 'lien'], to_jsonb('https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/projet?i=' || h.id))
        from hc_piece h where projet.id = p.id and h.creation_id = c.id and h.tour = c.tour and h.genre = 'version' and h.livrable = 'bat-signe' and jsonb_array_length(coalesce(suivi->'versions','[]')) > 0;
$q$ || a;
  if position(a in s) = 0 then raise exception 'auto bat_ok'; end if; s := replace(s, a, b);
  a := $q$consigne = 'Le client demande : ' || coalesce(v->>'remarque','')$q$;
  b := a || $q$ || case when c.etape = 'bat' and projet_en_dates(p) then E'\n\nRefaire les fichiers des dates touchées et redéposer TOUT le bon à tirer : les .zip, les aperçus, et ses deux PDF (clés bat-1 et bat-signe, outils/livret/livret.py) avec le numéro de version suivant.' else '' end$q$;
  if position(a in s) = 0 then raise exception 'auto corrections'; end if; execute replace(s, a, b);

  -- 4. la consigne : le document à relire fait partie du dépôt
  s := pg_get_functiondef('public.projet_creation(uuid,text,text)'::regprocedure);
  a := $q$\nLe mot : une phrase, ce qu'il doit vérifier.$q$; a := replace(a, '\n', E'\n');
  b := E'\n' || $q$LE BON À TIRER EN PDF, à déposer aussi : le document qu'il fait circuler avant de signer. Écrire un saison.json sur le modèle de outils/livret/exemple.json (ses dates, leurs cinq visuels en JPEG de 1 400 px au plus, la règle graphique de SA saison, ses couleurs, ses polices, le gabarit, le numéro de version : 1, puis 2 après une série de corrections), puis lancer « python3 outils/livret/livret.py saison.json sortie ». Il rend deux fichiers : sortie/bon-a-tirer.pdf, en « livrable » clé bat-1, libellé « Bon à tirer » ; sortie/bon-a-tirer-signe.pdf, en « livrable » clé bat-signe, libellé « Bon à tirer signé » (nom et date vides : le serveur les écrit à la signature, ne rien y toucher). Regarder toutes les pages en image avant de déposer : aucun texte coupé, un détail d'affiche lisible dans les vignettes, rien qui reste de l'exemple. Les textes du document parlent de sa saison à lui. Viser moins de 9 Mo par PDF : il part alors en pièce jointe.$q$ || a;
  if position(a in s) = 0 then raise exception 'projet_creation'; end if; execute replace(s, a, b);

  -- 5. un dépôt sans ces deux PDF est refusé tout de suite, à la tâche elle-même
  s := pg_get_functiondef('public.creation_deposer(jsonb)'::regprocedure);
  a := E'begin\n  update creation';
  b := $q$begin
  if exists (select 1 from creation c join projet q on q.id = c.projet_id where c.id = (p->>'id')::uuid and c.etape = 'bat' and projet_en_dates(q))
    and (select count(distinct x->>'livrable') from jsonb_array_elements(p->'fichiers') x where x->>'role' = 'livrable' and x->>'livrable' in ('bat-1','bat-signe')) < 2 then return 'refusé : les deux PDF du bon à tirer manquent (clés bat-1 et bat-signe, outils/livret/livret.py)'; end if;
  update creation$q$;
  if position(a in s) = 0 then raise exception 'creation_deposer'; end if; execute replace(s, a, b);
end $m$;
