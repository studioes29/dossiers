#!/usr/bin/env python3
"""Prépare un dossier Fill (présentation du 23 décembre 2026), avant le chiffrement par outils/dossier.py.

  python3 outils/fill.py pieces <dossier de travail>      rend chaque pieces/<nom>.html en <nom>.webp (760 px de large) et une planche.jpg
  python3 outils/fill.py assembler <dossier de travail>   contrôle dossier.json, fabrique la version d'une page et écrit pret.json, images et PDF compris

  python3 outils/fill.py ouvrir <dossier de travail>      après « dossier.py lire <slug> --cle K > <dossier>/pret.json » : ressort dossier.json et les images

Le dossier de travail reste HORS du dépôt (/tmp/<slug>). Il contient dossier.json, où « img » est le nom d'une image du dossier
(« affiche.webp »), et pieces/*.html, une page par pièce, dessinée à la charte du destinataire dans un body de largeur fixe.
Puis : python3 outils/dossier.py ecrire <slug> /tmp/<slug>/pret.json
Dépendances : pip install playwright pillow ; Chrome : /usr/bin/google-chrome ou variable CHROME."""
import base64, datetime, glob, html, io, json, os, re, sys

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
UNITES = {"post": 1, "story": 1, "actu": 1, "agenda": 1, "annonce": 1, "gabarit": 1, "majpage": 1, "bandeau": 1, "presse": 2, "news": 3, "page": 3, "flyer": 3, "affiche": 4, "bulletin": 2, "photo": 13,
          "habillage": 2, "invitation": 2, "cartevisite": 2, "signature": 2, "couverture": 2, "objet": 2, "signaletique": 2, "entete": 3, "grandformat": 4, "depliant": 6, "plan": 6}
QUOTAS = {"essentiel": 15, "regulier": 35, "soutenu": 75, "relais": 85}
PRIX = {"essentiel": 490, "regulier": 990, "soutenu": 1890}
MOIS = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split()
JOURS = "lun. mar. mer. jeu. ven. sam. dim.".split()


