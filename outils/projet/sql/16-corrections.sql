-- 23 déc. 2026 : corriger sur l'image, d'un bout à l'autre. Les points posés par le client gardent leur place jusqu'à la création
-- et jusqu'à Hors-champ ; une reprise impossible revient à Ewen avec ses remarques ; les aperçus ont une version légère.
alter table public.message add column if not exists points jsonb not null default '[]';
alter table public.lien_relecture add column if not exists points jsonb not null default '[]';
alter table public.hc_piece add column if not exists mini bytea;

create or replace function public.points_propres(p jsonb) returns jsonb language sql immutable set search_path to 'public' as $$
  select case when jsonb_typeof(p) <> 'array' then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('t', left(trim(x->>'t'), 600), 'apercu', left(coalesce(x->>'apercu',''), 120),
    'x', case when x->>'x' ~ '^\d{1,3}(\.\d+)?$' then least(100, (x->>'x')::numeric) else 50 end, 'y', case when x->>'y' ~ '^\d{1,3}(\.\d+)?$' then least(100, (x->>'y')::numeric) else 50 end) order by n)
    from jsonb_array_elements(p) with ordinality q(x, n) where n <= 40 and jsonb_typeof(x) = 'object' and length(trim(coalesce(x->>'t',''))) > 0), '[]') end $$;
-- un message ne porte que des points bien formés, d'où qu'il vienne
create or replace function public.message_points() returns trigger language plpgsql security definer set search_path to 'public' as $$ begin new.points := points_propres(coalesce(new.points, '[]')); return new; end $$;
drop trigger if exists message_points on public.message;
create trigger message_points before insert or update of points on public.message for each row when (new.points <> '[]'::jsonb) execute function public.message_points();

-- depuis l'Espace : la correction et ses points partent ensemble (droits et règles de changer_statut inchangés)
create or replace function public.demande_corriger(p_demande uuid, p_texte text, p_points jsonb default '[]') returns text language plpgsql security definer set search_path to 'public' as $$
declare r text; q jsonb := points_propres(p_points);
begin
  if length(trim(coalesce(p_texte,''))) < 3 then raise exception 'Indiquez ce qui est à corriger'; end if;
  r := changer_statut(p_demande, 'demander_correction', left(trim(p_texte), 6000));
  if q <> '[]' then
    update message set points = q where id = (select id from message where demande_id = p_demande and auteur_id = auth.uid() order by creee desc limit 1);
    update creation set points = q where demande_id = p_demande and statut in ('a_corriger','a_toi');
  end if;
  return r;
end $$;
revoke all on function public.demande_corriger(uuid,text,jsonb) from public, anon; grant execute on function public.demande_corriger(uuid,text,jsonb) to authenticated, service_role;

-- depuis le lien du mail : même chose, après relecture_repondre
create or replace function public.relecture_pointer(p_empreinte text, p_points jsonb) returns void language plpgsql security definer set search_path to 'public' as $$
declare l lien_relecture; q jsonb := points_propres(p_points);
begin
  if auth.role() <> 'service_role' then raise exception 'Réservé au serveur'; end if;
  select * into l from lien_relecture where empreinte = p_empreinte and reponse = 'correction' and repondu_le > now() - interval '2 minutes'; if l.id is null or q = '[]' then return; end if;
  update lien_relecture set points = q where id = l.id;
  update message set points = q where id = (select id from message where demande_id = l.demande_id and creee >= l.repondu_le - interval '5 seconds' order by creee desc limit 1);
  if l.usage <> 'avis' then update creation set points = q where demande_id = l.demande_id and statut in ('a_corriger','a_toi'); end if;
end $$;
revoke all on function public.relecture_pointer(text,jsonb), public.points_propres(jsonb), public.message_points() from public, anon, authenticated;
grant execute on function public.relecture_pointer(text,jsonb), public.points_propres(jsonb) to service_role;

-- une reprise demandée par Ewen et impossible en l'état revient tout de suite à valider, avec ses points à compléter : rien ne tourne pour rien
create or replace function public.creation_echouer(p_id uuid, p_erreur text) returns text language plpgsql security definer set search_path to 'public' as $$
begin
  update creation set statut = case when tour > 0 and coalesce(consigne,'') not like 'Le client demande%' and exists (select 1 from hc_piece h where h.creation_id = p_id and h.genre = 'apercu') then 'a_valider' when essais >= 2 then 'echec' when tour > 0 then 'a_corriger' else 'a_faire' end, erreur = p_erreur, maj = now() where id = p_id and statut = 'en_cours';
  perform creation_appel(jsonb_build_object('action','alerte','id',p_id)); return 'ok';
end $$;

-- aperçus légers : tous d'un coup, en une seule lecture ; ce qui n'en a pas encore est dit, et Hors-champ le complète une fois
create or replace function public.pieces_mini(p_ids uuid[]) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_object_agg(id, case when mini is not null then translate(encode(mini,'base64'), E'\n', '') end), '{}') from hc_piece where id = any(p_ids[1:40]) and mime like 'image/%' $$;
create or replace function public.piece_mini(p_id uuid, p_b64 text) returns void language sql security definer set search_path to 'public' as $$
  update hc_piece set mini = decode(p_b64,'base64') where id = p_id and mini is null and length(p_b64) < 140000 $$;
revoke all on function public.pieces_mini(uuid[]), public.piece_mini(uuid,text) from public, anon, authenticated;

do $x$ declare f text; g text;
begin
  -- le texte de l'histoire quand la reprise revient faute de précision
  f := pg_get_functiondef('public.creation_noter()'::regprocedure);
  g := replace(f, $a$elsif new.statut = 'a_valider' then k := 'retour'; t :=$a$, $a$elsif new.statut = 'a_valider' and de in ('en_cours','a_corriger') then k := 'retour'; t := 'La reprise n''a pas pu se faire, tes remarques t''attendent.'; dt := new.erreur;
  elsif new.statut = 'a_valider' then k := 'retour'; t :=$a$); if g = f and f not like '%tes remarques t''''attendent%' then raise exception 'creation_noter'; end if; execute g;
  -- les points du client dans la conversation
  f := pg_get_functiondef('public.fill_demande(uuid)'::regprocedure);
  if f not like '%m.points%' then
    g := replace(f, 'null::jsonb fichiers from d', 'null::jsonb fichiers, null::jsonb points from d');
    g := replace(g, 'f.nom, m.texte, null, null, null from message m', 'f.nom, m.texte, null, null, null, nullif(m.points, ''[]''::jsonb) from message m');
    g := replace(g, 'from jsonb_array_elements(v.fichiers) x) from version_livrable v', 'from jsonb_array_elements(v.fichiers) x), null from version_livrable v');
    g := replace(g, 'end, null, null, null'||E'\n      from historique h', 'end, null, null, null, null'||E'\n      from historique h');
    execute g;
  end if;
end $x$;
