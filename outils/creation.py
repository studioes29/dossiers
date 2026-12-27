#!/usr/bin/env python3
"""Dépôt chiffré d'une création client (tâche « Créations des clients »).

  python3 outils/creation.py deposer <id de la création> <manifeste.json>     chiffre les fichiers dans c/<dossier>/ et écrit /tmp/creation-<id>.sql
  python3 outils/creation.py reprendre <dossier> <cle> <dossier de sortie>     déchiffre un dépôt antérieur (sources comprises)

Manifeste : {"idee": "...", "mot": "...", "manque": [...], "fichiers": [{"chemin": "/abs/affiche.pdf", "role": "livrable|apercu|source|site",
"nom": "affiche-forum.pdf", "type": "affiche|post|pdf|web|email|visuel|video", "livrable": "affiche-1", "libelle": "Affiche", "legende": "...", "contenu": {...}}]}
« manque » : ce qu'Ewen doit savoir, un objet par point, pour qu'il valide vite sans rien laisser passer :
  {"genre": "regler", "t": "Adresse de billetterie qui ne marche pas", "d": "Pages 30 et 32. Il faut la vraie avant d'imprimer."}
  {"genre": "client", "t": "Photos libres de droits à la place de celles des compagnies", "d": "Aucune n'est arrivée.", "question": "Toutes les images … : est-ce que cela vous convient ?"}
  {"genre": "info", "t": "Encrage mesuré à 299 % au plus, polices incorporées."}
« regler » : une erreur, un risque ou un choix qui ne peut pas partir sans sa décision. « client » : seul le client peut répondre (« question » : la phrase
à ajouter à son mot, vouvoiement). « info » : tout le reste, technique ou pour mémoire. Au plus cinq points « regler » et « client » réunis, les plus graves
d'abord ; « t » : douze mots au plus, compréhensible sans contexte ; « d » : une ou deux phrases, où c'est et ce qu'il faut. Une donnée d'essai compte pareil.
Le site d'un client (projet de Studio ES) : une seule page HTML autonome, images et polices comprises, en rôle « site ». Elle est rangée à une adresse
privée de studioes.fr, la même d'une version à l'autre ; les captures d'écran vont en « apercu ».
Projet de Studio ES : « creation_prendre » rend « deja_livre », les étapes déjà faites de ce projet, avec dossier et cle pour « reprendre ».
« modeles » : des créations réussies gardées par Ewen, à reprendre par leurs sources quand le métier est proche. On garde la structure et la technique,
jamais l'idée, les textes ni les images : chaque client reçoit la sienne.
Déclinaisons d'une saison (étape « livraison ») : plusieurs livrables, un .zip par événement et un pour le kit (25 Mo au plus chacun), avec un aperçu par .zip.
Les deux portent la même clé « livrable » (kit-1, puis date-01, date-02… dans l'ordre des dates) et le même « libelle ». Les autres étapes : un seul PDF.
Saison sans brochure (« dix dates ») : la première date (étape « direction »), puis le bon à tirer (étape « bat ») avec un .zip et cinq aperçus par date, sous les mêmes clés.
Avec lui, ses deux PDF (outils/livret/livret.py) en « livrable » : bon-a-tirer.pdf, clé bat-1, et bon-a-tirer-signe.pdf, clé bat-signe. Sans eux, le dépôt est refusé.
Le client signe ce bon à tirer et reçoit ces fichiers aussitôt, sans autre passage. Étape « brief » : un relevé, pas une création, rangé dans la fiche sans validation.
Un livrable de texte seul n'a pas de « chemin ». Après « deposer » : commit, push, puis remplacer <SHA> dans le fichier SQL et l'exécuter.
"""
import base64, json, os, secrets, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def deposer(i, man):
    m = json.load(open(man)); cle = secrets.token_bytes(32); d = i[:8] + '-' + secrets.token_hex(8); os.makedirs(f'{R}/c/{d}'); F = []; total = 0
    for x in m.get('manque', []):  # chaque point est classé : ce qui se tranche ne se perd plus parmi les notes techniques
        assert isinstance(x, dict) and x.get('genre') in ('regler', 'client', 'info') and str(x.get('t', '')).strip(), "« manque » : chaque point est un objet {genre: regler, client ou info, t, d} (voir l'en-tête)"
        assert x['genre'] == 'info' or len(x['t']) <= 110, f"« manque » : titre trop long, le détail va dans « d » : {x['t'][:60]}…"
        assert x['genre'] != 'client' or str(x.get('question', '')).strip(), f"« manque » : la question à poser au client est à écrire : {x['t'][:60]}"
    for n, f in enumerate(m['fichiers']):
        f = dict(f); p = f.pop('chemin', None)
        assert f.get('role') in ('livrable', 'apercu', 'source', 'site'), f"rôle manquant : {f.get('nom')}"
        if f['role'] == 'livrable': assert f.get('livrable') and f.get('libelle') and f.get('type'), f"livrable, libelle et type obligatoires : {f.get('nom')}"
        if p:
            o = open(p, 'rb').read(); total += len(o); assert len(o) < 48e6, f'{p} dépasse 48 Mo'
            if f['role'] == 'apercu': assert len(o) < 1.1e6, f'{p} : un aperçu fait moins de 1 Mo'
            iv = secrets.token_bytes(12); f['src'] = f'{n:02d}.bin'; open(f"{R}/c/{d}/{f['src']}", 'wb').write(iv + AESGCM(cle).encrypt(iv, o, None)); f.setdefault('nom', os.path.basename(p))
            if f['role'] == 'apercu':  # une version légère, pour que la carte s'affiche tout de suite dans Hors-champ
                try:
                    import io; from PIL import Image; im = Image.open(io.BytesIO(o)).convert('RGB'); im.thumbnail((720, 720), Image.LANCZOS); b = io.BytesIO(); im.save(b, 'JPEG', quality=74, progressive=True)
                    iv = secrets.token_bytes(12); f['mini'] = f'{n:02d}-mini.bin'; open(f"{R}/c/{d}/{f['mini']}", 'wb').write(iv + AESGCM(cle).encrypt(iv, b.getvalue(), None))
                except Exception as e: print('aperçu léger non fait :', e)
        F.append(f)
    json.dump([{k: f[k] for k in ('src', 'nom', 'role', 'livrable') if k in f} for f in F], open(f'/tmp/creation-{d}-liste.json', 'w'))
    li = json.dumps(F, ensure_ascii=False).encode(); iv = secrets.token_bytes(12); open(f'{R}/c/{d}/liste.bin', 'wb').write(iv + AESGCM(cle).encrypt(iv, li, None))
    p = {'id': i, 'dossier': d, 'cle': base64.b64encode(cle).decode(), 'base': f'https://raw.githubusercontent.com/studioes29/dossiers/<SHA>/c/{d}/', 'idee': m.get('idee', ''), 'mot': m.get('mot', ''), 'manque': m.get('manque', []), 'fichiers': F}
    s = f'/tmp/creation-{i}.sql'; open(s, 'w').write("select public.creation_deposer('" + json.dumps(p, ensure_ascii=False).replace("'", "''") + "'::jsonb);")
    print(f'{len(F)} fichiers, {total / 1e6:.1f} Mo, dossier c/{d}\nSQL : {s} (remplace <SHA> par le commit poussé)')