def chrome(p):
    e = os.environ.get("CHROME") or ("/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None)
    return p.chromium.launch(**({"executable_path": e} if e else {}))


def pieces(d):
    from PIL import Image
    from playwright.sync_api import sync_playwright
    F = sorted(glob.glob(os.path.join(d, "pieces", "*.html")))
    if not F:
        sys.exit("Aucune page dans pieces/.")
    V = []
    with sync_playwright() as p:
        b = chrome(p)
        for f in F:
            g = b.new_page(viewport={"width": 1080, "height": 1350})
            g.goto("file://" + os.path.abspath(f))
            g.evaluate("document.fonts.ready")
            g.wait_for_timeout(400)
            im = Image.open(io.BytesIO(g.locator("body").screenshot())).convert("RGB")
            g.close()
            im = im.resize((760, round(im.height * 760 / im.width)), Image.LANCZOS)
            o = os.path.join(d, os.path.basename(f)[:-5] + ".webp")
            im.save(o, quality=84)
            V.append(im)
            print(os.path.basename(o), im.size, os.path.getsize(o) // 1024, "Ko")
        b.close()
    H = max(v.height for v in V)
    pl = Image.new("RGB", (sum(v.width + 30 for v in V) + 30, H + 60), "#8a8a8a")
    x = 30
    for v in V:
        pl.paste(v, (x, 30))
        x += v.width + 30
    pl.thumbnail((2400, 2400))
    pl.save(os.path.join(d, "planche.jpg"), quality=85)
    print("planche.jpg : à regarder avant de continuer")


def ty(t):
    t = html.escape(str(t or ""), quote=False).replace("'", "’")
    t = re.sub(r" ([:;?!»€%])", "\u00a0\\1", t).replace("« ", "«\u00a0")
    return re.sub(r"\brendez-vous\b", '<span style="white-space:nowrap">rendez-vous</span>', t)


def date(j, long=False):
    a = datetime.date.fromisoformat(j)
    return f"{JOURS[a.weekday()]} {'1er' if a.day == 1 else a.day}\u00a0{MOIS[a.month - 1]}"


def controler(D, d):
    E = []
    it = (D.get("mois") or {}).get("items") or []
    texte = json.dumps(D, ensure_ascii=False)
    if re.search("[\u2013\u2014]", texte):
        E.append("un tiret long ou un demi-cadratin reste dans les textes")
    for m in ("n'hésitez pas", "n’hésitez pas", "je me permets", "clé en main", "booster", "dynamiser", "Moëlan"):
        if m.lower() in texte.lower():
            E.append(f"formule interdite : {m}")
    if not 5 <= len(it) <= 8:
        E.append(f"{len(it)} pièces : il en faut 5 à 8")
    for x in it:
        n = x.get("titre", "?")
        if not x.get("texte"):
            E.append(f"« {n} » n'a pas son texte complet")
        if not re.fullmatch(r"\d{4}-\d\d-\d\d", x.get("jour", "")):
            E.append(f"« {n} » n'a pas de jour (AAAA-MM-JJ)")
        if not x.get("img") or not os.path.exists(os.path.join(d, x["img"])):
            E.append(f"« {n} » n'a pas son visuel ({x.get('img')})")
    if len({x.get("jour", "")[:7] for x in it}) > 1:
        E.append("les pièces doivent tomber dans le même mois")
    if [x.get("jour", "") for x in it] != sorted(x.get("jour", "") for x in it):
        E.append("les pièces doivent être rangées par date")
    if len((D.get("compris") or {}).get("lignes") or []) != 3:
        E.append("« compris » demande trois lignes")
    f = D.get("formule")
    if f not in QUOTAS:
        E.append("formule inconnue")
    elif f != "relais":
        b = sum(UNITES.get(x.get("type"), 1) * int(x.get("n", 1)) for x in it) + sum(UNITES.get(t, 1) * n for t, n in (D["mois"].get("sansVisuel") or {}).items())
        if D.get("besoin") != b:
            E.append(f"« besoin » vaut {D.get('besoin')}, le mois compte {b} unités")
        juste = next((k for k in ("essentiel", "regulier", "soutenu") if QUOTAS[k] >= b), "soutenu")
        if f != juste:
            E.append(f"la formule recommandée doit être {juste} ({b} unités)")
        A = (D.get("annee") or {}).get("mois") or []
        if D.get("sansAnnee") and not A:
            pass  # besoin d'un seul mois : pas d'année à montrer
        elif len(A) != 12:
            E.append("« annee » demande douze mois")
        else:
            reste = 0
            for nom, _, u in A:
                if u > QUOTAS[f] + reste:
                    E.append(f"{nom} : {u} unités ne tiennent pas dans la formule, même avec le report ({reste})")
                reste = max(0, QUOTAS[f] - max(0, u - reste))
    return E


def une_page(D, d):
    from playwright.sync_api import sync_playwright
    it = D["mois"]["items"]
    rel = D["formule"] == "relais"
    P = it if len(it) <= 6 else [x for i, x in enumerate(it) if i not in (2, 6)][:6]
    def data(f):
        from PIL import Image
        im = Image.open(f).convert("RGB")
        im.thumbnail((420, 900))
        o = io.BytesIO()
        im.save(o, "JPEG", quality=86)
        return "data:image/jpeg;base64," + base64.b64encode(o.getvalue()).decode()
    m = MOIS[int(it[0]["jour"][5:7]) - 1]
    de = ("d’" if m[0] in "ao" else "de ") + m
    nom = lambda n: {5: "Cinq", 6: "Six", 7: "Sept", 8: "Huit"}.get(n, str(n))
    if rel:
        t, s = D.get("titre") or "Pendant le recrutement", D.get("sousTitre") or "rien ne s’arrête"
        prix, sous, det = "2\u00a0490", "le temps qu’il faut", "par mois, passation comprise. Ou 690\u00a0€ la semaine. Départ sous 24\u00a0h après votre accord."
        et = [("La veille", "Votre accord, par bon de commande"), ("Jour 1", "Le départ, dès votre brief"), ("Jour 2", "Les premières publications"), ("À la fin", "La passation à la personne recrutée")]
    else:
        t, s = D.get("titre") or "Votre mois " + de, D.get("sousTitre") or "est déjà prêt"
        f = D["formule"]
        prix, sous = f"{PRIX[f]:,}".replace(",", "\u00a0"), "chaque mois"
        det = f"par mois, formule {dict(essentiel='Essentiel', regulier='Régulier', soutenu='Soutenu')[f]} : {QUOTAS[f]} unités, et votre mois {de} y tient en entier. Premier mois sans engagement."
        et = [("Jour 1", "Une heure ensemble, les accès"), ("Jour 3", "Les premières publications"), ("Un mois", "Pour essayer, sans engagement"), ("Ensuite", "Vous demandez, vous validez")]
    net = lambda x: ty(x.strip().rstrip(".,"))
    h = open(os.path.join(ICI, "fill", "une-page.html"), encoding="utf-8").read()
    for k, v in {
        "FONTS": "file://" + os.path.join(RACINE, "assets", "f"), "NOM": ty(D["nom"]), "TITRE": net(t), "SUITE": net(s),
        "BESOIN": "".join(f"<li><b>{ty(a)}</b><span>{ty(b[:1].upper() + b[1:])}</span></li>" for a, b in D["compris"]["lignes"]),
        "PIECES_T": f"{nom(len(P))} pièces" + (f" sur {nom(len(it)).lower()}" if len(P) < len(it) else ""),
        "PIECES": "".join(f'<li><div><img src="{data(os.path.join(d, x["img"]))}"></div><b>{ty(x["titre"])}</b><span>{date(x["jour"])}</span></li>' for x in P),
        "PRIX_S": sous, "PRIX": prix, "DETAIL": ty(det), "ETAPES": "".join(f"<li><b>{a}</b><span>{ty(b)}</span></li>" for a, b in et),
    }.items():
        h = h.replace("{{" + k + "}}", v)
    o = os.path.join(d, "une-page.html")
    open(o, "w", encoding="utf-8").write(h)
    with sync_playwright() as p:
        b = chrome(p)
        g = b.new_page()
        g.goto("file://" + os.path.abspath(o))
        g.evaluate("document.fonts.ready")
        g.wait_for_timeout(500)
        q = g.pdf(prefer_css_page_size=True, print_background=True)
        b.close()
    open(os.path.join(d, "une-page.pdf"), "wb").write(q)
    if len(re.findall(rb"/Type\s*/Page[^s]", q)) != 1:
        sys.exit("La version d'une page déborde : raccourcir les textes de « compris » ou des titres.")
    return q


def assembler(d):
    D = json.load(open(os.path.join(d, "dossier.json"), encoding="utf-8"))
    E = controler(D, d)
    if E:
        sys.exit("À corriger :\n- " + "\n- ".join(E))
    q = une_page(D, d)
    for x in D["mois"]["items"]:
        x["img"] = "data:image/webp;base64," + base64.b64encode(open(os.path.join(d, x["img"]), "rb").read()).decode()
    if D.get("planche"):
        D["planche"]["img"] = "data:image/webp;base64," + base64.b64encode(open(os.path.join(d, D["planche"]["img"]), "rb").read()).decode()
    D["pdf"] = "data:application/pdf;base64," + base64.b64encode(q).decode()
    o = os.path.join(d, "pret.json")
    json.dump(D, open(o, "w", encoding="utf-8"), ensure_ascii=False)
    print(o, os.path.getsize(o) // 1024, "Ko")


def ouvrir(d):
    D = json.load(open(os.path.join(d, "pret.json"), encoding="utf-8"))
    D.pop("pdf", None)
    for n, x in enumerate(D["mois"]["items"], 1):
        if str(x.get("img", "")).startswith("data:image/"):
            nom = f"piece-{n}.webp"
            open(os.path.join(d, nom), "wb").write(base64.b64decode(x["img"].split(",", 1)[1]))
            x["img"] = nom
    if str((D.get("planche") or {}).get("img", "")).startswith("data:image/"):
        open(os.path.join(d, "serie.webp"), "wb").write(base64.b64decode(D["planche"]["img"].split(",", 1)[1]))
        D["planche"]["img"] = "serie.webp"
    json.dump(D, open(os.path.join(d, "dossier.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("dossier.json et", len(D["mois"]["items"]), "pièces")


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in ("pieces", "assembler", "ouvrir"):
        sys.exit(__doc__)
    if os.path.abspath(sys.argv[2]).startswith(RACINE + os.sep) and "exemple-" not in sys.argv[2]:
        sys.exit("Le dossier de travail doit rester hors du dépôt.")
    globals()[sys.argv[1]](sys.argv[2])
