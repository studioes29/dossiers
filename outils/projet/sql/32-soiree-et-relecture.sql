-- La soirée photo commandée avec une saison a sa propre fiche : ses étapes, sa date, sa facture après la prise de vue. 23 décembre 2026.
-- Son montant (remise comprise) sort du solde de la saison ; l'acompte de 30 % réglé avec la saison couvre sa part. Même calcul dans mails.js (soireeDe).
create or replace function public.projet_soirees(p_id uuid) returns int language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare p projet; pub boolean; plein numeric; ph numeric; tot numeric; part numeric; n int; i int; m numeric; r date[]; d date; t text; det text; e uuid; num text; ac numeric; une boolean;
begin
  select * into p from projet where id = p_id for update;
  if p.id is null or p.proc <> 'saison' or p.marque = 'fill' or exists (select 1 from projet where suivi->>'parent' = p.id::text) then return 0; end if;
  pub := p.type_client = 'public'; tot := coalesce((p.devis->>'total')::numeric, 0);
  select coalesce(sum(greatest((x->>'p')::numeric, 0) * coalesce((x->>'q')::numeric, 1)), 0),
         coalesce(sum(case when x->>'l' ~* '^(photographie|soir[ée]e|journ[ée]e|livraison le soir)' then greatest((x->>'p')::numeric, 0) * coalesce((x->>'q')::numeric, 1) else 0 end), 0),
         max((regexp_match(x->>'l', '([0-9]+)\s+(soir|journ)', 'i'))[1]::int), string_agg(case when x->>'l' ~* '^(photographie|soir[ée]e|journ[ée]e)' then x->>'d' end, E'\n')
    into plein, ph, n, det from jsonb_array_elements(coalesce(p.devis->'lignes','[]')) x where not coalesce((x->>'mois')::boolean, false);
  if ph <= 0 or ph >= plein then return 0; end if; n := greatest(1, coalesce(n, 1)); part := round(tot * ph / plein, 2);
  -- les dates écrites au devis, sinon dans sa demande après le mot « photographier »
  t := coalesce(det, ''); if t !~* '[0-9]{1,2}(er)?\s+(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\s+20[0-9]{2}' then t := coalesce(substring(p.message from '(?i)(photograph.*)$'), ''); end if;
  select array_agg(q order by o) into r from (select make_date(z[3]::int, array_position(array['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'], lower(z[2])), z[1]::int) q, min(o) o
    from regexp_matches(t, '([0-9]{1,2})(?:er)?\s+(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\s+(20[0-9]{2})', 'gi') with ordinality y(z, o) group by 1) k;
  select f.num into num from facture_emise f where f.projet_id = p.id and f.quoi in ('acompte','commande','echeance') order by f.cree limit 1; une := n = 1;
  for i in 1..n loop
    m := case when i < n then trunc(part / n, 2) else part - trunc(part / n, 2) * (n - 1) end; d := r[i]; ac := case when pub then 0 else round(round(m, 2) * 30 / 100, 2) end;
    insert into projet (marque, proc, entree, structure, contact, fonction, email, tel, adresse, type_client, siret, code_service, engagement, objet, message, source, champs, devis, suivi, essai)
    values ('studio', 'photo', 'saison', p.structure, p.contact, p.fonction, p.email, p.tel, p.adresse, p.type_client, p.siret, p.code_service, p.engagement, case when une then 'votre soirée photo' else 'votre soirée photo ' || i || ' sur ' || n end, 'Commandée avec la saison, devis n° ' || coalesce(p.devis->>'num','') || '.', p.source, '{}',
      jsonb_build_object('num', p.devis->>'num', 'date', p.devis->>'date', 'total', m, 'mensuel', 0, 'lignes', jsonb_build_array(jsonb_build_object('l', case when une then 'Photographie de scène, 1 soirée' else 'Photographie de scène, soirée ' || i || ' sur ' || n end || case when tot < plein then ', remise comprise' else '' end, 'd', case when une then coalesce(det, '') else '' end, 'p', m, 'mois', false))),
      jsonb_strip_nulls(jsonb_build_object('parent', p.id, 'date', d, 'accord', (p.suivi->'accord') - 'signe' - 'empreinte', 'paye', case when pub then null else ac end, 'acompte_num', num)), p.essai) returning id into e;
    -- notés « toi » : ils ne remplissent pas l'écran « Ça a bougé »
    insert into projet_evenement (projet_id, cle, qui, texte, alerte) select e, k, q, x, false from (values
      ('devis','toi','Sur le devis de la saison.'), ('devis_vu','toi','Lu avec la saison.'), ('accord','toi','Commandée avec la saison.')) v(k, q, x);
    if not pub then insert into projet_evenement (projet_id, cle, qui, texte, alerte) values (e, 'acompte', 'toi', 'Acompte réglé avec celui de la saison : ' || replace(trim(to_char(ac, 'FM999990D00')), '.', ',') || ' €.', false), (e, 'facture_a', 'toi', 'Comprise dans la facture ' || coalesce(num, 'd''acompte') || '.', false); end if;
    insert into projet_evenement (projet_id, cle, qui, texte, alerte) values (e, 'confirme', 'toi', 'Confirmée avec la saison.', false);
    -- ses cinq questions partent un mois avant, ou dix jours ouvrés après la commande si la date n'est pas connue
    insert into projet_mail (projet_id, cle, prevu) values (e, 'soiree', case when d is null then (ajouter_ouvres(current_date, 10) + time '10:07') at time zone 'Europe/Paris' else greatest(now() + interval '1 hour', (ajouter_ouvres(d - 30, 0) + time '10:07') at time zone 'Europe/Paris') end);
  end loop;
  insert into projet_evenement (projet_id, cle, qui, texte, alerte) values (p.id, 'soiree_a_part', 'auto', case when une then 'Soirée photo suivie à part' else n || ' soirées photo suivies à part' end || ' : facturée' || case when une then '' else 's' end || ' après la prise de vue.', false);
  return n;
