-- Le site d'un client : rangé dans la base à une adresse privée (studioes.fr/votre-site/?…), gardé tant que le projet vit, la même adresse d'une version à l'autre.
alter table public.creation add column if not exists lien text;
create or replace function public.site_client(p_creation uuid, p_html text) returns text language plpgsql security definer set search_path to 'public','extensions' as $f$
declare c creation; n text; i text; cle text;
begin
  select * into c from creation where id = p_creation; if c.projet_id is null then raise exception 'création sans projet'; end if;
  if coalesce(length(p_html),0) < 2000 then raise exception 'page vide ou trop courte'; end if;
  cle := 'projet:' || c.projet_id; select id into i from site_pret where cible = cle order by cree limit 1;
  if i is null then
    select structure into n from projet where id = c.projet_id;
    i := (site_deposer(trim(regexp_replace(n, '\(essai\)', '')), p_html, cle))->>'id'; update site_pret set garde = true where id = i;
  else update site_pret set html = p_html, garde = true where id = i; end if;
  update creation set lien = 'https://studioes.fr/votre-site/?' || i where id = p_creation; return i;
end $f$;
revoke all on function public.site_client(uuid, text) from public, anon, authenticated;
grant execute on function public.site_client(uuid, text) to service_role;
do $x$ declare s text; n text; begin
  s := pg_get_functiondef('public.creation_agir(uuid,text,jsonb)'::regprocedure);
  if s !~ 'coalesce\(c\.lien' then
    n := replace(s, '''lien'', base || coalesce(li, im)', '''lien'', coalesce(c.lien, base || coalesce(li, im))'); if n = s then raise exception 'creation_agir : point d''insertion introuvable'; end if; execute n;
  end if;
end $x$;
