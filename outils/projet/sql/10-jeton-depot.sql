-- Le texte collé peut contenir le jeton seul ou la commande entière : l'identifiant de la tâche (trig_…) est repris s'il s'y trouve.
create table if not exists public.reglage (cle text primary key, valeur text);
alter table public.reglage enable row level security; revoke all on public.reglage from anon, authenticated;
insert into public.reglage values ('tache_creations', 'trig_01EwfeT5wZ13S7YpxcGT4Ejs') on conflict do nothing;
create or replace function public.creation_lancer() returns boolean language plpgsql security definer set search_path = public, vault, net as $$
declare j text; t text; q bigint;
begin
  select decrypted_secret into j from vault.decrypted_secrets where name = 'tache_creations'; if j is null then return false; end if;
  select valeur into t from reglage where cle = 'tache_creations';
  select net.http_post(url := 'https://api.anthropic.com/v1/claude_code/routines/' || t || '/fire',
    headers := jsonb_build_object('Authorization', 'Bearer ' || j, 'anthropic-version', '2023-06-01', 'anthropic-beta', 'experimental-cc-routine-2026-04-01', 'Content-Type', 'application/json'),
    body := jsonb_build_object('text', 'Une demande vient d''arriver.'), timeout_milliseconds := 30000) into q;
  insert into creation_lancer_trace (requete) values (q); delete from creation_lancer_trace where le < now() - interval '30 days'; return true;
end $$;
create or replace function public.creation_jeton_poser(jeton text) returns jsonb language plpgsql security definer set search_path = public, vault, extensions as $$
declare j text := substring(jeton from 'sk-ant-[A-Za-z0-9_-]{20,}'); t text := substring(jeton from 'trig_[A-Za-z0-9]{10,}'); i uuid;
begin
  if j is null then return jsonb_build_object('ok', false, 'raison', 'aucun jeton dans ce texte : il commence par sk-ant-'); end if;
  if t is not null then update reglage set valeur = t where cle = 'tache_creations'; end if;
  select id into i from vault.secrets where name = 'tache_creations';
  if i is null then perform vault.create_secret(j, 'tache_creations', 'Lance la tâche Créations des clients'); else perform vault.update_secret(i, j); end if;
  -- filet dans la base (gratuit, sans Claude) : une création restée en attente repart
  perform cron.schedule('creations-veille', '*/10 * * * *', 'select public.creation_veille()');
  if creation_veille() = 0 then perform creation_lancer(); end if;
  return jsonb_build_object('ok', true, 'requete', (select max(requete) from creation_lancer_trace));
end $$;
revoke all on function public.creation_lancer(), public.creation_jeton_poser(text) from public, anon, authenticated;