end $f$;
create or replace function public.projet_soirees_auto() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.cle = 'acompte' or new.cle = 'accord' and exists (select 1 from projet where id = new.projet_id and type_client = 'public') then perform projet_soirees(new.projet_id); end if; return null;
exception when others then raise warning 'projet_soirees : %', sqlerrm; return null; end $$;
drop trigger if exists projet_soirees_auto on public.projet_evenement;
create trigger projet_soirees_auto after insert on public.projet_evenement for each row execute function public.projet_soirees_auto();
revoke all on function public.projet_soirees(uuid), public.projet_soirees_auto() from public, anon, authenticated; grant execute on function public.projet_soirees(uuid) to service_role;

-- ce qui manque pour créer : la question part au client par mail, et sa réponse (sur sa page) relance la création
do $x$ declare s text; n text; begin
  s := pg_get_functiondef('public.creation_agir(uuid,text,jsonb)'::regprocedure); n := s;
  if n !~ 'noms' then n := replace(n, $a$'note', coalesce(d->>'mot', c.mot));$a$, $a$'noms', (select jsonb_agg(nom order by ordre) from hc_piece where creation_id = p_id and genre = 'version' and tour = c.tour and mime like 'image/%'), 'note', coalesce(d->>'mot', c.mot));$a$); if n = s then raise exception 'creation_agir : noms'; end if; end if;
  if n !~ 'Une précision' then s := n; n := replace(n, $a$where id = p_id and statut = 'question';$a$, $a$where id = p_id and statut = 'question';
    if c.projet_id is not null then
      select * into pr from projet where id = c.projet_id;
      return projet_agir(c.projet_id, 'mail', jsonb_build_object('cle','message','etape','reponse','texte','Une précision demandée pour créer.','suivi',jsonb_build_object('message', jsonb_build_object('objet','Une précision pour avancer','texte', coalesce(nullif(trim(d->>'texte'),''), c.question) || E'\n\nVous pouvez répondre à ce message, ou l''ajouter sur votre page.'))));
    end if;$a$); if n = s then raise exception 'creation_agir : question'; end if; end if;
  execute n;
  s := pg_get_functiondef('public.projet_creation_auto()'::regprocedure);
  if s !~ 'statut = ''question''' then
    n := replace(s, $a$  if p.proc <> 'saison' then return null; end if;$a$, $a$  -- une création attendait une précision : sa réponse la relance
  if new.cle in ('cadrage','fichiers','question') then
    update creation set statut = case when tour > 0 then 'a_corriger' else 'a_faire' end, essais = 0, lancers = 0, lance_le = null, erreur = null, maj = now() where projet_id = p.id and statut = 'question'; if found then return null; end if;
  end if;
  if p.proc <> 'saison' then return null; end if;$a$); if n = s then raise exception 'projet_creation_auto'; end if; execute n;
  end if;
  s := pg_get_functiondef('public.creation_prendre(uuid)'::regprocedure);
  if s !~ 'echanges' then
    n := replace(s, $a$'commande', (select projet_commande(p)$a$, $a$'echanges', (select jsonb_agg(jsonb_build_object('le', e.le, 'qui', e.qui, 'texte', e.detail->>'message') order by e.id) from projet_evenement e where e.projet_id = c.projet_id and e.qui = 'client' and e.cle <> 'cadrage' and coalesce(e.detail->>'message','') <> ''),
    'commande', (select projet_commande(p)$a$); if n = s then raise exception 'creation_prendre'; end if; execute n;
  end if;
  -- des aperçus sans doublon : une page n'apparaît qu'une fois
  s := pg_get_functiondef('public.projet_creation(uuid,text,text)'::regprocedure);
  if s !~ 'jamais deux fois' then
    n := replace(s, $a$Livrer un PDF des pages et des aperçus lisibles sur téléphone.$a$, $a$Livrer un PDF des pages et un aperçu par page : chaque page une seule fois, jamais deux fois la même (pas de double page en plus de ses deux pages), nommée simplement (« Couverture », « Dos de couverture », « Théâtre », « Jeune public »). Le mot au client : trois phrases au plus.$a$);
    n := replace(n, $a$un aperçu par page, nommé « Page 1 », « Page 2 »…$c$;$a$, $a$un aperçu par page, nommé « Page 1 », « Page 2 »…, chaque page une seule fois. Le mot au client : trois phrases au plus.$c$;$a$); if n = s then raise exception 'projet_creation'; end if; execute n;
  end if;
end $x$;
