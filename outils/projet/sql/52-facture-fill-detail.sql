-- La facture d'abonnement Fill dit ce que comprend la période : dates, unités et report, délais, corrections et suivi.
-- Tout vient de l'offre publiée (fill.studioes.fr/formules et /conditions).
create or replace function public._fill_detail(p_formule text, p_unites int, p_quand text, p_fin text default '') returns text language sql stable set search_path to 'public' as $$
  select concat_ws(E'\n', 'Période', '• ' || upper(left(p_quand, 1)) || substr(p_quand, 2), '• ' || nullif(p_fin, ''),
    'Production', '• ' || p_unites || ' unités : rédaction, publications, créations graphiques, mise en page', '• Les unités restantes passent une fois sur la période suivante',
    'Délais', '• Demandes courantes : ' || f.delai_j || case when f.delai_j > 1 then ' jours ouvrés' else ' jour ouvré' end, '• Créations graphiques : ' || f.delai_creation_j || ' jours ouvrés', case when f.urgences_incluses > 99 then '• Urgences comprises, sans supplément' when f.urgences_incluses > 0 then '• ' || f.urgences_incluses || ' urgences comprises par mois' end,
    'Compris', '• Deux allers-retours de corrections par création', '• ' || case p_formule when 'essentiel' then 'Un point de 30 minutes chaque trimestre' when 'regulier' then 'Un point de 30 minutes chaque mois' when 'soutenu' then 'Un point toutes les deux semaines, un bilan chaque semestre' end)
  from formule f where f.offre_id = offre_active() and f.id = p_formule $$;

do $m$ declare d text := pg_get_functiondef('public.fill_facturer(uuid,date)'::regprocedure); n text; begin
  n := replace(d, $a$un || case when o.statut = 'active' then ', ' || _du_au(o.anniversaire, fin_periode_org(o.id, periode_org(o.id, o.anniversaire))) else ', à compter du règlement' end || '. Sans engagement au-delà de ce premier mois.'$a$,
    $b$_fill_detail(o.formule, f.unites, case when o.statut = 'active' then _du_au(o.anniversaire, fin_periode_org(o.id, periode_org(o.id, o.anniversaire))) else 'un mois, à compter du règlement' end, 'Sans engagement au-delà de ce premier mois')$b$);
  n := replace(n, $a$upper(left(_du_au(deb, fin_periode_org(o.id, per)), 1)) || substr(_du_au(deb, fin_periode_org(o.id, per)), 2) || '. ' || f.unites || ' unités de production.'$a$, $b$_fill_detail(o.formule, f.unites, _du_au(deb, fin_periode_org(o.id, per)))$b$);
  n := replace(n, $a$upper(left(_du_au(deb, fin_periode_org(o.id, x.periode)), 1)) || substr(_du_au(deb, fin_periode_org(o.id, x.periode)), 2) || '. ' || case when x.periode ~ 'S' then f.unites_semaine else f.unites end || ' unités de production.'$a$,
    $b$_fill_detail(o.formule, case when x.periode ~ 'S' then f.unites_semaine else f.unites end, _du_au(deb, fin_periode_org(o.id, x.periode)))$b$);
  n := replace(n, $a$upper(left(_du_au((k->>'du')::date, (k->>'au')::date), 1)) || substr(_du_au((k->>'du')::date, (k->>'au')::date), 2) || '. ' || f.unites || ' unités de production.'$a$, $b$_fill_detail(o.formule, f.unites, _du_au((k->>'du')::date, (k->>'au')::date))$b$);
  if (length(n) - length(replace(n, '_fill_detail(', ''))) / length('_fill_detail(') not in (4) then raise exception 'remplacements : %', (length(n) - length(replace(n, '_fill_detail(', ''))) / length('_fill_detail('); end if;
  execute n; end $m$;
