-- Créations des clients : lancement immédiat, dès qu'une demande arrive ou qu'une reprise est demandée.
-- Le jeton de la tâche (un seul droit : la lancer) vit dans le coffre, sous « tache_creations ».
alter table public.creation add column if not exists lancers int not null default 0;
create table if not exists public.creation_lancer_trace (requete bigint primary key, le timestamptz not null default now());
alter table public.creation_lancer_trace enable row level security;

create or replace function public.creation_lancement() returns jsonb language sql stable security definer set search_path = public, vault as $$
  select jsonb_build_object('pret', exists (select 1 from vault.secrets where name = 'tache_creations'),
    'reponse', (select r.status_code from net._http_response r join creation_lancer_trace t on t.requete = r.id order by t.le desc limit 1)) $$;

create or replace function public.creation_lancer() returns boolean language plpgsql security definer set search_path = public, vault, net as $$
declare j text; q bigint;
begin
  select decrypted_secret into j from vault.decrypted_secrets where name = 'tache_creations'; if j is null then return false; end if;
  select net.http_post(url := 'https://api.anthropic.com/v1/claude_code/routines/trig_01EwfeT5wZ13S7YpxcGT4Ejs/fire',
    headers := jsonb_build_object('Authorization', 'Bearer ' || j, 'anthropic-version', '2023-06-01', 'anthropic-beta', 'experimental-cc-routine-2026-04-01', 'Content-Type', 'application/json'),
    body := jsonb_build_object('text', 'Une demande vient d''arriver.'), timeout_milliseconds := 30000) into q;
  insert into creation_lancer_trace (requete) values (q); delete from creation_lancer_trace where le < now() - interval '30 days'; return true;
end $$;

create or replace function public.creation_des_arrivee() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.statut in ('a_faire','a_corriger') and new.lance_le is null and creation_lancer() then new.lance_le := now(); new.lancers := 1; end if;
  return new;
exception when others then raise warning 'creation_des_arrivee : %', sqlerrm; return new; end $$;
drop trigger if exists creation_des_arrivee on public.creation;
create trigger creation_des_arrivee before insert or update of statut on public.creation for each row execute function public.creation_des_arrivee();

-- Filet : une création pas encore prise 20 minutes après son lancement repart, trois fois au plus. Rien n'attend : aucun appel.
create or replace function public.creation_veille() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not exists (select 1 from creation where statut in ('a_faire','a_corriger') and essais < 3 and lancers < 3 and (lance_le is null or lance_le < now() - interval '20 minutes')) then return 0; end if;
  if not creation_lancer() then return 0; end if;
  update creation set lance_le = now(), lancers = lancers + 1 where statut in ('a_faire','a_corriger') and essais < 3 and lancers < 3 and (lance_le is null or lance_le < now() - interval '20 minutes');
  get diagnostics n = row_count; return n;
end $$;

create or replace function public.creation_jeton_poser(jeton text) returns jsonb language plpgsql security definer set search_path = public, vault, extensions as $$
declare j text := trim(jeton); i uuid;
begin
  if j !~ '^sk-ant-oat01-[A-Za-z0-9_-]{20,}$' then return jsonb_build_object('ok', false, 'raison', 'ce n''est pas le jeton de la tâche : il commence par sk-ant-oat01-'); end if;
  select id into i from vault.secrets where name = 'tache_creations';
  if i is null then perform vault.create_secret(j, 'tache_creations', 'Lance la tâche Créations des clients'); else perform vault.update_secret(i, j); end if;
  perform creation_veille(); return jsonb_build_object('ok', true);
end $$;
revoke all on function public.creation_jeton_poser(text), public.creation_lancement(), public.creation_lancer(), public.creation_des_arrivee(), public.creation_veille() from public, anon, authenticated;
select cron.schedule('creations-veille', '*/10 * * * *', 'select public.creation_veille()');
