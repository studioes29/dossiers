-- L'histoire d'une demande : chaque passage de la création est noté (journal), relu avec les statuts et les messages de l'Espace Fill.
-- Les images des versions passées restent consultables (hc_piece, genre « archive »), 120 jours après la livraison.
alter table public.hc_piece add column if not exists tour int;
alter table public.hc_piece drop constraint if exists hc_piece_genre_check;
alter table public.hc_piece add constraint hc_piece_genre_check check (genre in ('apercu','version','soir','jointe','photo','archive'));
update public.hc_piece h set tour = c.tour from public.creation c where c.id = h.creation_id and h.genre = 'apercu' and h.tour is null;
-- images rangées sans leur format : il se lit dans leurs premiers octets
update public.hc_piece set mime = case when substring(octets for 3) = '\xffd8ff'::bytea then 'image/jpeg' when substring(octets for 4) = '\x89504e47'::bytea then 'image/png' when substring(octets for 4) = '\x52494646'::bytea and substring(octets from 9 for 4) = '\x57454250'::bytea then 'image/webp' when substring(octets for 4) = '\x25504446'::bytea then 'application/pdf' else mime end where mime = 'application/octet-stream';

create table if not exists public.creation_journal (id bigint generated always as identity primary key, creation_id uuid not null references public.creation(id) on delete cascade, le timestamptz not null default now(), cle text not null, qui text not null check (qui in ('auto','toi','client')), texte text not null, detail text, points jsonb not null default '[]', tour int);
create index if not exists creation_journal_c on public.creation_journal(creation_id, le);
alter table public.creation_journal enable row level security; revoke all on public.creation_journal from anon, authenticated;

create or replace function public.creation_noter() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare k text; q text := 'auto'; t text; de text := case when tg_op = 'UPDATE' then old.statut end; dt text; pt jsonb := '[]';
begin
  if de is not distinct from new.statut then return null; end if;
  if new.statut = 'en_cours' then k := 'debut'; t := case when new.tour = 0 then 'Création commencée.' else 'Reprise commencée.' end;
  elsif new.statut = 'a_valider' and new.tour > coalesce(old.tour, 0) then k := 'version'; t := 'Version ' || new.tour || ' prête, à valider par toi.'; dt := new.idee;
  elsif new.statut = 'a_valider' then k := 'retour'; t := 'L''envoi n''est pas parti, la version est revenue à valider.'; dt := new.erreur;
  elsif new.statut in ('a_corriger','a_faire') and de = 'en_cours' then k := 'essai'; t := 'Essai non abouti, nouvelle tentative.'; dt := new.erreur;
  elsif new.statut = 'a_corriger' and coalesce(new.consigne,'') not like 'Le client demande%' then k := 'reprise'; q := 'toi'; t := 'Tu as demandé une reprise.'; dt := new.consigne; pt := new.points;
  elsif new.statut = 'question' then k := 'question'; t := 'Une information manque, question prête à relire.'; dt := new.question;
  elsif new.statut = 'envoi' then k := 'valide'; q := 'toi'; t := 'Tu as validé la version ' || new.tour || '.';
  elsif new.statut = 'livree' and new.projet_id is not null then k := 'envoi'; t := 'Version ' || new.tour || ' envoyée au client.';
  elsif new.statut = 'echec' then k := 'echec'; t := 'La création n''a pas abouti.'; dt := new.erreur;
  elsif new.statut = 'a_toi' and tg_op = 'UPDATE' then k := 'moi'; q := 'toi'; t := 'Tu t''en occupes toi-même.'; end if;
  if k is not null then insert into creation_journal (creation_id, cle, qui, texte, detail, points, tour) values (new.id, k, q, t, nullif(dt,''), coalesce(pt,'[]'), new.tour); end if;
  return null;
exception when others then raise warning 'creation_noter : %', sqlerrm; return null; end $$;
drop trigger if exists creation_noter on public.creation;
create trigger creation_noter after insert or update of statut on public.creation for each row execute function public.creation_noter();

