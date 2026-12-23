-- Saison : la direction graphique se prépare seule dès que le client a envoyé sa programmation. 23 décembre 2026.
-- Ewen la valide avant que le client la voie. Sans programmation ni fichier, rien ne part : un complément suffit à lancer.
create or replace function public.projet_direction_auto() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare p projet; prog text;
begin
  if new.cle not in ('cadrage','fichiers') or new.qui <> 'client' then return null; end if;
  select * into p from projet where id = new.projet_id;
  if p.proc <> 'saison' or p.marque = 'fill' or p.statut <> 'actif' or not (p.suivi ? 'cadrage') then return null; end if;
  if exists (select 1 from creation where projet_id = p.id and etape = 'direction') or jsonb_array_length(case when jsonb_typeof(p.suivi->'versions') = 'array' then p.suivi->'versions' else '[]' end) > 0 then return null; end if;
  if exists (select 1 from projet_evenement where projet_id = p.id and cle in ('direction','direction_ok','brochure','bat','livraison')) then return null; end if;
  select value into prog from jsonb_each_text(p.suivi->'cadrage') where key ~* 'programmation' limit 1;
  if length(coalesce(prog,'')) < 60 and coalesce(prog,'') !~* 'https?://' and not exists (select 1 from hc_piece where projet_id = p.id and genre = 'jointe') then return null; end if;
  perform creation_demander(p.id, 'direction', 'Direction graphique', $c$Direction graphique de la saison, avant de monter le reste. À montrer, et rien de plus : la couverture (première et quatrième, dos compris) et une double page intérieure qui présente deux événements de sa programmation, aussi différents que possible (un pour adultes et un jeune public s'il y en a).
Partir de sa demande, de son devis et de ses réponses de cadrage : le lieu, le public, ce qu'il a demandé expressément, le format et le nombre de pages prévus. S'il ne précise pas le format, choisir et le dire dans le mot.
L'idée graphique est propre à ce lieu et doit tenir sur toute la brochure, les affiches et les publications. Reprendre son logo et ses couleurs s'il les a envoyés ; sans logo, son nom écrit, sans lui en inventer un.
Ses fichiers sont dans creation_jointes(id de cette création) : les regarder avant de commencer. Pour un spectacle sans photo, la direction doit montrer comment elle s'en passe.
Reprendre les textes, dates, durées, âges et prix exactement. Rien d'inventé : s'il manque la programmation ou si son lien ne s'ouvre pas, poser une question plutôt que remplir.
Livrer un PDF des pages et des aperçus lisibles sur téléphone.$c$);
  return null;
exception when others then raise warning 'projet_direction_auto : %', sqlerrm; return null; end $$;
revoke all on function public.projet_direction_auto() from public, anon, authenticated;
drop trigger if exists projet_direction_auto on public.projet_evenement;
create trigger projet_direction_auto after insert on public.projet_evenement for each row execute function public.projet_direction_auto();

-- une création liée à un projet voit aussi les fichiers que le client a déposés sur sa page
create or replace function public.creation_jointes(p_id uuid) returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'nom', h.nom, 'mime', h.mime, 'taille', length(h.octets)) order by h.ordre, h.cree), '[]') from hc_piece h
  where h.genre = 'jointe' and (h.creation_id = p_id or h.projet_id = (select projet_id from creation where id = p_id)) $$;
