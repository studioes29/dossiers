-- Devis photo : la date et le lieu donnés par le client sont écrits dans la ligne de prise de vue (page, PDF, facture).
create or replace function public.projet_lignes_quand(l jsonb, s jsonb) returns jsonb language plpgsql immutable set search_path to 'public' as $f$
declare d date; q text; lieu text := nullif(trim(coalesce(s->>'lieu','')),'');
begin
  if s->>'date' ~ '^\d{4}-\d{2}-\d{2}$' then d := (s->>'date')::date;
    q := (array['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'])[extract(isodow from d)::int] || ' ' || case when extract(day from d) = 1 then '1er' else extract(day from d)::int::text end || ' ' || (array['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'])[extract(month from d)::int] || ' ' || extract(year from d)::int; end if;
  q := concat_ws(', ', q, lieu); if q = '' then return l; end if;
  return (select jsonb_agg(case when x->>'l' ~* '^(soirée|journée|photographie de scène)' and x->>'d' like E'Prise de vue\n%' and position(q in x->>'d') = 0 then x || jsonb_build_object('d', regexp_replace(x->>'d', E'^Prise de vue\n', E'Prise de vue\n• ' || replace(q, '\', '\\') || E'\n')) else x end order by n) from jsonb_array_elements(l) with ordinality y(x,n));
end $f$;
do $m$ declare t text := pg_get_functiondef('public.projet_agir(uuid,text,jsonb)'::regprocedure); begin
  if position('projet_lignes_quand' in t) = 0 then
    t := replace(t, '''lignes'', projet_lignes_detaillees(pr.devis->''lignes''),', '''lignes'', projet_lignes_quand(projet_lignes_detaillees(pr.devis->''lignes''), case when pr.proc = ''photo'' then pr.suivi else ''{}'' end),');
    if position('projet_lignes_quand' in t) = 0 then raise exception 'motif'; end if; execute t; end if; end $m$;
revoke all on function public.projet_lignes_quand(jsonb,jsonb) from public, anon, authenticated;
