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
  /* une saison sans brochure, ou sans déclinaisons : seules les étapes commandées s'affichent */
  function commande(dv){ var t = ((dv && dv.lignes) || []).map(function(x){ return x.l; }).join("\n"), de = /d[ée]clinaison|[ée]v[ée]nement/i.test(t); return {de:de, br:!t || /brochure|cahier/i.test(t) || !de}; }
  function jalons(D){ var L = JALONS[D.proc] || JALONS.message, q = D.proc === "saison" && ((D.devis || {}).lignes || []).length ? commande(D.devis) : null; return !q ? L : L.filter(function(x){ return q.br || !/^(brochure|bat)_ok$/.test(x[1]); }).map(function(x){ return x[1] === "livraison" && !q.de ? ["Fichiers", "livraison"] : x; }); }
  function mo(o){ return o ? (o < 1e6 ? Math.max(1, Math.round(o / 1e3)) + " Ko" : String(Math.round(o / 1e5) / 10).replace(".", ",") + " Mo") : ""; }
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
  var PJF = "https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/projet";
  function eur(n){ n = Math.round((Number(n) || 0) * 100) / 100; var s = (n % 1 ? n.toFixed(2) : String(n)).replace(".", ","); return s.replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f") + "\u00a0€"; }
  function maj(t){ return t.charAt(0).toUpperCase() + t.slice(1); }
  function jourL(d){ return new Date(String(d).slice(0, 10) + "T12:00:00Z").toLocaleDateString("fr-FR", {weekday:"long", day:"numeric", month:"long", year:"numeric", timeZone:"Europe/Paris"}).replace(/ 1 /, " 1er "); }
  function jour(d, an){ if(!d) return ""; var o = {day:"numeric", month:"long", timeZone:"Europe/Paris"}; if(an) o.year = "numeric"; return new Date(String(d).slice(0, 10) + "T12:00:00Z").toLocaleDateString("fr-FR", o).replace(/^1 /, "1er ").replace(/^(\S+) /, "$1\u00a0"); }
  function heure(d){ return d ? new Date(d).toLocaleString("fr-FR", {day:"numeric", month:"long", year:"numeric", hour:"2-digit", minute:"2-digit", timeZone:"Europe/Paris"}).replace(/^1 /, "1er ").replace(/ à /, " à ").replace(/(\d\d):(\d\d)$/, "$1\u00a0h\u00a0$2") : ""; }
  function typo(t){ return String(t).replace(/ ([:;?!»€%])/g, "\u00a0$1").replace(/« /g, "«\u00a0").replace(/(\d) (h|€|heures|jours|minutes|événements?|pages?|services?|soirées?|mensualités)(?![a-zà-ÿ])/g, "$1\u00a0$2"); }
  function h(t, a){ var e = document.createElement(t), i = 1; if(a && typeof a === "object" && !a.nodeType && !Array.isArray(a)){ i = 2; Object.keys(a).forEach(function(k){ var v = a[k]; if(v == null || v === false) return; if(k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v); else if(k === "c") e.className = v; else e.setAttribute(k, v === true ? "" : v); }); }
    for(; i < arguments.length; i++) (function m(x){ if(x == null || x === false) return; if(Array.isArray(x)) x.forEach(m); else e.appendChild(x.nodeType ? x : document.createTextNode(typo(x))); })(arguments[i]); return e; }
  function svg(b, d, c){ var x = document.createElementNS("http://www.w3.org/2000/svg", "svg"); x.setAttribute("viewBox", b); x.setAttribute("aria-hidden", "true"); if(c) x.setAttribute("class", c); x.innerHTML = d; return x; }
  function fl(){ return svg("0 0 24 24", '<path d="M5 12h14M13 6l6 6-6 6"/>', "pj-i"); }
  function ok(){ return svg("0 0 24 24", '<path d="M4 12.5l5 5L20 6.5"/>', "pj-i"); }
  function logo(m){ return m === "fill" ? svg("18 60 1360 645", '<g fill="#1A1A1A"><path d="M100 700V262C100 158 168 90 274 90H300V214H282C246 214 224 236 224 274V700Z"/><rect x="18" y="330" width="282" height="104" rx="8"/><rect x="360" y="330" width="124" height="370" rx="8"/><circle cx="422" cy="178" r="72"/></g><g fill="none" stroke-width="96" stroke-linecap="round" stroke-linejoin="round"><path stroke="#A78FF7" d="M560 655C590 540 672 260 732 144C762 74 854 59 860 120C866 234 800 400 660 570C630 620 640 668 710 664C750 662 763 640 788 600"/><path stroke="#FF8A6B" d="M788 600C818 540 900 260 960 144C990 74 1082 59 1088 120C1094 234 1028 400 888 570C858 620 868 668 938 664C1038 660 1088 615 1188 612C1258 610 1288 600 1318 575"/></g>', "pj-lf")
    : svg("101 57 98 186", '<path fill="currentColor" fill-rule="evenodd" d="M103.01,59.34h93.97v181.31h-93.97V59.34ZM195.66,60.67h-91.32v178.78h91.32V60.67Z"/><polygon fill="currentColor" points="179.42 76.92 179.42 158.43 136.95 158.43 136.95 174.56 179.42 174.56 179.42 223.32 120.58 223.32 120.58 207.07 163.05 207.07 163.05 190.93 120.58 190.93 120.58 142.05 163.05 142.05 163.05 125.92 120.7 125.92 120.58 109.55 163.05 109.55 163.05 93.3 120.58 93.3 120.58 76.92 179.42 76.92"/>', "pj-le"); }

  function rendre(racine, D, api){
    var F = D.marque === "fill", E = {}, pub = D.type_client === "public", part = D.type_client === "particulier", dv = D.devis || {}, s = D.suivi || {};
    (D.etapes || []).forEach(function(k){ E[k] = 1; }); if(E.acompte) E.accord = 1;
    var ferme = E.acompte || (E.accord && s.accord && s.accord.mode !== "carte"), der = (s.versions || [])[(s.versions || []).length - 1], relire = der && !der.reponse;
    var J = jalons(D).map(function(x){ return {t:x[0], f:x[1] === "accord" ? !!ferme : !!E[x[1]]}; }), cur = J.findIndex(function(x){ return !x.f; }); if(cur < 0) cur = J.length;
    racine.textContent = ""; racine.className = "pj" + (F ? " pj-f" : ""); racine._d = D;
    function feuille(c){ var x = h("section", {c:"pj-s" + (c ? " " + c : "")}); racine.appendChild(x); return x; }
    function titre(x, a, b, n){ x.appendChild(h(n || "h2", null, a, b ? h("em", null, b) : null)); }
    function haut(x, droite){ x.appendChild(h("div", {c:"pj-h"}, logo(D.marque), h("span", null, droite || ""))); }
    function erreur(form, r){ var z = [].filter.call(form.querySelectorAll(".pj-er"), function(q){ return q.parentNode === form; })[0]; z.textContent = typo(r.erreur || "L'envoi n'a pas abouti. Réessayez."); z.hidden = false; var c = r.champ && form.elements[r.champ]; if(c && c.focus) c.focus(); else z.scrollIntoView({block:"center"}); }
    function envoyer(form, bouton, corps, suite){ if(!api) return; bouton.disabled = true; bouton.classList.add("att"); [].forEach.call(form.querySelectorAll(".pj-er"), function(q){ q.hidden = true; });
      api(corps).then(function(r){ if(r.erreur){ erreur(form, r); bouton.disabled = false; bouton.classList.remove("att"); return; } suite(r); }, function(){ erreur(form, {}); bouton.disabled = false; bouton.classList.remove("att"); }); }
    function champ(nom, lab, aide, val, o){ o = o || {}; var i = h(o.long ? "textarea" : "input", {name:nom, id:"pj-" + nom, type:o.long ? null : o.type || "text", rows:o.long ? 3 : null, autocomplete:o.auto || "off", inputmode:o.mode || null, placeholder:aide || null}); if(val) i.value = val; return h("label", {c:"pj-c", for:"pj-" + nom}, h("b", null, lab), i); }
    function choix(nom, L, on, change){ var g = h("div", {c:"pj-o", role:"radiogroup"}); L.forEach(function(x, n){ var i = h("input", {type:"radio", name:nom, value:x[0], checked:x[0] === on || null}); i.checked = x[0] === on; i.addEventListener("change", function(){ if(change) change(x[0]); }); g.appendChild(h("label", null, i, h("span", null, h("b", null, x[1]), x[2] ? h("small", null, x[2]) : null))); }); return g; }

    if(E.inscription) vueAbonne(); else if(!ferme) vueDevis(); else if(D.signe) vueSigne(); else vueProjet();
    if(!(ferme && D.signe)) question(); pied();

    /* le détail d'une ligne : des intitulés suivis de lignes « • », ou une phrase */
    function detail(d){ if(d.indexOf("\n• ") < 0) return h("small", {c:"pj-de"}, d.replace(/^• /, "")); var z = h("small", {c:"pj-de pj-dg"}), g = null; d.split("\n").forEach(function(l){ if(!l) return; if(l.indexOf("• ") === 0 && g) g.appendChild(h("span", null, l.slice(2))); else { g = h("span", {c:"g"}, h("b", null, l)); z.appendChild(g); } }); return z; }
    function lignes(x){ var ul = h("ul", {c:"pj-l"}); (dv.lignes || []).forEach(function(l){ ul.appendChild(h("li", null, h("span", null, l.l), h("b", null, eur(l.p * (l.q || 1)), l.mois ? h("small", null, " par mois") : null), l.d ? detail(l.d) : null)); }); x.appendChild(ul); }

    function vueDevis(){
      var x = feuille("pj-1"); haut(x, dv.num ? "N° " + dv.num : ""); titre(x, F ? "Votre proposition" : "Votre devis", "pour " + D.objet, "h1");
      x.appendChild(h("p", {c:"pj-g"}, eur(dv.total || dv.mensuel), !dv.total && dv.mensuel ? h("small", null, "par mois") : null)); lignes(x);
      x.appendChild(h("p", {c:"pj-m"}, "Préparé" + (dv.date ? " le " + jour(dv.date, 1) : "") + " pour " + (D.structure || D.contact || "vous") + ". " + (dv.jusquau ? "Valable jusqu'au " + jour(dv.jusquau) + ". " : "Valable 30 jours. ") + "TVA non applicable, " + (String(dv.date || "") >= "2027-01-01" ? "art. L. 233-3 du CIBS" : "art. 293 B du CGI") + ". Ewen Soupault, entrepreneur individuel, SIRET 834 922 486 00016."));
      if(api) x.appendChild(h("button", {c:"pj-t", type:"button", onclick:telecharger}, "Enregistrer en PDF"));

      var y = feuille("pj-n"); titre(y, "Votre accord", pub ? "signature ou bon de commande" : "une page, rien à imprimer");
      var f = h("form", {novalidate:true}), mode = pub ? "signature" : "carte", fois = 0, note = h("p", {c:"pj-m"}), ac = D.acompte, zone = h("div");
      if(F && !pub && D.proc === "fill"){ y.appendChild(h("p", null, "Votre espace s'ouvre en trois étapes, vos coordonnées y sont déjà. Vous réglez ensuite le premier mois, par carte ou par virement, et vos unités arrivent.")); y.appendChild(h("p", {c:"pj-m"}, "Le premier mois est sans engagement. Si vous continuez, six mois au total, puis un mois de préavis.")); y.appendChild(h("a", {c:"pj-b", href:"https://fill.studioes.fr/espace/entrer/#ouvrir" + (D.jeton ? "?p=" + D.jeton : "")}, h("span", null, "Ouvrir mon espace"), fl())); }
      else {
        if(pub) f.appendChild(choix("mode", [["signature","Signer en ligne","Votre nom vaut signature"],["bon","Déposer un bon de commande","PDF ou image"]], mode, function(v){ mode = v; dessiner(); }));
        f.appendChild(champ("nom", "Votre nom", "Prénom et nom", D.contact !== D.structure ? D.contact : "", {auto:"name"}));
        if(pub || F || D.proc === "saison" || D.proc === "audit") f.appendChild(champ("fonction", "Votre fonction", pub ? "Le maire, par délégation…" : "Direction, programmation…", D.fonction, {auto:"organization-title"}));
        if(pub){ f.appendChild(champ("siret", "SIRET", "14 chiffres", D.siret, {mode:"numeric"})); f.appendChild(h("div", {c:"pj-2"}, champ("code_service", "Code service", "S'il y en a un"), champ("engagement", "N° d'engagement", "S'il est connu"))); }
        else f.appendChild(champ("adresse", "Adresse de facturation", "", D.adresse, {auto:"street-address"}));
        f.appendChild(zone);
        if(!pub){ var L = [["carte", "Par carte", F ? eur(ac) : "Acompte de 30 % : " + eur(ac)]];
          if((D.proc === "site" || D.proc === "outil") && !part && dv.total >= 300) [6, 12].forEach(function(n){ var m = Math.floor(dv.total * 100 / n) / 100; L.push(["f" + n, "En " + n + " fois sans frais", eur(m) + " par mois" + (dv.mensuel ? ", plus " + eur(dv.mensuel) + " de suivi" : "")]); });
          L.push(["virement", "Par virement", F ? "La facture porte le RIB" : "Acompte de 30 % : " + eur(ac) + ". La facture porte le RIB"]);
          f.appendChild(h("p", {c:"pj-q"}, "Votre règlement")); f.appendChild(choix("reg", L, "carte", function(v){ fois = v === "f6" ? 6 : v === "f12" ? 12 : 0; mode = v === "virement" ? "virement" : "carte"; dessiner(); }));
          if(dv.mensuel && !F) f.appendChild(note); }
        f.appendChild(h("p", {c:"pj-er", role:"alert", hidden:true})); f.appendChild(h("button", {c:"pj-b", type:"submit"}, h("span", null, "Vérifier ma commande"), fl()));
        f.addEventListener("submit", function(ev){ ev.preventDefault(); if(!api) return; var v = lire(), q = !v.nom || v.nom.trim().length < 3 ? ["nom", "Indiquez votre prénom et votre nom : ils valent signature."] : !pub && !v.adresse.trim() ? ["adresse", "Indiquez l'adresse de facturation."] : pub && v.siret.replace(/\D/g, "").length !== 14 ? ["siret", "Le SIRET compte 14 chiffres."] : mode === "bon" && !(f.elements.fichier && f.elements.fichier.files[0]) ? ["fichier", "Ajoutez votre bon de commande, ou signez en ligne."] : null;
          if(q) return erreur(f, {champ:q[0], erreur:q[1]}); [].forEach.call(f.querySelectorAll(".pj-er"), function(z){ z.hidden = true; }); verifier(v); });
        dessiner(); y.appendChild(f);
      }
      function lire(){ var v = {}; ["nom","fonction","adresse","siret","code_service","engagement"].forEach(function(k){ if(f.elements[k]) v[k] = f.elements[k].value; }); v.action = "accepter"; v.mode = mode; v.fois = fois; return v; }
      function dessiner(){ zone.textContent = ""; note.textContent = typo(fois ? "Chaque mensualité comprend le suivi, " + eur(dv.mensuel) + ". Il continue seul après la dernière, avec un mois de préavis pour l'arrêter." : "Le suivi, " + eur(dv.mensuel) + " par mois, commence à la mise en ligne" + (mode === "virement" ? " : vous l'activez à ce moment-là, par carte." : ", sur cette même carte.") + " Un mois de préavis pour l'arrêter."); if(mode === "bon") zone.appendChild(h("label", {c:"pj-c"}, h("b", null, "Votre bon de commande"), h("input", {type:"file", name:"fichier", accept:".pdf,image/*"}))); }
      /* second temps : tout relire, corriger s'il le faut, puis signer (article 1127-2 du code civil) */
      function verifier(v){
        var m = fois ? Math.floor(dv.total * 100 / fois) / 100 + Number(dv.mensuel || 0) : ac, moisF = F && !dv.total, w = h("form", {novalidate:true, c:"pj-ve"}), bt = h("button", {c:"pj-b", type:"submit"}, h("span", null, part ? "Commander avec obligation de paiement" : pub || mode === "virement" ? "Signer et commander" : "Signer et régler " + eur(m)), fl());
        y.textContent = ""; titre(y, "Vérifiez et signez", "devis n° " + (dv.num || "")); y.appendChild(w);
        var R = [["Commande", (dv.lignes || []).map(function(l){ return l.l; }).join("\n")], ["Montant", [dv.total ? eur(dv.total) : "", dv.mensuel ? eur(dv.mensuel) + " par mois" : ""].filter(Boolean).join(", puis ")], ["Au nom de", [v.nom.trim(), v.fonction && v.fonction.trim(), D.structure !== D.contact ? D.structure : ""].filter(Boolean).join(", ")], pub ? ["SIRET", v.siret] : ["Facturation", v.adresse.trim()],
          pub ? ["Règlement", moisF ? "Facture à la fin de chaque mois, sur Chorus Pro" : "Après livraison, sur Chorus Pro"] : ["À régler", fois ? eur(m) + " aujourd'hui par carte, puis " + (fois - 1) + " mensualités" : eur(m) + (mode === "virement" ? " par virement, à réception de la facture" : " aujourd'hui, par carte")], !pub && !fois && !F ? ["Solde", eur(dv.total - ac - (D.soiree ? D.soiree.reste : 0)) + " à la livraison, sous 15 jours" + (D.soiree ? "\n" + (D.soiree.n > 1 ? "Soirées" : "Soirée") + " photo : " + eur(D.soiree.reste) + " après la prise de vue" : "")] : null].filter(Boolean);
        w.appendChild(h("dl", {c:"pj-re"}, R.map(function(q){ return h("div", null, h("dt", null, q[0]), h("dd", null, q[1])); })));
        w.appendChild(h("label", {c:"pj-v"}, h("input", {type:"checkbox", name:"cgv"}), h("span", null, "J'accepte ce devis et les ", h("a", {href:CGV[D.marque] || CGV.studio, target:"_blank", rel:"noopener"}, "conditions générales"), pub ? ", et je suis habilité à engager la dépense." : ".")));
        if(part) w.appendChild(h("label", {c:"pj-v"}, h("input", {type:"checkbox", name:"anticipe"}), h("span", null, "Je demande que la prestation commence avant la fin du délai de rétractation de 14 jours, et reconnais que je ne pourrai plus me rétracter une fois la prestation pleinement exécutée.")));
        w.appendChild(h("p", {c:"pj-si"}, h("small", null, "Bon pour accord"), h("em", null, v.nom.trim())));
        w.appendChild(h("p", {c:"pj-er", role:"alert", hidden:true})); w.appendChild(bt);
        w.appendChild(h("p", {c:"pj-m"}, "Signer en ligne vaut signature du devis. Vous le recevez signé, par mail."));
        w.appendChild(h("button", {c:"pj-t", type:"button", onclick:function(){ retour(); }}, "Modifier"));
        function retour(r){ y.textContent = ""; titre(y, "Votre accord", pub ? "signature ou bon de commande" : "une page, rien à imprimer"); y.appendChild(f); if(r) erreur(f, r); else y.scrollIntoView({block:"start"}); }
        w.addEventListener("submit", function(ev){ ev.preventDefault(); if(!w.elements.cgv.checked) return erreur(w, {erreur:"Cochez la case pour accepter le devis et les conditions générales.", champ:"cgv"}); v.cgv = true; if(part) v.anticipe = w.elements.anticipe.checked;
          var go = function(){ if(!api) return; bt.disabled = true; bt.classList.add("att"); var rate = function(r){ bt.disabled = false; bt.classList.remove("att"); if(r && r.champ && f.elements[r.champ]) retour(r); else erreur(w, r || {}); };
            api(v).then(function(r){ if(r.erreur) return rate(r); if(r.url) return void (location.href = r.url); r.signe = 1; rendre(racine, r, api); scrollTo(0, 0); }, function(){ rate(); }); }, fi = f.elements.fichier && f.elements.fichier.files[0];
          if(!fi) return go(); if(fi.size > 6e6) return retour({erreur:"Le fichier dépasse 6 Mo.", champ:"fichier"});
          var rd = new FileReader(); rd.onload = function(){ v.fichier = {nom:fi.name, contenu:String(rd.result).split(",")[1]}; go(); }; rd.readAsDataURL(fi); });
        y.scrollIntoView({block:"start"});
      }
      var z = feuille("pj-2e"); titre(z, "Ensuite", "ce qui se passe après votre accord");
      z.appendChild(h("ol", {c:"pj-j"}, J.slice(1).map(function(j, n){ return h("li", null, h("b", null, String(n + 1)), h("span", null, j.t)); })));
    }

    /* abonné : le travail se passe dans son espace, cette page y mène et garde ses pièces */
    function vueAbonne(){
      var ES = "https://fill.studioes.fr/espace/", x = feuille("pj-1"), FA = (D.factures || []).filter(function(q){ return q.quoi !== "avoir"; }), due = FA.filter(function(q){ return !q.payee_le && !pub; })[0]; haut(x, D.structure || ""); titre(x, "Votre espace", "est ouvert", "h1");
      x.appendChild(h("p", {c:"pj-p"}, E.accord ? "Votre abonnement est actif. Vos demandes, vos relectures et vos unités sont dans votre espace." : pub ? "Vos unités arrivent dès que votre bon de commande est vérifié." : due ? "La facture de votre premier mois est partie par mail. Vos unités arrivent dès que le virement est reçu." : "Il reste le premier mois à régler, par carte ou par virement, depuis votre espace. Vos unités arrivent dès le règlement."));
      x.appendChild(h("a", {c:"pj-b", href:ES}, h("span", null, "Ouvrir mon espace"), fl()));
      if(!E.premiere){ var y = feuille("pj-n"); titre(y, "Trois gestes", "pour démarrer"); y.appendChild(h("ol", {c:"pj-su"}, [["Donnez vos accès", "Site, réseaux, lettre. Jamais de mot de passe."], ["Ajoutez votre logo", "Et quelques photos : on y pioche pour vos publications."], ["Écrivez une demande", "Trois lignes suffisent. Son coût en unités s'affiche avant l'envoi."]].map(function(q, n){ return h("li", null, h("i", null, String(n + 1)), h("div", null, h("b", null, q[0]), h("span", null, q[1]))); }))); }
      var g = feuille(); titre(g, "Vos pièces", "gardées au même endroit"); var ul = h("ul", {c:"pj-l"}); ul.appendChild(h("li", null, api ? h("button", {c:"pj-ln", type:"button", onclick:telecharger}, "Proposition n° " + (dv.num || "")) : h("span", null, "Proposition n° " + (dv.num || "")), h("b", null, eur(dv.total || dv.mensuel), !dv.total ? h("small", null, " par mois") : null)));
      FA.forEach(function(q){ ul.appendChild(h("li", null, h("button", {c:"pj-ln", type:"button", onclick:function(ev){ donner(ev, {action:"facture", id:q.id}); }}, "Facture " + q.num), h("b", null, eur(q.montant), h("small", null, q.payee_le ? " réglée" : q.echeance ? " avant le " + jour(q.echeance) : " à régler")))); }); if(dv.num || FA.length) g.appendChild(ul); else g.remove();
    }

    /* juste après la signature : ce qui est fait, ce qui vient */
    function vueSigne(){
      var A = s.accord || {}, vir = A.mode === "virement", x = feuille("pj-1 pj-sg"), pr = String(A.nom || "").trim().split(/\s+/)[0], bon = A.mode === "bon"; haut(x, D.structure || "");
      x.appendChild(h("span", {c:"pj-ok1"}, ok())); titre(x, bon ? "C'est enregistré" : "C'est signé", pr ? "merci, " + pr : "merci", "h1");
      x.appendChild(h("p", {c:"pj-p"}, (bon ? "Votre bon de commande pour le devis n° " : "Le devis n° ") + (dv.num || "") + (bon ? " est reçu" : " est signé") + (A.le ? ", le " + heure(A.le) : "") + "." + (s.paye ? " Votre règlement de " + eur(s.paye) + " est bien reçu." : "") + (D.email ? " Vous le recevez par mail à " + D.email + "." : "")));
      if(api) x.appendChild(h("button", {c:"pj-t", type:"button", onclick:telecharger}, bon ? "Enregistrer le devis" : "Enregistrer le devis signé"));
      var y = feuille("pj-n pj-sg"), D3 = {site:"La première version arrive ici, et le site est en ligne sous dix jours une fois vos éléments reçus.", pret:"Votre site est ajusté puis mis en ligne.", photo:vir ? "Votre date est réservée. Vous recevez le déroulé une semaine avant." : "Votre date est réservée. Vous recevez le déroulé une semaine avant.", saison:"Votre calendrier arrive le lendemain de vos réponses.", outil:"Vous essayez un premier écran avant la suite.", audit:"Les dates sur place sont fixées avec vos services.", relais:"Le relais commence sous 24 heures."}[D.proc] || "La suite apparaît ici, et un mail vous prévient.";
      titre(y, "La suite", "étape par étape");
      var E3 = pub ? [["Vos réponses", "Quelques questions, et vos fichiers. Dès maintenant ou plus tard."], ["Le travail commence", D3], ["La facture", F && !dv.total ? "À la fin de chaque mois, sur Chorus Pro." : "Après la livraison, sur Chorus Pro."]]
        : vir ? [["Le virement", eur(D.acompte) + (F ? "" : " d'acompte") + ". La facture arrive par mail, avec le RIB."], ["Vos réponses", "Quelques questions, et vos fichiers. Dès maintenant ou plus tard."], ["À réception du virement", D3]]
        : [["Vos réponses", "Quelques questions, et vos fichiers. Dès maintenant ou plus tard."], ["Le travail commence", D3], ["La facture", "Par mail, avec votre confirmation."]];
      y.appendChild(h("ol", {c:"pj-su"}, E3.map(function(q, n){ return h("li", null, h("i", null, String(n + 1)), h("div", null, h("b", null, q[0]), h("span", null, q[1]))); })));
      y.appendChild(h("button", {c:"pj-b", type:"button", onclick:function(){ D.signe = 0; rendre(racine, D, api); scrollTo(0, 0); }}, h("span", null, "Répondre aux questions"), fl()));
      y.appendChild(h("p", {c:"pj-m"}, "Vous pouvez aussi fermer cette page : le lien reçu par mail y ramène."));
    }
    /* le devis en PDF : fabriqué par le serveur, le même partout */
    function telecharger(ev){ donner(ev, {action:"pdf"}); }
    function donner(ev, demande){ var bt = ev.currentTarget, t = bt.textContent; if(bt.disabled) return; bt.disabled = true; bt.textContent = "Un instant…"; var fin = function(m){ bt.textContent = m || t; bt.disabled = false; };
      api(demande).then(function(r){ if(!r.contenu) return fin("Le PDF n'est pas passé. Réessayer"); var c = atob(r.contenu), o = new Uint8Array(c.length), n = 0; for(; n < c.length; n++) o[n] = c.charCodeAt(n);
        var u = URL.createObjectURL(new Blob([o], {type:"application/pdf"})), l = h("a", {href:u, download:r.nom}); document.body.appendChild(l); l.click(); l.remove(); setTimeout(function(){ URL.revokeObjectURL(u); }, 60000); fin(); }, function(){ fin("Le PDF n'est pas passé. Réessayer"); }); }

    function vueProjet(){
      var FA = D.factures || [], due = FA.filter(function(q){ return !q.payee_le && !pub; })[0], vir0 = s.accord && s.accord.mode === "virement";
      var facVir = E.facture_a ? "La facture de " + eur(D.acompte) + " est partie par mail, avec le RIB." : "La facture de " + eur(D.acompte) + " arrive par mail, avec le RIB.", duVir = !pub && s.accord && s.accord.mode === "virement" && !s.paye && !E.acompte;
      var x = feuille("pj-1"), fin = cur >= J.length; haut(x, D.structure || ""); titre(x, fin ? "Projet terminé" : "Votre projet", D.objet, "h1");
      x.appendChild(h("div", {c:"pj-a", role:"img", "aria-label":fin ? "Terminé" : "Étape " + (cur + 1) + " sur " + J.length + " : " + J[cur].t}, J.map(function(j, n){ return h("i", {c:j.f ? "f" : n === cur ? "c" : null}); })));
      x.appendChild(h("p", {c:"pj-e"}, h("b", null, fin ? "Tout est livré" : J[cur].t), h("span", null, fin ? "" : (cur + 1) + " sur " + J.length)));
      if(!E.livraison && s.accord && !pub) x.appendChild(h("p", {c:"pj-m"}, s.parent ? "Acompte réglé avec votre saison. Le reste se règle après la prise de vue." : s.paye || E.acompte ? E.cadrage ? "" : (s.accord.fois ? "Première mensualité réglée" : F ? "Règlement reçu" : "Acompte de " + eur(s.paye || D.acompte) + " reçu") + ". " + (vir0 ? "Le travail commence." : "La facture est dans vos pièces, plus bas.") : s.accord.mode === "virement" && !E.cadrage ? facVir + " En attendant, vous pouvez répondre aux questions." : ""));
      else if(!E.cadrage && pub) x.appendChild(h("p", {c:"pj-m"}, "Votre commande est enregistrée. " + (F && !dv.total ? "La facture arrive à la fin de chaque mois, sur Chorus Pro." : "Rien à régler avant la livraison.")));
      var y = feuille("pj-n");
      if((s.soir || []).length && !(E.livraison || s.livraison)){ var zs = feuille("pj-2e"); zs.id = "soir"; titre(zs, "Trois photos", "prêtes à publier"); racine.insertBefore(zs, y);
        s.soir.forEach(function(u, n){ zs.appendChild(h("a", {c:"pj-im", href:u + "&t=1", "aria-label":"Télécharger la photo " + (n + 1)}, h("img", {src:u, alt:"Photo " + (n + 1) + " de la soirée"}))); }); zs.appendChild(h("p", {c:"pj-m"}, "Touchez une photo pour la télécharger. Crédit : Studio ES. La sélection complète arrive sous trois jours.")); }
      if(relire) relecture(y); else if(!E.cadrage) cadrage(y);
      else if(E.livraison || s.livraison){ titre(y, "À vous", "tout est là"); var Fi = s.livraison && s.livraison.fichiers || []; if(Fi.length){ if(s.livraison.mot) y.appendChild(h("p", null, s.livraison.mot));
          y.appendChild(h("ul", {c:"pj-lv"}, Fi.map(function(q){ return h("li", null, h("a", {href:q.lien, target:"_blank", rel:"noopener"}, h("span", {c:"pj-lv-v"}, q.vue ? h("img", {src:q.vue, alt:"", loading:"lazy"}) : null), h("span", null, h("b", null, q.t), q.taille ? h("small", null, mo(q.taille)) : null), fl())); }))); }
        else if(s.livraison && s.livraison.lien) y.appendChild(h("a", {c:"pj-b", href:s.livraison.lien, target:"_blank", rel:"noopener"}, h("span", null, D.proc === "site" || D.proc === "pret" ? "Voir mon site" : D.proc === "photo" ? "Télécharger les photos" : D.proc === "outil" ? "Ouvrir mon outil" : "Ouvrir mes fichiers"), fl())); else y.appendChild(h("p", null, "Vos fichiers vous ont été envoyés par mail.")); if(due) y.appendChild(h("p", {c:"pj-m"}, "Reste à régler : " + eur(due.montant) + " par virement" + (due.echeance ? ", avant le " + jour(due.echeance) : "") + ". Le RIB est sur la facture " + due.num + ", dans vos pièces.")); }
      else if(duVir){ titre(y, "Il reste le virement", eur(D.acompte) + (F ? "" : " d'acompte")); y.appendChild(h("p", null, "Vos réponses sont reçues, merci. " + facVir + " Le travail commence dès que le virement arrive, et un mail vous prévient.")); }
      else if(der && der.reponse){ var dac = der.reponse === "ok"; y.appendChild(h("span", {c:"pj-ok1"}, ok())); titre(y, dac ? "C'est validé" : "C'est noté", dac ? der.t : "vos corrections sont bien arrivées"); y.appendChild(h("p", null, dac ? apresAccord(der.etape) + " Rien à faire de votre côté : un mail vous prévient." : "La nouvelle version arrive ici, avec un mail. Rien à faire d'ici là.")); if(!dac && der.remarque) y.appendChild(h("details", {c:"pj-d"}, h("summary", null, "Ce que vous avez demandé"), h("p", null, der.remarque))); }
      else { titre(y, "Rien à faire", "nous avançons"); y.appendChild(h("p", null, "Vos réponses sont reçues. La prochaine étape apparaît ici, et un mail vous prévient.")); }
      if((E.livraison || s.livraison) && s.mensuel) suivi(s.mensuel);
      if((s.calendrier || []).length){ var c = feuille("pj-2e"); titre(c, "Le calendrier", "les dates à retenir"); c.appendChild(h("ul", {c:"pj-l"}, s.calendrier.map(function(q){ return h("li", null, h("span", null, q.t), h("b", null, q.d ? jour(q.d) : q.q || "")); }))); }
      (D.liees || []).forEach(function(q){ var c2 = feuille("pj-2e"), so = q.proc === "photo"; titre(c2, so ? maj(String(q.objet || "votre soirée photo").replace(/^votre /, "")) : "Votre saison", so ? q.date ? jourL(q.date) : "la date reste à fixer" : "sa page, ses fichiers"); if(so) c2.appendChild(h("p", null, "Les détails pratiques se règlent un mois avant. Elle se facture après la prise de vue.")); c2.appendChild(h("a", {c:"pj-b", href:location.pathname + "#" + q.jeton, onclick:function(){ setTimeout(function(){ location.reload(); }, 0); }}, h("span", null, so ? "Préparer la soirée" : "Revenir à la saison"), fl())); });
      var docs = (s.documents || []).slice(), vs = (s.versions || []).filter(function(v){ return v !== der || !relire; });
      { var g = feuille(); titre(g, "Vos pièces", "gardées au même endroit"); var ul = h("ul", {c:"pj-l"});
        if(s.parent) ul.appendChild(h("li", null, h("span", null, "Commandée avec votre saison, devis n° " + (dv.num || "")), h("b", null, eur(dv.total)))); else ul.appendChild(h("li", null, api ? h("button", {c:"pj-ln", type:"button", onclick:telecharger}, "Devis signé, n° " + (dv.num || "")) : h("span", null, "Devis n° " + (dv.num || "")), h("b", null, eur(dv.total || dv.mensuel))));
        FA.forEach(function(q){ ul.appendChild(h("li", null, h("button", {c:"pj-ln", type:"button", onclick:function(ev){ donner(ev, {action:"facture", id:q.id}); }}, (q.quoi === "avoir" ? "Avoir " : "Facture ") + q.num), h("b", null, eur(q.montant), h("small", null, q.quoi === "avoir" ? "" : q.payee_le ? " réglée" : q.echeance ? " avant le " + jour(q.echeance) : " à régler")))); });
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
    /* une photo est allégée sur l'appareil avant l'envoi */
    function b64(bl, nom){ return new Promise(function(ok, non){ if(bl.size > 8e6) return non(nom + " dépasse 8 Mo. Envoyez-le par un lien, dans vos réponses."); var r = new FileReader(); r.onload = function(){ ok({nom:nom, contenu:String(r.result).split(",")[1]}); }; r.onerror = function(){ non(nom + " n'a pas pu être lu."); }; r.readAsDataURL(bl); }); }
    function alleger(f){ if(!/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type) || (f.size < 9e5 && f.type !== "image/heic" && f.type !== "image/heif")) return b64(f, f.name); return new Promise(function(ok, non){ var u = URL.createObjectURL(f), m = new Image(); m.onload = function(){ var k = Math.min(1, 2600 / Math.max(m.naturalWidth, m.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(m.naturalWidth * k); c.height = Math.round(m.naturalHeight * k); c.getContext("2d").drawImage(m, 0, 0, c.width, c.height); URL.revokeObjectURL(u); var png = f.type === "image/png"; c.toBlob(function(b){ if(!b || (b.size > f.size && !/hei[cf]/.test(f.type))) return b64(f, f.name).then(ok, non); b64(b, f.name.replace(/\.[a-z0-9]+$/i, "") + (png ? ".png" : ".jpg")).then(ok, non); }, png ? "image/png" : "image/jpeg", .88); }; m.onerror = function(){ URL.revokeObjectURL(u); b64(f, f.name).then(ok, non); }; m.src = u; }); }
    /* déposer des fichiers : les photos sont allégées sur l'appareil avant l'envoi */
    function depot(){
      var z = h("div", {c:"pj-fi"}), ul = h("ul"), er = h("p", {c:"pj-er", role:"alert", hidden:true}), i = h("input", {type:"file", multiple:true, accept:"image/*,.pdf,.svg,.ai,.eps,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.csv,.txt,.zip", "aria-label":"Ajouter des fichiers"}), mot = h("b", null, "Ajouter des photos ou des fichiers"), file = [], occupe = false;
      function liste(){ ul.textContent = ""; (D.fichiers || []).forEach(function(x){ ul.appendChild(h("li", null, h("span", null, x.nom), E.cadrage ? null : h("button", {type:"button", "aria-label":"Retirer " + x.nom, onclick:function(){ if(api) api({action:"retirer", id:x.id}).then(function(r){ if(r.fichiers){ D.fichiers = r.fichiers; liste(); } }); }}, "Retirer"))); }); ul.hidden = !ul.children.length; }
      function dire(t){ er.textContent = t ? (er.hidden ? "" : er.textContent + "\n") + typo(t) : ""; er.hidden = !t; }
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
    /* relire : le visuel d'abord, à balayer ; la réponse reste sous le pouce, en bas de l'écran ; un accord se confirme avant de partir */
    function relecture(y){
      var IM = der.imgs && der.imgs.length ? der.imgs : der.img ? [der.img] : [], NO = der.noms || [], N = IM.length, web = /^(site|pret|outil)$/.test(D.proc), nomI = function(n){ return NO[n] || (N > 1 ? "Page " + (n + 1) : der.t); }, PT = [], clef = "pj-v-" + der.id, etat = "lire", k = -1, livret = /^(brochure|bat)$/.test(der.etape) && N > 7 && N % 4 === 0;
      var garder = function(){ if(!pt || !api) return; try{ localStorage.setItem(clef, JSON.stringify({p:pt.points(), r:f.elements.remarque.value})); }catch(e){} };
      var pt = N && G.Reperes ? G.Reperes({images:IM.map(function(u, n){ return {nom:nomI(n), src:u, mini:petite(u)}; }), points:PT, change:function(){ garder(); compter(); if(PT.length && etat !== "corriger") passer("corriger"); }, racine:function(){ var r = y.getRootNode(); return r === document ? document.body : r; }}) : null;
      titre(y, "À relire", der.t); y.classList.add("pj-rl"); racine.classList.add("pj-lit");
      if(der.note){ var mt = h("p", {c:"pj-mt"}, der.note), pl = h("button", {c:"pj-t", type:"button", "aria-expanded":"false"}, "Lire la suite"); y.appendChild(mt); if(der.note.length > 150){ mt.classList.add("co"); pl.addEventListener("click", function(){ var o = mt.classList.toggle("co"); pl.textContent = o ? "Lire la suite" : "Replier"; pl.setAttribute("aria-expanded", String(!o)); }); y.appendChild(pl); } }
      if(web && der.lien) y.appendChild(h("a", {c:"pj-b", href:der.lien, target:"_blank", rel:"noopener"}, h("span", null, D.proc === "outil" ? "Essayer l'outil" : "Ouvrir le site"), fl()));
      var ga = h("div", {c:"pj-ga" + (N === 1 ? " un" : ""), tabindex:N > 1 ? "0" : null, role:"group", "aria-label":"Les pages, à balayer"}), cn = h("b"), cb = h("span"), av = fleche("Page précédente", -1), ap = fleche("Page suivante", 1), vi = h("div", {c:"pj-vi"}), VI = [];
      function petite(u){ return /functions\/v1\/projet\?i=/.test(u) ? u + "&p=1" : u; }
      function fleche(t, d){ var b = h("button", {type:"button", "aria-label":t, c:d < 0 ? "g" : null}, fl()); b.addEventListener("click", function(){ aller(k + d); }); return b; }
      function aller(n, sec){ var c = ga.children[n]; if(c) ga.scrollTo({left:c.offsetLeft - (ga.clientWidth - c.offsetWidth) / 2, behavior:sec || matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth"}); }
      function voirP(){ var m = ga.scrollLeft + ga.clientWidth / 2, n = 0, d = 1e9; [].forEach.call(ga.children, function(c, j){ var e = Math.abs(c.offsetLeft + c.offsetWidth / 2 - m); if(e < d){ d = e; n = j; } }); if(ga.scrollLeft < 8) n = 0; else if(ga.scrollLeft > ga.scrollWidth - ga.clientWidth - 8) n = N - 1; if(n === k) return; k = n; cn.textContent = typo(nomI(n)); cb.textContent = N < 2 ? "" : nomI(n) === "Page " + (n + 1) ? "sur " + N : (n + 1) + " sur " + N; av.disabled = !n; ap.disabled = n === N - 1;
        VI.forEach(function(b, j){ b.setAttribute("aria-current", String(j === n)); if(j === n) vi.scrollTo({left:b.offsetLeft - vi.clientWidth / 2 + b.offsetWidth / 2, behavior:"smooth"}); }); }
      if(N){ IM.forEach(function(u, n){ var im = h("img", {src:u, alt:nomI(n), loading:n > 1 ? "lazy" : null}), b = h("button", {type:"button", c:livret && n && n < N - 1 ? n % 2 ? "pg" : "pd" : null, "aria-label":"Agrandir : " + nomI(n)}, h("span", null, im, h("i", null, "Toucher pour corriger"))); im.addEventListener("load", function(){ b.classList.add("la"); }); b.addEventListener("click", function(){ if(pt) pt.ouvrir(n, null, etat === "corriger"); }); ga.appendChild(b); });
        y.appendChild(ga); y.appendChild(h("div", {c:"pj-gl"}, h("p", null, cn, cb), N > 1 ? h("div", null, av, ap) : null)); ga.addEventListener("scroll", voirP, {passive:true}); requestAnimationFrame(voirP); setTimeout(voirP, 400);
        if(N > 2){ IM.forEach(function(u, n){ var b = h("button", {type:"button", "aria-label":"Aller à : " + nomI(n)}, h("img", {src:petite(u), alt:"", loading:n > 7 ? "lazy" : null})); b.addEventListener("click", function(){ aller(n); }); VI.push(b); vi.appendChild(b); }); y.appendChild(vi); } }
      if(!web && der.lien && der.lien !== IM[0]) y.appendChild(h("a", {c:"pj-t", href:der.lien, target:"_blank", rel:"noopener"}, "Ouvrir le PDF complet"));

      /* ce qui doit changer : la liste des endroits touchés, et une remarque sur l'ensemble */
      var f = h("form", {novalidate:true}), z = h("div", {c:"pj-ch", hidden:true}, h("h3", null, "Ce qui doit changer")), er = h("p", {c:"pj-er", role:"alert", hidden:true}), tb;
      if(pt){ z.appendChild(h("p", null, "Touchez une page à l'endroit qui doit changer, puis écrivez quoi. Autant de fois que nécessaire.")); tb = h("button", {c:"pj-b cl", type:"button"}, h("span"), fl()); tb.addEventListener("click", function(){ pt.ouvrir(Math.max(0, k), null, true); }); z.appendChild(tb); z.appendChild(pt.liste()); }
      z.appendChild(champ("remarque", pt ? "Une remarque sur l'ensemble" : "Ce qui doit changer", pt ? "Facultatif" : "Page 4, la date est le 12 et non le 11…", "", {long:1})); f.appendChild(z); f.addEventListener("submit", function(e){ e.preventDefault(); }); f.addEventListener("input", function(){ garder(); compter(); }); y.appendChild(f);
      y.appendChild(h("p", {c:"pj-m"}, "Deux allers-retours de corrections sont compris. Quelqu'un d'autre doit relire ? Le lien de cette page suffit."));

      /* la barre du bas : un seul choix à la fois */
      var bar = h("div", {c:"pj-br"}), bd = h("form", {novalidate:true}); bd.addEventListener("submit", function(e){ e.preventDefault(); }); bar.appendChild(bd); racine.appendChild(bar);
      var envoyerR = null; function nb(){ return PT.filter(function(q){ return (q.t || "").trim(); }).length; }
      function compter(){ var n = nb(); if(tb) tb.firstChild.textContent = n ? "Ajouter un endroit" : "Toucher la page"; if(envoyerR) envoyerR.firstChild.textContent = typo(n ? "Envoyer " + (n > 1 ? "mes " + n + " corrections" : "ma correction") : "Envoyer ma remarque"); }
      function bt(t, c, ic, fait){ var b = h("button", {c:"pj-b" + (c ? " " + c : ""), type:"button"}, h("span", null, t), ic || null); b.addEventListener("click", function(){ fait(b); }); return b; }
      function rep(b, r){ envoyer(bd, b, {action:"relire", version:der.id, reponse:r, remarque:r === "ok" ? "" : f.elements.remarque.value, points:pt && r !== "ok" ? pt.points() : undefined}, function(d){ try{ localStorage.removeItem(clef); }catch(e){} rendre(racine, d, api); scrollTo(0, 0); }); }
      function passer(e){ etat = e; bd.textContent = ""; envoyerR = null; z.hidden = e !== "corriger"; ga.classList.toggle("co", e === "corriger"); bar.classList.toggle("ok", e === "accord");
        if(e === "accord"){ bd.appendChild(h("p", null, h("b", null, "Vous validez « " + der.t + " »"), apresAccord(der.etape))); bd.appendChild(er); bd.appendChild(h("div", null, bt("Retour", "cl", null, function(){ passer("lire"); }), bt("Je valide", "", ok(), function(b){ rep(b, "ok"); }))); }
        else if(e === "corriger"){ envoyerR = bt("", "", fl(), function(b){ if(!nb() && f.elements.remarque.value.trim().length < 3){ er.textContent = typo("Touchez une page ou écrivez une remarque."); er.hidden = false; z.scrollIntoView({block:"center", behavior:"smooth"}); return; } rep(b, "corriger"); }); bd.appendChild(er); bd.appendChild(h("div", null, bt("Retour", "cl", null, function(){ er.hidden = true; passer("lire"); }), envoyerR)); compter(); }
        else bd.appendChild(h("div", null, bt("À corriger", "cl", null, function(){ passer("corriger"); if(pt) pt.peindre(); z.scrollIntoView({block:"start", behavior:"smooth"}); }), bt("D'accord", "", ok(), function(){ passer("accord"); }))); er.hidden = true; }
      if(api) try{ var gv = JSON.parse(localStorage.getItem(clef) || "{}"); f.elements.remarque.value = gv.r || ""; (gv.p || []).forEach(function(q){ PT.push(q); }); }catch(e){}
      passer(PT.length ? "corriger" : "lire"); if(pt && PT.length) pt.peindre();
    }
    /* ce que son accord déclenche, dit avant et après */
    function apresAccord(e){ var q = commande(dv); return D.proc === "saison" ? e === "direction" ? q.br ? "La brochure complète se prépare ensuite, sur cette base." : "Les visuels de chaque date se préparent ensuite, sur cette base." : e === "brochure" ? "Le bon à tirer se prépare ensuite : le fichier exact pour l'imprimeur." : e === "bat" ? "Votre accord lance l'impression. Après, une correction se paie chez l'imprimeur." : "La suite se prépare." : D.proc === "site" || D.proc === "pret" ? "Votre site est ensuite mis en ligne à votre adresse." : D.proc === "outil" ? e === "essai" ? "L'outil complet se construit ensuite, sur cette base." : "Votre outil est ensuite mis en service." : "La suite se prépare, et un mail vous prévient."; }
    /* la conversation : il écrit ici ou répond à un mail, tout se retrouve dans le même fil */
    function question(){
      var L = D.fil || [], moiE = F ? "Fill" : "Ewen", x = feuille((ferme ? "pj-2e" : "") + " pj-cv"), der = L[L.length - 1], ul = h("ol", {c:"pj-fil"}), tete = h("div"), bas = h("p", {c:"pj-m"}), J = [], tout = L.length <= 5; x.id = "message"; var rl = racine.querySelector(".pj-rl"); if(rl) racine.insertBefore(x, rl.nextSibling); /* pendant une relecture, la conversation est juste dessous */ x.appendChild(tete); x.appendChild(ul);
      function quand(d){ var t = new Date(d), a = new Date(), o = {timeZone:"Europe/Paris"}, j = function(v){ return v.toLocaleDateString("sv-SE", o); }, hh = t.toLocaleTimeString("fr-FR", {hour:"2-digit", minute:"2-digit", timeZone:"Europe/Paris"}).replace(":", "\u00a0h\u00a0"); return j(t) === j(a) ? hh : jour(j(t)) + ", " + hh; }
      function bulle(e, neuf){ var lui = e.qui === "client", t = h("p", null); String(e.texte || "").split(/(https?:\/\/[^\s<>]+[^\s<>.,;:!?)])/).forEach(function(z, n){ t.appendChild(n % 2 ? h("a", {href:z, target:"_blank", rel:"noopener noreferrer"}, z.replace(/^https?:\/\/(www\.)?/, "")) : document.createTextNode(typo(z))); });
        return h("li", {c:(lui ? "lui" : "moi") + (neuf ? " neuf" : "")}, h("small", null, lui ? e.de ? e.de.replace(/ \(.*/, "") : "Vous" : moiE, h("time", null, e.att ? "envoi…" : quand(e.le) + (e.par === "mail" ? ", par mail" : ""))), h("div", null, t, (e.pieces || []).map(function(q){ return h("a", {c:"pj-pj", href:q.id ? PJF + "?i=" + q.id + "&t=1" : null}, tr(), h("span", null, q.nom)); }))); }
      function tr(){ return svg("0 0 24 24", '<path d="M20 11.5l-8.2 8.2a5 5 0 01-7.1-7.1l8.6-8.6a3.4 3.4 0 014.8 4.8l-8.5 8.5a1.7 1.7 0 01-2.4-2.4l7.7-7.7"/>', "pj-i"); }
      function peindre(neuf){ der = L[L.length - 1]; tete.textContent = ""; titre(tete, L.length ? "On en parle" : "Une question ?", !der ? "réponse sous 48 heures" : der.qui === "client" ? "votre message est arrivé" : "tout est gardé ici"); ul.textContent = ""; ul.hidden = !L.length;
        var M = tout ? L : L.slice(-4); if(M.length < L.length) ul.appendChild(h("li", {c:"av"}, h("button", {type:"button", onclick:function(){ tout = true; peindre(); }}, "Voir les " + (L.length - M.length) + " messages précédents")));
        M.forEach(function(e){ ul.appendChild(bulle(e, neuf && neuf.indexOf(e.id) >= 0)); }); bas.textContent = typo(der && der.qui === "client" ? "La réponse arrive ici et par mail, sous 48 heures." : "Vous pouvez aussi répondre directement à nos mails : tout se retrouve ici.".replace("nos", F ? "nos" : "mes")); }
      peindre();
      var ta = h("textarea", {name:"texte", id:"pj-msg", rows:"1", placeholder:L.length ? "Votre réponse" : "Votre message", "aria-label":"Votre message"}), i = h("input", {type:"file", multiple:true, accept:"image/*,.pdf,.svg,.ai,.eps,.psd,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.csv,.txt,.zip", "aria-label":"Joindre des fichiers"}), jl = h("ul", {c:"pj-jo", hidden:true}), er = h("p", {c:"pj-er", role:"alert", hidden:true}), bt = h("button", {c:"pj-en", type:"submit", "aria-label":"Envoyer", disabled:true}, h("span", null, "Envoyer"), fl()), cle = "pj-m-" + (D.jeton || ""), enC = 0;
      var f = h("form", {c:"pj-co", novalidate:true}, jl, ta, h("div", null, h("label", {c:"pj-tr"}, i, tr(), h("span", null, "Joindre")), bt)); x.appendChild(f); x.appendChild(er); x.appendChild(bas);
      if(api) try{ ta.value = localStorage.getItem(cle) || ""; }catch(e){}
      function haut_(){ ta.style.height = "auto"; ta.style.height = Math.min(320, ta.scrollHeight) + "px"; bt.disabled = !!enC || ta.value.trim().length < 2 && !J.length; } ta.addEventListener("input", function(){ haut_(); try{ localStorage.setItem(cle, ta.value); }catch(e){} }); requestAnimationFrame(haut_);
      ta.addEventListener("keydown", function(e){ if(e.key === "Enter" && (e.metaKey || e.ctrlKey) && !bt.disabled){ e.preventDefault(); f.requestSubmit(); } });
      function dire(t){ er.textContent = t ? typo(t) : ""; er.hidden = !t; }
      function joints(){ jl.textContent = ""; jl.hidden = !J.length && !enC; J.forEach(function(q){ jl.appendChild(h("li", null, h("span", null, q.nom), h("button", {type:"button", "aria-label":"Retirer " + q.nom, onclick:function(){ J.splice(J.indexOf(q), 1); joints(); if(api) api({action:"retirer", id:q.id, fil:true}); }}, "Retirer"))); }); if(enC) jl.appendChild(h("li", {c:"att"}, h("span", null, enC > 1 ? enC + " fichiers arrivent…" : "Le fichier arrive…"))); haut_(); }
      i.addEventListener("change", function(){ if(!api) return; dire(""); var A = [].slice.call(i.files); i.value = ""; enC += A.length; joints(); A.reduce(function(p, g){ return p.then(function(){ return alleger(g); }).then(function(q){ return api({action:"joindre", fil:true, nom:q.nom, contenu:q.contenu}); }).then(function(r){ if(r.erreur) dire(r.erreur); else { J.push(r.piece); D.fichiers = r.fichiers; } }, function(e){ dire(typeof e === "string" ? e : g.name + " n'est pas passé. Réessayez."); }).then(function(){ enC--; joints(); }); }, Promise.resolve()); });
      f.addEventListener("submit", function(e){ e.preventDefault(); if(!api || bt.disabled) return; dire(""); var t = ta.value.trim(), P = J.slice(), prov = {id:-1, qui:"client", le:new Date().toISOString(), texte:t || (P.length > 1 ? "Des fichiers, sans texte." : "Un fichier, sans texte."), pieces:P, att:1}; L.push(prov); ta.value = ""; J = []; joints(); peindre([-1]); bt.disabled = true;
        function rate(m){ L.splice(L.indexOf(prov), 1); ta.value = t; J = P; joints(); peindre(); dire(m || "Le message n'est pas parti. Réessayez."); }
        api({action:"question", texte:t, pieces:P.map(function(q){ return q.id; })}).then(function(r){ if(r.erreur) return rate(r.erreur); try{ localStorage.removeItem(cle); }catch(e){} L = D.fil = r.fil || L; prov.att = 0; peindre(); vivre(); }, function(){ rate(); }); });
      /* page ouverte : la réponse se pose toute seule dans le fil */
      function vivre(){ clearInterval(question.t); if(!api) return; var n = 0; question.t = setInterval(function(){ if(!x.isConnected || ++n > 160) return clearInterval(question.t); if(document.hidden || bt.disabled && ta.value.trim().length > 1) return; api({action:"fil"}).then(function(r){ var N = r.fil || []; if(!N.length || N.length <= L.length || !x.isConnected) return; var vus = L.map(function(e){ return e.id; }); L = D.fil = N; peindre(N.filter(function(e){ return vus.indexOf(e.id) < 0; }).map(function(e){ return e.id; })); }, function(){}); }, 15000); }
      if(L.length) vivre();
      /* une réponse l'attend : un raccourci en haut de page */
      if(der && der.qui === "toi" && der.le > (s.fil_vu || "")){ var pr = racine.querySelector(".pj-1"); if(pr) pr.appendChild(h("button", {c:"pj-mr", type:"button", onclick:function(){ x.scrollIntoView({block:"start", behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"}); }}, h("span", null, h("b", null, moiE === "Fill" ? "Fill vous a écrit" : "Ewen vous a écrit"), h("small", null, String(der.texte).slice(0, 120))), fl())); }
    }
    function pied(){ racine.appendChild(h("footer", null, h("p", null, h("b", null, "Ewen Soupault"), F ? "Fill, un service de Studio ES" : "Studio ES"), h("p", null, h("a", {href:"tel:+33651222107"}, "06 51 22 21 07"), h("a", {href:"mailto:contact@studioes.fr"}, "contact@studioes.fr"), h("a", {href:CAL, target:"_blank", rel:"noopener"}, "Prendre rendez-vous")))); }
  }
  G.PageProjet = {rendre:rendre, JALONS:JALONS, QUESTIONS:QUESTIONS, commande:commande};
})(typeof window !== "undefined" ? window : globalThis);
