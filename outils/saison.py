#!/usr/bin/env python3
"""Assemble un dossier de saison (modèle du 23 décembre 2026) : textes + supports -> dossier prêt à publier.

  python3 outils/saison.py <slug> <source> [--cle K]     avec clé : chiffré ; sans clé : exemple en clair

<source> (hors du dépôt) contient :
  lieu.json     lieu, court, salle, nom_mention, dates [{id, j, n, m, h, nom, g, c}], ouverture [3 id], pile [3 id],
                valide (id de l'affiche du bon à tirer), bat (« le 12 janvier »), correction {x, y, l, t, tx, ty, c facultatif : encre, blanche sur fond rouge} (repère 900 x 1273),
                client {type (public ou prive), nom, siret, adresse, contact, fonction, email} : qui reçoit et qui règle, pour préremplir le devis,
                tampon [gauche %, haut %] (jamais sur un visage), expire, depart, combien, intro, mention (facultatifs)
  pieces/       <id>-affiche|post|story|banniere|ecran.png par date, gabarit.png, avant.png, brochure.png
"""
import argparse, base64, calendar, datetime, io, json, os, secrets, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dossier as X
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
R = X.RACINE
F = {'affiche': (900, 1273), 'post': (640, 800), 'story': (480, 853), 'banniere': (1200, 400), 'ecran': (1000, 563)}
MOIS = {'janv.': 1, 'févr.': 2, 'mars': 3, 'avr.': 4, 'mai': 5, 'juin': 6}
J = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.']
NB = ['', 'Une', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix', 'Onze', 'Douze', 'Treize', 'Quatorze', 'Quinze']

def img(p, t):
    a = Image.open(p).convert('RGB'); r = a.width / a.height
    if abs(r - t[0] / t[1]) > .02: sys.exit('Format inattendu : %s (%dx%d)' % (p, *a.size))
    b = io.BytesIO(); a.resize(t, Image.LANCZOS).save(b, 'webp', quality=80, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()

def main():
    a = argparse.ArgumentParser(); a.add_argument('slug'); a.add_argument('source'); a.add_argument('--cle'); a = a.parse_args()
    slug = X.chemin(a.slug); S = a.source.rstrip('/'); L = json.load(open(S + '/lieu.json')); P = S + '/pieces/'; D = L['dates']; err = []
    for d in D:
        y = 2027; w = J[datetime.date(y, MOIS[d['m']], int(d['n'].split()[0].replace('er', '')))
                       .weekday()]
        if d['j'] != w: err.append('%s : %s %s %s 2027 tombe un %s' % (d['nom'], d['j'], d['n'], d['m'], w))
        for f in F:
            if not os.path.exists(P + d['id'] + '-' + f + '.png'): err.append('Pièce manquante : %s-%s' % (d['id'], f))
        for k in ('h', 'nom', 'g', 'c'):
            if not d.get(k): err.append('%s : champ %s vide' % (d['id'], k))
    ids = [d['id'] for d in D]
    for k in L['ouverture'] + L['pile'] + [L['valide']]:
        if k not in ids: err.append('Date inconnue : ' + k)
    if len(set(L['ouverture'])) < 3: err.append('Trois affiches différentes à l’ouverture')
    if err: sys.exit('À corriger :\n- ' + '\n- '.join(err))
    n = len(D); nb = NB[n].lower()
    o = {k: L[k] for k in ('lieu', 'court', 'salle', 'ouverture', 'pile', 'bat', 'correction', 'depart', 'tampon', 'client') if k in L}
    o['dates'] = [{k: d[k] for k in ('id', 'j', 'n', 'm', 'h', 'nom', 'g', 'c')} for d in D]
    o['combien'] = L.get('combien') or '%s, de janvier à juin 2027' % NB[n]
    o['intro'] = L.get('intro') or 'Voici ce que donneraient %s de vos dates, à partir de votre identité actuelle. Choisissez un spectacle, ses supports se posent sur la table.' % nb
    o['mention'] = '© 2026 Studio ES. ' + L.get('mention', 'Exemples réalisés à partir de l’identité actuelle de votre site, préparés pour ce dossier et non diffusés. Photographies et illustrations : droits réservés à leurs auteurs.')
    o['titre'] = 'Votre saison après la brochure · Studio ES'
    I = {k + '-affiche': img(P + k + '-affiche.png', F['affiche']) for k in dict.fromkeys(L['ouverture'] + L['pile'])}
    I['gabarit'] = img(P + 'gabarit.png', F['affiche']); I['avant'] = img(P + 'avant.png', F['affiche']); I['valide'] = img(P + L['valide'] + '-affiche.png', F['affiche']); I['brochure'] = img(P + 'brochure.png', (900, 1277))
    o['images'] = I
    dest = os.path.join(R, slug); os.makedirs(dest, exist_ok=True)
    for f in os.listdir(dest):
        if f.endswith('.json'): os.remove(os.path.join(dest, f))
    k = a.cle; exp = L.get('expire', '')
    def ecrit(nom, obj):
        t = json.dumps(obj, ensure_ascii=False, separators=(',', ':')).encode()
        if k:
            iv = secrets.token_bytes(12); obj = {'v': 1, 'enc': 'AES-GCM', 'expire': exp, 'iv': X.b64e(iv), 'ct': X.b64e(AESGCM(X.cle_valide(k)).encrypt(iv, t, None))}
            t = json.dumps(obj, separators=(',', ':')).encode()
        open(os.path.join(dest, nom), 'wb').write(t); return len(t)
    s = ecrit('data.json', o)
    for i, d in enumerate(D): s += ecrit('d%d.json' % i, {'images': {'%s-%s' % (d['id'], f): img(P + d['id'] + '-' + f + '.png', F[f]) for f in F}})
    open(os.path.join(dest, 'index.html'), 'w').write(open(os.path.join(R, '_modele-saison3/index.html')).read())
    print(slug, n, 'dates', s // 1024, 'Ko', X.lien(slug, k) if k else X.BASE + slug + '/')
main()
