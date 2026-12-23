/* La page projet : un seul lien pour le client, du devis au dernier fichier. Studio ES et Fill.
   Le même rendu sert à la page en ligne (avec « api ») et aux vignettes de Hors-champ (sans « api », rien n'est cliquable). */
(function(G){
  "use strict";
  var CAL = "https://cal.com/studioes/30min", CGV = {studio:"https://studioes.fr/conditions/", fill:"https://fill.studioes.fr/conditions/"};
  /* les jalons montrés au client, et ce qui les termine */
  var JALONS = {
    saison:[["Commande","accord"],["Cadrage","cadrage"],["Direction","direction_ok"],["Brochure","brochure_ok"],["Bon à tirer","bat_ok"],["Déclinaisons","livraison"]],
    photo:[["Date réservée","accord"],["Déroulé","cadrage"],["Reportage","reportage"],["Photos","livraison"]],
    site:[["Commande","accord"],["Contenus","cadrage"],["Première version","version_ok"],["En ligne","livraison"]],
    pret:[["Commande","acompte"],["Ajustements","cadrage"],["Version corrigée","version_ok"],["En ligne","livraison"]],
    outil:[["Commande","accord"],["Contexte","cadrage"],["Écran d'essai","essai_ok"],["Version complète","version_ok"],["En service","livraison"]],
    audit:[["Commande","accord"],["Questions","cadrage"],["Sur place","visite"],["Fiches","livraison"],["Restitution","restitution"]],
    fill:[["Accord","accord"],["Vos accès","cadrage"],["Première demande","livraison"]],
    relais:[["Accord","accord"],["Vos accès","cadrage"],["Relais en cours","version_ok"],["Passation","livraison"]],
    unite:[["Accord","accord"],["Éléments","cadrage"],["À relire","version_ok"],["Fichiers","livraison"]],
    message:[["Accord","accord"],["Cadrage","cadrage"],["Version","version_ok"],["Livraison","livraison"]]
  };
  /* le cadrage : cinq questions au plus, tout est facultatif sauf ce qui bloque */
  var QUESTIONS = {
    saison:[["Qui valide, et qui répond au quotidien ?","Nom et téléphone",1],["Votre programmation","Votre tableau tel quel : un lien, ou le fichier plus bas"],["Logos, textes et photos","Un lien, ou vos fichiers plus bas",1],["Votre imprimeur, et la date où il attend le fichier","Nous prenons le relais avec lui",1],["Date de lancement de la saison","",1]],
    photo:[["Date, lieu et horaires de présence","Balances, première partie, fin",1],["Votre contact sur place","Nom et téléphone",1],["Accès et accréditation","Entrée des artistes, stationnement, badge",1],["Ce qu'il ne faut pas manquer",""],["Contraintes des artistes","Trois premiers titres, pas de flash…"]],
    site:[["Ce que le site doit faire en premier","Informer, réserver, vendre, recruter",1],["Vos textes et vos photos","Ce que vous avez : un lien, ou vos fichiers plus bas. Rien ? Nous écrivons pour vous"],["Votre nom de domaine","Existant ou souhaité",1],["Horaires et coordonnées exacts",""],["Un site que vous aimez","",1]],
    pret:[["Ce qui doit changer sur votre site","Textes, couleurs, rubriques"],["Vos photos","Un lien, ou vos fichiers plus bas",1],["Votre nom de domaine","Existant ou souhaité",1],["Horaires et coordonnées exacts",""]],
    outil:[["Qui utilisera l'outil ?","Combien de personnes, avec quels rôles",1],["Ce qu'il remplace","Un tableur, un cahier, des mails : joignez un lien si possible"],["Ce qui doit marcher dès le premier jour",""],["Vos contraintes sur les données","Hébergement, délégué à la protection des données",1]],
    audit:[["Les services concernés, et leur référent","Nom et téléphone"],["Vos logiciels métier","Finances, ressources humaines, état civil, courrier"],["Votre prestataire informatique","Il est informé dès le départ",1],["Vos contraintes sur les données","Hébergement, délégué à la protection des données",1],["Vos dates possibles","Une demi-journée par service",1]],
    fill:[["Qui valide les publications ?","Nom, fonction, téléphone",1],["Vos canaux","Site, réseaux, lettre d'information"],["Logo et charte","Un lien, ou vos fichiers plus bas",1],["Vos trois prochains rendez-vous","Événements, dates à annoncer"]],
    relais:[["Qui valide pendant l'absence ?","Nom, fonction, téléphone",1],["Vos canaux et vos outils","Site, réseaux, lettre d'information"],["Ce qui est en cours","Dossiers, commandes, engagements pris"],["Ce qui arrive","Événements et dates à annoncer"]],
    unite:[["Votre message, tel qu'il est","Quelques lignes suffisent"],["Logo et photos","Un lien, ou vos fichiers plus bas",1],["La date à respecter","",1]],
    message:[["Ce que vous attendez de ce projet",""],["Vos éléments","Un lien, ou vos fichiers plus bas",1],["Votre date","",1]]
  };
  function eur(n){ n = Math.round((Number(n) || 0) * 100) / 100; var s = (n % 1 ? n.toFixed(2) : String(n)).replace(".", ","); return s.replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f") + "\u00a0€"; }
  function jour(d, an){ if(!d) return ""; var o = {day:"numeric", month:"long", timeZone:"Europe/Paris"}; if(an) o.year = "numeric"; return new Date(String(d).slice(0, 10) + "T12:00:00Z").toLocaleDateString("fr-FR", o).replace(/^1 /, "1er ").replace(/^(\S+) /, "$1\u00a0"); }
  function typo(t){ return String(t).replace(/ ([:;?!»€%])/g, "\u00a0$1").replace(/« /g, "«\u00a0").replace(/(\d) (h|€|heures|jours|minutes|événements?|pages?|services?|soirées?|mensualités)(?![a-zà-ÿ])/g, "$1\u00a0$2"); }
  function h(t, a){ var e = document.createElement(t), i = 1; if(a && typeof a === "object" && !a.nodeType && !Array.isArray(a)){ i = 2; Object.keys(a).forEach(function(k){ var v = a[k]; if(v == null || v === false) return; if(k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v); else if(k === "c") e.className = v; else e.setAttribute(k, v === true ? "" : v); }); }
    for(; i < arguments.length; i++) (function m(x){ if(x == null || x === false) return; if(Array.isArray(x)) x.forEach(m); else e.appendChild(x.nodeType ? x : document.createTextNode(typo(x))); })(arguments[i]); return e; }
  function svg(b, d, c){ var x = document.createElementNS("http://www.w3.org/2000/svg", "svg"); x.setAttribute("viewBox", b); x.setAttribute("aria-hidden", "true"); if(c) x.setAttribute("class", c); x.innerHTML = d; return x; }
  function fl(){ return svg("0 0 24 24", '<path d="M5 12h14M13 6l6 6-6 6"/>', "pj-i"); }
  function ok(){ return svg("0 0 24 24", '<path d="M4 12.5l5 5L20 6.5"/>', "pj-i"); }
  function logo(m){ return m === "fill" ? svg("18 60 1360 645", '<g fill="#1A1A1A"><path d="M100 700V262C100 158 168 90 274 90H300V214H282C246 214 224 236 224 274V700Z"/><rect x="18" y="330" width="282" height="104" rx="8"/><rect x="360" y="330" width="124" height="370" rx="8"/><circle cx="422" cy="178" r="72"/></g><g fill="none" stroke-width="96" stroke-linecap="round" stroke-linejoin="round"><path stroke="#F8F5F2" d="M560 655C590 540 672 260 732 144C762 74 854 59 860 120C866 234 800 400 660 570C630 620 640 668 710 664C750 662 763 640 788 600"/><path stroke="#FF8A6B" d="M788 600C818 540 900 260 960 144C990 74 1082 59 1088 120C1094 234 1028 400 888 570C858 620 868 668 938 664C1038 660 1088 615 1188 612C1258 610 1288 600 1318 575"/></g>', "pj-lf")
    : svg("101 57 98 186", '<path fill="currentColor" fill-rule="evenodd" d="M103.01,59.34h93.97v181.31h-93.97V59.34ZM195.66,60.67h-91.32v178.78h91.32V60.67Z"/><polygon fill="currentColor" points="179.42 76.92 179.42 158.43 136.95 158.43 136.95 174.56 179.42 174.56 179.42 223.32 120.58 223.32 120.58 207.07 163.05 207.07 163.05 190.93 120.58 190.93 120.58 142.05 163.05 142.05 163.05 125.92 120.7 125.92 120.58 109.55 163.05 109.55 163.05 93.3 120.58 93.3 120.58 76.92 179.42 76.92"/>', "pj-le"); }

  function rendre(racine, D, api){
    var F = D.marque === "fill", E = {}, pub = D.type_client === "public", part = D.type_client === "particulier", dv = D.devis || {}, s = D.suivi || {};
    (D.etapes || []).forEach(function(k){ E[k] = 1; }); if(E.acompte) E.accord = 1;
    var ferme = E.acompte || (E.accord && s.accord && s.accord.mode !== "carte"), der = (s.versions || [])[(s.versions || []).length - 1], relire = der && !der.reponse;
    var J = (JALONS[D.proc] || JALONS.message).map(function(x){ return {t:x[0], f:x[1] === "accord" ? !!ferme : !!E[x[1]]}; }), cur = J.findIndex(function(x){ return !x.f; }); if(cur < 0) cur = J.length;
    racine.textContent = ""; racine.className = "pj" + (F ? " pj-f" : ""); racine._d = D;
    function feuille(c){ var x = h("section", {c:"pj-s" + (c ? " " + c : "")}); racine.appendChild(x); return x; }
    function titre(x, a, b, n){ x.appendChild(h(n || "h2", null, a, b ? h("em", null, b) : null)); }
    function haut(x, droite){ x.appendChild(h("div", {c:"pj-h"}, logo(D.marque), h("span", null, droite || ""))); }
    function erreur(form, r){ var z = [].filter.call(form.querySelectorAll(".pj-er"), function(q){ return q.parentNode === form; })[0]; z.textContent = typo(r.erreur || "L'envoi n'a pas abouti. Réessayez."); z.hidden = false; var c = r.champ && form.elements[r.champ]; if(c && c.focus) c.focus(); else z.scrollIntoView({block:"center"}); }
    function envoyer(form, bouton, corps, suite){ if(!api) return; bouton.disabled = true; bouton.classList.add("att"); [].forEach.call(form.querySelectorAll(".pj-er"), function(q){ q.hidden = true; });
      api(corps).then(function(r){ if(r.erreur){ erreur(form, r); bouton.disabled = false; bouton.classList.remove("att"); return; } suite(r); }, function(){ erreur(form, {}); bouton.disabled = false; bouton.classList.remove("att"); }); }
    function champ(nom, lab, aide, val, o){ o = o || {}; var i = h(o.long ? "textarea" : "input", {name:nom, id:"pj-" + nom, type:o.long ? null : o.type || "text", rows:o.long ? 3 : null, autocomplete:o.auto || "off", inputmode:o.mode || null, placeholder:aide || null}); if(val) i.value = val; return h("label", {c:"pj-c", for:"pj-" + nom}, h("b", null, lab), i); }
    function choix(nom, L, on, change){ var g = h("div", {c:"pj-o", role:"radiogroup"}); L.forEach(function(x, n){ var i = h("input", {type:"radio", name:nom, value:x[0], checked:x[0] === on || null}); i.checked = x[0] === on; i.addEventListener("change", function(){ if(change) change(x[0]); }); g.appendChild(h("label", null, i, h("span", null, h("b", null, x[1]), x[2] ? h("small", null, x[2]) : null))); }); return g; }

    if(!ferme) vueDevis(); else vueProjet();
    question(); pied();

    function lignes(x){ var ul = h("ul", {c:"pj-l"}); (dv.lignes || []).forEach(function(l){ ul.appendChild(h("li", null, h("span", null, l.l), h("b", null, eur(l.p * (l.q || 1)), l.mois ? h("small", null, " par mois") : null), l.d ? h("small", {c:"pj-de"}, l.d) : null)); }); x.appendChild(ul); }

    function vueDevis(){
      var x = feuille("pj-1"); haut(x, dv.num ? "N° " + dv.num : ""); titre(x, F ? "Votre proposition" : "Votre devis", "pour " + D.objet, "h1");
      x.appendChild(h("p", {c:"pj-g"}, eur(dv.total || dv.mensuel), !dv.total && dv.mensuel ? h("small", null, "par mois") : null)); lignes(x);
      x.appendChild(h("p", {c:"pj-m"}, "Préparé" + (dv.date ? " le " + jour(dv.date, 1) : "") + " pour " + (D.structure || D.contact || "vous") + ". " + (dv.jusquau ? "Valable jusqu'au " + jour(dv.jusquau) + ". " : "Valable 30 jours. ") + "TVA non applicable, art. 293 B du CGI. Ewen Soupault, entrepreneur individuel, SIRET 834 922 486 00016."));
      if(api) x.appendChild(h("button", {c:"pj-t", type:"button", onclick:function(){ window.print(); }}, "Enregistrer en PDF"));

      var y = feuille("pj-n"); titre(y, "Votre accord", pub ? "signature ou bon de commande" : "une page, rien à imprimer");
      var f = h("form", {novalidate:true}), mode = pub ? "signature" : "carte", fois = 0, note = h("p", {c:"pj-m"}), fin = h("p", {c:"pj-m"}), ac = D.acompte, zone = h("div"), bt = h("button", {c:"pj-b", type:"submit"}, h("span"), fl());
      if(F && !pub && D.proc === "fill"){ y.appendChild(h("p", null, "Votre espace s'ouvre en une page : SIRET, formule, puis le premier mois. Les unités arrivent dès le règlement.")); y.appendChild(h("a", {c:"pj-b", href:"https://fill.studioes.fr/espace/#ouverture"}, h("span", null, "Ouvrir mon espace"), fl())); }
      else {
        if(pub) f.appendChild(choix("mode", [["signature","Signer en ligne","Votre nom vaut signature"],["bon","Déposer un bon de commande","PDF ou image"]], mode, function(v){ mode = v; dessiner(); }));
        f.appendChild(champ("nom", "Votre nom", "", D.contact !== D.structure ? D.contact : "", {auto:"name"}));
        if(pub || F || D.proc === "saison" || D.proc === "audit") f.appendChild(champ("fonction", "Votre fonction", pub ? "Le maire, par délégation…" : "Direction, programmation…", D.fonction, {auto:"organization-title"}));
        if(pub){ f.appendChild(champ("siret", "SIRET", "14 chiffres", D.siret, {mode:"numeric"})); f.appendChild(h("div", {c:"pj-2"}, champ("code_service", "Code service", "S'il y en a un"), champ("engagement", "N° d'engagement", "S'il est connu"))); }
        else f.appendChild(champ("adresse", "Adresse de facturation", "", D.adresse, {auto:"street-address"}));
        f.appendChild(zone);
        if(!pub){ var L = [["carte", "Par carte", F ? eur(ac) : "Acompte de 30 % : " + eur(ac)]];
          if((D.proc === "site" || D.proc === "outil") && !part && dv.total >= 300) [6, 12].forEach(function(n){ var m = Math.floor(dv.total * 100 / n) / 100; L.push(["f" + n, "En " + n + " fois sans frais", eur(m) + " par mois" + (dv.mensuel ? ", plus " + eur(dv.mensuel) + " de suivi" : "")]); });
          L.push(["virement", "Par virement", F ? "La facture porte le RIB" : "La facture d'acompte porte le RIB"]);
          f.appendChild(h("p", {c:"pj-q"}, "Votre règlement")); f.appendChild(choix("reg", L, "carte", function(v){ fois = v === "f6" ? 6 : v === "f12" ? 12 : 0; mode = v === "virement" ? "virement" : "carte"; dessiner(); }));
          if(dv.mensuel && !F) f.appendChild(note); }
        f.appendChild(h("label", {c:"pj-v"}, h("input", {type:"checkbox", name:"cgv"}), h("span", null, "J'accepte les ", h("a", {href:CGV[D.marque] || CGV.studio, target:"_blank", rel:"noopener"}, "conditions générales"), pub ? " et je suis habilité à engager la dépense." : ".")));
        if(part) f.appendChild(h("label", {c:"pj-v"}, h("input", {type:"checkbox", name:"anticipe"}), h("span", null, "Je demande que la prestation commence avant la fin du délai de rétractation de 14 jours, et reconnais que je ne pourrai plus me rétracter une fois la prestation pleinement exécutée.")));
        f.appendChild(h("p", {c:"pj-er", role:"alert", hidden:true})); f.appendChild(bt);
        f.appendChild(fin);
        f.addEventListener("submit", function(ev){ ev.preventDefault(); if(!api) return; var v = {}; ["nom","fonction","adresse","siret","code_service","engagement"].forEach(function(k){ if(f.elements[k]) v[k] = f.elements[k].value; });
          v.action = "accepter"; v.mode = mode; v.fois = fois; v.cgv = f.elements.cgv.checked; if(part) v.anticipe = f.elements.anticipe.checked;
          var go = function(){ envoyer(f, bt, v, function(r){ if(r.url) location.href = r.url; else { rendre(racine, r, api); scrollTo(0, 0); } }); }, fi = f.elements.fichier && f.elements.fichier.files[0];
          if(!fi) return go(); if(fi.size > 6e6) return erreur(f, {erreur:"Le fichier dépasse 6 Mo."});
          var rd = new FileReader(); rd.onload = function(){ v.fichier = {nom:fi.name, contenu:String(rd.result).split(",")[1]}; go(); }; rd.readAsDataURL(fi); });
        dessiner(); y.appendChild(f);
      }
      function dessiner(){ zone.textContent = ""; fin.textContent = typo(pub ? F && !dv.total ? "Aucun acompte. Facture à la fin de chaque mois, sur Chorus Pro." : "Aucun acompte. Facture après livraison, sur Chorus Pro." : F ? "La facture vous parvient sous 24 heures." : fois ? "Soit " + fois + " mensualités, puis le suivi seul. Aucun autre règlement à la livraison." : "Le solde, " + eur(dv.total - ac) + ", se règle à la livraison, par virement sous 15 jours."); note.textContent = typo(fois ? "Chaque mensualité comprend le suivi, " + eur(dv.mensuel) + ". Il continue seul après la dernière, avec un mois de préavis pour l'arrêter." : "Le suivi, " + eur(dv.mensuel) + " par mois, commence à la mise en ligne" + (mode === "virement" ? " : vous l'activez à ce moment-là, par carte." : ", sur cette même carte.") + " Un mois de préavis pour l'arrêter."); if(mode === "bon") zone.appendChild(h("label", {c:"pj-c"}, h("b", null, "Votre bon de commande"), h("input", {type:"file", name:"fichier", accept:".pdf,image/*"})));
        var m = fois ? Math.floor(dv.total * 100 / fois) / 100 + Number(dv.mensuel || 0) : ac; bt.firstChild.textContent = typo(pub ? "Confirmer la commande" : mode === "virement" ? "Accepter, je règle par virement" : "Accepter et régler " + eur(m)); }
      var z = feuille("pj-2e"); titre(z, "Ensuite", "ce qui se passe après votre accord");
      z.appendChild(h("ol", {c:"pj-j"}, J.slice(1).map(function(j, n){ return h("li", null, h("b", null, String(n + 1)), h("span", null, j.t)); })));
    }

    function vueProjet(){
      var x = feuille("pj-1"), fin = cur >= J.length; haut(x, D.structure || ""); titre(x, fin ? "Projet terminé" : "Votre projet", D.objet, "h1");
      x.appendChild(h("div", {c:"pj-a", role:"img", "aria-label":fin ? "Terminé" : "Étape " + (cur + 1) + " sur " + J.length + " : " + J[cur].t}, J.map(function(j, n){ return h("i", {c:j.f ? "f" : n === cur ? "c" : null}); })));
      x.appendChild(h("p", {c:"pj-e"}, h("b", null, fin ? "Tout est livré" : J[cur].t), h("span", null, fin ? "" : (cur + 1) + " sur " + J.length)));
      if(!E.livraison && s.accord && !pub) x.appendChild(h("p", {c:"pj-m"}, s.paye || E.acompte ? E.cadrage ? "" : (s.accord.fois ? "Première mensualité réglée" : F ? "Règlement reçu" : "Acompte de " + eur(s.paye || D.acompte) + " reçu") + ". La facture arrive par mail sous 24 heures." : s.accord.mode === "virement" ? "Votre accord est enregistré. La facture de " + eur(D.acompte) + " arrive par mail sous 24 heures, avec le RIB." + (E.cadrage ? "" : " En attendant, vous pouvez répondre aux questions.") : ""));
      else if(!E.cadrage && pub) x.appendChild(h("p", {c:"pj-m"}, "Votre commande est enregistrée. " + (F && !dv.total ? "La facture arrive à la fin de chaque mois, sur Chorus Pro." : "Rien à régler avant la livraison.")));
      var y = feuille("pj-n");
      if((s.soir || []).length && !(E.livraison || s.livraison)){ var zs = feuille("pj-2e"); zs.id = "soir"; titre(zs, "Trois photos", "prêtes à publier"); racine.insertBefore(zs, y);
        s.soir.forEach(function(u, n){ zs.appendChild(h("a", {c:"pj-im", href:u + "&t=1", "aria-label":"Télécharger la photo " + (n + 1)}, h("img", {src:u, alt:"Photo " + (n + 1) + " de la soirée"}))); }); zs.appendChild(h("p", {c:"pj-m"}, "Touchez une photo pour la télécharger. Crédit : Studio ES. La sélection complète arrive sous trois jours.")); }
      if(relire) relecture(y); else if(!E.cadrage) cadrage(y);
      else if(E.livraison || s.livraison){ titre(y, "À vous", "tout est là"); if(s.livraison && s.livraison.lien) y.appendChild(h("a", {c:"pj-b", href:s.livraison.lien, target:"_blank", rel:"noopener"}, h("span", null, D.proc === "site" || D.proc === "pret" ? "Voir mon site" : D.proc === "photo" ? "Télécharger les photos" : D.proc === "outil" ? "Ouvrir mon outil" : "Ouvrir mes fichiers"), fl())); else y.appendChild(h("p", null, "Vos fichiers vous ont été envoyés par mail.")); }
      else { titre(y, "Rien à faire", "nous avançons"); y.appendChild(h("p", null, der && der.reponse === "corriger" ? "Vos corrections sont notées. La nouvelle version arrive ici, avec un mail." : der && der.reponse === "ok" ? "Votre accord est noté. La suite arrive ici, avec un mail." : "Vos réponses sont reçues. La prochaine étape apparaît ici, et un mail vous prévient.")); }
      if((E.livraison || s.livraison) && s.mensuel) suivi(s.mensuel);
      if((s.calendrier || []).length){ var c = feuille("pj-2e"); titre(c, "Le calendrier", "les dates à retenir"); c.appendChild(h("ul", {c:"pj-l"}, s.calendrier.map(function(q){ return h("li", null, h("span", null, q.t), h("b", null, q.d ? jour(q.d) : q.q || "")); }))); }
      var docs = (s.documents || []).slice(), vs = (s.versions || []).filter(function(v){ return v !== der || !relire; });
      if(docs.length || vs.length || E.cadrage){ var g = feuille(); titre(g, "Vos pièces", "gardées au même endroit"); var ul = h("ul", {c:"pj-l"});
        ul.appendChild(h("li", null, h("span", null, "Devis n° " + (dv.num || "")), h("b", null, eur(dv.total || dv.mensuel))));
        vs.forEach(function(v){ ul.appendChild(h("li", null, v.lien ? h("a", {href:v.lien, target:"_blank", rel:"noopener"}, v.t) : h("span", null, v.t), h("b", null, v.reponse === "ok" ? "D'accord" : v.reponse ? "Corrigée" : ""))); });
        docs.forEach(function(v){ ul.appendChild(h("li", null, h("a", {href:v.lien, target:"_blank", rel:"noopener"}, v.t), h("b", null, v.d ? jour(v.d) : ""))); });
        g.appendChild(ul); if(E.cadrage && !E.livraison && s.cadrage){ var dt = h("details", {c:"pj-d"}, h("summary", null, "Vos réponses de cadrage")); Object.keys(s.cadrage).forEach(function(k){ dt.appendChild(h("p", null, h("b", null, k), h("br"), s.cadrage[k])); }); g.appendChild(dt); } if(E.cadrage && !E.livraison) g.appendChild(depot()); }
    }

    function suivi(m){
      if(m.mode === "facture") return; var z = feuille("pj-2e"), prix = eur(dv.mensuel) + " par mois"; z.id = "suivi"; titre(z, "Le suivi", m.actif ? "actif, " + prix : prix);
      z.appendChild(h("p", null, "Hébergement, sauvegardes et sécurité. " + (m.actif || m.mode === "carte" ? "Réglé automatiquement par carte, chaque mois." : "Un règlement par carte chaque mois, un mois de préavis pour l'arrêter.")));
      if(m.actif || m.mode === "carte") return z.appendChild(h("a", {c:"pj-t", href:"https://studioes.fr/resilier/", target:"_blank", rel:"noopener"}, "Arrêter le suivi"));
      var f = h("form", {novalidate:true}), bt = h("button", {c:"pj-b", type:"submit"}, h("span", null, "Activer le suivi"), fl()); f.appendChild(h("p", {c:"pj-er", role:"alert", hidden:true})); f.appendChild(bt);
      f.addEventListener("submit", function(e){ e.preventDefault(); envoyer(f, bt, {action:"suivi"}, function(r){ if(r.url) location.href = r.url; else { rendre(racine, r, api); } }); }); z.appendChild(f);
    }
    /* déposer des fichiers : les photos sont allégées sur l'appareil avant l'envoi */
    function depot(){
      var z = h("div", {c:"pj-fi"}), ul = h("ul"), er = h("p", {c:"pj-er", role:"alert", hidden:true}), i = h("input", {type:"file", multiple:true, accept:"image/*,.pdf,.svg,.ai,.eps,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.csv,.txt,.zip", "aria-label":"Ajouter des fichiers"}), mot = h("b", null, "Ajouter des photos ou des fichiers"), file = [], occupe = false;
      function liste(){ ul.textContent = ""; (D.fichiers || []).forEach(function(x){ ul.appendChild(h("li", null, h("span", null, x.nom), E.cadrage ? null : h("button", {type:"button", "aria-label":"Retirer " + x.nom, onclick:function(){ if(api) api({action:"retirer", id:x.id}).then(function(r){ if(r.fichiers){ D.fichiers = r.fichiers; liste(); } }); }}, "Retirer"))); }); ul.hidden = !ul.children.length; }
      function dire(t){ er.textContent = t ? (er.hidden ? "" : er.textContent + "\n") + typo(t) : ""; er.hidden = !t; }
      function b64(bl, nom){ return new Promise(function(ok, non){ if(bl.size > 8e6) return non(nom + " dépasse 8 Mo. Envoyez-le par un lien, dans vos réponses."); var r = new FileReader(); r.onload = function(){ ok({nom:nom, contenu:String(r.result).split(",")[1]}); }; r.onerror = function(){ non(nom + " n'a pas pu être lu."); }; r.readAsDataURL(bl); }); }
      function alleger(f){ if(!/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type) || (f.size < 9e5 && f.type !== "image/heic" && f.type !== "image/heif")) return b64(f, f.name); return new Promise(function(ok, non){ var u = URL.createObjectURL(f), m = new Image(); m.onload = function(){ var k = Math.min(1, 2600 / Math.max(m.naturalWidth, m.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(m.naturalWidth * k); c.height = Math.round(m.naturalHeight * k); c.getContext("2d").drawImage(m, 0, 0, c.width, c.height); URL.revokeObjectURL(u); var png = f.type === "image/png"; c.toBlob(function(b){ if(!b || (b.size > f.size && !/hei[cf]/.test(f.type))) return b64(f, f.name).then(ok, non); b64(b, f.name.replace(/\.[a-z0-9]+$/i, "") + (png ? ".png" : ".jpg")).then(ok, non); }, png ? "image/png" : "image/jpeg", .88); }; m.onerror = function(){ URL.revokeObjectURL(u); b64(f, f.name).then(ok, non); }; m.src = u; }); }
      function suite(){ if(!file.length){ occupe = false; mot.textContent = "Ajouter des photos ou des fichiers"; i.value = ""; z.removeAttribute("aria-busy"); return; } occupe = true; z.setAttribute("aria-busy", "true"); mot.textContent = "Envoi en cours, " + file.length + (file.length > 1 ? " fichiers restants" : " fichier restant");
        var f = file[0]; alleger(f).then(function(x){ return api({action:"joindre", nom:x.nom, contenu:x.contenu}); }).then(function(r){ if(r.erreur) dire(r.erreur); else { D.fichiers = r.fichiers; liste(); } }, function(e){ dire(typeof e === "string" ? e : f.name + " n'est pas passé. Réessayez."); }).then(function(){ file.shift(); suite(); }); }
      i.addEventListener("change", function(){ if(!api) return; dire(""); [].forEach.call(i.files, function(f){ file.push(f); }); if(!occupe) suite(); });
      z.occupe = function(){ return occupe; }; z.appendChild(h("label", null, i, h("span", null, mot, h("small", null, "Logo, photos, documents. 8 Mo par fichier.")))); z.appendChild(ul); z.appendChild(er); liste(); return z;
    }
    function cadrage(y){
      var Q = QUESTIONS[D.proc] || QUESTIONS.message; titre(y, "Quelques questions", "une seule fois");
      y.appendChild(h("p", null, "Laissez vide ce que vous ne savez pas encore. Vos réponses sont gardées sur cet appareil jusqu'à l'envoi."));
      var f = h("form", {novalidate:true}), cle = "pj-" + (D.jeton || ""), garde = {}; if(api) try{ garde = JSON.parse(localStorage.getItem(cle) || "{}"); }catch(e){}
      Q.forEach(function(q, n){ f.appendChild(champ("q" + n, q[0], q[1], garde["q" + n] || (n === 0 && D.proc === "photo" ? [s.date ? jour(s.date, 1).replace(/\u00a0/g, " ") : "", s.lieu].filter(Boolean).join(", ") : ""), {long:!q[2]})); });
      f.addEventListener("input", function(){ var v = {}; Q.forEach(function(q, n){ v["q" + n] = f.elements["q" + n].value; }); try{ localStorage.setItem(cle, JSON.stringify(v)); }catch(e){} });
      var bt = h("button", {c:"pj-b", type:"submit"}, h("span", null, "Envoyer mes réponses"), fl()), dp = depot(), er0 = h("p", {c:"pj-er", role:"alert", hidden:true}); f.appendChild(dp); f.appendChild(er0); f.appendChild(bt);
      f.appendChild(h("a", {c:"pj-t", href:CAL, target:"_blank", rel:"noopener"}, "Plutôt en parler : choisir un créneau"));
      f.addEventListener("submit", function(ev){ ev.preventDefault(); if(dp.occupe()){ er0.textContent = "Vos fichiers sont encore en route. Un instant."; er0.hidden = false; return; } var r = {}; Q.forEach(function(q, n){ var v = f.elements["q" + n].value.trim(); if(v) r[q[0]] = v; });
        envoyer(f, bt, {action:"cadrage", reponses:r}, function(d){ try{ localStorage.removeItem(cle); }catch(e){} rendre(racine, d, api); scrollTo(0, 0); }); });
      y.appendChild(f);
    }
    function relecture(y){
      titre(y, "À relire", der.t); if(der.note) y.appendChild(h("p", null, der.note));
      var IM = der.imgs && der.imgs.length ? der.imgs : der.img ? [der.img] : [], PT = [], pt = IM.length && G.Reperes ? G.Reperes({images:IM.map(function(u, n){ return {nom:IM.length > 1 ? "Page " + (n + 1) : der.t, src:u}; }), points:PT, change:function(){ garder(); }, racine:function(){ var r = y.getRootNode(); return r === document ? document.body : r; }}) : null, clef = "pj-v-" + der.id;
      IM.forEach(function(u, n){ var im = h("img", {src:u, alt:der.t + (IM.length > 1 ? ", page " + (n + 1) : ""), loading:n ? "lazy" : null}), b = h("div", {c:"pj-im"}, im); y.appendChild(b); if(pt) im.addEventListener("click", function(){ pt.ouvrir(n, null, !z.hidden); }); });
      if(der.lien) y.appendChild(h("a", {c:"pj-b cl", href:der.lien, target:"_blank", rel:"noopener"}, h("span", null, "Ouvrir la version"), fl()));
      var f = h("form", {novalidate:true}), z = h("div", {hidden:true}, champ("remarque", pt ? "Une remarque sur l'ensemble" : "Ce qui doit changer", pt ? "Facultatif" : "Page 4, la date est le 12 et non le 11…", "", {long:1})), er = h("p", {c:"pj-er", role:"alert", hidden:true});
      var oui = h("button", {c:"pj-b", type:"button"}, h("span", null, "D'accord"), ok()), non = h("button", {c:"pj-b cl", type:"button"}, h("span", null, "À corriger"), fl());
      var garder = function(){ if(!pt || !api) return; try{ localStorage.setItem(clef, JSON.stringify({p:pt.points(), r:f.elements.remarque.value})); }catch(e){} }; if(pt){ var tb = h("button", {c:"pj-b cl", type:"button"}, h("span", null, "Toucher l'endroit sur l'image"), fl()); tb.addEventListener("click", function(){ pt.ouvrir(0, null, true); }); z.insertBefore(pt.liste(), z.firstChild); z.insertBefore(tb, z.firstChild); }
      var rep = function(b, r){ envoyer(f, b, {action:"relire", version:der.id, reponse:r, remarque:f.elements.remarque.value, points:pt && r !== "ok" ? pt.points() : undefined}, function(d){ rendre(racine, d, api); scrollTo(0, 0); }); };
      oui.addEventListener("click", function(){ rep(oui, "ok"); }); non.addEventListener("click", function(){ if(z.hidden){ z.hidden = false; oui.hidden = true; non.firstChild.textContent = "Envoyer mes corrections"; if(pt){ var v = {}; if(api) try{ v = JSON.parse(localStorage.getItem(clef) || "{}"); }catch(e){} f.elements.remarque.value = v.r || ""; if(!PT.length && v.p) v.p.forEach(function(q){ PT.push(q); }); pt.peindre(); if(!PT.length) pt.ouvrir(0, null, true); } else f.elements.remarque.focus(); } else rep(non, "corriger"); });
      f.addEventListener("input", garder); f.appendChild(z); f.appendChild(er); f.appendChild(oui); f.appendChild(non); f.addEventListener("submit", function(e){ e.preventDefault(); });
      y.appendChild(f); y.appendChild(h("p", {c:"pj-m"}, /bon à tirer/i.test(der.t) ? "Votre accord lance l'impression. Après, une correction se paie chez l'imprimeur." : "Deux allers-retours de corrections sont compris. Quelqu'un d'autre doit relire ? Le lien de cette page suffit."));
    }
    function question(){
      var x = feuille(ferme ? "pj-2e" : ""); titre(x, "Une question ?", "réponse sous 48 heures");
      var f = h("form", {novalidate:true}), bt = h("button", {c:"pj-b", type:"submit"}, h("span", null, "Envoyer"), fl()); f.appendChild(champ("texte", "Votre message", "", "", {long:1})); f.appendChild(h("p", {c:"pj-er", role:"alert", hidden:true})); f.appendChild(bt);
      f.addEventListener("submit", function(e){ e.preventDefault(); envoyer(f, bt, {action:"question", texte:f.elements.texte.value}, function(){ f.textContent = ""; f.appendChild(h("p", {c:"pj-ok"}, "C'est envoyé. La réponse arrive par mail.")); }); });
      x.appendChild(f);
    }
    function pied(){ racine.appendChild(h("footer", null, h("p", null, h("b", null, "Ewen Soupault"), F ? "Fill, un service de Studio ES" : "Studio ES"), h("p", null, h("a", {href:"tel:+33651222107"}, "06 51 22 21 07"), h("a", {href:"mailto:contact@studioes.fr"}, "contact@studioes.fr"), h("a", {href:CAL, target:"_blank", rel:"noopener"}, "Prendre rendez-vous")))); }
  }
  G.PageProjet = {rendre:rendre, JALONS:JALONS, QUESTIONS:QUESTIONS};
})(typeof window !== "undefined" ? window : globalThis);