def reprendre(d, cle, sortie):
    if not os.path.isdir(f'{R}/c/{d}'):  # déposé depuis une autre branche : on le relit là où il est
        import subprocess; g = lambda *x: subprocess.run(['git', '-C', R, *x], capture_output=True, text=True).stdout
        g('fetch', 'origin', '+refs/heads/*:refs/remotes/origin/*')
        for b in g('for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin').split():
            if g('ls-tree', b, f'c/{d}'): g('checkout', b, '--', f'c/{d}'); break
    k = AESGCM(base64.b64decode(cle)); os.makedirs(sortie, exist_ok=True); ouvre = lambda n: (lambda b: k.decrypt(b[:12], b[12:], None))(open(f'{R}/c/{d}/{n}', 'rb').read())
    L = json.loads(ouvre('liste.bin')); open(f'{sortie}/liste.json', 'w').write(json.dumps(L, ensure_ascii=False, indent=1))
    for f in L:
        if f.get('src'): open(f"{sortie}/{f['src'][:2]}-{os.path.basename(f['nom'])}", 'wb').write(ouvre(f['src'])); print(f['role'], f['nom'])
if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) == 3 and a[0] == 'deposer': deposer(a[1], a[2])
    elif len(a) == 4 and a[0] == 'reprendre': reprendre(*a[1:])
    else: print(__doc__)
