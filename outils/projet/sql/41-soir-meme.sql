-- « toutes les photos le soir même » : l'option à 150 € entre seule au devis. « Quelques photos le soir même » est déjà compris dans la formule.
create or replace function public.projet_supplements(t text, l jsonb) returns jsonb language plpgsql immutable set search_path to 'public' as $function$
declare n int; k int; libre text := regexp_replace(translate(coalesce(t,''), chr(160) || chr(8239), '  '), '^(- |Total affiché|Délai|Date|Lieu|Saison, ).*$', '', 'gn');
begin
  if l is null then return l; end if;
  if exists (select 1 from jsonb_array_elements(l) x where x->>'l' ~* '^(soirée|journée)') and not exists (select 1 from jsonb_array_elements(l) x where x->>'l' ~* 'le soir')
    and libre ~* '(toutes?|sélection|ensemble|intégralité|la totalité)[^.\n]{0,60}(soir[ -]même|la nuit même)' and libre !~* 'pas[^.\n]{0,40}soir[ -]même' then
    return l || jsonb_build_object('l', 'Livraison le soir même', 'p', 150, 'mois', false);
  end if;
  if not exists (select 1 from jsonb_array_elements(l) x where x->>'l' ~* '^brochure') or exists (select 1 from jsonb_array_elements(l) x where x->>'l' ~* 'cahiers? de 4 pages') then return l; end if;
  select max(m[1]::int) into n from regexp_matches(libre, '\m([0-9]{2,3}) ?(?:pages|p\.)', 'gi') m where m[1]::int between 29 and 120;
  if n is null then return l; end if;
  k := ceil((n - 28) / 4.0);
  return (select jsonb_agg(x order by i, r) from (select x, i, 0 r from jsonb_array_elements(l) with ordinality y(x, i) union all
    select jsonb_build_object('l', case when k = 1 then 'Cahier de 4 pages de plus' else k || ' cahiers de 4 pages de plus' end, 'p', 180 * k, 'mois', false, 'd', 'La brochure passe de 28 à ' || (28 + 4 * k) || ' pages.'),
      (select min(i) from jsonb_array_elements(l) with ordinality y(x, i) where x->>'l' ~* '^brochure'), 1) z);
end $function$;
