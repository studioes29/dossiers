#!/usr/bin/env python3
"""Ménage des branches du dépôt (utilisé par .github/workflows/menage.yml). Affiche un nom de branche par ligne, ne supprime rien.

  branches.py liste   les 20 branches d'essai validées par Ewen le 27 déc. 2026, si elles n'ont pas bougé depuis.
  branches.py nuit    les paquets de créations remplacés : une branche « claude/… » plus récente que DEBUT part quand chacun de ses
                      dossiers c/<création>-<version> a au moins deux versions plus récentes ailleurs, la dernière ayant une semaine.
Les deux dernières versions d'une création restent donc toujours. Jamais touchés : main, modeles, et toute branche qui contient autre chose."""
import subprocess, sys, time
DEBUT = 1798408800  # 27 déc. 2026, 23 h (Paris)
SEMAINE = 7 * 86400
LISTE = """
depot-tmp=71a0be76f046bf851cd9de33e173f0ea66b3b88e
plateforme=b769cbd9252562b2a8ee6fd97ceadc10f6e90fb0
premier-mois-sans-engagement=b5b8fe2d41bd2dd797f10db0470a4801302075f8
claude/essai-drisse=c2d76038125816cbfe19d9438a9ed0212ef5d28a
claude/serene-brown-0po4t2=57d0e088f1966eb0721529b766b9e887455253e2
claude/serene-brown-0pqj8h=3a6b0e027feefbb5b283f5f64257ea66642a1d1c
claude/serene-brown-0qhfuc=e855916edde8fcf45d7a893dc8865b03b65f2069
claude/serene-brown-48n1rs=efb2cac9afeaf1e05bba97d879d7b7a953a2d2d2
claude/serene-brown-63zbk9=ff839781821a2d7e0b65f5af34414aeb1be3545d
claude/serene-brown-7zjf86=ea85e4a129f579b04dab75c281dabbd5c5b85e60
claude/serene-brown-9dt42v=67f98b7ef5c5b4d9df8872f35a492dd2189f8de4
claude/serene-brown-cbrbit=21d23944c8b9dfbde5478eb6a207d3dd93648f11
claude/serene-brown-e7rc9t=9e27be7f05173d38589944119ce475d24f4a9b22
claude/serene-brown-g58tus=31ab69419dda4da06cbb445dfa557e04f5941a5f
claude/serene-brown-hyy9cp=b7f10d31556a3d898cfc9ceb7e5988bdbb37a70e
claude/serene-brown-jnncdc=b25e6b25e0aa9207740c5cc0647163d8bc29fd36
claude/serene-brown-pvx1kb=065ae5b627a3e6416901e50c364bc40141d3e784
claude/serene-brown-s76ev3=3fc09ad14a9e4c0ab0bdabb0a900a5fb71e1ad75
claude/serene-brown-uz5m3v=cb173f6ad818a12d6d8170e79ebd26885513570e
claude/serene-brown-yb6wv7=6a0fdbe9104b5f067bc8d523050eac6a68d7010f
""".split()

def g(*a, vide=False):
    r = subprocess.run(["git", *a], capture_output=True, text=True)
    if r.returncode and not vide: sys.exit(f"git {' '.join(a)} : {r.stderr.strip()}")
    return r.stdout.strip() if not r.returncode else ""

def refs():
    return dict(l.split() for l in g("for-each-ref", "refs/remotes/origin", "--format=%(refname:lstrip=3) %(objectname)").splitlines() if not l.startswith("HEAD"))

def liste(R):
    for x in LISTE:
        b, h = x.split("=")
        if b in R and R[b] == h: print(b)
        elif b in R: print(f"{b} a changé depuis : gardée", file=sys.stderr)

def nuit(R, maintenant=None, debut=DEBUT):
    t = maintenant or time.time(); versions, contenu = {}, {}
    for b, h in R.items():
        dossiers = [d for d in g("ls-tree", "--name-only", f"{h}:c", vide=True).splitlines() if "-" in d]
        for d in dossiers:
            quand = g("log", "--no-renames", "--diff-filter=A", "--format=%ct", "--reverse", h, "--", f"c/{d}").splitlines()
            if quand: versions.setdefault(d.rsplit("-", 1)[0], {}).setdefault(d, int(quand[0]))
        if b.startswith("claude/"):
            base = g("merge-base", R["main"], h, vide=True)
            contenu[b] = g("diff", "--no-renames", "--name-only", base, h).splitlines() if base else ["?"]
    for b, F in contenu.items():
        if int(g("log", "-1", "--format=%ct", R[b])) < debut or not F or not all(f.startswith("c/") and f.count("/") >= 2 for f in F): continue
        def depasse(d):
            V = versions.get(d.rsplit("-", 1)[0], {}); apres = sorted(q for q in V.values() if q > V.get(d, 1e12))
            return len(apres) >= 2 and t - apres[-1] >= SEMAINE
        if all(depasse(d) for d in {f.split("/")[1] for f in F}): print(b)

if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    if mode == "liste": liste(refs())
    elif mode == "nuit": nuit(refs())
    else: sys.exit(__doc__)
