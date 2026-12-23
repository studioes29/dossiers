-- Une question au client ne part qu'une fois : ensuite la création attend sa réponse, sans redevenir « à poser ».
alter table public.creation add column if not exists question_le timestamptz;
create or replace function public.creation_question_neuve() returns trigger language plpgsql set search_path to 'public' as $$
begin if new.statut <> 'question' or old.statut <> 'question' then new.question_le := null; end if; return new; end $$;
drop trigger if exists creation_question_neuve on public.creation;
create trigger creation_question_neuve before update of statut on public.creation for each row execute function creation_question_neuve();

do $m$ declare t text; a text; begin
  select pg_get_functiondef('public.creation_agir(uuid,text,jsonb)'::regprocedure) into t;
  if position('question_le' in t) = 0 then
    a := $x$    update creation set question = coalesce(nullif(trim(d->>'texte'),''), question), maj = now() where id = p_id and statut = 'question';$x$;
    if position(a in t) = 0 then raise exception 'questionner a changé'; end if;
    t := replace(t, a, $x$    if c.statut <> 'question' then return '{"ok":false,"raison":"la création est déjà repartie"}'; end if;
    if c.question_le is not null then return jsonb_build_object('ok', false, 'raison', 'déjà envoyée à ' || to_char(c.question_le at time zone 'Europe/Paris', 'HH24" h "MI') || ', on attend sa réponse'); end if;
    update creation set question = coalesce(nullif(trim(d->>'texte'),''), question), question_le = now(), maj = now() where id = p_id;
    insert into creation_journal (creation_id, cle, qui, texte, detail, tour) values (p_id, 'demandee', 'toi', 'Question envoyée au client.', coalesce(nullif(trim(d->>'texte'),''), c.question), c.tour);$x$);
    -- une brochure corrigée dans la livraison remplace le fichier du bon à tirer : le client n'en reçoit qu'une
    a := $x$      if b->>'lien' is not null then fi :=$x$;
    if position(a in t) = 0 then raise exception 'livraison a changé'; end if;
    t := replace(t, a, $x$      if exists (select 1 from jsonb_array_elements(fi) x where x->>'t' ~* '^brochure') then
        select jsonb_agg(case when x->>'t' ~* '^brochure' then x || '{"t":"Brochure, fichier d''impression"}' else x end order by (x->>'t' ~* '^brochure') desc, o) into fi from jsonb_array_elements(fi) with ordinality y(x,o);
      elsif b->>'lien' is not null then fi :=$x$);
    execute t; end if;
  select pg_get_functiondef('public._fill_attend(uuid)'::regprocedure) into t;
  if position('question_le' in t) = 0 then
    t := replace(t, $x$when c.statut = 'question' then 'question'$x$, $x$when c.statut = 'question' and c.question_le is null then 'question'$x$);
    if position('question_le' in t) = 0 then raise exception '_fill_attend a changé'; end if; execute t; end if;
end $m$;
