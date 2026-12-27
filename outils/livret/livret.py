#!/usr/bin/env python3
"""Le bon à tirer d'une saison (« dix dates »), en PDF. Une commande fabrique les deux pièces à déposer :
  python3 outils/livret/livret.py <saison.json> <dossier>     →  bon-a-tirer.pdf (à relire) et bon-a-tirer-signe.pdf (nom et date laissés vides)
Le second ne se montre à personne : à la signature du client, le serveur y écrit son nom et la date (outils/projet/signe-pdf.js),
à l'endroit rangé ici dans les mots-clés du fichier. saison.json : voir exemple.json ; les images se lisent à côté de lui.
Identité Studio ES : feuilles beiges arrondies sur fond noir, matière papier, encoches. Les couleurs du client ne vivent que
dans ses visuels et derrière eux. Les ombres de la couverture et de la mise en situation sont cuites dans l'image :
une ombre CSS devient un rectangle noir dans les PDF lus sur iPhone."""
import json,os,sys,re,html,tempfile
from pathlib import Path
from datetime import date,timedelta
SG='--signe' in sys.argv; V=[a for a in sys.argv[1:] if a!='--signe']
if len(V)==2 and not V[1].endswith('.pdf'):
    import subprocess; os.makedirs(V[1],exist_ok=True)
    for n,o in (('bon-a-tirer.pdf',[]),('bon-a-tirer-signe.pdf',['--signe'])): subprocess.run([sys.executable,os.path.abspath(__file__),V[0],V[1]+'/'+n,*o],check=True)
    sys.exit()
J=os.path.abspath(V[0]);SO=os.path.abspath(V[1]);D=json.load(open(J));R=os.path.dirname(J);ICI=os.path.dirname(os.path.abspath(__file__));F=D.get('polices_dossier') or ICI+'/f';M=D.get('matieres') or ICI+'/m'
JO=['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'];MO=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];NB='\u00a0'
def T(s):
    s=html.escape(str(s),quote=False).replace("'",'’'); s=re.sub(r' ([:;?!»€%])',NB+r'\1',s).replace('« ','«'+NB)
    s=re.sub(r'(\d) (h|mm|cm|px|Mo|dates)\b',r'\1'+NB+r'\2',s); s=re.sub(NB+r'h (\d)',NB+'h'+NB+r'\1',s)
    return re.sub(r'(?<![\w’])(à|a|y|et|ou|de|du|des|le|la|les|un|une|en|au|aux|sur|par|se|ne|il|on|sa|son|ses|ce|dès) ',r'\1'+NB,s,flags=re.I)
jj=lambda d:date.fromisoformat(d)
def jour(d,sem=1,court=0): 
    x=jj(d) if isinstance(d,str) else d; m=MO[x.month-1]; m={'janvier':'janv.','février':'févr.','avril':'avr.'}.get(m,m) if court else m
    return (JO[x.weekday()]+' ' if sem else '')+('1er' if x.day==1 else str(x.day))+' '+m
_t=tempfile.mkdtemp();_c={}
def U(n):  # chaque visuel est réduit à ce que la page montre : le document reste léger, il part en pièce jointe
    if n not in _c:
        from PIL import Image
        i=Image.open(Path(R,n)).convert('RGB'); i.thumbnail((1280,1280),Image.LANCZOS); f=Path(_t,f'{len(_c)}.jpg'); i.save(f,'JPEG',quality=82,progressive=True); _c[n]=f.as_uri()
    return _c[n]
