-- Sites et outils : la première version se prépare seule après les réponses du client, comme pour une saison. Ewen valide toujours avant l'envoi.
do $do$ declare s text; n text; begin
  s := pg_get_functiondef('public.projet_creation(uuid,text,text)'::regprocedure);
  if position('Première version du site' in s) = 0 then
  n := replace(s, $a$  if p_etape = 'direction' then t :=$a$, $a$  if p.proc = 'site' and p_etape = 'version' then t := 'Première version'; c := $c$Première version du site du client : un site complet et navigable, pas une maquette. Lire d'abord sa demande, son devis et ses réponses de cadrage, regarder ses fichiers (creation_jointes) et son site actuel s'il en a un.
S'en tenir à ce que dit le devis : nombre de pages, fonctions, livrables. Une seule page HTML autonome, en rôle « site », images et polices comprises, avec toutes les pages dedans si le devis en prévoit plusieurs. Pensée d'abord pour le téléphone, vérifiée à 390 et à 1440 de large.
Une vraie idée, propre à son métier et à sa maison, avant toute mise en page. Jamais un site qui pourrait servir à un autre. Mouvements au service de l'idée, lisibles sans animation si la personne les a coupées. Textes sobres et concrets, aucune promesse inventée.
Ses photos passent avant tout ; sans photo, des images de banque libres de droits, dites dans « manque ». Adresse, téléphone, horaires, prix et avis : ceux qu'il a donnés, jamais inventés. Ce qui manque est listé, avec la question à lui poser.
Titres, description, contrastes, textes de remplacement et navigation au clavier soignés. Aperçus : l'accueil sur ordinateur et sur téléphone, puis une capture par partie importante.
Le mot au client : trois phrases au plus.$c$;
  elsif p.proc = 'outil' and p_etape = 'essai' then t := 'Écran d''essai'; c := $c$Écran d'essai de l'outil du client : le geste principal, et lui seul, qui marche vraiment. Lire sa demande, son devis et ses réponses de cadrage : qui s'en sert, où, avec quel appareil, ce que l'outil remplace.
Une seule page HTML autonome, en rôle « site ». Sur l'appareil où il s'en servira (téléphone le plus souvent), à une main, en deux touches si possible. Ses mots à lui pour les boutons et les rubriques, et une dizaine d'exemples plausibles, clairement faux, pour qu'on puisse l'essayer. Les données vivent dans la page (jamais envoyées ailleurs) et on peut tout remettre à zéro.
Une identité sobre et propre à sa structure, son logo et ses couleurs s'il les a donnés. Rien de décoratif : on lit l'état des choses d'un coup d'œil, on agit, on voit que c'est fait, on peut annuler.
Ne pas montrer les autres fonctions du devis comme si elles existaient : les nommer dans le mot, elles viennent dans la version complète. Ce qui demande son avis (un mot, une règle, un ordre) va dans « manque », genre client.
Aperçus : l'écran de départ, le geste en cours, le résultat, à la taille d'un téléphone. Le mot au client : trois phrases au plus, dont le geste à essayer.$c$;
  elsif p.proc = 'outil' and p_etape = 'version' then t := 'Version complète'; c := $c$Version complète de l'outil, à essayer entre collègues. L'écran d'essai est validé : ses sources sont dans deja_livre (étape essai). Le garder tel quel et tenir compte des remarques qui accompagnent son accord.
Tout ce que décrit le devis, et rien d'autre : chaque fonction doit marcher du début à la fin avec des données d'essai plausibles, clairement fausses. Une seule page HTML autonome, en rôle « site », à la même adresse. Vérifier chaque parcours au doigt : ajouter, modifier, annuler, chercher, liste vide, liste longue, erreur de saisie.
Ce qui demande un hébergement (comptes, données partagées entre plusieurs appareils, envois de mails, sauvegardes) ne se simule pas en silence : le dire dans « manque », genre regler, avec ce qu'il faut installer à la mise en service.
Aperçus : un écran par fonction, à la taille de l'appareil. Le mot au client : trois phrases au plus, avec ce qu'il doit essayer.$c$;
  elsif p_etape = 'direction' then t :=$a$); if n = s then raise exception 'projet_creation'; end if; execute n; end if;

  s := pg_get_functiondef('public.projet_creation_auto()'::regprocedure);
  if position('sites et outils' in s) = 0 then
  n := replace(s, $a$  if p.proc <> 'saison' then return null; end if;$a$, $a$  -- sites et outils : première version, écran d'essai, puis version complète
  if p.proc in ('site','outil') then
    et := case when new.cle = 'cadrage' then case p.proc when 'site' then 'version' else 'essai' end when new.cle = 'essai_ok' then 'version' end;
    if et is null or not (p.suivi ? 'cadrage') or exists (select 1 from creation where projet_id = p.id and etape = et) or exists (select 1 from projet_evenement where projet_id = p.id and cle in (et, et || '_ok')) then return null; end if;
    perform projet_creation(p.id, et); return null;
  end if;
  if p.proc <> 'saison' then return null; end if;$a$); if n = s then raise exception 'projet_creation_auto'; end if; execute n; end if;
end $do$;
