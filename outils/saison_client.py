#!/usr/bin/env python3
"""Ajoute ou remplace le champ « client » d'un dossier de saison déjà publié, et lui donne la page du modèle actuel.
  python3 outils/saison_client.py <slug> --cle K client.json     (client.json : voir README-saison.md)"""
import argparse, json, os, secrets, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dossier as X
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

def poser(slug, cle, client):
    d = os.path.join(X.RACINE, X.chemin(slug)); k = AESGCM(X.cle_valide(cle)); j = json.load(open(d + '/data.json'))
    o = json.loads(k.decrypt(X.b64d(j['iv']), X.b64d(j['ct']), None)); o['client'] = {a: b for a, b in client.items() if b}
    iv = secrets.token_bytes(12); j['iv'] = X.b64e(iv); j['ct'] = X.b64e(k.encrypt(iv, json.dumps(o, ensure_ascii=False, separators=(',', ':')).encode(), None))
    json.dump(j, open(d + '/data.json', 'w'), separators=(',', ':')); open(d + '/index.html', 'w').write(open(X.RACINE + '/_modele-saison3/index.html').read())

if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('slug'); a.add_argument('client'); a.add_argument('--cle', required=True); a = a.parse_args()
    poser(a.slug, a.cle, json.load(open(a.client))); print(a.slug, 'à jour')
