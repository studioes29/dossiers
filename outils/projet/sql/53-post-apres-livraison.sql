-- Une livraison Studio ES notée dans Hors-champ prépare son post (24 décembre 2026).
-- Événement « livraison » : photo, festival, site, site déjà réalisé, outil, saison. Un seul post par projet, jamais pour un essai.
-- La tâche « Posts réseaux Studio ES » (mercredi et dimanche, 21 h 13) le réalise, puis il attend la validation dans Réseaux.
create or replace function public.post_apres_livraison() returns trigger language plpgsql security definer set search_path = public as $f$
declare pr projet; auj date := (now() at time zone 'Europe/Paris')::date; h time := (now() at time zone 'Europe/Paris')::time; pas date; d date; metier text; de_photo boolean;
begin
  if new.cle <> 'livraison' then return null; end if;
  select * into pr from projet where id = new.projet_id;
  if pr.marque <> 'studio' or coalesce(pr.essai, false) or pr.proc not in ('photo','festival','site','pret','outil','saison') then return null; end if;
  if exists (select 1 from reseaux_post where id like '%-studio-livraison-' || pr.id) then return null; end if;
  de_photo := pr.proc in ('photo','festival');
  metier := case when de_photo then 'Photographie' when pr.proc in ('site','pret') then 'Sites' when pr.proc = 'outil' then 'Outils' else 'Saison' end;
  -- prochain passage de la tâche (mercredi ou dimanche soir), puis deux jours ouvrés pour valider
  pas := auj + case when h > '20:50' then 1 else 0 end;
  while extract(dow from pas) not in (0, 3) loop pas := pas + 1; end loop;
  d := ajouter_ouvres(pas, 2);
  while exists (select 1 from reseaux_post where marque = 'studio' and date = d and statut <> 'refuse') loop d := ajouter_ouvres(d, 1); end loop;
  insert into reseaux_post (id, date, heure, serie, couverture, titre, statut, comptes, marque, notes) values (
    auj || '-studio-livraison-' || pr.id, d, '11:00', metier, case when de_photo then 'noir' else 'beige' end,
    metier || ' : ' || coalesce(nullif(pr.structure, ''), nullif(pr.objet, ''), 'projet livré'), 'a_produire', array['instagram_studio'], 'studio',
    'Livré le ' || to_char(auj, 'DD/MM/YYYY') || ', préparé automatiquement depuis Hors-champ. Projet ' || pr.id || ' (' || pr.proc || ').');
  return null;
exception when others then raise warning 'post_apres_livraison : %', sqlerrm; return null; end $f$;
revoke all on function public.post_apres_livraison() from public, anon, authenticated;
drop trigger if exists post_apres_livraison on public.projet_evenement;
create trigger post_apres_livraison after insert on public.projet_evenement for each row execute function public.post_apres_livraison();
