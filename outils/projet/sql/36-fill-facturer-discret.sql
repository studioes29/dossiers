-- fill_facturer : ce qu'elle rend ne porte ni RIB ni coordonnées
do $m$ declare t text; begin select pg_get_functiondef('public.fill_facturer(uuid,date)'::regprocedure) into t; if position('- ''emetteur''' in t) = 0 then execute replace(t, 's := s || jsonb_build_array(r);', 's := s || jsonb_build_array(r - ''emetteur'' - ''client'' - ''lignes'');'); end if; end $m$;
