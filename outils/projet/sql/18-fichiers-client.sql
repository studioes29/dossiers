-- Les fichiers déposés par un client sur sa page projet : hc_piece, genre « jointe », rattachés au projet. 23 décembre 2026.
grant execute on function public.piece_ajouter(uuid, text, text, text, text, int) to service_role;
do $x$ declare s text; begin
  select pg_get_functiondef('public.projets_lire()'::regprocedure) into s;
  if s !~ 'fichiers' then
    s := replace(s, $a$from projet_mail m where m.projet_id = p.id))$a$, $a$from projet_mail m where m.projet_id = p.id),
      'fichiers', (select coalesce(jsonb_agg(jsonb_build_object('id',h.id,'nom',h.nom) order by h.cree),'[]') from hc_piece h where h.projet_id = p.id and h.genre = 'jointe'))$a$);
    if s !~ 'fichiers' then raise exception 'projets_lire : point d''insertion introuvable'; end if;
    execute s;
  end if;
end $x$;
