-- À la validation d'une création, ce qu'Ewen a tranché (laissé tel quel, demandé au client) se garde dans son historique.
do $x$ declare s text; n text; begin
  s := pg_get_functiondef('public.creation_agir(uuid,text,jsonb)'::regprocedure);
  if s !~ 'choix' then
    n := replace(s, $a$"raison":"rien à valider"}'; end if;$a$, $a$"raison":"rien à valider"}'; end if;
    if jsonb_typeof(d->'choix') = 'array' and jsonb_array_length(d->'choix') > 0 then
      insert into creation_journal (creation_id, cle, qui, texte, detail, tour) values (p_id, 'tranche', 'toi', 'Tu as tranché avant d''envoyer.', (select string_agg((x->>'t') || ' : ' || lower(left(x->>'choix',1)) || substr(x->>'choix',2), E'\n' order by o) from jsonb_array_elements(d->'choix') with ordinality y(x,o)), c.tour);
    end if;$a$); if n = s then raise exception 'creation_agir'; end if; execute n;
  end if;
end $x$;
