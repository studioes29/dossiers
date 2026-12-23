-- Le jeton se reconnaît dans tout ce qui est collé (jeton seul, commande entière) et s'essaie aussitôt : un appel réel, sans création en attente il s'arrête de lui-même.
create or replace function public.creation_jeton_poser(jeton text) returns jsonb language plpgsql security definer set search_path = public, vault, extensions as $$
declare j text := substring(jeton from 'sk-ant-[A-Za-z0-9_-]{20,}'); i uuid;
begin
  if j is null then return jsonb_build_object('ok', false, 'raison', 'aucun jeton dans ce texte : il commence par sk-ant-'); end if;
  select id into i from vault.secrets where name = 'tache_creations';
  if i is null then perform vault.create_secret(j, 'tache_creations', 'Lance la tâche Créations des clients'); else perform vault.update_secret(i, j); end if;
  if creation_veille() = 0 then perform creation_lancer(); end if;
  return jsonb_build_object('ok', true, 'requete', (select max(requete) from creation_lancer_trace));
end $$;
-- La réponse à cet appel ; un refus retire le jeton.
create or replace function public.creation_jeton_essai(q bigint) returns jsonb language plpgsql security definer set search_path = public, vault, net as $$
declare s int; e text; m text;
begin
  select status_code, error_msg, left(content, 300) into s, e, m from net._http_response where id = q;
  if not found then return jsonb_build_object('attente', true); end if;
  if s in (401, 403, 404) then delete from vault.secrets where name = 'tache_creations'; end if;
  return jsonb_build_object('ok', s = 200, 'code', s, 'raison', coalesce(e, case when s <> 200 then m end));
end $$;
revoke all on function public.creation_jeton_poser(text), public.creation_jeton_essai(bigint) from public, anon, authenticated;
