-- Relais : « Il prolonge d'un mois », depuis sa fiche. La date de fin recule d'un mois, les factures suivent.
do $m$ declare s text; n text; begin
  s := pg_get_functiondef('public.projet_agir(uuid,text,jsonb)'::regprocedure);
  if position('''prolonger''' in s) > 0 then return; end if;
  n := replace(s, $a$  elsif action = 'supprimer' then$a$, $b$  elsif action = 'prolonger' then
    update organisation set fin = (fin + 1 + interval '1 month')::date - 1 where id = (pr.champs->>'organisation')::uuid and fin is not null returning fin into r1;
    if r1 is null then return '{"ok":false,"raison":"la date de fin n''est pas connue"}'; end if;
    perform projet_noter(p, 'prolonge', 'client', 'Le relais continue jusqu''au ' || to_char(r1, 'DD/MM/YYYY') || '.', '{}', false); return jsonb_build_object('ok', true, 'fin', r1);
  elsif action = 'supprimer' then$b$);
  if n = s then raise exception 'action'; end if; execute n;
end $m$;
