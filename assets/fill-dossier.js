/* mesure d'audience sans cookie (GoatCounter, compte studioes), seulement sur dossiers.studioes.fr : l'adresse comptée ne contient jamais la clé (#k=…) */
(function(){ var ici = document.currentScript && document.currentScript.src; if(!ici) return; var m = document.createElement("script"); m.src = new URL("mesure.js?v=2", ici).href; document.head.appendChild(m); })(); /* parcours du lecteur : voir mesure.js */
(function(){ if(location.hostname !== "dossiers.studioes.fr" || window.__gc || /[?&]moi(&|$)/.test(location.search)) return; window.__gc = 1; var g = document.createElement("script"); g.async = true; g.src = "https://gc.zgo.at/count.js"; g.dataset.goatcounter = "https://studioes.goatcounter.com/count"; document.head.appendChild(g); })();
function evenement(nom){ try { if(window.goatcounter && goatcounter.count) goatcounter.count({path: nom + location.pathname, title: nom, event: true}); } catch(e){} }
/* Dossiers de prospection Fill.
   Lit ./data.json (préparé pour une structure) et les formules publiques de fill.studioes.fr (window.TANDEM),
   qui restent la seule source des prix et des unités. Aucun prix privé n'apparaît ici. */
(function(){
  "use strict";
  var MOIS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
  var FILL = "https://fill.studioes.fr";
  var RDV = "https://cal.com/studioes/30min";
  var app = document.getElementById("app");
  var reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function url(s){ s = String(s || ""); return /^https:\/\//i.test(s) ? s.replace(/["'()\\\s]/g, encodeURIComponent) : ""; }
  function mailOk(s){ return /^[^@\s"<>]+@[^@\s"<>]+\.[^@\s"<>]+$/.test(String(s || "")); }
  function nb(n){ return Math.round(n).toLocaleString("fr-FR").replace(/ | /g, " "); }
  function dateFr(s){ var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? (+m[3] === 1 ? "1er" : +m[3]) + " " + MOIS[+m[2]-1] + " " + m[1] : ""; }
  function lettres(t){ var k = 0; return esc(t).split(" ").map(function(m){ return '<span class="m" style="--k:' + (k++) + '">' + m + '</span>'; }).join(" "); }
  function ar(){ return '<span class="ar"><svg viewBox="0 0 16 16"><path d="M3 8h10M9 4l4 4-4 4"/></svg></span>'; }
  function coche(){ return '<svg viewBox="0 0 18 18"><path d="M3.5 9.5l3.5 3.5 7.5-8"/></svg>'; }
  function lienExt(){ return '<svg viewBox="0 0 14 14"><path d="M5 2h7v7M12 2L4.5 9.5"/></svg>'; }
  var LOGO = '<svg viewBox="0 0 1376 720" role="img" aria-label="Fill"><g class="lg-fi"><path d="M100 700V262C100 158 168 90 274 90H300V214H282C246 214 224 236 224 274V700Z"/><rect x="18" y="330" width="282" height="104" rx="8"/><rect x="360" y="330" width="124" height="370" rx="8"/><circle cx="422" cy="178" r="72"/></g><g stroke-width="96"><path class="lg-l1" pathLength="1" d="M560 655C590 540 672 260 732 144C762 74 854 59 860 120C866 234 800 400 660 570C630 620 640 668 710 664C750 662 763 640 788 600"/><path class="lg-l2" pathLength="1" d="M788 600C818 540 900 260 960 144C990 74 1082 59 1088 120C1094 234 1028 400 888 570C858 620 868 668 938 664C1038 660 1088 615 1188 612C1258 610 1288 600 1318 575"/></g></svg>';

  /* Repli si fill.studioes.fr ne répond pas : offre du 13 novembre 2026 (Essentiel 490 €/mois, 15 unités ; Régulier 990, 35 ; Soutenu 1 890, 75 ; unité 39 € ;
     aucune mise en place ; Relais 690 € par semaine ou 2 490 € par mois). */
  var REPLI = {formules:[
    {id:"essentiel", nom:"Essentiel", prix:490, unites:15, court:"présence entretenue", mise_en_place:0, suivi:"Point de 30 minutes chaque trimestre", points:["Site et réseaux entretenus","Demandes courantes en 2 jours ouvrés","Un point de suivi par trimestre"]},
    {id:"regulier", nom:"Régulier", prix:990, unites:35, court:"présence chaque semaine", mise_en_place:0, suivi:"Point de 30 minutes chaque mois", points:["Site, réseaux et lettre d’information","Demandes courantes en 2 jours ouvrés","Un point de suivi par mois"]},
    {id:"soutenu", nom:"Soutenu", prix:1890, unites:75, court:"production soutenue", mise_en_place:0, suivi:"Point toutes les deux semaines", points:["Demandes courantes en 1 jour ouvré","Créations en 3 jours ouvrés","Deux urgences par mois incluses"]}],
    relais:{nom:"Relais", prix_semaine:690, unites_semaine:20, semaines_min:2, prix_mois:2490, promesse:"Pendant une absence, la communication continue.", points:["Opérationnel sous 24 h après l’accord","Urgences sans majoration","Passation complète au retour"]},
    catalogue:[], unite_sup:39};
  var NOMS = {post:"Publication", actu:"Actualité du site", agenda:"Agenda en ligne", presse:"Communiqué de presse", news:"Lettre d’information", page:"Page du site", gabarit:"Visuel sur gabarit", affiche:"Affiche", flyer:"Flyer ou programme", bulletin:"Page de bulletin", photo:"Reportage photo", point:"Point de suivi", moder:"Suivi des commentaires"};

  function offre(){ var o = window.TANDEM && window.TANDEM.offre; return (o && o.formules && o.formules.length) ? o : REPLI; }
  function unitesDe(type, O){ var c = (O.catalogue || []).filter(function(x){ return x.id === type; })[0]; if(c) return c.u; return {post:1, actu:1, agenda:1, presse:2, news:3, page:3, gabarit:1, affiche:4, flyer:3, bulletin:2, photo:13, point:1, moder:4}[type] || 1; }
  function nomType(type, O){ var c = (O.catalogue || []).filter(function(x){ return x.id === type; })[0]; return NOMS[type] || (c && c.nom) || "Demande"; }

  /* dossier chiffré : data.json est une enveloppe AES-GCM, la clé suit le #k= du lien envoyé (elle ne quitte jamais le navigateur) */
  var CLE = (/[#&]k=([A-Za-z0-9_-]{16,})/.exec(location.hash) || [])[1] || "";
  function b64(s){ s = s.replace(/-/g, "+").replace(/_/g, "/"); while(s.length % 4) s += "="; var t = atob(s), a = new Uint8Array(t.length); for(var i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; }
  function ouvrir(u){ return fetch(u, {cache:"no-store"}).then(function(r){ if(!r.ok) throw new Error("absent"); return r.json(); }).then(function(j){
    if(!j || !j.enc) return j;
    if(!CLE || !(window.crypto && crypto.subtle)) throw new Error("cle");
    return crypto.subtle.importKey("raw", b64(CLE), "AES-GCM", false, ["decrypt"]).then(function(k){ return crypto.subtle.decrypt({name:"AES-GCM", iv:b64(j.iv)}, k, b64(j.ct)); })
      .then(function(p){ return JSON.parse(new TextDecoder().decode(p)); }, function(){ throw new Error("cle"); }); }); }
  /* ancres internes : la page défile sans réécrire le # de l'adresse, qui peut porter la clé du dossier */
  function ancres(r){ r.addEventListener("click", function(ev){ var a = ev.target.closest('a[href^="#"]'); if(!a || ev.defaultPrevented) return; var t = document.getElementById(a.getAttribute("href").slice(1)); if(!t) return;
    ev.preventDefault(); t.scrollIntoView({behavior:reduit ? "auto" : "smooth", block:"start"}); }); }

  function charger(){
    ouvrir("data.json")
      .then(function(d){ rendre(d); })
      .catch(function(e){ if(e && e.message === "cle"){ app.innerHTML = '<div class="erreur"><h2>Lien incomplet.</h2><p class="lead">Lien incomplet : utilisez le lien reçu par e-mail.</p></div>'; return; }
        app.innerHTML = '<div class="erreur"><h2>Ce dossier n’est plus disponible.</h2><p class="lead">Écrivez à <a href="mailto:contact@studioes.fr">contact@studioes.fr</a> ou retrouvez Fill sur <a href="' + FILL + '">fill.studioes.fr</a>.</p></div>'; });
  }

  function rendre(D){
    var O = offre();
    var coll = D.type !== "entreprise";
    var CONCRET = { essentiel: "5 publications, 4 actualités, 2 événements à l’agenda, 1 lettre d’information et 1 story", regulier: "10 publications, 6 actualités, 4 événements à l’agenda, 1 lettre d’information, 1 affiche et 2 déclinaisons", soutenu: "12 pages de bulletin, 16 publications, 10 actualités, 2 lettres d’information et 1 affiche" };
    var profil = coll ? "collectivite" : "entreprise";
    document.title = (D.nom || "Votre dossier") + " · Fill";
    var items = (D.mois && D.mois.items) || [];
    var total = items.reduce(function(a, x){ return a + unitesDe(x.type, O) * (x.n || 1); }, 0);
    var fid = D.formule || (total <= 10 ? "essentiel" : total <= 22 ? "regulier" : "soutenu");
    var F = fid === "relais" ? null : (O.formules.filter(function(x){ return x.id === fid; })[0] || O.formules[0]);
    var R = O.relais || REPLI.relais;
    var rdv = (D.contact && url(D.contact.rdv)) || RDV;
    var mail = (D.contact && mailOk(D.contact.mail)) ? D.contact.mail : "contact@studioes.fr";
    var k = 0, h = [];
    /* en bref : trois lignes en tête (ce que nous avons vu, ce que Fill propose, pour avancer) ; D.resume [vu, propose] les remplace si le dossier les donne */
    function prixFr(n){ return Number(n).toLocaleString("fr-FR").replace(/\u202f/g, "\u00a0") + "\u00a0€"; }
    function resume(){
      var R0 = Array.isArray(D.resume) ? D.resume : [], C = D.constats || [];
      var ETQ = { absent: "Absent", moyen: "À reprendre", bien: "Bien" };
      /* 1. ce que nous avons vu : les constats en pastilles (titre et état), le détail reste plus bas */
      var lv = [];
      if(D.signal && D.signal.titre) lv.push('<li class="eb-sig"><i></i>' + esc(D.signal.type === "recrutement" ? "Vous recrutez : " + D.signal.titre.replace(/\s*\(H\/F\)\s*$/i, "") : D.signal.titre) + '</li>');
      C.forEach(function(c){ if(c.titre) lv.push('<li class="' + esc(c.etat || "moyen") + '"><i></i><span>' + esc(c.titre) + '</span><em>' + (ETQ[c.etat] || ETQ.moyen) + '</em></li>'); });
      var t1 = R0[0] ? '<p>' + esc(R0[0]) + '</p>' : (lv.length ? '<ul>' + lv.join("") + '</ul>' : "");
      /* 2. ce que nous avons préparé : le nombre de pièces du mois, par type */
      var t2 = "";
      if(items.length){
        var par = {}, ordre = [], nb = 0;
        items.forEach(function(x){ var q = x.n || 1; nb += q; if(!par[x.type]){ par[x.type] = 0; ordre.push(x.type); } par[x.type] += q; });
        t2 = '<p class="eb-gros">' + nb + '<small> pièce' + (nb > 1 ? 's' : '') + ' prête' + (nb > 1 ? 's' : '') + '</small></p><p class="eb-det">' + ordre.map(function(t){ var nm = nomType(t, O).toLowerCase(); return par[t] + '\u00a0' + esc(par[t] > 1 && !/s$/.test(nm) ? nm.replace(/^(\S+)/, "$1s") : nm); }).join(" · ") + '</p>';
      }
      /* 3. pour commencer : la première commande et son prix si le dossier la donne, sinon la formule */
      var PC = D.premiereCommande, t3;
      if(PC && PC.prix){ t3 = '<p class="eb-gros">' + prixFr(PC.prix) + '</p><p class="eb-det">' + esc(PC.texte || "sans abonnement") + '</p>'; }
      else { t3 = '<p>' + esc(R0[1] || (fid === "relais" ? "Fill Relais, " + prixFr(R.prix_semaine) + " par semaine : la communication courante continue pendant l’absence, et la passation est prête à l’arrivée." : "Fill " + F.nom + ", " + prixFr(F.prix) + " par mois : la communication courante " + (coll ? "de la commune" : "de votre structure") + " (site, réseaux, lettre d’information, affiches), à prix fixe.")) + '</p>'; }
      t3 += '<a class="eb-rdv" href="' + esc(rdv) + '" target="_blank" rel="noopener">En parler 15 minutes</a>';
      var T = [["Ce que nous avons vu", t1, "vu"], ["Ce que nous avons préparé", t2, "mois"], ["Pour commencer", t3, "formule"]].filter(function(x){ return x[1]; });
      return '<div class="enbref rv">' + T.map(function(x, n){ return '<div class="eb eb' + (n + 1) + '"><h2><a href="#' + x[2] + '">' + x[0] + '</a></h2>' + x[1] + '</div>'; }).join("") + '</div>';
    }

    /* en-tête */
    h.push('<header class="hd" id="hd"><div class="w"><a class="lg" href="' + FILL + '" aria-label="Fill">' + LOGO + '</a><a class="bt sm" href="' + esc(rdv) + '" target="_blank" rel="noopener">Rendez-vous' + ar() + '</a></div><div class="hd-prog" aria-hidden="true"><i></i></div></header>');

    /* PIÈCES D'ABORD (dossier avec première commande) : le prospect a lu « j'ai préparé… » dans le message, il doit trouver les pièces
       entières dès l'ouverture, puis le prix, puis comment dire oui. Le reste (constats, abonnement) passe après, en court. */
    var PC0 = D.premiereCommande;
    if(PC0 && PC0.prix && items.length && fid !== "relais"){ piecesDabord(PC0); return fin(); }

    /* couverture */
    var rac = [["vu","Ce que nous avons vu"], ["fonctionnement","Comment ça marche"]];
    if(items.length) rac.push(["mois","Un mois avec Fill"]);
    rac.push(["formule", fid === "relais" ? "Relais" : "La formule"], ["echange","En parler"]);
    h.push('<section class="couv"><svg class="fil-fond" viewBox="0 0 900 700" aria-hidden="true"><path pathLength="1" d="M60 640C150 460 260 120 360 90C470 58 520 190 430 330C360 440 300 560 390 600C500 650 610 470 700 330C760 240 820 220 860 260"/></svg><div class="w">' +
      '<p class="pour"><i></i>Préparé pour ' + esc(D.nom) + '</p>' +
      '<h1>' + lettres(D.titre || "Votre communication,") + '<span class="it">' + (D.sousTitre ? esc(D.sousTitre) : 'sans perdre le <u>fil</u>.') + '</span></h1>' +
      '<p class="accroche rv">' + esc(D.accroche) + '</p>' +
      resume() +
      '<ul class="raccourcis rv" style="--k:1">' + rac.map(function(r, n){ return '<li><a href="#' + r[0] + '"><b>' + (n + 1) + '</b>' + esc(r[1]) + '</a></li>'; }).join("") + '</ul>' +
      '<p class="prepare rv" style="--k:2">Dossier préparé le ' + dateFr(D.date) + (D.ville ? ', pour ' + esc(D.ville) : '') + '.</p>' +
      '</div></section>');

    /* constats (et signal en tête) */
    var sig = "";
    if(D.signal && (D.signal.titre || D.signal.texte)){
      var icon = D.signal.type === "recrutement" ? '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5"/>' : '<path d="M12 3v10M12 17v.5"/><circle cx="12" cy="12" r="10"/>';
      sig = '<div class="signal rv"><span class="ico"><svg viewBox="0 0 24 24">' + icon + '</svg></span><div><b>' + esc(D.signal.titre) + '</b><p>' + esc(D.signal.texte) + '</p>' + (url(D.signal.lien) ? '<a class="src" href="' + esc(url(D.signal.lien)) + '" target="_blank" rel="noopener">Voir l’annonce</a>' : '') + '</div></div>';
    }
    h.push('<section class="fe sable" id="vu"><div class="w">' + sig + (sig ? '<div style="height:56px"></div>' : '') +
      '<h2 class="rv">Ce que nous avons vu<span class="it">en ligne, <u>sans rien demander</u>.</span></h2>' +
      '<p class="lead rv">' + esc(D.introConstats || (coll ? "La communication d’une commune se lit en grande partie en ligne : site, réseaux, bulletin, agenda. Voici ce qui ressort aujourd’hui." : "Votre communication se lit en grande partie en ligne. Voici ce qui ressort aujourd’hui.")) + '</p>' +
      '<div class="constats">' + (D.constats || []).map(function(c, n){
        var et = {bien:"Tenu", moyen:"À reprendre", absent:"Absent"}[c.etat] || "À reprendre";
        return '<article class="cs ' + esc(c.etat || "moyen") + ' rv" style="--k:' + n + '"><span class="et"><i></i>' + et + '</span><h3>' + esc(c.titre) + '</h3><p>' + esc(c.texte) + '</p>' + (url(c.lien) ? '<a class="voir" href="' + esc(url(c.lien)) + '" target="_blank" rel="noopener">Voir la page ' + lienExt() + '</a>' : '') + '</article>';
      }).join("") + '</div></div></section>');

    /* fonctionnement */
    h.push('<section class="fe sable" id="fonctionnement"><div class="w"><h2 class="rv">Vous demandez,<span class="it">Fill s’occupe <u>du reste</u>.</span></h2>' +
      '<div class="etapes">' + [
        ["Vous demandez", "Quelques lignes et une photo, à une seule adresse. Pas de brief à rédiger.", "Confirmation sous 24 h ouvrées"],
        ["Fill produit", "La même annonce, mise en forme pour chaque canal.", "Courant : 1 à 2 jours ouvrés"],
        ["Vous validez", "Une épreuve à relire : rien ne part sans votre accord.", "Deux allers-retours compris"],
        ["C’est publié", "Sur vos canaux, ou en fichiers prêts à imprimer.", "Les fichiers sources vous restent"]
      ].map(function(e, n){ return '<div class="etp rv" style="--k:' + n + '"><b>' + e[0] + '</b><span>' + e[1] + '</span><em>' + e[2] + '</em></div>'; }).join("") + '</div></div></section>');

    /* un mois avec Fill */
    if(items.length){
      h.push('<section class="fe lav" id="mois"><div class="w">' +
        '<h2 class="rv">Un mois avec Fill<span class="it">à partir de <u>votre actualité</u>.</span></h2>' +
        '<p class="lead rv">' + esc(((D.mois && D.mois.intro) || "Un exemple construit avec ce qui est réellement annoncé chez vous.").replace(/\s*Chaque demande a sa valeur en unités, la même dans toutes les formules\./, "")) + '</p>' +
        '<div class="mois" id="moisL"><svg class="fil" aria-hidden="true"><defs><linearGradient id="gfil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B8A4FF"/><stop offset="1" stop-color="#FF8A6B"/></linearGradient></defs><path class="base"/><path class="trace"/></svg>' +
        items.map(function(x, n){ var u = unitesDe(x.type, O) * (x.n || 1);
          return '<article class="it-m rv" style="--k:' + (n % 4) + '"><span class="ty">' + esc(nomType(x.type, O)) + (x.n > 1 ? ' × ' + x.n : '') + (x.semaine ? '<span class="sem">· semaine ' + esc(x.semaine) + '</span>' : '') + '</span><h3>' + esc(x.titre) + '</h3><span class="u">' + u + ' unité' + (u > 1 ? 's' : '') + '</span>' + (x.texte ? '<p>' + esc(x.texte) + '</p>' : '') + '</article>'; }).join("") +
        '</div>' +
        '<div class="bilan rv"><div class="ch">' + (F ? '<b>' + esc(F.nom) + '</b><span>' + (total > F.unites ? 'ce mois dépasse un peu la formule : ' : 'ce mois tient dans la formule : ') + total + ' unités sur ' + F.unites + '</span>' : '<b data-compte="' + total + '">' + total + '</b><span>unité' + (total > 1 ? 's' : '') + ' ce mois-ci</span>') + '</div>' +
        (F ? '<div class="jauge" role="img" aria-label="' + total + ' unités sur ' + F.unites + '"><i data-ratio="' + Math.min(1, total / F.unites).toFixed(3) + '"></i></div>' : '') +
        '<p>' + esc((F && total > F.unites) ? "Ce mois dépasse le quota de " + (total - F.unites) + " unité" + (total - F.unites > 1 ? "s" : "") + " : elles sont proposées à " + (O.unite_sup || 39) + " € l’unité, ou reportées au mois suivant, toujours avec votre accord écrit." : (D.mois && D.mois.note) || "Les unités non utilisées se reportent sur le mois suivant. Rien n’est produit au-delà sans votre accord écrit.") + '</p></div>' +
        '</div></section>');
    }

    /* formule */
    var carte, cote;
    if(fid === "relais"){
      carte = '<div class="fo-c rv"><span class="rec">Pendant le recrutement</span><p class="nom">Relais</p><p class="court">' + esc(R.promesse || "Pendant une absence, la communication continue.") + '</p>' +
        '<div class="prix"><b>' + nb(R.prix_semaine) + '</b><sup>€</sup><span>par semaine, ' + (R.semaines_min || 2) + ' semaines minimum</span></div>' +
        '<ul>' + (R.points || []).map(function(p){ return '<li>' + coche() + esc(p) + '</li>'; }).join("") + '<li>' + coche() + (R.unites_semaine || 12) + ' unités par semaine</li></ul>' +
        (D.pourquoi ? '<p class="pq">' + esc(D.pourquoi) + '</p>' : '') +
        '<div class="bts" data-suite><a class="bt" href="' + esc(rdv) + '" target="_blank" rel="noopener">Prendre rendez-vous' + ar() + '</a><a class="bt clair" href="' + FILL + '/relais/" target="_blank" rel="noopener">Relais en détail' + ar() + '</a></div></div>';
      cote = '<div><div class="eng rv" style="--k:1"><div><b>' + nb(R.prix_mois || 2490) + ' €</b><span>par mois, au-delà d’un mois</span></div><div><b>24 h</b><span>pour démarrer, après votre accord</span></div></div>' +
        '<p class="note rv" style="--k:2">Si le poste reste ouvert ou n’est finalement pas pourvu, l’abonnement Régulier prend le relais à partir de ' + nb((O.formules[1] || REPLI.formules[1]).prix) + ' € par mois. ' + (coll ? "Facture mensuelle à terme échu, déposée sur Chorus Pro." : "Réglé à l’avance, chaque semaine ou chaque mois, par virement automatique (IBAN sur la facture) ou par carte.") + ' TVA non applicable, ' + (new Date().getFullYear() >= 2027 ? 'art. L. 233-3 du CIBS' : 'art. 293 B du CGI') + '.</p></div>';
    } else {
      carte = '<div class="fo-c rv"><span class="rec">La formule qui vous correspond</span><p class="nom">' + esc(F.nom) + '</p><p class="court">' + esc(F.court || "") + '</p>' +
        '<div class="prix"><b>' + nb(F.prix) + '</b><sup>€</sup><span>par mois</span></div>' + (CONCRET[F.id] ? '<p class="cc">Par exemple ' + CONCRET[F.id] + ' par mois.</p>' : '') +
        '<ul><li>' + coche() + '<span><b>' + F.unites + ' unités</b> par mois</span></li>' + (F.points || []).map(function(p){ return '<li>' + coche() + esc(p) + '</li>'; }).join("") + '</ul>' +
        (D.pourquoi ? '<p class="pq">' + esc(D.pourquoi) + '</p>' : '') +
        '<div class="bts" data-suite><a class="bt" href="' + esc(rdv) + '" target="_blank" rel="noopener">Prendre rendez-vous' + ar() + '</a>' + (coll ? '' : '<a class="bt clair" href="' + FILL + '/espace/?formule=' + F.id + '&amp;type=entreprise#ouverture" target="_blank" rel="noopener">Ouvrir mon espace' + ar() + '</a>') + '<a class="lien-s" href="' + FILL + '/simulateur/?profil=' + profil + '" target="_blank" rel="noopener">Ajuster dans le simulateur</a></div></div>';
      cote = '<div><div class="eng rv" style="--k:1"><div><b>1<sup>er</sup> mois</b><span>Sans engagement</span><em>Vous arrêtez à son terme, sans rien devoir de plus</em></div><div><b>Puis 6 mois</b><span>Comptés depuis le premier mois</span><em>Une seule mensualité, rien d’autre à régler</em></div></div>' +
        '<p class="note rv" style="--k:2">Ensuite, l’abonnement se résilie chaque mois avec un mois de préavis. Unité supplémentaire : ' + (O.unite_sup || 39) + ' €, jamais sans accord écrit. ' + (coll ? "Facture mensuelle à terme échu, déposée sur Chorus Pro." : "L’abonnement se règle chaque mois à l’avance, par virement automatique (virement permanent programmé depuis votre banque, IBAN sur la facture) ou par carte en ligne, avec le lien de paiement personnel indiqué sur chaque facture : l’abonnement démarre le jour du premier règlement, qui fixe sa date anniversaire ; les unités de chaque période sont créditées à cette date, une fois la mensualité réglée.") + ' TVA non applicable, ' + (new Date().getFullYear() >= 2027 ? 'art. L. 233-3 du CIBS' : 'art. 293 B du CGI') + '.</p></div>';
    }
    h.push('<section class="fe blanc" id="formule"><div class="w"><h2 class="rv">' + (fid === "relais" ? 'Le poste attend,<span class="it">la <u>communication</u> continue.</span>' : 'Un prix fixe,<span class="it">chaque <u>mois</u>.</span>') + '</h2>' +
      '<p class="lead rv">' + (fid === "relais" ? "Le temps de recruter, puis de former la personne recrutée : publications, site, affiches et presse continuent, et la passation est préparée." : "Une seule adresse pour vos demandes, une épreuve à valider avant chaque publication, les fichiers sources qui restent à vous.") + ' Demandes, épreuves et unités se suivent dans l’<a href="' + FILL + '/espace/" target="_blank" rel="noopener">Espace Fill</a>.</p>' +
      '<div class="fo">' + carte + cote + '</div></div></section>');
    /* recrutement : les formules d'abonnement restent visibles, pour qui voudrait plus léger ou plus durable */
    if(fid === "relais"){
      h.push('<section class="fe" id="autres"><div class="w"><h2 class="rv">Plus léger,<span class="it">ou <u>plus durable</u>.</span></h2>' +
        '<p class="lead rv">Relais couvre toute la communication courante pendant la vacance. Si vous préférez ne confier qu’une partie du travail, ou garder un appui une fois la personne recrutée, les abonnements Fill fonctionnent de la même façon, au mois.</p>' +
        '<div class="aut">' + O.formules.map(function(f, i){ return '<div class="aut-c rv" style="--k:' + i + '"><p class="nom">' + esc(f.nom) + '</p>' + (f.court ? '<p class="court">' + esc(f.court) + '</p>' : '') +
          '<p class="px"><b>' + nb(f.prix) + '&nbsp;€</b><span>par mois, ' + f.unites + '&nbsp;unités</span></p></div>'; }).join("") + '</div>' +
        '<div class="bts rv"><a class="bt clair" href="' + FILL + '/formules/" target="_blank" rel="noopener">Comparer les formules' + ar() + '</a><a class="bt clair" href="' + FILL + '/simulateur/?profil=' + profil + '" target="_blank" rel="noopener">Estimer dans le simulateur' + ar() + '</a></div></div></section>');
    }

    /* secteur public ou entreprise */
    var pts = coll ? [
      ["Neutralité et périodes électorales", "Les règles de communication des collectivités sont appliquées, y compris en période préélectorale."],
      ["Un achat simple", "Une année d’abonnement reste en principe sous le seuil de dispense de procédure (60 000 € HT) : pas d’appel d’offres à lancer."],
      ["Chorus Pro", "Facturation mensuelle déposée sur Chorus Pro, sans avance demandée."],
      ["Vos accès restent à vous", "Comptes, site et fichiers sources restent la propriété de la collectivité."]
    ] : [
      ["Un seul interlocuteur", "Les demandes arrivent à une adresse, chacune est confirmée sous 24 heures ouvrées."],
      ["Rien sans validation", "Une épreuve à relire avant chaque publication, deux allers-retours compris."],
      ["Un prix connu d’avance", "Un montant fixe chaque mois, aucune unité facturée sans accord écrit."],
      ["Vos accès restent à vous", "Comptes, site et fichiers sources restent votre propriété."]
    ];
    h.push('<section class="fe encre" id="cadre"><div class="w"><h2 class="rv">' + (coll ? 'Les règles du secteur public<span class="it">sont <u>prises en compte</u>.</span>' : 'Un cadre clair<span class="it">dès le <u>premier mois</u>.</span>') + '</h2>' +
      '<div class="pts">' + pts.map(function(p, n){ return '<div class="pt rv" style="--k:' + n + '"><i></i><b>' + esc(p[0]) + '</b><span>' + esc(p[1]) + '</span></div>'; }).join("") + '</div></div></section>');

    /* questions */
    var faq = (D.faq || []).concat([
      {q:"Comment se passe le démarrage ?", r:fid === "relais" ? "La veille : votre accord et le nom de la personne qui valide. Le premier jour : un brief de cinq minutes, ou une visio si vous préférez, puis les comptes à nous ouvrir. Le deuxième jour : les premières publications." : "Un premier échange de 30 minutes, puis les accès, les gabarits à vos couleurs et le calendrier du trimestre. Les demandes courantes sont livrées en " + (F.delai || "2 jours ouvrés") + "."},
      {q:"Que se passe-t-il si un mois est plus chargé ?", r:"Les unités non utilisées se reportent sur le mois suivant. Au-delà du quota, rien n’est produit sans votre accord écrit."},
      {q:"Qui traite les demandes ?", r:"Ewen Soupault, qui pratique la communication territoriale depuis 2020. Vous avez un seul interlocuteur, du premier échange à la publication."}
    ]);
    h.push('<section class="fe blanc" id="questions"><div class="w"><h2 class="rv">Questions<span class="it">les plus <u>fréquentes</u>.</span></h2><div class="faq">' +
      faq.map(function(x, n){ return '<details class="rv" style="--k:' + (n % 4) + '"><summary>' + esc(x.q) + '<i aria-hidden="true"></i></summary><div class="r">' + esc(x.r) + '</div></details>'; }).join("") + '</div></div></section>');

    /* échange */
    h.push('<section class="fe encre" id="echange"><div class="w ech"><div><h2 class="rv">On en parle<span class="it"><u>trente minutes</u> ?</span></h2>' +
      '<div class="qui rv" style="--k:1"><img src="' + FILL + '/assets/img/ewen-s.webp" alt="" width="64" height="64" loading="lazy"><p><b>Ewen Soupault</b> traite chaque demande. Fill est un service de Studio ES, en Bretagne.</p></div></div>' +
      '<div class="bts rv" style="--k:2"><a class="bt clair" href="' + esc(rdv) + '" target="_blank" rel="noopener">Prendre rendez-vous' + ar() + '</a><a class="bt clair" href="mailto:' + esc(mail) + '?subject=' + encodeURIComponent("Fill, " + (D.nom || "")) + '">Écrire un message' + ar() + '</a></div></div></section>');
    h.push('<footer class="pied"><div class="w"><span>Fill · un service <a href="https://studioes.fr">Studio ES</a> · TVA non applicable, ' + (new Date().getFullYear() >= 2027 ? 'art. L. 233-3 du CIBS' : 'art. 293 B du CGI') + '</span><span><a href="' + FILL + '">fill.studioes.fr</a> · <a href="' + FILL + '/conditions/">Conditions</a> · <a href="https://studioes.fr/conditions/">Mentions légales</a></span></div></footer>');

    return fin();

    function fin(){
    app.innerHTML = h.join("");
    /* un bon de commande existe pour ce dossier : il devient l'action principale, avec la même clé */
    fetch("commande/data.json", {method:"HEAD", cache:"no-cache"}).then(function(r){
      var z = app.querySelector("[data-suite]"); if(!r.ok || !z) return;
      var rv = z.querySelector(".bt"); if(rv) rv.className = "bt clair";
      z.insertAdjacentHTML("afterbegin", '<a class="bt" href="commande/' + (location.hash || "") + '">Signer le bon de commande' + ar() + '</a>');
      var sb = z.querySelector('a[href^="commande/"]'); if(sb) sb.addEventListener("click", function(){ evenement("clic-signer"); });
    }).catch(function(){});
    /* un logo qui ne se charge pas disparaît sans laisser de cadre vide */
    app.addEventListener("error", function(ev){ var t = ev.target; if(t && t.hasAttribute && t.hasAttribute("data-lg")){ var av = t.closest(".av"); (av || t).remove(); } }, true);
    ancres(app);
    typo(app);
    animer();
    }

    /* un champ encore à fixer avec eux s'écrit [date], [heure], [salle] : il s'affiche en pastille, jamais entre crochets */
    function champs(t){ return esc(t).replace(/\[([^\]\n]{2,32})\]/g, '<span class="champ">$1</span>'); }
    function paras(t){ return String(t || "").split(/\n{2,}/).filter(Boolean).map(function(p){ return '<p>' + champs(p).replace(/\n/g, "<br>") + '</p>'; }).join(""); }
    function piece(x, n){
      var f = x.forme || ({post:"post", actu:"article", news:"article", presse:"article", page:"article", bulletin:"article"}[x.type]) || "texte", c = "";
      var page = D.page || D.nom || "", ini = (page.replace(/^(commune|mairie|ville)\s+(de\s+|d['’])/i, "").charAt(0) || "F").toUpperCase();
      if(f === "carte" || f === "invitation"){
        c = (C1 || LOGO2 ? '<div class="pc-cadre ' + f + '"><div class="pc-vis ' + f + '">' : '<div class="pc-vis ' + f + '">') + (x.sur ? '<span class="sur">' + champs(x.sur) + '</span>' : '') + '<b>' + champs(x.gros || x.titre) + '</b>' + (x.sous ? '<em>' + champs(x.sous) + '</em>' : '') +
          (x.corps ? '<div class="cp">' + paras(x.corps) + '</div>' : '') + (C1 || LOGO2 ? '</div><div class="pc-pied">' + logoImg("lg2") + (x.signature ? '<span class="sg">' + champs(x.signature) + '</span>' : '') + '</div></div>' : (x.signature ? '<span class="sg">' + champs(x.signature) + '</span>' : '') + '</div>');
      } else if(f === "post" && Array.isArray(x.posts) && x.posts.length){
        c = '<div class="pc-posts">' + x.posts.map(function(p){ return '<div class="pc-post">' + (p.quand ? '<span class="qd">' + esc(p.quand) + '</span>' : '') +
          '<div class="pp-h">' + (LOGO2 ? '<span class="av">' + logoImg("") + '</span>' : '<i>' + esc(ini) + '</i>') + '<div><b>' + esc(page) + '</b><span>' + esc(p.canal || x.canal || "Publication") + '</span></div></div>' + paras(p.texte) + '</div>'; }).join("") + '</div>';
      } else if(f === "article" && x.corps){
        c = '<div class="pc-art">' + (x.rubrique ? '<span class="rb">' + esc(x.rubrique) + '</span>' : '') + '<h4>' + champs(x.titreTexte || x.titre) + '</h4>' + paras(x.corps) + '</div>';
      } else { c = x.texte ? '<div class="pc-txt">' + paras(x.texte) + '</div>' : ''; }
      return '<article class="pc rv" id="p' + (n + 1) + '"><header><b>' + (n + 1) + '</b><div><span class="ty">' + esc(x.genre || nomType(x.type, O)) + (x.n > 1 ? ' × ' + x.n : '') + '</span><h3>' + esc(x.titre) + '</h3>' +
        (x.note ? '<p class="pc-note">' + champs(x.note) + '</p>' : '') + '</div></header>' + c + '</article>';
    }
    /* charte du prospect : {logo, couleurs:[principale, accent…], police} relevée sur son site ; elle habille les pièces, jamais le cadre Fill */
    function hexOk(c){ return /^#[0-9a-f]{6}$/i.test(c || "") ? c : ""; }
    function clair(c){ var r = parseInt(c.substr(1, 2), 16), g = parseInt(c.substr(3, 2), 16), b = parseInt(c.substr(5, 2), 16); return (r * 299 + g * 587 + b * 114) / 1000 > 150; }
    function luma(c){ return (parseInt(c.substr(1, 2), 16) * 299 + parseInt(c.substr(3, 2), 16) * 587 + parseInt(c.substr(5, 2), 16) * 114) / 1000; }
    /* la couleur la plus sombre porte les aplats, la plus claire sert d'accent */
    var CH, CO, C1, C2, LOGO2, POL;
    function lireCharte(){ CH = D.charte || {}; CO = (CH.couleurs || []).filter(hexOk).slice(0, 3).sort(function(a, b){ return luma(a) - luma(b); }), C1 = CO[0] || ""; C2 = CO[CO.length - 1] || C1; LOGO2 = url(String(CH.logo || "").replace(/^http:/i, "https:"));
      POL = /^[A-Za-z0-9 ]{2,40}$/.test(CH.police || "") ? CH.police : ""; }
    function styleCharte(){ if(!C1) return ""; var t1 = clair(C1) ? "#1A1A1A" : "#FFFFFF";
      var acc = (C2 !== C1 && Math.abs(luma(C2) - luma(C1)) > 80) ? C2 : t1;
      return ' style="--cp:' + C1 + ';--cpt:' + t1 + ';--cem:' + acc + ';--ca:' + C2 + ';--cat:' + (clair(C2) ? "#1A1A1A" : "#FFFFFF") + ';--cpf:' + (clair(C1) ? "#1A1A1A" : C1) + (POL ? ";--pol:'" + POL + "'" : "") + '"'; }
    function logoImg(cl){ return LOGO2 ? '<img class="' + cl + '" src="' + esc(LOGO2) + '" alt="" loading="lazy" referrerpolicy="no-referrer" data-lg>' : ''; }
    function piecesDabord(PC){
      lireCharte();
      if(POL){ var lk = document.createElement("link"); lk.rel = "stylesheet"; lk.href = "https://fonts.googleapis.com/css2?family=" + encodeURIComponent(POL).replace(/%20/g, "+") + ":wght@400;600;700;800&display=swap"; document.head.appendChild(lk); }
      var px = prixFr(PC.prix), objet = PC.objet || "Oui, préparez-les";
      var oui = 'mailto:' + esc(mail) + '?subject=' + encodeURIComponent(objet + " (" + (D.nom || "") + ")") + '&amp;body=' + encodeURIComponent("Bonjour,\n\nOui, vous pouvez préparer ces pièces pour " + (D.nom || "nous") + ".\n\n");
      /* couverture courte : le titre, une phrase, et les pièces en raccourcis */
      h.push('<section class="couv court"><svg class="fil-fond" viewBox="0 0 900 700" aria-hidden="true"><path pathLength="1" d="M60 640C150 460 260 120 360 90C470 58 520 190 430 330C360 440 300 560 390 600C500 650 610 470 700 330C760 240 820 220 860 260"/></svg><div class="w">' +
        '<p class="pour"><i></i>Préparé pour ' + esc(D.nom) + '</p>' +
        '<h1>' + lettres(D.titre || "Déjà prêt,") + '<span class="it">' + (D.sousTitre ? esc(D.sousTitre) : 'à <u>relire</u>.') + '</span></h1>' +
        '<p class="accroche rv">' + esc(D.accroche) + '</p>' +
        '<ul class="raccourcis rv" style="--k:1">' + items.map(function(x, n){ return '<li><a href="#p' + (n + 1) + '"><b>' + (n + 1) + '</b>' + esc(x.titre) + '</a></li>'; }).join("") +
        '<li class="rc-px"><a href="#commande"><b>€</b>' + px + ', sans abonnement</a></li></ul>' +
        '</div></section>');
      /* les pièces, entières */
      h.push('<section class="fe blanc" id="pieces"><div class="w"><div class="pcs' + (C1 ? ' charte' : '') + '"' + styleCharte() + '>' + items.map(piece).join("") + '</div>' +
        (C1 || LOGO2 ? '<p class="pcs-note rv">Pièces réalisées à partir de l’identité actuelle de votre site (logo' + (C1 ? ', couleurs' : '') + (POL ? ', police' : '') + '). Elles suivent votre charte graphique dès que vous la transmettez.</p>' : '') +
        (D.mois && D.mois.note ? '<p class="pcs-note rv" style="margin-top:6px">' + champs(D.mois.note) + '</p>' : '') + '</div></section>');
      /* le prix et le oui */
      h.push('<section class="fe encre" id="commande"><div class="w"><h2 class="rv">' + px + ',<span class="it">une fois, <u>sans abonnement</u>.</span></h2>' +
        '<p class="lead rv">' + esc(PC.texte || "") + '</p>' +
        '<div class="pts">' + [["Vous relisez d’abord", "Rien n’est publié ni imprimé sans votre accord. Deux allers-retours de corrections sont compris."],
          ["Tout vous reste", "Les textes et les fichiers sont à vous, que la suite se fasse avec Fill ou non."],
          [coll ? "Une facture, sur Chorus Pro" : "Une facture, une fois", coll ? "Déposée à la livraison. TVA non applicable, " + (new Date().getFullYear() >= 2027 ? "art. L. 233-3 du CIBS" : "art. 293 B du CGI") + "." : "Réglée à la commande, par virement ou par carte. TVA non applicable, " + (new Date().getFullYear() >= 2027 ? "art. L. 233-3 du CIBS" : "art. 293 B du CGI") + "."]
        ].map(function(p, n){ return '<div class="pt rv" style="--k:' + n + '"><i></i><b>' + esc(p[0]) + '</b><span>' + esc(p[1]) + '</span></div>'; }).join("") + '</div>' +
        '<div class="bts rv" data-suite style="margin-top:30px"><a class="bt clair" href="' + oui + '" data-oui>Répondre oui par e-mail' + ar() + '</a><a class="bt clair" href="' + esc(rdv) + '" target="_blank" rel="noopener">En parler de vive voix' + ar() + '</a></div></div></section>');
      /* ce que nous avons vu : court, après les pièces */
      if((D.constats || []).length){
        h.push('<section class="fe sable" id="vu"><div class="w"><h2 class="rv">Ce que nous avons vu<span class="it">en ligne, <u>sans rien demander</u>.</span></h2>' +
          '<div class="constats">' + D.constats.map(function(c, n){
            var et = {bien:"Tenu", moyen:"À reprendre", absent:"Absent"}[c.etat] || "À reprendre";
            return '<article class="cs ' + esc(c.etat || "moyen") + ' rv" style="--k:' + n + '"><span class="et"><i></i>' + et + '</span><h3>' + esc(c.titre) + '</h3><p>' + esc(c.texte) + '</p>' + (url(c.lien) ? '<a class="voir" href="' + esc(url(c.lien)) + '" target="_blank" rel="noopener">Voir la page ' + lienExt() + '</a>' : '') + '</article>';
          }).join("") + '</div></div></section>');
      }
      /* la suite possible, en une rubrique */
      h.push('<section class="fe lav" id="suite"><div class="w"><h2 class="rv">Et ensuite,<span class="it">seulement si <u>vous le souhaitez</u>.</span></h2>' +
        '<p class="lead rv">Fill peut tenir ' + (coll ? "la communication de la commune" : "votre communication") + ' chaque mois, à prix fixe : site, réseaux, lettre d’information, affiches. Le premier mois est sans engagement.</p>' +
        '<div class="aut">' + O.formules.map(function(f, i){ return '<div class="aut-c rv" style="--k:' + i + '"><p class="nom">' + esc(f.nom) + '</p>' + (f.court ? '<p class="court">' + esc(f.court) + '</p>' : '') +
          '<p class="px"><b>' + nb(f.prix) + '&nbsp;€</b><span>par mois, ' + f.unites + '&nbsp;unités</span></p></div>'; }).join("") + '</div>' +
        '<div class="bts rv"><a class="bt clair" href="' + FILL + '/formules/" target="_blank" rel="noopener">Comparer les formules' + ar() + '</a></div></div></section>');
      if((D.faq || []).length){
        h.push('<section class="fe blanc" id="questions"><div class="w"><h2 class="rv">Questions<span class="it">les plus <u>fréquentes</u>.</span></h2><div class="faq">' +
          D.faq.map(function(x, n){ return '<details class="rv" style="--k:' + (n % 4) + '"><summary>' + esc(x.q) + '<i aria-hidden="true"></i></summary><div class="r">' + esc(x.r) + '</div></details>'; }).join("") + '</div></div></section>');
      }
      h.push('<section class="fe encre" id="echange"><div class="w ech"><div><h2 class="rv">Une question<span class="it">avant de <u>répondre</u> ?</span></h2>' +
        '<div class="qui rv" style="--k:1"><img src="' + FILL + '/assets/img/ewen-s.webp" alt="" width="64" height="64" loading="lazy"><p><b>Ewen Soupault</b> a préparé ce dossier et traite chaque demande. Fill est un service de Studio ES, en Bretagne.</p></div></div>' +
        '<div class="bts rv" style="--k:2"><a class="bt clair" href="' + esc(rdv) + '" target="_blank" rel="noopener">Prendre rendez-vous' + ar() + '</a><a class="bt clair" href="mailto:' + esc(mail) + '?subject=' + encodeURIComponent("Fill, " + (D.nom || "")) + '">Écrire un message' + ar() + '</a></div></div></section>');
      h.push('<footer class="pied"><div class="w"><span>Dossier préparé le ' + dateFr(D.date) + ' · Fill, un service <a href="https://studioes.fr">Studio ES</a></span><span><a href="' + FILL + '">fill.studioes.fr</a> · <a href="' + FILL + '/conditions/">Conditions</a> · <a href="https://studioes.fr/conditions/">Mentions légales</a></span></div></footer>');
    }
  }

  /* espaces insécables avant : ; ? ! » et après « */
  function typo(r){ var w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), n, L = [];
    while((n = w.nextNode())) L.push(n);
    L.forEach(function(t){ t.nodeValue = t.nodeValue.replace(/ ([:;?!»])/g, " $1").replace(/« /g, "« ").replace(/(\d) (€|unités?|%)/g, "$1 $2"); }); }

  function animer(){
    var hd = document.getElementById("hd"), prog = hd.querySelector(".hd-prog i");
    var els = [].slice.call(document.querySelectorAll(".rv"));
    if(reduit || !("IntersectionObserver" in window)) els.forEach(function(e){ e.classList.add("vu"); });
    else { var io = new IntersectionObserver(function(en){ en.forEach(function(x){ if(x.isIntersecting){ x.target.classList.add("vu"); io.unobserve(x.target); } }); }, {rootMargin:"0px 0px -8% 0px", threshold:.08}); els.forEach(function(e){ io.observe(e); }); }

    /* le fil du mois : un tracé ondulé qui suit la lecture et atteint chaque demande */
    var L = document.getElementById("moisL"), svg = L && L.querySelector(".fil"), base, trace, len = 0, its = L ? [].slice.call(L.querySelectorAll(".it-m")) : [];
    function dessiner(){ if(!L) return; var H = L.offsetHeight, d = "M18 0", y = 0, s = 1;
      while(y < H){ var y2 = Math.min(H, y + 90); d += " C" + (18 + 14 * s) + " " + (y + 30) + " " + (18 + 14 * s) + " " + (y2 - 30) + " 18 " + y2; y = y2; s = -s; }
      svg.setAttribute("viewBox", "0 0 36 " + H); svg.style.height = H + "px";
      base = svg.querySelector(".base"); trace = svg.querySelector(".trace"); base.setAttribute("d", d); trace.setAttribute("d", d);
      len = trace.getTotalLength(); trace.style.strokeDasharray = len; trace.style.strokeDashoffset = reduit ? 0 : len; }
    var jauge = document.querySelector(".jauge i"), compte = document.querySelector("[data-compte]"), jFait = false;
    function etat(){
      var y = scrollY, H = document.documentElement.scrollHeight - innerHeight;
      hd.classList.toggle("on", y > 10);
      prog.style.transform = "scaleX(" + (H > 0 ? Math.min(1, y / H) : 0) + ")";
      if(L && len){ var r = L.getBoundingClientRect(), p = Math.max(0, Math.min(1, (innerHeight * .62 - r.top) / r.height));
        if(!reduit) trace.style.strokeDashoffset = len * (1 - p);
        var lim = r.top + r.height * p;
        its.forEach(function(it){ it.classList.toggle("atteint", reduit || it.getBoundingClientRect().top + 30 <= lim); }); }
      if(jauge && !jFait){ var b = jauge.getBoundingClientRect(); if(b.top < innerHeight * .9){ jFait = true; requestAnimationFrame(function(){ jauge.style.transform = "scaleX(" + jauge.dataset.ratio + ")"; }); compter(); } }
    }
    function compter(){ if(!compte || reduit) return; var v = +compte.dataset.compte, t0 = performance.now();
      (function pas(t){ var k = Math.min(1, (t - t0) / 1100); compte.textContent = Math.round(v * (1 - Math.pow(1 - k, 3))); if(k < 1) requestAnimationFrame(pas); })(t0); }
    var tic = false;
    addEventListener("scroll", function(){ if(!tic){ tic = true; requestAnimationFrame(function(){ tic = false; etat(); }); } }, {passive:true});
    addEventListener("resize", function(){ dessiner(); etat(); });
    if(document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ dessiner(); etat(); });
    dessiner(); etat();
  }

  charger();
})();
