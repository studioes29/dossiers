-- La conversation d'un projet : un seul fil, que le client écrive depuis sa page ou en répondant à un mail, et qu'Ewen réponde
-- depuis Hors-champ ou depuis sa boîte. Les messages sont des événements (question = le client, detail.message côté Ewen).
alter table public.projet_mail add column if not exists corps jsonb;
alter table public.projet_mail add column if not exists repond text;
create table if not exists public.courrier_lu (mid text primary key, le timestamptz not null default now(), issue text not null default 'pris', essais int not null default 1);
alter table public.courrier_lu enable row level security; revoke all on public.courrier_lu from anon, authenticated;
insert into public.reglage (cle, valeur) values ('courrier_depuis', to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS"Z"')) on conflict (cle) do nothing;

-- un mail n'est traité qu'une fois ; après une coupure, deux nouveaux essais, espacés de dix minutes
create or replace function public.courrier_prendre(p_mid text) returns boolean language plpgsql security definer set search_path to 'public' as $f$
declare n int; begin
  insert into courrier_lu (mid) values (left(p_mid, 400)) on conflict (mid) do update set le = now(), essais = courrier_lu.essais + 1, issue = 'pris' where courrier_lu.issue in ('erreur','pris') and courrier_lu.essais < 3 and courrier_lu.le < now() - interval '10 minutes';
  get diagnostics n = row_count; return n > 0; end $f$;
create or replace function public.courrier_classer(p_mid text, p_issue text) returns void language sql security definer set search_path to 'public' as $f$
  update courrier_lu set issue = left(p_issue, 40) where mid = left(p_mid, 400); delete from courrier_lu where le < now() - interval '60 days' $f$;

-- le fil, tel que le client et Ewen le voient
create or replace function public.projet_fil(p uuid) returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'qui', case when e.cle = 'question' then 'client' else 'toi' end, 'le', e.le, 'texte', e.detail->>'message', 'par', coalesce(e.detail->>'par','page'), 'de', e.detail->>'de', 'pieces', coalesce(e.detail->'pieces','[]')) order by e.id), '[]')
    from projet_evenement e where e.projet_id = p and coalesce(e.detail->>'message','') <> '' and (e.cle = 'question' or e.qui = 'toi' and e.detail->>'fil' = '1') $f$;
create or replace function public.projet_fil_vu(p uuid) returns void language sql security definer set search_path to 'public' as $f$
  update projet set suivi = suivi || jsonb_build_object('fil_vu', to_char(now() at time zone 'utc','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
   where id = p and exists (select 1 from projet_evenement e where e.projet_id = p and e.qui = 'toi' and e.detail->>'fil' = '1' and e.le > coalesce((projet.suivi->>'fil_vu')::timestamptz, '-infinity')) $f$;
revoke all on function public.courrier_prendre(text), public.courrier_classer(text,text), public.projet_fil(uuid), public.projet_fil_vu(uuid) from public, anon, authenticated;
grant execute on function public.courrier_prendre(text), public.courrier_classer(text,text), public.projet_fil(uuid), public.projet_fil_vu(uuid) to service_role;

do $x$ declare s text; n text; begin
  -- chaque message garde son texte (deux envois rapprochés ne se mélangent plus), entre dans le fil, et répond au dernier mail reçu
  s := pg_get_functiondef('public.projet_agir(uuid,text,jsonb)'::regprocedure);
  if s !~ '''fil''' then
    n := replace(s, $a$    insert into projet_mail (projet_id, cle, prevu) values (p, d->>'cle', now());
    if d ? 'rappels'$a$, $a$    insert into projet_mail (projet_id, cle, prevu, corps, repond) values (p, d->>'cle', now(), case when d->>'cle' = 'message' then d->'suivi'->'message' || jsonb_build_object('clore', d->'suivi'->>'clore') end,
      case when d->>'cle' = 'message' then (select e.detail->>'mid' from projet_evenement e where e.projet_id = p and e.cle = 'question' and e.detail ? 'mid' order by e.id desc limit 1) end);
    if d ? 'rappels'$a$); if n = s then raise exception 'projet_agir : corps'; end if; s := n;
    n := replace(s, $a$    perform projet_noter(p, d->>'etape', 'toi', d->>'texte');
    return '{"ok":true}';
  elsif action = 'fait'$a$, $a$    perform projet_noter(p, d->>'etape', 'toi', d->>'texte', case when d->>'cle' = 'message' then jsonb_strip_nulls(jsonb_build_object('message', d->'suivi'->'message'->>'texte', 'objet', nullif(d->'suivi'->'message'->>'objet',''), 'fil', '1')) else '{}' end);
    return '{"ok":true}';
  elsif action = 'fait'$a$); if n = s then raise exception 'projet_agir : fil'; end if; execute n;
  end if;

  -- la lecture du soir propose parfois une réponse au même mail : elle complète le message déjà reçu, sans le doubler
  s := pg_get_functiondef('public.projet_noter(uuid,text,text,text,jsonb,boolean)'::regprocedure);
  if s !~ 'proposition' then
    n := replace(s, $a$begin
  insert into projet_evenement$a$, $a$begin
  if p_cle = 'question' and p_detail ? 'proposition' then
    select id into n from projet_evenement where projet_id = p and cle = 'question' and detail->>'par' = 'mail' and le > now() - interval '4 days' and (detail->>'mid' = p_detail->>'mid' or left(regexp_replace(lower(detail->>'message'),'[^a-z0-9]+','','g'), 40) = left(regexp_replace(lower(p_detail->>'message'),'[^a-z0-9]+','','g'), 40)
      or strpos(regexp_replace(lower(p_detail->>'message'),'[^a-z0-9]+','','g'), left(regexp_replace(lower(detail->>'message'),'[^a-z0-9]+','','g'), 40)) > 0) order by id desc limit 1;
    if n is not null then update projet_evenement set detail = detail || jsonb_build_object('proposition', p_detail->'proposition') where id = n; return n; end if;
  end if;
  insert into projet_evenement$a$); if n = s then raise exception 'projet_noter'; end if; execute n;
  end if;

  -- une création attendait cette précision : elle repart, et le message n'attend plus de réponse
  s := pg_get_functiondef('public.projet_creation_auto()'::regprocedure);
  if s !~ 'relance' then
    n := replace(s, $a$statut = 'question'; if found then return null; end if;$a$, $a$statut = 'question' and not (coalesce(new.detail,'{}') ? 'doute'); if found then
      if new.cle = 'question' then update projet_evenement set detail = coalesce(detail,'{}') || '{"relance":true}' where id = new.id; end if; return null; end if;$a$); if n = s then raise exception 'projet_creation_auto'; end if; execute n;
  end if;
  s := pg_get_functiondef('public.creation_agir(uuid,text,jsonb)'::regprocedure);
  n := replace(s, $a$ || E'\n\nVous pouvez répondre à ce message, ou l''ajouter sur votre page.'$a$, ''); if n <> s then execute n; end if;
end $x$;

-- la boîte est relevée toutes les cinq minutes
create or replace function public.courrier_relever() returns void language plpgsql security definer set search_path to 'public' as $f$
begin perform net.http_post(url := 'https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/projet', headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'jeton_pilote'), 'Content-Type', 'application/json'), body := '{"action":"relever"}', timeout_milliseconds := 100000); end $f$;
revoke all on function public.courrier_relever() from public, anon, authenticated;
select cron.schedule('projet-courrier', '2-59/5 * * * *', 'select public.courrier_relever()');