im=lambda n,c='',s='':f'<img class="{c}" style="{s}" src="{U(n)}" alt="">'
ESV='<svg class="es" viewBox="102 58.4 96 183.2"><rect x="103.67" y="60" width="92.65" height="179.98" fill="none" stroke="currentColor" stroke-width="1.6"/><polygon fill="currentColor" points="179.42 76.92 179.42 158.43 136.95 158.43 136.95 174.56 179.42 174.56 179.42 223.32 120.58 223.32 120.58 207.07 163.05 207.07 163.05 190.93 120.58 190.93 120.58 142.05 163.05 142.05 163.05 125.92 120.7 125.92 120.58 109.55 163.05 109.55 163.05 93.3 120.58 93.3 120.58 76.92 179.42 76.92"/></svg>'
N=['zéro','une','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze'];A=D['dates'];n=len(A);nn=N[n] if n<13 else str(n);PG=[];SOM=[]
def lum(c): c=c.lstrip('#'); r=[int(c[i:i+2],16)/255 for i in(0,2,4)]; r=[x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in r]; return .2126*r[0]+.7152*r[1]+.0722*r[2]
enc=lambda c:'#141414' if lum(c)>.18 else '#F1EBDF'
# ---- feuilles : tout est en millimètres
G=3.2; RA=5
def enco(w=16,h=11,r=4.4):
    return f'<svg class="en" viewBox="{-w-r-1} {-h-r-1} {w+r+2} {h+r+2}" style="width:{w+r+2}mm;height:{h+r+2}mm"><path d="M2 2H{-w-r}V0A{r} {r} 0 0 0 {-w} {-r}V{-h+r}A{r} {r} 0 0 1 {-w+r} {-h}H{-r}A{r} {r} 0 0 0 0 {-h-r}H2Z" fill="#141414"/></svg><b class="nu" style="width:{w}mm;height:{h}mm">{len(PG)+1}</b>'
def fe(c,x=G,y=G,w=297-2*G,h=210-2*G,k='cl',e=0,f=''): return f'<div class="fe {k}" style="left:{x}mm;top:{y}mm;width:{w}mm;height:{h}mm;{"border-bottom-right-radius:0;" if e else ""}{"background:"+f+";color:"+enc(f) if f else ""}">{c}</div>'+(f'<div style="position:absolute;left:{x+w-40}mm;top:{y+h-30}mm;width:40mm;height:30mm">{enco()}</div>' if e else "")
def pg(c,titre=None): 
    if titre: SOM.append((titre,len(PG)+1))
    PG.append(f'<section>{c}</section>')
ti=lambda a,b,s='':f'<h2 style="{s}">{T(a)}<em>{T(b)}</em></h2>'
# ---- images cuites : couverture et mise en situation
CUIT={}
def cuire(nom,w,h,corps):
    CUIT[nom]=(w,h,corps)
co=D['couverture']; lieu=D['lieu']
tir=lambda n,x,y,w,r,b=1.1:f'<i class="tir" style="left:{x}mm;top:{y}mm;width:{w}mm;padding:{b}mm;transform:rotate({r}deg)"><img src="{U(n)}"></i>'
tel=lambda n,x,y,w,r:f'<i class="tel" style="left:{x}mm;top:{y}mm;width:{w}mm;transform:rotate({r}deg)"><img src="{U(n)}"></i>'
WF=297-2*G;HF=210-2*G
cuire('couv',WF,HF,f'<div class="fil"><b>{T(lieu)}</b> <em>{T(lieu)}</em></div>'+tir(co['autres'][0],43,27,50,-7)+tir(co['ecran'],198,101,72,4,1.3)+tir(co['autres'][1],199,25,47,7)+tel(co['tel'],24,88,31,7)+tir(co['grand'],105,26,82,-3.5,2.2)
  +f'<i class="car" style="left:235mm;top:70mm;transform:rotate(-6deg)"><u>{ESV}</u><b>{T("Bon à tirer")}</b><span>{T("Version "+str(D["version"]))}</span></i>')
