-- Ce qui a bougé mène à la demande concernée, et les messages des clients y apparaissent ; règlement du mois reçu par virement.
do $m$ declare s text; a text; b text; begin
  s := pg_get_functiondef('public.mouvements(timestamptz)'::regprocedure);
  a := $a$'fill_' || r.statut, o.essai$a$; if position(a in s) = 0 then raise exception 'mouvements a changé'; end if;
  s := replace(s, a, $b$'fill_' || r.statut || ':' || q.id, o.essai$b$);
  a := 'union all select s.dossier_vu,'; if position(a in s) = 0 then raise exception 'mouvements a changé (2)'; end if;
  s := replace(s, a, $b$union all select g.creee, 'demande', o.nom, 'T''a écrit : « ' || case when length(g.texte) > 160 then left(g.texte, 158) || '…' else g.texte end || ' »', (select x.id from projet x where x.champs->>'organisation' = o.id::text limit 1)::text, null, 'fill', 'client', 'fill_message:' || q.id, o.essai
      from message g join demande q on q.id = g.demande_id join organisation o on o.id = q.organisation_id join profil f on f.id = g.auteur_id, d where g.creee > d.x and not g.systeme and f.role in ('referent','contributeur')
    union all select k.creee, 'demande', o.nom, 'Commande ' || k.unites || ' unités de plus.', (select x.id from projet x where x.champs->>'organisation' = o.id::text limit 1)::text, null, 'fill', 'client', 'commande:' || k.id, o.essai from commande k join organisation o on o.id = k.organisation_id, d where k.creee > d.x
    union all select s.dossier_vu,$b$);
  execute s;
  s := pg_get_functiondef('public.fill_agir(text,jsonb)'::regprocedure);
  a := $a$  else raise exception 'action inconnue'; end if;$a$; if position(a in s) = 0 then raise exception 'fill_agir a changé'; end if;
  if position('mensualite_virement' in s) = 0 then s := replace(s, a, $b$  elsif action = 'mensualite' then perform mensualite_virement(i, null); n := jsonb_build_object('evenement','credit','organisation',i);
$b$ || a); execute s; end if;
  s := pg_get_functiondef('public.fill_boite()'::regprocedure);
  a := $a$'mail', o.alias_mail,$a$; if position(a in s) = 0 then raise exception 'fill_boite a changé'; end if;
  if position('''regle''' in s) = 0 then s := replace(s, a, $b$'regle', exists (select 1 from mensualite m where m.organisation_id = o.id and m.periode = case when o.relais_semaine then semaine_org(o.id) else periode_org(o.id) end), 'prix', (select case when o.relais_semaine then f.prix_semaine else f.prix end from formule f where f.offre_id = offre_active() and f.id = o.formule), $b$ || a); execute s; end if;
end $m$;
