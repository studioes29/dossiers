-- Hors-champ : le premier mois d'une entreprise est déjà réglé quand son espace est actif (il n'a pas de mensualité), et le relais remplit son brief dans son espace.
do $m$
declare d text; n text;
begin
  d := pg_get_functiondef('public.fill_boite'::regproc);
  n := replace(d, $a$'regle', exists (select 1 from mensualite m$a$, $a$'regle', (o.type = 'entreprise' and o.statut = 'active' and o.formule <> 'relais' and o.anniversaire is not null and periode_org(o.id) = periode_org(o.id, o.anniversaire)) or exists (select 1 from mensualite m$a$);
  if n = d then raise exception 'fill_boite : passage introuvable'; end if; execute n;
  d := pg_get_functiondef('public.relais_depuis_commande'::regproc);
  n := replace(d, 'Il remplit maintenant son brief sur sa page, ou choisit une visio.', 'Il remplit maintenant son brief dans son espace, ou choisit une visio.');
  if n = d then raise exception 'relais_depuis_commande : passage introuvable'; end if; execute n;
end $m$;