create or replace function public.creation_histoire(p_id uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  with c as (select * from creation where id = p_id),
  h as (
    select j.le, j.qui, j.cle, j.texte, j.detail, j.points, case when j.cle = 'version' then (select jsonb_agg(jsonb_build_object('id', p.id, 'nom', p.nom) order by p.ordre) from hc_piece p where p.creation_id = j.creation_id and p.tour = j.tour and p.genre in ('apercu','archive')) end images
      from creation_journal j join c on c.id = j.creation_id
    union all
    select r.date, case when f.role in ('referent','contributeur') or r.type = 'lien' then 'client' when f.role = 'admin' and r.statut not in ('a_valider') then 'toi' else 'auto' end, 'd_' || r.statut,
      case when r.type = 'relance' then 'Relance envoyée au client.' when r.type = 'modification' then 'Demande modifiée.' else case r.statut when 'deposee' then 'Demande déposée.' when 'confirmee' then 'Demande confirmée, livraison promise le ' || to_char(d.livraison, 'DD/MM/YYYY') || '.' when 'accord_requis' then 'En attente de l''accord du référent.' when 'attente_client' then 'Question envoyée au client.' when 'a_valider' then 'Version envoyée au client.' when 'correction' then 'Le client demande des corrections.' when 'validee' then 'Le client a validé.' when 'livree' then 'Fichiers remis au client.' when 'annulee' then 'Demande annulée.' end end,
      r.detail::text, '[]'::jsonb, null
      from historique r join c on c.demande_id = r.demande_id join demande d on d.id = r.demande_id left join profil f on f.id = r.par where r.statut <> 'production' or r.type <> 'statut'
    union all
    select m.creee, case when m.systeme then 'auto' when f.role = 'admin' then 'toi' else 'client' end, 'message', case when m.systeme then m.texte when f.role = 'admin' then 'Ton message au client.' else 'Message du client.' end, case when m.systeme then null else m.texte end, '[]'::jsonb, null
      from message m join c on c.demande_id = m.demande_id left join profil f on f.id = m.auteur_id)
  select coalesce(jsonb_agg(to_jsonb(h) order by h.le desc), '[]') from h where h.texte is not null $$;
revoke all on function public.creation_noter(), public.creation_histoire(uuid) from public, anon, authenticated;
grant execute on function public.creation_histoire(uuid) to service_role;

-- ce qui s'est passé avant le journal, d'après les dépôts et les actions connues
insert into public.creation_journal (creation_id, le, cle, qui, texte, detail, points, tour)
select c.id, x.le, x.cle, x.qui, x.texte, x.detail, case when x.cle = 'reprise' and c.tour = 2 and c.points <> '[]' then c.points else '[]' end, x.tour
from public.creation c join (values
  ('987db4ec-f7d3-4ff3-a7b0-d0483763be8e'::uuid, '2026-12-23 13:00:32+00'::timestamptz, 'debut', 'auto', 'Création commencée.', null, 0),
  ('987db4ec-f7d3-4ff3-a7b0-d0483763be8e', '2026-12-23 13:08:35+00', 'version', 'auto', 'Version 1 prête, à valider par toi.', 'Un vélo qui dort au garage fait « Zzz » : le grand Z est justement son cadre, avec de vraies roues, une vraie selle et un vrai guidon.', 1),
  ('987db4ec-f7d3-4ff3-a7b0-d0483763be8e', '2026-12-23 13:26:37+00', 'reprise', 'toi', 'Reprise demandée, envoyée par Claude avec ton accord.', 'L''idée et l''ensemble sont validés, on ne touche qu''à ces deux endroits. Reporter le nouveau guidon sur la page 1 de la publication.', 1),
  ('987db4ec-f7d3-4ff3-a7b0-d0483763be8e', '2026-12-23 13:26:53+00', 'debut', 'auto', 'Reprise commencée.', null, 1),
  ('987db4ec-f7d3-4ff3-a7b0-d0483763be8e', '2026-12-23 13:31:09+00', 'version', 'auto', 'Version 2 prête, à valider par toi.', 'Un vélo qui dort au garage fait « Zzz » : le grand Z est justement son cadre, avec de vraies roues, une vraie selle et un vrai guidon de vélo de ville.', 2),
  ('c89077f4-3828-4a40-98f8-385346d18803', '2026-12-23 00:44:36+00', 'debut', 'auto', 'Création commencée.', null, 0),
  ('c89077f4-3828-4a40-98f8-385346d18803', '2026-12-23 01:29:46+00', 'version', 'auto', 'Version 1 prête, à valider par toi.', null, 1),
  ('c89077f4-3828-4a40-98f8-385346d18803', '2026-12-23 12:05:53+00', 'version', 'auto', 'Version 2 prête, à valider par toi.', '42 associations, c''est aussi une pointure : chaque chiffre du forum enfile une chaussure différente, et on finit par trouver la sienne.', 2)
) x(id, le, cle, qui, texte, detail, tour) on x.id = c.id
where not exists (select 1 from public.creation_journal j where j.creation_id = c.id);

select cron.schedule('creations-purge', '40 3 * * *', $c$delete from public.hc_piece h using public.creation c where c.id = h.creation_id and h.genre = 'archive' and c.statut = 'livree' and c.maj < now() - interval '120 days'$c$);
