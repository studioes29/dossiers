-- Simplifications du 23 décembre 2026 : calendrier envoyé seul après 24 heures, trois photos le soir même, corrections posées sur l'image,
-- et créations comprises dans « Ça a bougé ».
-- le prochain moment ouvré à partir d'un instant : jours ouvrés, entre 8 h et 19 h, sinon 9 h 07
create or replace function public.creneau_ouvre(t timestamptz) returns timestamptz language plpgsql stable set search_path to 'public' as $$
declare l timestamp := t at time zone 'Europe/Paris'; j date := l::date; ici boolean := true;
begin
  if l::time > '19:00' then j := j + 1; ici := false; end if;
  while not est_ouvre(j) loop j := j + 1; ici := false; end loop;
  return (case when ici and l::time >= '08:00' then l else j + time '09:07' end) at time zone 'Europe/Paris';
end $$;
create or replace function public.projet_calendrier_auto(p uuid) returns timestamptz language plpgsql security definer set search_path to 'public' as $$
declare pr projet; q timestamptz; b date; c jsonb;
begin
  select * into pr from projet where id = p for update;
  if pr.proc <> 'saison' or pr.suivi ? 'calendrier' and pr.suivi->'calendrier' <> 'null' or exists (select 1 from projet_mail where projet_id = p and cle = 'calendrier') or exists (select 1 from projet_evenement where projet_id = p and cle = 'retenu') then return null; end if;
  q := creneau_ouvre(now() + interval '24 hours'); b := (q at time zone 'Europe/Paris')::date;
  c := jsonb_build_array(jsonb_build_object('t','Direction graphique','d',ajouter_ouvres(b,5)), jsonb_build_object('t','Brochure complète','d',ajouter_ouvres(b,10)), jsonb_build_object('t','Vos corrections','d',ajouter_ouvres(b,15)), jsonb_build_object('t','Bon à tirer','d',ajouter_ouvres(b,20)), jsonb_build_object('t','Déclinaisons','d',ajouter_ouvres(b,25)));
  update projet set suivi = suivi || jsonb_build_object('calendrier_propose', c, 'calendrier_part', q) where id = p;
  insert into projet_mail (projet_id, cle, prevu) values (p, 'calendrier', q);
  return q;
end $$;
revoke all on function public.projet_calendrier_auto(uuid) from public, anon, authenticated; grant execute on function public.projet_calendrier_auto(uuid) to service_role;
-- un fichier plus lourd arrive en plusieurs morceaux
create or replace function public.piece_suite(p_id uuid, p_b64 text) returns int language sql security definer set search_path to 'public' as $$ update hc_piece set octets = octets || decode(p_b64,'base64') where id = p_id and length(octets) < 30000000 returning length(octets) $$;
revoke all on function public.piece_suite(uuid, text) from public, anon, authenticated;
do $m$ declare d text; begin
  -- envoyer le calendrier à la main annule l'envoi automatique ; « retenir » aussi
  d := pg_get_functiondef('public.projet_agir(uuid,text,jsonb)'::regprocedure);
  if position('calendrier_part' in d) = 0 then
    d := replace(d, $a$    insert into projet_mail (projet_id, cle, prevu) values (p, d->>'cle', now());
    if d ? 'rappels' then$a$, $b$    if d->>'cle' = 'calendrier' then update projet_mail set statut = 'annule' where projet_id = p and cle = 'calendrier' and statut = 'prevu'; update projet set suivi = suivi - 'calendrier_part' where id = p; end if;
    insert into projet_mail (projet_id, cle, prevu) values (p, d->>'cle', now());
    if d ? 'rappels' then$b$);
    d := replace(d, $a$  elsif action = 'supprimer' then$a$, $b$  elsif action = 'retenir' then
    update projet_mail set statut = 'annule' where projet_id = p and statut = 'prevu' and cle = d->>'cle'; update projet set suivi = suivi - 'calendrier_part', maj = now() where id = p;
    perform projet_noter(p, 'retenu', 'toi', 'Calendrier retenu : il part quand tu l''envoies.', '{}', false); return '{"ok":true}';
  elsif action = 'supprimer' then$b$);
    if position('calendrier_part' in d) = 0 or position('retenir' in d) = 0 then raise exception 'projet_agir a changé'; end if; execute d;
  end if;
  d := pg_get_functiondef('public.mouvements(timestamptz)'::regprocedure);
  if position('creation c' in d) = 0 then
    d := replace(d, $a$    union all select s.dossier_vu, 'vu'$a$, $b$    union all select c.maj, 'creation', coalesce(o.nom, p.structure), case c.statut when 'a_valider' then case when c.tour > 1 then 'La reprise est prête à valider : ' else 'Une création est prête à valider : ' end when 'question' then 'Il manque une information pour créer : ' when 'echec' then 'Cette création n''a pas abouti : ' when 'a_toi' then 'Cette création est pour toi : ' else 'Corrections à reprendre : ' end || c.titre || '.', coalesce(c.projet_id, (select x.id from projet x where x.champs->>'organisation' = o.id::text limit 1))::text, null, case when c.projet_id is null then 'fill' else 'studio' end, 'auto', 'creation:' || c.id, coalesce(o.essai, p.essai, false)
      from creation c left join demande q on q.id = c.demande_id left join organisation o on o.id = q.organisation_id left join projet p on p.id = c.projet_id, d where c.maj > d.x and c.statut in ('a_valider','question','echec','a_toi','a_corriger')
    union all select r.date, 'demande', o.nom, case r.statut when 'deposee' then 'Nouvelle demande : ' when 'validee' then 'A validé : ' when 'correction' then 'Demande des corrections : ' when 'annulee' then 'A annulé : ' else 'A répondu : ' end || q.titre || '.', null, null, 'fill', 'client', 'fill_' || r.statut, o.essai
      from historique r join demande q on q.id = r.demande_id join organisation o on o.id = q.organisation_id left join profil f on f.id = r.par, d where r.date > d.x and r.statut in ('deposee','validee','correction','annulee') and f.role in ('referent','contributeur') and not exists (select 1 from projet x where x.champs->>'organisation' = o.id::text)
    union all select s.dossier_vu, 'vu'$b$);
    if position('creation c' in d) = 0 then raise exception 'mouvements a changé'; end if; execute d;
  end if;
end $m$;