c0,c1,c2=[A[i%n]['affiche'] for i in D.get('situation',[0,2,6])]
cuire('situ',WF,HF,'<div class="mur"></div>'+''.join(f'<i class="cad" style="left:{16+i*90.5}mm;top:17mm"><img src="{U(x)}"></i>' for i,x in enumerate((c0,c1,c2)))+'<div class="lu"></div>')
# 1. couverture
pg(fe(f'<img class="a" src="@couv" style="inset:0;width:100%;height:100%"><span class="lo">{ESV}</span><h1>{T(lieu)}<em>{T(nn+" dates, "+D["periode"])}</em></h1><p class="cd" data-z="jour">{T("Bon à tirer signé" if SG else "Bon à tirer, version "+str(D["version"]))}<br>{T("\u200b" if SG else D["remis"])}</p>'))
# 2. avant de signer
def deux():
    g=[("Relisez","Les dates, les heures, les noms et les tarifs, soirée par soirée. Une case attend votre coche à chaque ligne."),("Faites circuler","Ce dossier s'envoie tel quel au bureau, aux élus et aux compagnies. Tout le monde relit la même version."),("Signez","Sur votre page, en deux touches. Vos fichiers s'ouvrent aussitôt.")]
    s='<ul class="so">'+''.join(f'<li><span>{T(a)}</span><b>{b}</b></li>' for a,b in SOM)+'</ul>'
    return fe(ti('Avant de signer','à relire à plusieurs')+'<div class="tr">'+''.join(f'<article><b>{i+1}</b><h3>{T(a)}</h3><p>{T(b)}</p></article>' for i,(a,b) in enumerate(g))+f'</div><p class="dl">{T("Une correction ? Touchez l’image sur votre page et écrivez ce qui change. Deux séries de corrections sont comprises, et le dossier se met à jour avec un nouveau numéro de version.")}</p><p class="dd"><small>{T("À signer avant le")}</small>{T(D["delai"])}</p>',w=197)+fe(ti('Sommaire','du dossier','font-size:25pt')+s,x=G+197+G,w=297-3*G-197,k='no')
PG.append(None)
# 3. l'idée
d=D['idee']; x0,y0,dw,dh=d['detail']
def etiq(q,w): return f'<i class="et" style="width:{w}mm;height:{w*1.4144*dh/dw:.1f}mm">{im(q["affiche"],"",f"width:{w/dw:.1f}mm;left:{-x0*w/dw:.1f}mm;top:{-y0*w*1.4144/dw:.1f}mm")}</i>'
pg(fe('<div class="fl">'+''.join(etiq(A[i%n],50) for i in(3,6,0,8,1))+'</div>'+ti(d['titre'],d['suite'],'top:98mm')+'<div class="tx">'+''.join(f'<p>{T(t)}</p>' for t in d['texte'])+'</div>',e=1),'L’idée')
# 4. la règle
r=D['regle'];pg(fe(im(r['image'],'a r','left:13mm;top:13mm;width:125.5mm')+''.join(f'<i class="rp" style="left:{13+125.5*x/100:.1f}mm;top:{13+177.5*y/100:.1f}mm">{i+1}</i>' for i,(x,y) in enumerate(r['reperes'])),w=151.5,k='cl')
  +fe(ti(r['titre'],r['suite'],'font-size:29pt')+'<ol class="rg">'+''.join(f'<li><b>{i+1}</b><div><h3>{T(t)}</h3><p>{T(x)}</p></div></li>' for i,(t,x) in enumerate(r['points']))+'</ol>',x=151.5+2*G,w=297-3*G-151.5,k='no'),'La règle')
# 5. couleurs et polices
par={}
for q in A: par.setdefault(q['fond'].upper(),[]).append(q['t'])
cs=D['couleurs'];lw=(297-G)/len(cs)
pg(''.join(fe(f'<b class="cn">{c.upper()}</b><p class="cq">{"<br>".join(T(t) for t in par.get(c.upper(),[])) or T("Le fond" if lum(c)<.05 else "Les étiquettes")}</p>',x=G+i*lw,w=lw-G,h=92,k='nr' if lum(c)<.02 else '',f=c) for i,c in enumerate(cs))
  +''.join(fe(f'<p class="sp" style="font-family:{p[0]};{st}">{T(p[1])}</p><p class="al" style="font-family:{p[0]}">{T("abcdefghijklmnopqrstuvwxyz")}<br>{T("0123456789 é è à ç œ € ?")}</p><p class="us">{T(p[2])}</p>',x=G+k*(145.25+G/2),y=92+2*G,w=145.25-G/2,h=210-92-3*G,k='cl',e=k) for k,(p,st) in enumerate(((r['police'],'font-weight:900;font-stretch:125%'),(D['police2'],'font-weight:500')))),'Couleurs et polices')
