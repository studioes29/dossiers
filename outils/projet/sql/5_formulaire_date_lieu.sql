-- Demande de reportage : la date et le lieu saisis sur studioes.fr sont rangés dans la fiche (suivi.date, suivi.lieu),
-- repris dans l'accusé de réception et préremplis dans les questions de cadrage. Appliquée le 23 décembre 2026.
create or replace function public.projet_depuis_formulaire() returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare c jsonb := new.champs; mq text; msg text; em text; nm text; l jsonb; p uuid; quand text; ty text; tout text; s jsonb := '{}'; m text[]; lieu text;
begin
  if new.dest <> 'studio' or new.origine not in ('https://studioes.fr','https://www.studioes.fr','https://fill.studioes.fr') then return new; end if;
  if new.sujet ~* 'ressource ouverte|résiliation|resiliation|accusé de réception|contrôle du site|^\[?(test|essai)\M' then return new; end if;
  mq := case when new.origine like '%fill.%' then 'fill' else 'studio' end;
  em := lower(trim(coalesce(c->>'Email', c->>'email', c->>'mail', c->>'E-mail','')));
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return new; end if;
  nm := trim(coalesce(c->>'Nom', c->>'nom', c->>'structure', ''));
  msg := trim(coalesce(c->>'Message', c->>'message', c->>'Besoin', ''));
  tout := new.sujet || E'\n' || (select coalesce(string_agg(k || ' : ' || v, E'\n'),'') from jsonb_each_text(c) x(k,v));
  l := projet_lignes_nommees(msg);
  quand := (regexp_match(msg, 'Délai : ([^.\n]+)'))[1];
  m := regexp_match(msg, 'Date : ([0-9]{2})/([0-9]{2})/([0-9]{4})');
  if m is not null then begin s := s || jsonb_build_object('date', to_char(make_date(m[3]::int, m[2]::int, m[1]::int), 'YYYY-MM-DD')); quand := m[1] || '/' || m[2] || '/' || m[3]; exception when others then null; end; end if;
  lieu := trim(trailing '. ' from (regexp_match(msg, 'Lieu : ([^\n]+)'))[1]);
  if lieu <> '' then s := s || jsonb_build_object('lieu', left(lieu, 160)); end if;
  ty := case when coalesce(c->>'structure', c->>'Structure','') ~* 'collectivit' or nm ~* '^(mairie|ville|commune|communauté|syndicat|département|région|agglomération)' or em ~ '@(mairie|ville)' then 'public' else 'prive' end;
  insert into projet (marque, proc, entree, structure, contact, email, tel, type_client, objet, message, quand_souhaite, source, champs, devis, suivi, ref, essai)
  values (mq, projet_proc(mq, tout), 'form', nm, nm, em, nullif(trim(coalesce(c->>'Téléphone', c->>'tel', c->>'telephone','')),''), ty,
    null, msg, quand, replace(new.origine,'https://',''), c, projet_devis(l), s, 'form:' || new.id, projet_essai(em))
  returning id into p;
  perform projet_noter(p, 'demande', 'client', case when jsonb_array_length(l) > 0 then 'Demande de devis reçue, ' || replace(to_char((projet_devis(l)->>'total')::numeric,'FM999G999G990'),',',' ') || ' €.' else 'Demande reçue.' end, jsonb_build_object('sujet', new.sujet), false);
  perform projet_noter(p, 'accuse', 'auto', 'Accusé de réception envoyé.', '{}', false);
  -- le formulaire prévient déjà Ewen par mail : l'alerte ne part que si un devis est prêt à relire
  perform projet_noter(p, 'fiche', 'auto', 'Fiche ouverte' || case when jsonb_array_length(l) > 0 then ', devis prêt à relire.' else '.' end, '{}', jsonb_array_length(l) > 0);
  return new;
exception when others then
  raise warning 'projet_depuis_formulaire : %', sqlerrm; return new;
end $function$;
-- cal.com : les réservations sont relues sur l'API publique de cal.com, plus aucune clé à garder
drop function if exists public.projet_adresse_cal();
drop function if exists public.projet_cle_cal(text);
