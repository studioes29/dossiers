-- Le devis se calcule dès l'arrivée : ce que le client écrit et qui dépasse le prix choisi ajoute sa ligne au tarif public.
-- Brochure : 28 pages comprises, puis 180 € par cahier de 4 pages. Le reste du message est lu par Claude à l'ouverture de Hors-champ.
create or replace function public.projet_supplements(t text, l jsonb) returns jsonb language plpgsql immutable set search_path to 'public' as $f$
declare n int; k int; libre text := regexp_replace(translate(coalesce(t,''), chr(160) || chr(8239), '  '), '^(- |Total affiché|Délai|Date|Lieu|Saison, ).*$', '', 'gn');
begin
  if l is null or not exists (select 1 from jsonb_array_elements(l) x where x->>'l' ~* '^brochure') or exists (select 1 from jsonb_array_elements(l) x where x->>'l' ~* 'cahiers? de 4 pages') then return l; end if;
  select max(m[1]::int) into n from regexp_matches(libre, '\m([0-9]{2,3}) ?(?:pages|p\.)', 'gi') m where m[1]::int between 29 and 120;
  if n is null then return l; end if;
  k := ceil((n - 28) / 4.0);
  return (select jsonb_agg(x order by i, r) from (select x, i, 0 r from jsonb_array_elements(l) with ordinality y(x, i) union all
    select jsonb_build_object('l', case when k = 1 then 'Cahier de 4 pages de plus' else k || ' cahiers de 4 pages de plus' end, 'p', 180 * k, 'mois', false, 'd', 'La brochure passe de 28 à ' || (28 + 4 * k) || ' pages.'),
      (select min(i) from jsonb_array_elements(l) with ordinality y(x, i) where x->>'l' ~* '^brochure'), 1) z);
end $f$;
revoke all on function public.projet_supplements(text, jsonb) from public, anon, authenticated;

do $x$ declare s text; n text;
begin
  -- le détail dit la même chose que studioes.fr
  s := pg_get_functiondef('public.projet_detail(text)'::regprocedure);
  n := replace(s, '• Affiche, programme de poche, annonce\n', '• Affiche, programme de poche, annonce, gabarits\n');
  n := replace(n, '• Vignette pour le site, visuel pour écran', '• Bannière pour le site, visuel pour écran');
  n := replace(n, 'story, vignette pour le site et', 'story, bannière pour le site et');
  n := replace(n, 'when l ~* ''^cahier''', 'when l ~* ''^([0-9]+ )?cahiers?''');
  if n ~* 'vignette' or n !~ 'annonce, gabarits' or position('([0-9]+ )?cahiers' in n) = 0 then raise exception 'projet_detail : texte introuvable'; end if;
  execute n;
  s := pg_get_functiondef('public.projet_depuis_formulaire()'::regprocedure);
  n := replace(s, 'else l := projet_lignes_nommees(msg); end if;', 'else l := projet_supplements(msg, projet_lignes_nommees(msg)); end if;');
  if n = s then raise exception 'projet_depuis_formulaire : point d''insertion introuvable'; end if;
  execute n;
end $x$;

-- les devis pas encore envoyés
update public.projet p set devis = p.devis || projet_devis(projet_supplements(p.message, p.devis->'lignes')), maj = now()
 where p.statut = 'actif' and p.proc = 'saison' and not (p.devis ? 'num') and jsonb_typeof(p.devis->'lignes') = 'array' and projet_supplements(p.message, p.devis->'lignes') <> p.devis->'lignes';