# 6. toutes les dates
pg(fe(ti('Vos '+nn+' dates','d’un coup d’œil')+f'<ul class="ag" style="grid-template-columns:repeat({(n+1)//2},37.5mm)">'+''.join(f'<li>{im(q["affiche"])}<b>{T(jour(q["d"],0))}</b><span>{T(q["t"])}</span><small>{T(JO[jj(q["d"]).weekday()]+", "+q["h"])}</small></li>' for q in A)+'</ul>',k='no')+'','Toutes les dates')
# 7. quand publier
rm=jj(D['livre']); 
def av(q,j,mini=0): x=jj(q['d'])-timedelta(days=j); return f'<i>{T("dès réception")}</i>' if x<=rm else T(jour(x,0,1))
pg(fe(ti('Quand publier','le bon visuel, au bon moment')+'<table class="ca"><tr><td></td><th>Écran et bannière</th><th>Affiche</th><th>Publication</th><th>Story</th></tr>'+''.join(f'<tr><th><i style="background:{q["fond"]}"></i>{T(q["t"])}<span>{T(jour(q["d"],0,1))}</span></th><td>{av(q,42)}</td><td>{av(q,28)}</td><td>{av(q,14)}</td><td>{av(q,1)}</td></tr>' for q in A)+f'</table><p class="no_">{T("Six semaines avant pour le hall et la billetterie, quatre pour les vitrines, deux pour les réseaux, la veille en story. Ces repères sont les vôtres à ajuster.")}</p>',e=1),'Quand publier')
# 8. une page par date
SOM.append(('Soirée par soirée',len(PG)+1))
for q in A:
    W=196;K=(W-20)/124.5;p=lambda k,l,t,w:im(q[k],'a r',f'left:{10+l*K:.2f}mm;top:{11.8+t*K:.2f}mm;width:{w*K:.2f}mm')
    L=[('Titre',q['t']),('Genre',q['g']),('Précision',q['p']),('Jour',jour(q['d'])),('Heure',q['h']),('Tarifs' if ',' in q['ta'] else 'Tarif',q['ta'])]
    pg(fe(p('affiche',0,0,58.2)+p('ecran',61.7,0,62.8)+p('story',61.7,38.8,24.5)+p('post',89.7,38.8,34.8)+p('banniere',0,85.8,124.5),w=W,k='',f=q['fond'])
      +fe(f'<p class="jr"><small>{T(JO[jj(q["d"]).weekday()])}</small><b>{jj(q["d"]).day}</b><em>{MO[jj(q["d"]).month-1]}</em></p><h3 class="ar">{T("Relu et signé" if SG else "À relire")}</h3><ul class="li">'+''.join(f'<li><i>{"✓" if SG else ""}</i><small>{a}</small><b>{T(b)}</b></li>' for a,b in L)+'</ul>',x=G+W+G,w=297-3*G-W,e=1))
# 9. en situation
pg(fe('<img class="a" src="@situ" style="inset:0;width:100%;height:100%">'+f'<p class="lg">{T("Trois soirées dans le même hall : la couleur change, l’étiquette et le logo ne bougent pas.")}</p>',e=1),'En situation')
# 10. fichiers et gabarits
g=D['fichiers'];pg(fe(ti('Vos fichiers','lequel, pour quoi')+'<table class="fi">'+''.join(f'<tr><th>{T(a)}</th><td>{T(b)}</td><td>{T(c)}</td></tr>' for a,b,c in g['lignes'])+'</table>',w=186)
  +fe(im(g['gabarit'],'a r','left:9mm;top:11mm;width:78.5mm')+f'<div class="gb"><h3>{T(g["titre"])}</h3><p>{T(g["texte"])}</p></div>',x=186+2*G,w=297-3*G-186,k='no'),'Vos fichiers')
