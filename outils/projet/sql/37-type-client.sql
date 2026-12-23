-- « commune », « interco », « public » (réponses du simulateur) sont aussi des collectivités
do $m$ declare t text; begin select pg_get_functiondef(oid) into t from pg_proc where proname = 'projet_depuis_formulaire' and pronamespace = 'public'::regnamespace;
  t := replace(t, $x$c->>'Type') ~* 'collectivit' or$x$, $x$c->>'Type') ~* 'collectivit' or c->>'Type' in ('commune','interco','public') or$x$); execute t; end $m$;
