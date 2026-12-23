#!/usr/bin/env python3
"""Assemble un dossier d'audit (modèle _modele-audit3) : python3 outils/audit.py <slug> <source> [--cle K]
<source>, hors du dépôt : commune.json (textes, tâches, thème) et les images citées dans "fichiers" ; polices dans "polices" [{w, f}]"""
import argparse, base64, json, os, secrets, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dossier as X
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
a = argparse.ArgumentParser(); a.add_argument('slug'); a.add_argument('source'); a.add_argument('--cle'); a = a.parse_args()
S = a.source.rstrip('/') + '/'; L = json.load(open(S + 'commune.json')); slug = X.chemin(a.slug)
b = lambda f, t: 'data:%s;base64,%s' % (t, base64.b64encode(open(S + f, 'rb').read()).decode())
L['images'] = {k: b(f, 'image/webp') for k, f in L.pop('fichiers').items()}
L['polices'] = [{'w': str(p['w']), 'src': b(p['f'], 'font/woff2')} for p in L['polices']]
err = [t['service'] for t in L['taches'] if not all(t.get(k) for k in ('titre', 'temps', 'unite', 'vu', 'gain', 'mois', 'docs', 'outil'))]
if err: sys.exit('Champs manquants : ' + ', '.join(err))
if '—' in json.dumps(L, ensure_ascii=False): sys.exit('Tiret long dans les textes')
exp = L.pop('expire', ''); t = json.dumps(L, ensure_ascii=False, separators=(',', ':')).encode()
if a.cle:
    iv = secrets.token_bytes(12); t = json.dumps({'v': 1, 'enc': 'AES-GCM', 'expire': exp, 'iv': X.b64e(iv), 'ct': X.b64e(AESGCM(X.cle_valide(a.cle)).encrypt(iv, t, None))}, separators=(',', ':')).encode()
d = os.path.join(X.RACINE, slug); os.makedirs(d, exist_ok=True); open(d + '/data.json', 'wb').write(t)
open(d + '/index.html', 'w').write(open(os.path.join(X.RACINE, '_modele-audit3/index.html')).read()); print(slug, len(t) // 1024, 'Ko')
