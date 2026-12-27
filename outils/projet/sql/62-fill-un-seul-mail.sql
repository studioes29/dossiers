-- Règlement noté alors que le brief est déjà là : les unités partent tout de suite, leur mail suffit (la confirmation redemandait le brief).
do $m$
declare d text; n text;
begin
  d := pg_get_functiondef('public.fill_demarrer(uuid)'::regprocedure);
  n := replace(d, 'perform _activer(o.id);', 'perform _activer(o.id); update projet_mail set statut = ''annule'' where projet_id = p_projet and cle = ''confirme'' and statut = ''prevu'';');
  if n = d then raise exception 'fill_demarrer : passage introuvable'; end if; execute n;
end $m$;
