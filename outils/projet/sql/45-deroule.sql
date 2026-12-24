-- Le déroulé de départ : aussi pour un site et un outil. Une heure après les réponses (24 h pour une saison), sauf si Ewen le change ou le retient.
-- Chez un vrai client, il attend la validation du modèle « plan » ; les dates sont posées par la fonction « projet » (calendrierDe, mails.js).
do $m$ declare s text; n text; begin
  s := pg_get_functiondef('public.projet_calendrier_auto(uuid)'::regprocedure);
  if position('''plan''' in s) > 0 then return; end if;
  n := replace(s, $a$if pr.proc <> 'saison' or$a$, $b$if pr.proc not in ('saison','site','outil') or pr.proc <> 'saison' and not (coalesce(pr.essai, false) or exists (select 1 from projet_modele where cle = 'plan' and valide)) or$b$);
  if n = s then raise exception 'proc'; end if; s := n;
  n := replace(s, $a$interval '24 hours'$a$, $b$(case when pr.proc = 'saison' then interval '24 hours' else interval '1 hour' end)$b$);
  if n = s then raise exception 'delai'; end if; s := n;
  n := replace(s, $a$  update projet set suivi = suivi || jsonb_build_object('calendrier_propose', c,$a$, $b$  if pr.proc <> 'saison' then c := '[]'; end if;
  update projet set suivi = suivi || jsonb_build_object('calendrier_propose', c,$b$);
  if n = s then raise exception 'propose'; end if; execute n;
end $m$;