# 11. signature
s=D['signature'];case=lambda a,b,c='':f'<div class="cs {c}"><small>{T(a)}</small><b>{b}</b></div>'
if SG:
    su=D['suite'];pg(fe(ti('Bon à tirer','signé')+f'<div class="sg">{case("Nom",'<i data-z="nom">&#8203;</i>',"main")}{case("Date",'<i data-z="le">&#8203;</i>')}{case("Pour",T(s["pour"]))}{case("Comprend",T(s["quoi"]),"lg2")}</div>',w=164)
      +fe(ti(su['titre'],su['suite'],'font-size:27pt')+'<ol class="su">'+''.join(f'<li><b>{T(a)}</b><span>{T(b)}</span></li>' for a,b in su['etapes'])+f'</ol><p class="ct">{ESV}<span><b>Studio ES</b><br>contact@studioes.fr<br>06{NB}51{NB}22{NB}21{NB}07</span></p>',x=164+2*G,w=297-3*G-164,k='no'),'Bon à tirer')
else:
    pg(fe(ti('Bon à tirer','à signer')+f'<div class="sg">{case("Nom et fonction","","main")}{case("Date","")}{case("Pour",T(s["pour"]))}{case("Comprend",T(s["quoi"]),"lg2")}</div>',w=164)
      +fe(ti('C’est définitif','après votre signature','font-size:27pt')+f'<p class="df">{T("Dates, heures, noms et tarifs sont justes. Vous signez sur votre page, et vos fichiers s’ouvrent aussitôt.")}</p><p class="ur">{T(D["page"])}</p><p class="ct">{ESV}<span><b>Studio ES</b><br>contact@studioes.fr<br>06{NB}51{NB}22{NB}21{NB}07</span></p>',x=164+2*G,w=297-3*G-164,k='no'),'Bon à tirer')
PG[1]=f'<section>{deux()}</section>'
FF=f'''@font-face{{font-family:Br;font-weight:200 800;src:url(file://{F}/br.woff2)}}@font-face{{font-family:Br;font-weight:200 800;src:url(file://{F}/br-ext.woff2);unicode-range:U+0100-02FF}}@font-face{{font-family:It;font-weight:100 900;src:url(file://{F}/it.woff2)}}@font-face{{font-family:Ur;font-style:italic;font-weight:100 900;src:url(file://{F}/ur-i.woff2)}}{D.get('css','').replace('@R/','file://'+R+'/')}*{{box-sizing:border-box;margin:0;padding:0}}img{{display:block}}'''
CSS=FF+f'''p,h3,li span{{text-wrap:pretty}}@page{{size:297mm 210mm;margin:0}}html{{-webkit-print-color-adjust:exact}}body{{font:400 11pt/1.45 It;color:#141414}}
section{{position:relative;width:297.2mm;height:210mm;overflow:hidden;break-after:page;background:#141414}}section:last-child{{break-after:auto}}
.fe{{position:absolute;overflow:hidden;border-radius:{RA}mm}}.cl{{background:#ECE5D7 url(file://{M}/clair.jpg) 0 0/297mm}}.no{{background:#1D1D1D url(file://{M}/noir.jpg) 0 0/297mm;color:#F1EBDF}}
.nr{{border:.3mm solid rgba(241,235,223,.32)}}.a{{position:absolute}}.r{{border-radius:.9mm}}.en{{position:absolute;right:-1mm;bottom:-1mm}}.nu{{position:absolute;right:0;bottom:0;display:grid;place-items:center;color:#F1EBDF;font:700 11pt/1 Br}}
h1,h2{{position:absolute;left:12mm;top:11mm;font:800 36pt/.98 Br;letter-spacing:-.045em}}h2 em,h1 em{{display:block;font:italic 300 .6em/1.2 Ur;letter-spacing:-.02em;margin-top:1.2mm}}h3{{font:750 14pt/1.2 Br;letter-spacing:-.025em}}
h1{{top:auto;bottom:9mm;left:11mm;font-size:62pt}}h1 em{{font-size:29pt;margin-top:.5mm}}.lo{{position:absolute;left:0;right:0;top:5.5mm;display:grid;place-items:center}}.lo .es{{height:14mm}}.cd{{position:absolute;right:12mm;bottom:12mm;text-align:right;font-size:12.5pt}}
.tr{{position:absolute;left:12mm;right:12mm;top:52mm;display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}}.tr article{{height:78mm;border-radius:4mm;background:#1D1D1D url(file://{M}/noir.jpg) 0 0/297mm;color:#F1EBDF;padding:6mm;display:flex;flex-direction:column}}.tr article>b{{font:800 44pt/.9 Br;letter-spacing:-.05em;margin-bottom:auto}}.tr h3{{font-size:17pt;margin-bottom:1.5mm}}.tr p{{font-size:10.5pt;line-height:1.42}}
.dl{{position:absolute;left:12mm;bottom:12mm;width:104mm}}.dd{{position:absolute;right:12mm;bottom:12mm;text-align:right;font:italic 300 23pt/1.1 Ur;letter-spacing:-.02em}}.dd small{{display:block;font:400 11pt/1.5 It;letter-spacing:0}}
.so{{position:absolute;left:12mm;right:12mm;bottom:12mm;list-style:none}}.so li{{display:flex;justify-content:space-between;padding:3.1mm 0;border-top:.25mm solid rgba(241,235,223,.28);font-size:12pt}}.so b{{font:700 12pt/1.45 Br}}
.fl{{position:absolute;left:12mm;right:12mm;top:0;display:flex;justify-content:space-between}}.et{{position:relative;overflow:hidden;border-radius:0 0 1mm 1mm}}.et img{{position:absolute}}.tx{{position:absolute;left:12mm;right:24mm;top:138mm;display:grid;grid-template-columns:repeat(3,1fr);gap:9mm;font-size:12pt;line-height:1.5}}
.rp,.rg li>b{{flex:none;display:grid;place-items:center;width:10mm;height:10mm;border-radius:50%;background:#141414;color:#F1EBDF;font:750 13pt/1 Br;font-style:normal}}.rp{{position:absolute;margin:-5mm;box-shadow:none;border:.6mm solid #ECE5D7}}.rg{{position:absolute;left:12mm;right:12mm;bottom:13mm;list-style:none}}.rg li{{display:flex;gap:6mm;padding-top:9mm}}.rg li>b{{background:#F1EBDF;color:#141414}}.rg p{{margin-top:1mm}}.rg h3{{font-size:16pt}}
.cn{{position:absolute;left:5mm;top:5.5mm;font:700 11pt/1 Br}}.cq{{position:absolute;left:5mm;right:3mm;bottom:5mm;font-size:10.5pt;line-height:1.35}}.sp{{position:absolute;left:11mm;top:11mm;font-size:46pt;line-height:1;letter-spacing:-.04em;white-space:nowrap}}.al{{position:absolute;left:11mm;top:35mm;font-size:16.5pt;line-height:1.4;font-weight:600}}.us{{position:absolute;left:11mm;bottom:10mm;width:96mm}}
.ag{{position:absolute;left:12mm;right:12mm;top:39mm;display:grid;justify-content:space-between;row-gap:4.4mm;list-style:none}}.ag img{{width:37.5mm;border-radius:.8mm;margin-bottom:1.8mm}}.ag b,.ag span,.ag small{{display:block}}.ag b{{font:750 12.5pt/1.2 Br;letter-spacing:-.025em}}.ag span{{font-size:10.5pt;line-height:1.3}}.ag small{{font-size:9.5pt;line-height:1.35}}
table{{position:absolute;left:12mm;border-collapse:collapse}}th,td{{text-align:left;vertical-align:top;font-weight:400}}.ca{{top:43mm;width:266.6mm}}.ca td,.ca th{{padding:2.55mm 3mm 2.55mm 0;border-top:.25mm solid rgba(20,20,20,.3);font-size:11.5pt;width:42mm}}.ca tr:first-child>*{{border:0;font:700 11.5pt/1.3 Br}}.ca tr:not(:first-child) th{{width:98mm;font:750 13pt/1.25 Br;letter-spacing:-.02em}}.ca th span{{float:right;margin-right:10mm;font:400 11.5pt/1.4 It;letter-spacing:0}}.ca th i{{outline:.2mm solid rgba(20,20,20,.35);display:inline-block;width:3.6mm;height:3.6mm;border-radius:1mm;margin-right:3mm;vertical-align:-.3mm}}.ca td i{{font:italic 400 12pt/1.2 Ur}}.no_{{position:absolute;left:12mm;bottom:10mm;width:150mm}}
.jr{{position:absolute;left:10mm;top:9mm}}.jr small{{display:block;font:italic 300 20pt/1 Ur;letter-spacing:-.02em}}.jr b{{display:block;font:800 92pt/.86 Br;letter-spacing:-.06em;margin-left:-1mm;padding-top:2mm}}.jr em{{display:block;font:800 25pt/1.1 Br;letter-spacing:-.04em;margin-top:2mm}}.ar{{position:absolute;left:10mm;top:87mm;font-size:16pt}}.li{{position:absolute;left:10mm;right:10mm;top:96mm;list-style:none}}.li li{{display:grid;grid-template-columns:8mm 21mm 1fr;align-items:center;min-height:14.4mm;border-top:.25mm solid rgba(20,20,20,.3)}}.li i{{display:grid;place-items:center;width:4.6mm;height:4.6mm;border:.35mm solid #141414;border-radius:1mm;font:700 9pt/1 It}}.li small{{font-size:10pt}}.li b{{font:650 11.5pt/1.2 It}}
.lg{{position:absolute;left:12mm;bottom:10mm;width:170mm;font-size:12pt}}.fi{{top:49mm;width:162mm}}.fi th,.fi td{{padding:5mm 4mm 5mm 0;border-top:.25mm solid rgba(20,20,20,.3);line-height:1.35}}.fi th{{font:750 14pt/1.25 Br;letter-spacing:-.025em;width:46mm}}.fi td:nth-child(2){{width:46mm}}.gb{{position:absolute;left:9mm;right:9mm;bottom:12mm}}.gb p{{margin-top:1mm}}
.sg{{position:absolute;left:12mm;right:12mm;bottom:12mm;display:grid;grid-template-columns:1fr 1fr;gap:4mm}}.cs{{height:26mm;border-radius:3.4mm;border:.35mm solid #141414;padding:4mm 5mm;display:flex;flex-direction:column;justify-content:space-between}}.cs small{{font-size:10pt;line-height:1.2}}.cs b{{font:650 13pt/1.25 It}}.main{{grid-column:1/-1;height:56mm}}.main b{{font:italic 300 44pt/1 Ur;letter-spacing:-.03em}}.lg2{{grid-column:1/-1}}
.su{{position:absolute;left:12mm;right:12mm;top:56mm;list-style:none}}.su li{{display:grid;grid-template-columns:24mm 1fr;padding:4.4mm 0;border-top:.25mm solid rgba(241,235,223,.3)}}.su b{{font:750 14pt/1.25 Br}}.df{{position:absolute;left:12mm;right:16mm;top:56mm;font-size:14pt;line-height:1.45}}.ur{{position:absolute;left:12mm;top:100mm;font:750 15pt/1.2 Br;letter-spacing:-.025em}}.ct{{position:absolute;left:12mm;bottom:12mm;display:flex;gap:5mm;align-items:flex-end;line-height:1.45}}.es{{height:18mm;display:block}}'''
CC=FF+f'''html,body{{background:transparent}}.b{{position:relative;overflow:hidden;background:#ECE5D7 url(file://{M}/clair.jpg) 0 0/297mm}}.b>*{{position:absolute}}.b i{{font-style:normal}}
.fil{{left:-13mm;top:56mm;white-space:nowrap;font-size:176pt;line-height:1;color:#141414}}.fil b{{font:800 1em/1 Br;letter-spacing:-.06em}}.fil em{{font:italic 200 1em/1 Ur;letter-spacing:-.05em}}
.tir,.tel,.car,.cad{{filter:drop-shadow(.3mm .5mm .4mm rgba(40,30,15,.34)) drop-shadow(1.1mm 2.2mm 2.6mm rgba(40,30,15,.26))}}.tir{{background:#F3EEE3;border-radius:.5mm}}.tir img,.tel img,.cad img{{width:100%}}.tel{{background:#111;padding:1.1mm;border-radius:4.4mm}}.tel img{{border-radius:3.4mm}}
.car{{width:49mm;height:30mm;border-radius:2mm;background:#1B1B1B url(file://{M}/noir.jpg) 0 0/297mm;color:#F1EBDF}}.car>*{{position:absolute;left:4mm}}.car b{{bottom:8.6mm;font:800 17pt/1 Br;letter-spacing:-.045em}}.car span{{bottom:3.6mm;font:400 8pt/1.2 It}}.car u{{left:auto;right:0;top:0;width:10mm;height:14mm;background:#ECE5D7;border-radius:0 2mm 0 2.4mm;display:grid;place-items:center;color:#141414}}.es{{height:9.6mm;display:block}}
.mur{{inset:0}}.cad{{width:78mm;background:#151515;padding:1.4mm;border-radius:.4mm;filter:drop-shadow(.5mm .7mm .5mm rgba(40,30,15,.4)) drop-shadow(3mm 5mm 5mm rgba(40,30,15,.3))}}.lu{{inset:0;background:url(file://{M}/fenetre.png) 0 0/100% 100%;mix-blend-mode:multiply}}'''
from playwright.sync_api import sync_playwright
def chrome(p):
    for o in ({'channel':'chrome'},{},{'executable_path':'/usr/bin/chromium'}):
        try: return p.chromium.launch(**o)
        except Exception as e: err=e
    raise err
with sync_playwright() as p,tempfile.TemporaryDirectory() as tmp:
    b=chrome(p);x=b.new_page(viewport={'width':1200,'height':900},device_scale_factor=2)
    for k,(w,h,c) in CUIT.items():
        Path(tmp,k+'.html').write_text(f'<!doctype html><meta charset=utf-8><style>{CC}</style><div class="b" style="width:{w}mm;height:{h}mm">{c}</div>');x.goto(Path(tmp,k+'.html').as_uri());x.evaluate('document.fonts.ready');x.wait_for_timeout(300);x.locator('.b').screenshot(path=f'{tmp}/{k}.jpg',type='jpeg',quality=86)
    H=f'<!doctype html><html lang="fr"><meta charset="utf-8"><title>{T(lieu)} : {T(nn+" dates, "+D["periode"])}</title><style>{CSS}</style>'+''.join(PG)
    for k in CUIT: H=H.replace('@'+k,Path(tmp,k+'.jpg').as_uri())
    Path(tmp,'d.html').write_text(H);x.goto(Path(tmp,'d.html').as_uri());x.evaluate('document.fonts.ready');x.wait_for_timeout(400)
    deb=x.evaluate('''[...document.querySelectorAll("section")].flatMap((s,i)=>[...s.querySelectorAll(".fe")].flatMap(f=>{const R=f.getBoundingClientRect();return [...f.querySelectorAll("h1,h2,h3,p,li,td,th,b,img.r")].filter(e=>{const r=e.getBoundingClientRect();return r.bottom>R.bottom-4||r.right>R.right-4}).filter(e=>!e.matches(".nu")).map(e=>(i+1)+" "+e.tagName+"."+e.className+" "+e.textContent.slice(0,40))}))''')
    if deb: print('Trop près du bord :',deb)
    x.pdf(path=SO,width='297mm',height='210mm',print_background=True,prefer_css_page_size=True,tagged=True)
    Z=x.evaluate("""[...document.querySelectorAll("section")].flatMap((s,i)=>{const S=s.getBoundingClientRect(),k=25.4/96;return [...s.querySelectorAll("[data-z]")].map(e=>{const r=e.getBoundingClientRect();return {z:e.dataset.z,page:i,x:+((r.left-S.left)*k).toFixed(2),y:+((r.bottom-S.top)*k).toFixed(2),droite:+((r.right-S.left)*k).toFixed(2)}})})""");b.close()
if SG:
    from pypdf import PdfWriter
    w=PdfWriter(clone_from=SO); w.add_metadata({'/Keywords':json.dumps(Z)}); w.write(SO)
print(len(PG),'pages,',round(os.path.getsize(SO)/1e6,1),'Mo')
