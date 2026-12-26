/* mesure d'audience sans cookie (GoatCounter, compte studioes), seulement sur dossiers.studioes.fr : l'adresse comptée ne contient jamais la clé (#k=…) */
(function(){ var ici = document.currentScript && document.currentScript.src; if(!ici) return; var m = document.createElement("script"); m.src = new URL("mesure.js?v=2", ici).href; document.head.appendChild(m); })(); /* parcours du lecteur : voir mesure.js */
(function(){ if(location.hostname !== "dossiers.studioes.fr" || window.__gc || /[?&]moi(&|$)/.test(location.search)) return; window.__gc = 1; var g = document.createElement("script"); g.async = true; g.src = "https://gc.zgo.at/count.js"; g.dataset.goatcounter = "https://studioes.goatcounter.com/count"; document.head.appendChild(g); })();
function evenement(nom){ try { if(window.goatcounter && goatcounter.count) goatcounter.count({path: nom + location.pathname, title: nom, event: true}); } catch(e){} }
(function(){
  var LOGO = '<svg viewBox="101 57 98 186" aria-hidden="true"><path fill="currentColor" d="M103.01,59.34h93.97s0,181.31,0,181.31h-93.97V59.34ZM195.66,60.67h-91.32v178.6s.17.18.18.18h91.14V60.67Z"/><polygon fill="currentColor" points="179.42 76.92 179.42 158.43 136.95 158.43 136.95 174.56 179.42 174.56 179.42 223.32 120.58 223.32 120.58 207.07 163.05 207.07 163.05 190.93 120.58 190.93 120.58 142.05 163.05 142.05 163.05 125.92 120.7 125.92 120.58 109.55 163.05 109.55 163.05 93.3 120.58 93.3 120.58 76.92 179.42 76.92"/></svg>';
  var EDGES = ['M0 60V30l60-8 50 14 70-20 80 16 60-10 90 18 70-22 80 12 60-6 90 20 70-18 80 10 60 8 70-16 80 14 50-8L1200 28V60Z','M0 60V46L1200 8V60Z','M0 60V10L1200 44V60Z'];
  var POLICES = {"Fraunces":"Fraunces:opsz,wght@9..144,600;9..144,700","DM Serif Display":"DM+Serif+Display","Playfair Display":"Playfair+Display:wght@600;700","Archivo":"Archivo:wght@600;700","Space Grotesk":"Space+Grotesk:wght@600;700","Libre Baskerville":"Libre+Baskerville:wght@700","Outfit":"Outfit:wght@600;700","Syne":"Syne:wght@600;700","Bitter":"Bitter:wght@600;700","Josefin Sans":"Josefin+Sans:wght@600;700"};
  var MOIS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
  var ICONES = {bien:'<path d="M5 12.5l4.5 4.5L19 7.5"/>', moyen:'<path d="M5 12h14"/>', absent:'<path d="M7 7l10 10M17 7L7 17"/>'};

  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function url(s){ s = String(s || ""); return /^https:\/\//i.test(s) ? s.replace(/["'()\\\s]/g, encodeURIComponent) : ""; }
  function couleur(s, def){ return /^#[0-9a-f]{3,8}$/i.test(String(s || "")) ? s : def; }
  function eur(n){ return Math.round(n).toLocaleString("fr-FR").replace(/ | /g, " ") + " €"; }
  function plage(a, b){ return a === b ? eur(a) : Math.round(a).toLocaleString("fr-FR").replace(/ | /g, " ") + " à " + eur(b); }
  function dateFr(s){ var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? (+m[3] === 1 ? "1er" : +m[3]) + " " + MOIS[+m[2]-1] + " " + m[1] : ""; }
  function planche(cls, edge, inner, id){ return '<section class="pl ' + cls + '"' + (id ? ' id="' + id + '"' : '') + '>' + (edge != null ? '<svg class="edge" viewBox="0 0 1200 60" preserveAspectRatio="none" aria-hidden="true"><path d="' + EDGES[edge] + '"/></svg>' : '') + '<div class="in">' + inner + '</div></section>'; }
  function sur(hex){ var h = hex.replace("#",""); if(h.length === 3) h = h.replace(/./g, "$&$&"); var r = parseInt(h.substr(0,2),16), g = parseInt(h.substr(2,2),16), b = parseInt(h.substr(4,2),16); return (r*299 + g*587 + b*114) / 1000 > 150 ? "#111" : "#fff"; }

  function maquette(m){
    m = m || {}; var c = m.couleurs || {};
    var fond = couleur(c.fond, "#f4efe6"), texte = couleur(c.texte, "#1d1d1d"), accent = couleur(c.accent, "#8E2F2B");
    var police = POLICES[m.police] ? m.police : "Fraunces";
    var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=" + POLICES[police] + "&display=swap"; document.head.appendChild(l);
    var style = '--m-fond:' + fond + ';--m-texte:' + texte + ';--m-accent:' + accent + ';--m-sur-accent:' + sur(accent) + ";--m-police:'" + police + "';--m-rayon:" + (m.arrondi === false ? "2px" : "999px");
    if(m.type === "insta"){
      var cases = (m.cases || []).slice(0, 9), html = "";
      for(var i = 0; i < 9; i++){ var k = cases[i] || {}; var img = url(k.image); html += '<div class="' + (img ? "" : (i % 3 === 1 ? "ac" : "")) + '"' + (img ? ' style="background-image:url(' + img + ')"' : "") + '>' + (img ? "" : esc(k.texte || "")) + '</div>'; }
      var av = url(m.avatar);
      return '<div class="ecran insta" style="' + style + '"><div class="prof"><div class="av"' + (av ? ' style="background-image:url(' + av + ')"' : "") + '></div><b>' + esc(m.compte || m.titre) + '</b><span>' + esc(m.statsTexte || "") + '</span></div><p class="bio">' + esc(m.bio || m.sousTitre || "") + '</p><div class="grille">' + html + '</div></div>';
    }
    var image = url(m.image), menu = (m.menu || []).slice(0, 4), infos = (m.infos || []).slice(0, 3);
    var visu = image ? '<div class="vis" style="background-image:url(' + image + ')"></div>' : '<div class="vis ill">' + paysage() + (m.imageTexte ? '<p class="ph">' + esc(m.imageTexte) + '</p>' : '') + '</div>';
    var inf = infos.map(function(x){ return '<div class="inf"><b>' + esc(x.t) + '</b>' + (x.l || []).map(function(l){ return '<span>' + esc(l) + '</span>'; }).join("") + '</div>'; }).join("");
    var tel = '<div class="ecran" style="' + style + '"><div class="nav"><b>' + esc(m.logoTexte || m.titre) + '</b><i></i></div>' + visu +
      '<div class="txt"><h4>' + esc(m.titre) + '</h4>' + (m.sousTitre ? '<p>' + esc(m.sousTitre) + '</p>' : '') + (m.bouton ? '<span class="cta">' + esc(m.bouton) + '</span>' : '') + '</div>' +
      (inf ? '<div class="infs">' + inf + '</div>' : '<div class="blocs">' + menu.map(function(x){ return '<div>' + esc(x) + '</div>'; }).join("") + '</div>') + (m.pied ? '<p class="pied">' + esc(m.pied) + '</p>' : '') + '</div>';
    var pc = '<div class="pc"><div class="chrome"><i></i><i></i><i></i><span>' + esc(m.domaine || "votre-site.fr") + '</span></div><div class="site" style="' + style + '">' +
      '<div class="snav"><b>' + esc(m.logoTexte || m.titre) + '</b><span>' + menu.map(esc).join('</span><span>') + '</span>' + (m.bouton ? '<em>' + esc(m.bouton) + '</em>' : '') + '</div>' +
      '<div class="shero"><div class="stxt"><small>' + esc(m.surtitre || "") + '</small><h4>' + esc(m.titre) + '</h4>' + (m.sousTitre ? '<p>' + esc(m.sousTitre) + '</p>' : '') + (m.bouton ? '<span class="cta">' + esc(m.bouton) + '</span>' : '') + '</div>' + visu + '</div>' +
      (inf ? '<div class="sinf">' + inf + '</div>' : '') + (m.pied ? '<p class="spied">' + esc(m.pied) + '</p>' : '') + '</div></div>';
    return {tel:tel, pc:pc};
  }
  function paysage(){ return '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="300" fill="var(--m-accent)"/><circle cx="292" cy="96" r="34" fill="var(--m-fond)" opacity=".28"/><path d="M0 170 Q80 128 160 150 T300 138 T400 150 V300 H0Z" fill="var(--m-fond)" opacity=".16"/><path d="M0 205 Q100 165 200 190 T400 178 V300 H0Z" fill="var(--m-texte)" opacity=".22"/><path d="M0 240 Q120 214 230 236 T400 228 V300 H0Z" fill="var(--m-texte)" opacity=".38"/><path d="M0 268 H400 V300 H0Z" fill="var(--m-texte)" opacity=".5"/><path d="M40 268 h120 M210 268 h150" stroke="var(--m-fond)" stroke-opacity=".35" stroke-width="1.5"/></svg>'; }

  /* Trame 2027 v2 des dossiers (comme studioes.fr, en clair) : couverture papier avec le nom en grand et des raccourcis
     vers ce qui est proposé, puis des feuilles fixes qui alternent blanc et papier ; cartes alignées qui entrent de gauche à droite. */
  var FILL = "https://fill.studioes.fr";
  var AR = '<span class="ar"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>';
  var IC = {cal:'<path d="M4 6h16v14H4zM4 10h16M9 3v4M15 3v4"/>', mail:'<path d="M3 6h18v12H3z"/><path d="M3 7l9 6 9-6"/>', ok:'<path d="M5 12.5l4.5 4.5L19 7.5"/>'};
  /* couleur d'une piste selon son métier : pêche pour la photo, lavande pour le web, menthe pour les outils, rose pour les réseaux */
  function teinte(p){ var s = ((p.palier || "") + " " + (p.titre || "")).toLowerCase();
    if(/r[ée]seau|instagram|facebook|contenu/.test(s)) return "rs";
    if(/appli|outil|devis en ligne|r[ée]servation|automatis|notion|jeu|configur|inscription|demande/.test(s)) return "ou";
    if(/site|web|page|refonte/.test(s)) return "web";
    return "ph"; }
  function lettres(t){ var k = 0; return esc(t).split(" ").map(function(m){ return '<span class="m" style="--k:' + (k++) + '">' + m + '</span>'; }).join(" "); }
  var QUESTIONNAIRES = {
    saison: [
      {q:"Qui valide les fichiers, et qui est votre contact au quotidien ?", aide:"Nom, fonction, téléphone. Une seule personne si c'est la même.", court:true},
      {q:"Vos logos et votre charte graphique", aide:"Un lien de téléchargement suffit.", court:true},
      {q:"Période couverte et nombre d'événements", court:true},
      {q:"Pour chaque événement : titre, date, horaire, lieu, tarifs, mentions obligatoires, crédits photo", aide:"Un tableau ou un lien vers votre fichier convient."},
      {q:"Vos textes : édito, présentation du lieu, informations pratiques", aide:"Billetterie, accès, contacts."},
      {q:"Partenaires dont le logo doit figurer", aide:"Avec un lien vers leurs fichiers."},
      {q:"Format de la brochure, nombre de pages estimé et tirage", court:true},
      {q:"Votre imprimeur, et la date à laquelle il doit recevoir le fichier", court:true},
      {q:"Date de diffusion de la brochure et date de lancement de la saison", court:true},
      {q:"Déclinaisons : vos réseaux, votre site, votre billetterie, vos écrans", aide:"Avec leurs formats s'ils sont imposés."},
      {q:"Photographie : les soirées à couvrir, les accès et les contraintes des artistes"}
    ],
    audit: [
      {q:"Services concernés, avec le nom du référent et le nombre d'agents de chacun"},
      {q:"Vos logiciels métier et votre prestataire informatique", aide:"Finances, ressources humaines, état civil, portail famille, gestion des courriers."},
      {q:"Dans chaque service, les trois tâches qui prennent le plus de temps"},
      {q:"Ce qui se ressaisit d'un logiciel à l'autre ou d'un support à l'autre"},
      {q:"Les tableaux tenus à la main et les relances qui reviennent chaque mois"},
      {q:"Vos contraintes : hébergement, délégué à la protection des données, contrats en cours avec des éditeurs"},
      {q:"Dates possibles pour les demi-journées et agents disponibles", court:true},
      {q:"Une enveloppe est-elle déjà prévue pour des outils en 2027 ?", court:true}
    ]
  };
  /* envoi du questionnaire : une seule fois, au service formulaire (accusé de réception au client, fiche Hors-champ) */
  document.addEventListener("submit", function(ev){ var f = ev.target; if(!f.matches || !f.matches("form.qz")) return; ev.preventDefault();
    var m = f.querySelector("#qzm"), err = f.querySelector(".qz-err"), bt = f.querySelector("button");
    if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m.value.trim())){ err.textContent = "Indiquez votre adresse e-mail pour recevoir la confirmation."; err.hidden = false; m.focus(); return; }
    var c = {_subject:"Questionnaire de cadrage (" + f.dataset.qz + ") : " + (window.__nomDossier || ""), Dossier:location.pathname.split("/")[1] || ""};
    [].forEach.call(f.elements, function(x){ if(x.name && x.value.trim()) c[x.name] = x.value.trim(); });
    bt.disabled = true; err.hidden = true;
    fetch("https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/formulaire", {method:"POST", headers:{"Content-Type":"application/json", Accept:"application/json"}, body:JSON.stringify(c)})
      .then(function(r){ if(!r.ok) throw 0; f.hidden = true; f.nextElementSibling.hidden = false; })
      .catch(function(){ bt.disabled = false; err.textContent = "L'envoi n'a pas abouti. Réessayez, ou écrivez à contact@studioes.fr."; err.hidden = false; }); });
  function rendre(d){
    window.__nomDossier = d.nom || "";
    document.title = (d.nom || "Dossier") + " · Studio ES";
    var ct = d.contact || {}, rdv = url(ct.rdv) || "https://cal.com/studioes/30min", mail = /^[^@\s]+@[^@\s]+$/.test(ct.mail || "") ? ct.mail : "contact@studioes.fr";
    var a = d.configurateur && (d.configurateur.etapes || []).length, ots = (d.outils || []).filter(function(x){ return OUTILS[x.type]; }).slice(0, 4);
    var cl = d.client && typeof d.client === "object" ? d.client : null;
    var pub = d.configurateur ? !!d.configurateur.public : ots.length > 0;
    /* une maquette ne s'affiche que si elle est faite avec leur vraie matière (photo de leur site) ou validée par Ewen ("valide": true) */
    var mqm = d.maquette || null, vraie = mqm && (mqm.valide === true || url(mqm.image) || (mqm.cases || []).some(function(c){ return url(c && c.image); }));
    var mq = vraie ? maquette(mqm) : null, mtel = mq ? (typeof mq === "string" ? mq : mq.tel) : "", mpc = mq && typeof mq !== "string" ? mq.pc : "";
    var o = [], k = 0, teintes = ["bl", "pa"];
    function sec(id, titre, it, lead, corps, cls){ var c = cls || teintes[k++ % 2];
      o.push('<section class="fe ' + c + '" id="' + id + '"><div class="w"><div class="sec-t rv"><h2>' + esc(titre) + (it ? '<span class="it">' + esc(it) + '</span>' : '') + '</h2>' + (lead ? '<p class="lead">' + esc(lead) + '</p>' : '') + '</div>' + corps + '</div></section>'); }
    var pis = (d.pistes || []).slice(0, 3);
    if(!pis.length && (d.poles || []).length) pis = d.poles.slice(0, 3).map(function(p){ return {palier:p.titre, titre:p.texte || p.titre, texte:(p.items || []).join(", ")}; });

    o.push('<header class="tete" id="hd"><div class="w"><a class="sig" href="https://studioes.fr" aria-label="Studio ES, studioes.fr">' + LOGO + '<span><b>Studio ES</b><span>Photographie et web</span></span></a><a class="btn" href="' + rdv + '" target="_blank" rel="noopener">Choisir un créneau ' + AR + '</a></div></header>');

    /* couverture : le nom, l'accroche, puis les raccourcis vers chaque piste */
    var meta = [d.secteur, d.ville].filter(Boolean).join(", ");
    /* sommaire de la couverture : les rubriques réellement présentes, dans l'ordre de lecture (les pistes ne sont détaillées qu'une fois, plus bas) */
    var sommaire = [];
    var plan = (!cl && d.plan && (d.plan.vues || []).length) ? d.plan : null;
    if(plan) sommaire.push(["plan", plan.titre || "Le plan de prise de vue"]);
    if((d.constats || []).length) sommaire.push(["constats", d.titreConstats || "Ce que nous avons relevé"]);
    if(pis.length) sommaire.push(["pistes", d.titrePistes || (pis.length > 1 ? "Les pistes proposées" : "La piste proposée")]);
    if(a) sommaire.push(["prix", "Votre projet chiffré"]);
    sommaire.push(["contact", d.titreFin || "Prendre contact"]);
    var rac = pis.map(function(p, n){ return '<a class="rc" href="#piste-' + (n + 1) + '" style="--i:' + n + '"><span class="sw"><em>' + esc(p.palier || "Piste " + (n + 1)) + '</em><i>' + (n + 1) + '</i></span><span class="lb"><b>' + esc(p.titre) + '</b>' + AR + '</span></a>'; });
    o.push('<section class="cv2"><div class="w"><div class="hd2">' + (meta ? '<p class="meta ap" style="--k:0">' + esc(meta) + '</p>' : '') +
      '<h1 class="' + ((d.nom || "").length > 22 ? "tres" : (d.nom || "").length > 12 ? "long" : "") + '">' + lettres(d.nom || "") + '</h1>' +
      ((cl ? cl.accroche || "L'espace de votre projet avec Studio ES : où il en est, ce qui a été livré, et comment nous joindre." : d.accroche) ? '<p class="acc ap" style="--k:2">' + esc(cl ? cl.accroche || "L'espace de votre projet avec Studio ES : où il en est, ce qui a été livré, et comment nous joindre." : d.accroche) + '</p>' : '') + '</div>' +
      (rac.length && !cl ? '<div class="rcs"><h2 class="rct ap" style="--k:3">Dans ce dossier</h2><ul class="rac2 ap" style="--k:3">' + sommaire.map(function(x, n){ return '<li><a href="#' + x[0] + '"><b>' + (n + 1) + '</b>' + esc(x[1]) + '</a></li>'; }).join("") + '</ul>' + (a ? '<div class="row ap" style="--k:4"><a class="btn" href="#prix">Composer votre offre ' + AR + '</a></div>' : '') + '</div>' : '') +
      (d.date && !cl ? '<p class="date ap" style="--k:5">Dossier préparé le ' + esc(dateFr(d.date)) + '</p>' : '') + '</div></section>');

    /* page client privée : quand le projet est signé, le dossier devient l'espace du projet */
    if(cl){ var et = (cl.etapes || []).slice(0, 8), lv = (cl.livrables || []).filter(function(x){ return x && url(x.u); }), dc = (cl.documents || []).filter(function(x){ return x && url(x.u); });
      sec("projet", cl.titre || "Votre projet", cl.sous || "où nous en sommes.", cl.message || "",
        (et.length ? '<ol class="etp rail suivi" style="--n:' + Math.min(4, et.length) + '">' + et.map(function(x, n){ return '<li class="gd' + (x.fait ? ' fait' : '') + (x.encours ? ' cours' : '') + '" style="--i:' + n + '"><i>' + (x.fait ? '✓' : n + 1) + '</i><b>' + esc(x.t) + '</b><span>' + esc(x.fait ? (x.d ? "Fait le " + dateFr(x.d) : "Fait") : x.d ? "Prévu le " + dateFr(x.d) : x.encours ? "En cours" : "À venir") + (x.texte ? ". " + esc(x.texte) : "") + '</span></li>'; }).join("") + '</ol>' : '') +
        (cl.prochain ? '<p class="prochain rv"><b>Prochain rendez-vous</b> ' + esc(cl.prochain) + '</p>' : ''));
      /* questionnaire de cadrage : "client.questionnaire" vaut "saison", "audit" ou une liste [{q, aide, court}] ; les réponses partent au service formulaire */
      var qz = Array.isArray(cl.questionnaire) ? cl.questionnaire : QUESTIONNAIRES[cl.questionnaire] || null;
      if(qz && qz.length) sec("cadrage", "Questionnaire de cadrage", "à remplir une seule fois.", "Vos réponses nous arrivent directement : rien à renvoyer par mail. Laissez vide ce que vous ne savez pas encore.",
        '<form class="qz rv" novalidate data-qz="' + esc(typeof cl.questionnaire === "string" ? cl.questionnaire : "projet") + '">' + qz.map(function(x, n){ var id = "qz" + n;
          return '<label class="qz-l" for="' + id + '"><b>' + esc(x.q) + '</b>' + (x.aide ? '<span>' + esc(x.aide) + '</span>' : '') + (x.court ? '<input id="' + id + '" name="' + esc(x.q) + '">' : '<textarea id="' + id + '" name="' + esc(x.q) + '" rows="3"></textarea>') + '</label>'; }).join("")
        + '<label class="qz-l"><b>Votre adresse e-mail</b><input id="qzm" name="Email" type="email" autocomplete="email" required></label><input type="text" name="_honey" hidden tabindex="-1" autocomplete="off"><p class="qz-err" hidden></p><button class="btn" type="submit">Envoyer mes réponses ' + AR + '</button></form><div class="qz-ok" hidden><b>Réponses reçues.</b><span>Nous revenons vers vous sous 48 heures avec le calendrier du projet.</span></div>');
      if(lv.length || dc.length) sec("livrables", "Livrables et documents", "à télécharger.", "",
        '<div class="ct2 docs">' + lv.concat(dc).map(function(x, n){ return '<a class="ca rv" style="--i:' + n + '" href="' + url(x.u) + '" target="_blank" rel="noopener"><i><svg viewBox="0 0 24 24">' + '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>' + '</svg></i><span><b>' + esc(x.t) + '</b><span>' + esc(x.s || (x.d ? dateFr(x.d) : "")) + '</span></span>' + AR + '</a>'; }).join("") + '</div>');
    }

    /* le plan de prise de vue annoncé dans le message : en premier, lisible d'un coup d'œil, avec le prix et la réponse */
    if(plan){ var ml = (d.contact && d.contact.mail) || "contact@studioes.fr";
      sec("plan", plan.titre || "Le plan de prise de vue", plan.sous || "", plan.intro || "",
        '<ul class="tirets plan rv">' + plan.vues.map(function(v){ return '<li><b>' + esc(v.t) + '</b>' + (v.texte ? ' : ' + esc(v.texte) : '') + '</li>'; }).join("") + '</ul>' +
        (plan.prix ? '<p class="prochain rv"><b>' + esc(plan.prix) + '</b> ' + esc(plan.inclus || "") + '</p>' : '') +
        '<div class="row rv" style="margin-top:22px"><a class="btn" href="mailto:' + esc(ml) + '?subject=' + encodeURIComponent((plan.objet || "Oui pour le reportage") + " (" + (d.nom || "") + ")") + '">' + esc(plan.bouton || "Bloquer une date par e-mail") + ' ' + AR + '</a></div>'); }

    if(!cl && (d.constats || []).length){ var cs = d.constats.slice(0, 4);
      sec("constats", d.titreConstats || "Ce que nous avons relevé", d.sousConstats || (d.titreConstats ? "" : "en vous cherchant."), d.texteConstats || "Votre site, vos réseaux, et ce que l'on trouve en tapant votre nom : ce qui fonctionne, ce qui manque.",
        '<div class="rail cts" tabindex="0" role="region" aria-label="Constats" style="--n:' + cs.length + '">' + cs.map(function(c, n){ var e = ICONES[c.etat] ? c.etat : "moyen", lien = url(c.lien);
          return '<article class="ct gd ' + e + '" style="--i:' + n + '"><div class="sw"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONES[e] + '</svg><em>' + ({bien:"Acquis",moyen:"À renforcer",absent:"Absent"})[e] + '</em></div><div class="lab"><h3>' + esc(c.titre) + '</h3><p>' + esc(c.texte) + (lien ? ' <a href="' + lien + '" target="_blank" rel="noopener">Voir</a>' : '') + '</p></div></article>'; }).join("") + '</div>'); }

    if(mq && !cl){ var pts = (d.maquette.points || []).slice(0, 4);
      sec("maquette", d.maquette.accroche || "À quoi cela pourrait ressembler", "", d.maquette.explication || "",
        (pts.length ? '<ul class="tirets rv">' + pts.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join("") + '</ul>' : '') +
        '<div class="cap3 rv' + (mpc ? "" : " solo") + '" style="margin-top:28px">' + mpc + '<div class="dv">' + mtel + '</div></div><p class="leg rv">' + esc(d.maquette.legende || "Une première piste, faite à partir de ce qui existe déjà. Elle se discute.") + '</p>'); }

    /* ce que nous proposons : les pistes, et pour une commune ce que le studio peut aussi prendre en charge (une seule rubrique) */
    if(pis.length && !cl){ var aussi = [];
      if((d.pistes || []).length) (d.poles || []).forEach(function(p){ (p.items || []).forEach(function(x){ if(aussi.indexOf(x) < 0) aussi.push(x); }); });
      sec("pistes", d.titrePistes || "Les pistes", d.sousPistes || (d.titrePistes ? "" : "pour commencer."), d.textePistes || (pis.length > 1 ? "Chaque piste se lance seule, à votre rythme. On peut très bien s'arrêter à la première." : ""),
        '<ol class="rail pis" style="--n:' + pis.length + '">' + pis.map(function(p, n){ return '<li class="pi gd" id="piste-' + (n + 1) + '" style="--i:' + n + '"><span class="sw"><em>' + esc(p.palier || "") + '</em><i>' + (n + 1) + '</i></span><div class="lab"><h3>' + esc(p.titre) + '</h3><p>' + esc(p.texte) + '</p></div></li>'; }).join("") + '</ol>' +
        (aussi.length ? '<details class="aussi rv"><summary>Le studio peut aussi prendre en charge (' + Math.min(12, aussi.length) + ')</summary><ul>' + aussi.slice(0, 12).map(function(x){ return '<li>' + esc(x) + '</li>'; }).join("") + '</ul></details>' : '')); }

    if(ots.length){ sec("outils", d.titreOutils || "Des outils", d.titreOutils ? "" : "faits pour vos services.", d.texteOutils || "Quelques exemples à essayer : ils fonctionnent. Chaque outil se construit avec les agents qui l'utiliseront, sur téléphone comme sur ordinateur.",
        '<div class="otabs rv" role="tablist">' + ots.map(function(x, n){ return '<button type="button" role="tab" data-t="' + n + '" aria-selected="' + (n === 0) + '">' + esc(x.titre || OUTILS[x.type].titre) + '</button>'; }).join("") + '</div><div class="odemo rv" id="odemo"></div>');
      d.__outils = ots; }

    if(a && !cl) sec("prix", "Votre projet", "chiffré en direct.", d.configurateur.intro || "Composez votre offre : le prix s'affiche au fur et à mesure, et le devis se génère tout de suite.", '<div class="cfg rv" id="cfg"></div>' +
      (pub ? '<p class="leg rv renvoi">Pour la communication courante (actualités, réseaux, newsletter, affiches, bulletin), Studio ES a conçu Fill : <a href="' + FILL + '/" target="_blank" rel="noopener">' + FILL + '/</a></p>' : ''));


    /* références : les études de cas les plus proches de ce qui est proposé */
    if(!cl && d.references !== false){ var txt = pis.map(function(p){ return (p.palier || "") + " " + (p.titre || ""); }).join(" ").toLowerCase(), R = [];
      var IMG = "https://studioes.fr", REF = {photo:{s:"Reportage de festival", i:IMG + "/h/festival-800.webp", u:"https://studioes.fr/metiers/photographie/"}, mariage:{s:"Mariage, sur le vif", i:IMG + "/h/mariage-800.webp", u:"https://studioes.fr/metiers/photographie/"}, entreprise:{s:"La vie d'une entreprise", i:IMG + "/h/entreprise-800.webp", u:"https://studioes.fr/metiers/photographie/"}, flauto:{s:"Signalétique et reportage d'atelier", i:IMG + "/projets/fl-auto/img/og.jpg", u:"https://studioes.fr/projets/fl-auto/"}, pierceval:{s:"Site avec réservation en ligne", i:IMG + "/projets/pierceval-tattoo/img/og.jpg", u:"https://studioes.fr/projets/pierceval-tattoo/"}, soute:{s:"Site et billetterie en ligne", i:IMG + "/projets/la-soute/img/og.jpg", u:"https://studioes.fr/projets/la-soute/"}, flouz:{s:"Application sur mesure", i:IMG + "/projets/flouz/img/og.jpg", u:"https://studioes.fr/projets/flouz/"}};
      if(Array.isArray(d.references)) R = d.references.filter(function(x){ return x && url(x.u); });
      else { if(/mariage|réception|reception/.test(txt)) R.push(REF.mariage); if(/photo|reportage|mariage|suivi annuel|images/.test(txt) || !txt) R.push(REF.photo, /entreprise|séminaire|seminaire|équipe/.test(txt) ? REF.entreprise : REF.flauto); if(/site|web|page|réservation|reservation|devis en ligne/.test(txt) || pub) R.push(REF.pierceval, REF.soute); if(/application|outil|automatis|appli/.test(txt) || ots.length) R.push(REF.flouz); if(/réseau|reseau|instagram|contenu/.test(txt) && R.indexOf(REF.photo) < 0) R.push(REF.photo); }
      R = R.filter(function(x, n){ return R.indexOf(x) === n; }).slice(0, 4);
      if(R.length) sec("references", "Déjà réalisé", "à voir sur studioes.fr.", "Des projets proches de ce qui vous est proposé.",
        '<div class="rail refs" style="--n:' + R.length + '">' + R.map(function(x, n){ return '<a class="ref gd" style="--i:' + n + '" href="' + url(x.u) + '" target="_blank" rel="noopener">' + (url(x.i) ? '<span class="vis"><img src="' + url(x.i) + '" alt="" loading="lazy"></span>' : '') + '<span class="lb"><b>' + esc(x.s || x.t || "") + '</b>' + AR + '</span></a>';  }).join("") + '</div>'); }

    /* questions fréquentes : délais, paiement, suivi */
    var FAQ = cl ? [] : [["Combien de temps cela prend-il ?", "Un reportage se cale dans les semaines qui viennent, et la sélection est livrée sous 3 jours. Un site d'une page est en ligne sous 10 jours après l'appel de cadrage ; pour un site plus complet, le délai est fixé dans le devis."],
      pub ? ["Comment se passe le paiement ?", "Sur facture après service fait, par mandat administratif. Un devis détaillé est envoyé avant toute commande, avec chaque ligne chiffrée."] : ["Comment se passe le paiement ?", "Un acompte de 30 % à la commande, par carte ou par virement, le solde à la livraison. Les suivis démarrent à la date choisie ensemble, sans mensualité payée d'avance. Un site peut aussi se régler en 6, 12 ou 24 fois sans frais, par carte : la première mensualité à la commande, les suivantes prélevées chaque mois."],
      ["Et après la livraison ?", "Un site reste suivi au mois, 9 € : hébergement, nom de domaine, sécurité et sauvegardes, sans durée minimale. Pour le faire vivre (actualités, pages, visuels), Fill prend le relais. Les photos sont livrées en haute définition avec les droits d'usage pour votre communication."],
      ["Faut-il s'engager sur tout ?", "Non. Chaque piste se lance seule. On peut commencer par la plus simple et décider de la suite une fois le résultat visible."],
      ["Où intervenez-vous ?", "Basé en Bretagne, déplacements possibles selon le projet. Les sites et les outils se font aussi à distance."]];
    if(pub && !cl) FAQ.splice(3, 0, ["Et la communication courante ?", "Pour la communication courante (actualités, réseaux, newsletter, affiches, bulletin), Studio ES a conçu Fill : " + FILL + "/. Studio ES garde la photographie, les sites et les outils."]);
    (d.faq || []).forEach(function(x){ if(x && x.q && x.r) FAQ.push([x.q, x.r]); });
    if(FAQ.length) sec("questions", "Questions fréquentes", "avant de se lancer.", "",
      '<div class="faq">' + FAQ.map(function(x, n){ return '<details class="rv" style="--i:' + n + '"><summary><span>' + esc(x[0]) + '</span><i aria-hidden="true"></i></summary><p>' + esc(x[1]) + '</p></details>'; }).join("") + '</div>');

    /* fin : prendre rendez-vous, puis un pied de page qui aide à décider */
    var etapesFin = [["Un appel de 30 minutes", "Pour cerner le besoin et voir par quoi commencer. Sans engagement."],
      ["Un devis détaillé", "Chaque ligne chiffrée, ce qui est inclus écrit noir sur blanc."],
      pub ? ["Le démarrage à la date choisie", "Règlement sur facture après service fait, par mandat administratif."] : ["Le démarrage à la date choisie", "Un acompte de 30 % à la commande, le solde à la livraison."]];
    if(cl) etapesFin = [["Une question", "Par mail ou en réservant un créneau de 30 minutes."], ["Une modification", "Elle est notée, chiffrée si besoin, puis faite."], ["La suite", "Un nouveau projet repart de cette page."]];
    sec("contact", cl ? "Une question ?" : d.titreFin || "Prendre contact", cl ? "nous restons joignables." : d.titreFin ? "" : "trente minutes suffisent.", d.texteFin || (cl ? "" : "Ewen Soupault, photographe et développeur, répond à chaque demande et suit le projet jusqu’à la livraison."),
      '<div class="ct2"><a class="ca rec rv" href="' + rdv + '" target="_blank" rel="noopener"><i><svg viewBox="0 0 24 24">' + IC.cal + '</svg></i><span><b>Choisir un créneau</b><span>30 minutes, au téléphone ou en visio</span></span>' + AR + '</a>' +
      '<a class="ca rv" style="--i:1" href="mailto:' + esc(mail) + '?subject=' + encodeURIComponent("Dossier " + (d.nom || "")) + '"><i><svg viewBox="0 0 24 24">' + IC.mail + '</svg></i><span><b>Écrire</b><span>' + esc(mail) + '</span></span>' + AR + '</a></div>' +
      '<ol class="etp rail" style="--n:3">' + etapesFin.map(function(x, n){ return '<li class="gd" style="--i:' + n + '"><i>' + (n + 1) + '</i><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></li>'; }).join("") + '</ol>' +
      '<footer class="pied2"><div class="sg">' + LOGO + '<span><b>Studio ES</b><span>Photographie et web, en Bretagne</span></span></div>' +
      '<nav aria-label="Sur studioes.fr"><a href="https://studioes.fr/metiers/photographie/">Photographie</a><a href="https://studioes.fr/metiers/sites-et-outils/">Sites et applications</a></nav>' +
      '<div class="lg"><span class="lgl"><a href="https://studioes.fr">studioes.fr</a><a href="https://studioes.fr/conditions/">Mentions légales</a></span><span>Ewen Soupault, entrepreneur individuel · SIRET 834 922 486 00016 · TVA non applicable, ' + (new Date().getFullYear() >= 2027 ? 'art. L. 233-3 du CIBS' : 'art. 293 B du CGI') + '</span></div></footer>', "pa fin");

    document.getElementById("app").innerHTML = o.join("");
    ancres(document.getElementById("app"));
    var ses = new URLSearchParams(location.search).get("paye"); if(ses && !cl) retourPaiement(ses);
    if(a) configurateur(d.configurateur, d);
    if(d.__outils) demos(d.__outils, d);
    typo(document.getElementById("app") || document.body); apparition();
  }

  /* ---------- configurateur : prix réels, devis PDF, acceptation, acompte par carte ou par virement ---------- */
  var ACOMPTE = "https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/acompte";
  var ANTICIPE = "Je demande que la prestation commence avant la fin du délai de rétractation et reconnais que, une fois la prestation pleinement exécutée, je ne pourrai plus me rétracter.";
  var RGPD = "Ces informations servent à établir votre devis et à vous recontacter. Elles sont transmises par e-mail via un service hébergé chez Supabase (serveurs à Paris) et l’envoi d’e-mails Brevo (France), puis arrivent dans la messagerie de Studio ES. Détails et droits : ";
  function eurc(n){ n = Math.round(n * 100) / 100; return n % 1 ? n.toLocaleString("fr-FR", {minimumFractionDigits:2, maximumFractionDigits:2}).replace(/ | /g, " ") + " €" : eur(n); }
  function slugDossier(){ return location.pathname.split("/").filter(Boolean)[0] || ""; }
  /* remise négociée : {"taux": 10} ou {"montant": 150}, avec un libellé facultatif */
  function remiseDe(r){ if(!r || typeof r !== "object") return null; var t = +r.taux || 0, m = +r.montant || 0; if(t <= 0 && m <= 0) return null;
    return t > 0 ? {taux:Math.min(100, t), libelle:String(r.libelle || "Remise accordée")} : {montant:m, libelle:String(r.libelle || "Remise accordée")}; }
  function configurateur(cf, D){
    var box = document.getElementById("cfg"); if(!box) return;
    /* page de commande publique (dossiers.studioes.fr/commander) : la structure du client est inconnue, rien n'est prérempli */
    var publique = slugDossier() === "commander";
    var etapes = cf.etapes, choix = etapes.map(function(e){ return []; }), i = 0, client = {}, num = numero(), attente = null, envoyes = {}, nf = 0;
    var pm = cf.public ? false : (D.particulier != null ? D.particulier : cf.particulier), part = pm === true, RM = remiseDe(D.remise || cf.remise);
    function numero(){ var t = new Date(), a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", s = ""; for(var k = 0; k < 4; k++) s += a.charAt(Math.floor(Math.random() * a.length)); return String(t.getFullYear()).slice(2) + ("0" + (t.getMonth() + 1)).slice(-2) + ("0" + t.getDate()).slice(-2) + "-" + s; }
    function visible(e, k){ var o = etapes[e].options[k]; if(!o.si) return true; var c = choix[o.si[0]]; return o.si[1].some(function(x){ return c.indexOf(x) >= 0; }); }
    /* ce qui est obligatoire (hébergement et suivi d'un site, par exemple) est coché d'office dès que l'étape s'applique */
    function nettoyer(){ etapes.forEach(function(e, n){ choix[n] = choix[n].filter(function(k){ return visible(n, k); });
      e.options.forEach(function(o, k){ if(o.obligatoire && visible(n, k) && choix[n].indexOf(k) < 0){ if(!e.multi) choix[n] = []; choix[n].push(k); } }); }); }
    function etapesVisibles(){ return etapes.map(function(e, n){ return n; }).filter(function(n){ return etapes[n].options.some(function(o, k){ return visible(n, k) && !o.aucun; }); }); }
    function lignes(){ var r = []; etapes.forEach(function(e, n){ choix[n].forEach(function(k){ var o = e.options[k]; if(o.aucun) return; r.push({n:(o.titreDevis || o.l) + (o.an ? ", par an" : ""), l:o.lignes || (o.d ? [o.d] : []), p:o.p || 0, mois:!!o.mois, min:o.min, devis:!!o.devis, etaler:(!o.mois && !o.devis && Array.isArray(o.etaler)) ? o.etaler : null, suivi:!!(o.mois && o.suivi)}); }); }); return r; }
    /* le même calcul que devis.js : la remise porte sur les prestations réglées une fois */
    /* paiement en plusieurs fois sans frais (sites, champ "etaler": [6, 12, 24]) : nf = nombre de mensualités choisi (0 = en une fois).
       Les lignes étalées sortent du total réglé une fois ; le suivi (champ "suivi") est prélevé avec chaque mensualité, puis seul. */
    function totaux(){ var L = lignes(), op = null;
      if(!cf.public && !part) L.forEach(function(x){ if(x.etaler) op = op ? op.filter(function(v){ return x.etaler.indexOf(v) >= 0; }) : x.etaler.slice(); });
      op = (op || []).filter(function(v){ return [6, 12, 24].indexOf(+v) >= 0; }).map(Number).sort(function(x, y){ return x - y; });
      var n = op.indexOf(nf) >= 0 ? nf : 0, a = 0, m = 0, et = 0, sv = 0, dv = 0;
      L.forEach(function(x){ if(x.devis) dv++; else if(x.mois){ m += x.p; if(n && x.suivi) sv += x.p; } else if(n && x.etaler) et += x.p; else a += x.p; });
      var r = !RM || !a ? 0 : Math.round((RM.taux ? a * RM.taux / 100 : Math.min(a, RM.montant)) * 100) / 100, me = n ? Math.floor(et * 100 / n) / 100 : 0;
      return {brut:a, remise:r, once:Math.round((a - r) * 100) / 100, mois:m, opts:op, n:n, etale:et, mens:me, sv:sv, abo:Math.round((me + sv) * 100) / 100, devis:dv, lignes:L}; }
    function premier(T){ return Math.round((T.once * .3 + T.abo) * 100) / 100; }
    function libPayer(T){ return T.n ? (T.once ? "Payer l'acompte et la première mensualité (" + eurc(premier(T)) + ")" : "Payer la première mensualité (" + eurc(T.abo) + ")") : "Payer l'acompte de " + eurc(T.once * .3); }
    function choixReglement(T){ if(!T.opts.length) return "";
      var h = '<div class="q"><p class="sm"><b>Comment régler le site ?</b> Sans frais, le prix reste le même.</p><div class="opts">';
      [0].concat(T.opts).forEach(function(v){ var me = v ? Math.floor((T.etale || totalEtalable()) * 100 / v) / 100 : 0;
        h += '<button type="button" class="opt" data-nf="' + v + '" aria-pressed="' + (T.n === v) + '"><span class="ck"></span><b>' + (v ? "En " + v + " fois" : "En une fois") + '</b><span class="px">' + (v ? esc(eurc(me)) + " / mois" : "acompte de 30 %") + '</span></button>'; });
      return h + '</div></div>'; }
    function totalEtalable(){ return lignes().reduce(function(s, x){ return s + (x.etaler ? x.p : 0); }, 0); }
    function prix(o){ return o.aucun ? "" : o.devis ? "sur devis" : eur(o.p) + (o.mois ? " / mois" : o.an ? " / an" : ""); }
    function code(){ return choix.map(function(c){ return c.length ? c.join("") : "x"; }).join("-"); }
    function prive(T){ return !cf.public && (T.once > 0 || T.etale > 0); }

    /* une barre de progression continue, construite une fois : elle avance sans se redessiner ni sauter */
    box.innerHTML = '<div class="prog"><span class="pt"></span><span class="pb"><i></i></span></div><div class="stage"></div>';
    var stage = box.querySelector(".stage"), fill = box.querySelector(".pb i"), ptx = box.querySelector(".pt"), dejaN = -1;
    function avance(f, t){ fill.style.transform = "scaleX(" + Math.max(.04, Math.min(1, f)) + ")"; ptx.textContent = t; }
    function opt(n, o, k){ var on = choix[n].indexOf(k) >= 0;
      return '<button type="button" class="opt' + (o.obligatoire ? " oblig" : "") + '" data-k="' + k + '" aria-pressed="' + on + '"' + (o.obligatoire ? ' aria-disabled="true"' : '') + '><span class="ck"></span><b>' + esc(o.l) + '</b><span class="px">' + esc(prix(o)) + '</span>' +
        ((o.d || o.min || o.obligatoire) ? '<small>' + esc(o.d || "") + (o.min ? " Engagement de " + o.min + " mois minimum." : "") + (o.obligatoire ? '<span class="pq">Inclus d\'office' + (o.pourquoi ? " : " + esc(o.pourquoi) : ".") + '</span><span class="vh"> Cette ligne ne peut pas être retirée.</span>' : '') + '</small>' : '') + '</button>'; }
    /* après un changement d'étape, la question suivante revient à l'écran (sinon elle reste au-dessus, hors de vue au téléphone) */
    function haut(){ var r = box.getBoundingClientRect(); if(r.top < 0 || r.top > innerHeight * 0.5) scrollTo({top: Math.max(0, r.top + scrollY - 84), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"}); }
    function pas(){
      nettoyer(); var V = etapesVisibles(); if(i >= V.length) return recap();
      var n = V[i], e = etapes[n];
      avance((i + 1) / (V.length + 1), "Étape " + (i + 1) + (i === 0 && !choix[n].length ? "" : " sur " + V.length)); /* tant que rien n'est choisi, le nombre d'étapes n'est pas connu */
      if(n === dejaN){ /* même étape : on met seulement à jour les choix, rien ne bouge */
        stage.querySelectorAll(".opt").forEach(function(b){ b.setAttribute("aria-pressed", choix[n].indexOf(+b.dataset.k) >= 0); });
        var sv = stage.querySelector('[data-a="suiv"]'); if(sv) sv.disabled = !choix[n].length; return; }
      dejaN = n;
      var h = '<div class="q"><h3>' + esc(e.q) + '</h3>' + (e.aide ? '<p class="sm">' + esc(e.aide) + '</p>' : e.multi ? '<p class="sm">Plusieurs choix possibles.</p>' : '') + '</div><div class="opts">';
      e.options.forEach(function(o, k){ if(visible(n, k)) h += opt(n, o, k); });
      h += '</div><p class="vh" aria-live="polite" data-vh></p><div class="nav2">' + (i ? '<button type="button" class="btn line" data-a="prec">Retour</button>' : '<span></span>') + '<button type="button" class="btn" data-a="suiv"' + (choix[n].length ? '' : ' disabled') + '>' + (i === V.length - 1 ? "Voir mon offre" : "Suivant") + '</button></div>';
      stage.innerHTML = h; stage.classList.remove("neuf"); void stage.offsetWidth; stage.classList.add("neuf"); box.dataset.n = n;
    }
    function recap(){
      var T = totaux(), h = '<h3>Votre offre</h3><ul class="recap">';
      T.lignes.forEach(function(x){ h += '<li><span>' + esc(x.n) + '</span><span>' + (x.devis ? "sur devis" : eur(x.p) + (x.mois ? " / mois" : "")) + '</span></li>'; });
      if(T.remise) h += '<li><span>' + esc(RM.libelle) + (RM.taux ? " (" + String(RM.taux).replace(".", ",") + " %)" : "") + '</span><span>-' + eurc(T.remise) + '</span></li>';
      if(!T.lignes.length) h += '<li><span>Rien de sélectionné pour l\'instant</span><span></span></li>';
      h += '</ul>' + choixReglement(T) + '<div class="total">';
      if(T.once){ h += (T.remise ? '<span><s>' + eurc(T.brut) + '</s> avant remise</span>' : '') + '<b>' + eurc(T.once) + '</b><span>' + (cf.public ? "hors abonnements, réglé sur facture après service fait (mandat administratif)" : "en une fois, dont un acompte de " + eurc(T.once * .3) + " à la commande") + '</span>'; }
      if(T.n) h += (T.once ? '<span class="plus">+ ' + eurc(T.abo) + ' par mois' : '<b>' + eurc(T.abo) + ' <small>/ mois</small></b><span>') + ' pendant ' + T.n + ' mois' + (T.sv ? ' (' + eurc(T.mens) + ' pour le site, ' + eurc(T.sv) + ' de suivi), puis ' + eurc(T.sv) + ' par mois de suivi' : '') + ', la première mensualité réglée à la commande</span>';
      var libre = Math.round((T.mois - T.sv) * 100) / 100;
      if(libre) h += (T.once || T.n ? '<span class="plus">+ ' + eur(libre) + ' par mois' : '<b>' + eur(libre) + ' <small>/ mois</small></b><span>') + ', à partir d\'une date que l\'on fixe ensemble</span>';
      if(T.devis) h += '<span>' + (T.devis > 1 ? "Certains éléments sont" : "Un élément est") + ' chiffré' + (T.devis > 1 ? "s" : "") + ' après notre échange.</span>';
      h += '<span>TVA non applicable, ' + (new Date().getFullYear() >= 2027 ? 'art. L. 233-3 du CIBS' : 'art. 293 B du CGI') + '.</span></div><div class="nav2"><button type="button" class="btn line" data-a="refaire">Modifier</button>' + (T.lignes.length ? '<button type="button" class="btn" data-a="devis">Recevoir le devis</button>' : '') + '</div>';
      dejaN = -1; avance(1, "Votre offre"); stage.innerHTML = h; stage.classList.remove("neuf"); void stage.offsetWidth; stage.classList.add("neuf");
    }
    function champs(){ if(part) return [["rep","Nom et prénom", "", "name"],["adr","Adresse", "", "street-address"],["ville","Code postal et ville", "", "address-level2"],["mail","E-mail", "", "email"]];
      return [["struct","Structure", publique ? "Entreprise, association, commune…" : D.nom, "organization"],["rep","Votre nom", "", "name"],["fonction","Votre fonction", cf.public ? "Maire, secrétaire de mairie…" : "Gérant, présidente…", "organization-title"],["adr","Adresse", "", "street-address"],["ville","Code postal et ville", "", "address-level2"],["mail","E-mail", "", "email"]].concat(cf.public ? [["siret","SIRET de la collectivité", "14 chiffres, pour la facture Chorus Pro", "off"],["opt_refs","Code service et n° d'engagement, si exigés", "Facultatif", "off"]] : []); }
    function formulaire(){
      var T = totaux(), h = '<h3>Votre devis</h3><p class="sm">Il se génère tout de suite, avec les conditions de vente. Rien n\'est engagé tant que vous ne l\'acceptez pas.</p>';
      if(pm === "choix") h += '<label class="accord"><input type="checkbox" name="part"' + (part ? " checked" : "") + '><span>Je suis un particulier</span></label>';
      h += '<form class="form" novalidate>';
      champs().forEach(function(f){
        h += '<label><span>' + f[1] + '</span><input name="' + f[0] + '" autocomplete="' + f[3] + '"' + (f[0] === "mail" ? ' type="email" inputmode="email"' : '') + ' value="' + esc(client[f[0]] || (f[0] === "struct" && !publique ? D.nom : "")) + '" placeholder="' + esc(f[0] === "struct" ? "" : f[2]) + '"' + (f[0].indexOf("opt_") === 0 ? '' : ' required') + '></label>'; });
      h += '</form><p class="err" aria-live="polite"></p><div class="nav2"><button type="button" class="btn line" data-a="retour">Retour</button><button type="button" class="btn" data-a="pdf">Télécharger le devis</button></div>';
      if(cf.public){
        h += '<p class="sm">Ce devis peut servir de base à votre bon de commande. Pour la suite, choisissez un créneau : nous calons ensemble le démarrage et les modalités.</p><div class="nav2"><span></span><a class="btn" href="' + esc(rdv()) + '" target="_blank" rel="noopener">Choisir un créneau</a></div>';
      } else if(prive(T)){
        h += '<div class="engage"><label class="accord"><input type="checkbox" name="ok"><span>J\'ai lu le devis n° ' + num + ' et ses <a href="https://studioes.fr/conditions/" target="_blank" rel="noopener">conditions générales de vente</a>, et je l\'accepte. ' + (T.n ? 'Le premier paiement vaut commande ferme ; le prix est dû en totalité, en ' + T.n + ' mensualités sans frais.' : 'Le paiement de l\'acompte vaut commande ferme.') + '</span></label>' +
          (part ? '<p class="sm">Vous disposez d\'un délai de rétractation de 14 jours à compter de l\'acceptation du devis : conditions sur <a href="https://studioes.fr/conditions/" target="_blank" rel="noopener">studioes.fr/conditions</a>, formulaire type de rétractation en annexe des conditions générales.</p><label class="accord"><input type="checkbox" name="anticipe"><span>' + esc(ANTICIPE) + '</span></label>' : '') +
          ('<div class="nav2"><button type="button" class="btn" data-a="payer" disabled>' + esc(libPayer(T)) + '</button>' + (T.n ? '<span></span>' : '<button type="button" class="btn line" data-a="virement" disabled>Payer l\'acompte par virement</button>') + '</div>' +
          '<p class="sm">Le devis accepté se télécharge d\'abord. ' + (T.n ? 'Paiement par carte sécurisé par Stripe : les ' + (T.n - 1) + ' mensualités suivantes sont prélevées automatiquement chaque mois' + (T.sv ? ', puis le suivi seul (' + eurc(T.sv) + ' par mois, résiliable avec un mois de préavis)' : '') + '. Une facture pour chaque échéance.' : 'Paiement par carte sécurisé par Stripe ; par virement, la facture d\'acompte vous est envoyée par e-mail.') + '</p><p class="sm etat" aria-live="polite"></p></div>');
      } else h += '<p class="sm">Pour la suite, choisissez un créneau : nous calons ensemble le démarrage.</p><div class="nav2"><span></span><a class="btn" href="' + esc(rdv()) + '" target="_blank" rel="noopener">Choisir un créneau</a></div>';
      h += '<p class="sm rgpd">' + RGPD + '<a href="https://studioes.fr/conditions/" target="_blank" rel="noopener">studioes.fr/conditions</a>.</p>';
      dejaN = -1; avance(1, "Votre devis"); stage.innerHTML = h; stage.classList.remove("neuf"); void stage.offsetWidth; stage.classList.add("neuf");
    }
    function garder(){ var f = box.querySelector("form"); if(f) Array.prototype.forEach.call(f.elements, function(x){ client[x.name] = x.value.trim(); }); }
    function lire(){ var ok = true, f = box.querySelector("form"); if(part) client.struct = ""; client.fonction = part ? "" : client.fonction;
      Array.prototype.forEach.call(f.elements, function(x){ client[x.name] = x.value.trim(); if((!x.value.trim() && x.name.indexOf("opt_") !== 0) || (x.name === "siret" && x.value.replace(/\s/g, "").length !== 14) || (x.name === "mail" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.value.trim()))){ ok = false; x.setAttribute("aria-invalid","true"); } else x.removeAttribute("aria-invalid"); });
      box.querySelector(".err").textContent = ok ? "" : "Complétez les champs en rouge pour générer le devis."; return ok; }
    function boutons(){ var ok = box.querySelector('[name="ok"]'), an = box.querySelector('[name="anticipe"]'), on = ok && ok.checked && (!part || (an && an.checked));
      box.querySelectorAll('[data-a="payer"],[data-a="virement"]').forEach(function(b){ b.disabled = !on; }); }
    /* une seule saisie : ce que le client a tapé remonte dans sa fiche Hors-champ (service « formulaire », lu par la tâche de prospection) ; une consigne par devis différent */
    function consigne(etat, paiement, anticipe){ var cle = etat + ":" + code() + (part ? ":p" : ""); if(envoyes[cle]) return; envoyes[cle] = 1;
      try{ var T = totaux(), f = {_subject:"Devis " + num + " : " + (client.struct || client.rep || D.nom) + " (" + etat + ")", _template:"table", _captcha:"false",
        source:"dossier", dossier:slugDossier(), devis:num, code:code(), etat:etat, public:cf.public ? "oui" : "non", particulier:part ? "oui" : "non",
        structure:client.struct || "", nom:client.rep, fonction:client.fonction || "", adresse:client.adr, ville:client.ville, mail:client.mail, siret:client.siret || "", references:client.opt_refs || "",
        lignes:T.lignes.map(function(x){ return x.n + (x.devis ? " (sur devis)" : " : " + x.p + (x.mois ? " €/mois" : " €")); }).join(" ; "),
        remise:T.remise ? T.remise + " € (" + RM.libelle + ")" : "", total:T.once + " €", mensuel:T.mois + " €/mois"};
        if(T.n) f.reglement = "en " + T.n + " fois sans frais : " + T.mens + " €/mois pour " + T.etale + " €, plus " + T.sv + " €/mois de suivi";
        if(paiement){ f.paiement = paiement; f.acompte = Math.round(T.once * 30) / 100 + " €"; if(T.n) f.premier_paiement = premier(T) + " €"; }
        if(part && paiement) f.demarrage_anticipe = anticipe ? "oui" : "non";
        fetch("https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/formulaire", {method:"POST", headers:{"Content-Type":"application/json", Accept:"application/json"}, body:JSON.stringify(f), keepalive:true}).catch(function(){}); }catch(e){} }
    function rdv(){ return (D.contact && /^https:\/\//.test(D.contact.rdv || "")) ? D.contact.rdv : "https://cal.com/studioes/30min"; }
    function pdf(accepte, mode, anticipe){
      if(!window.jspdf || !window.studioDevis || !window.DEVIS_FONTS){ box.querySelector(".err").textContent = "Le devis n'a pas pu se charger. Rechargez la page avec une connexion active."; return null; }
      var out = window.studioDevis({nom:D.nom, objet:cf.objet, public:!!cf.public, particulier:part, remise:RM, echeances:totaux().n}, totaux().lignes, client, num, accepte ? {date:new Date().toISOString(), nom:client.rep, mode:mode, anticipe:!!anticipe} : null, cf.regles);
      var u = URL.createObjectURL(out.blob), a = document.createElement("a"); a.href = u; a.download = out.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(u); }, 60000);
      return out;
    }
    /* chargement unique de jsPDF, des CGV et du gabarit ; les demandes faites pendant le chargement attendent leur tour */
    function charger(fn){ if(window.jspdf && window.studioDevis && window.DEVIS_FONTS){ fn(); return; } if(attente){ attente.push(fn); return; } attente = [fn];
      var s = ["https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js","https://studioes.fr/conditions/cgv.js","../assets/devis-fonts.js","../assets/devis.js"], k = 0;
      function fin(){ var a = attente; attente = null; a.forEach(function(f){ f(); }); }
      (function un(){ if(k >= s.length) return fin(); var x = document.createElement("script"); x.src = s[k++]; if(x.src.indexOf("/jspdf/") > 0){ x.integrity = "sha512-qZvrmS2ekKPF2mSznTQsxqPgnpkI4DNTlrdUmTzrDgektczlKNRRhy5X5AAOnx5S09ydFYWWNSfcEqDTTHgtNA=="; x.crossOrigin = "anonymous"; x.referrerPolicy = "no-referrer"; } x.onload = un; x.onerror = k === 2 ? un : fin; document.head.appendChild(x); })(); }
    function retourUrl(){ return location.href; }
    /* paiement : le devis accepté est généré et téléchargé d'abord, puis le serveur crée la session de paiement (carte) ou prévient Studio ES (virement) */
    function payer(vir){
      if(!lire()) return; var T = totaux(); if(!prive(T)) return;
      var an = box.querySelector('[name="anticipe"]'), anticipe = part ? !!(an && an.checked) : false, et = box.querySelector(".etat"), w = null;
      if(part && !anticipe) return;
      box.querySelectorAll('[data-a="payer"],[data-a="virement"]').forEach(function(b){ b.disabled = true; });
      if(!vir){ try{ w = window.open("", "_blank"); if(w){ w.opener = null; w.document.write('<!doctype html><meta charset="utf-8"><title>Paiement</title><p style="font:16px/1.5 sans-serif;padding:32px">Préparation du paiement sécurisé…</p>'); } }catch(e){ w = null; } }
      et.textContent = vir ? "Envoi de votre demande…" : "Préparation du paiement…";
      consigne(vir ? "devis accepté, acompte par virement" : T.n ? "devis accepté, première mensualité en cours" : "devis accepté, acompte en cours", vir ? "virement" : "carte", anticipe);
      function echec(m){ if(w && !w.closed) w.close(); et.textContent = m; boutons(); }
      charger(function(){
        if(!pdf(true, vir ? "virement" : "carte", anticipe)) return echec("Le devis accepté n'a pas pu être généré : le paiement n'est pas lancé. Rechargez la page, ou écrivez à contact@studioes.fr.");
        var corps = {action:vir ? "virement" : "creer", cles:choix.reduce(function(r, c, n){ c.forEach(function(k){ var o = etapes[n].options[k]; if(o.cle && !o.mois) r.push(o.cle); }); return r; }, []), dossier:slugDossier(), devis:num, structure:client.struct || client.rep, nom:client.rep, email:client.mail, total:T.once, particulier:part, demarrage_anticipe:anticipe};
        if(T.n && !vir){ corps.etale = T.etale; corps.echeances = T.n; corps.suivi = T.sv; }
        if(!vir) corps.retour = retourUrl();
        fetch(ACOMPTE, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(corps)})
          .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if(!r.ok || j.erreur) throw {m:j.erreur || "Le paiement n'a pas pu être préparé."}; return j; }); })
          .then(function(j){
            if(vir){ et.textContent = "La facture d'acompte, avec nos coordonnées bancaires, vous est envoyée sous 24 h. Le travail commence à réception du virement."; return; }
            if(!/^https:\/\//.test(j.url || "")) throw {m:"Le paiement n'a pas pu être préparé."};
            if(w && !w.closed){ w.location.href = j.url; et.textContent = "La page de paiement s'est ouverte dans un nouvel onglet. Le devis accepté est dans vos téléchargements."; boutons(); }
            else { et.textContent = "Redirection vers le paiement sécurisé…"; setTimeout(function(){ location.href = j.url; }, 700); }
          })
          .catch(function(e){ echec((e && e.m ? e.m + " " : "La connexion au service de paiement a échoué. ") + "Vous pouvez réessayer, ou écrire à contact@studioes.fr en indiquant le devis n° " + num + "."); });
      });
    }

    box.addEventListener("click", function(ev){
      var b = ev.target.closest("button"); if(!b || b.disabled || !box.contains(b)) return; var n = +box.dataset.n;
      if(b.dataset.k != null){ var k = +b.dataset.k, c = choix[n], o = etapes[n].options[k];
        if(o.obligatoire){ b.classList.remove("non"); void b.offsetWidth; b.classList.add("non"); var vh = stage.querySelector("[data-vh]"); if(vh) vh.textContent = o.l + " : inclus d'office, cette ligne ne peut pas être retirée."; return; }
        if(etapes[n].multi && !o.aucun){ c = c.filter(function(x){ return !etapes[n].options[x].aucun; }); var p = c.indexOf(k); if(p >= 0) c.splice(p, 1); else c.push(k); choix[n] = c; }
        else choix[n] = o.aucun ? [k].concat(c.filter(function(x){ return etapes[n].options[x].obligatoire; })) : [k]; return pas(); }
      if(b.dataset.nf != null){ nf = +b.dataset.nf; var enForm = !!box.querySelector("form"); if(enForm){ garder(); formulaire(); } else recap(); return; }
      var a = b.dataset.a;
      if(a === "suiv"){ i++; pas(); haut(); } else if(a === "prec"){ i--; pas(); haut(); } else if(a === "refaire"){ i = 0; pas(); haut(); }
      else if(a === "devis"){ formulaire(); charger(function(){}); haut(); }
      else if(a === "retour"){ garder(); i = etapesVisibles().length; recap(); }
      else if(a === "pdf"){ if(lire()){ charger(function(){ pdf(false); }); consigne("devis téléchargé"); } }
      else if(a === "payer") payer(false);
      else if(a === "virement") payer(true);
    });
    box.addEventListener("change", function(ev){ var t = ev.target;
      if(t.name === "ok" || t.name === "anticipe") boutons();
      else if(t.name === "part"){ garder(); part = t.checked; formulaire(); } });
    /* choix préremplis depuis l'adresse (?p=cle1,cle2&nf=12, venus de l'estimation de studioes.fr) : on ouvre la première étape restée sans réponse, ou l'offre si tout est choisi */
    try{ var qs = new URLSearchParams(location.search), cles = (qs.get("p") || "").split(",").filter(Boolean);
      if(cles.length){ etapes.forEach(function(e, n){ e.options.forEach(function(o, k){ if(o.cle && cles.indexOf(o.cle) >= 0){ if(e.multi){ if(choix[n].indexOf(k) < 0) choix[n].push(k); } else choix[n] = [k]; } }); });
        nf = +qs.get("nf") || 0; nettoyer(); var V0 = etapesVisibles(), r0 = V0.findIndex(function(n){ return !choix[n].length; });
        i = r0 < 0 ? V0.length : r0; if(r0 < 0){ pas(); setTimeout(function(){ var c = document.getElementById("prix"); if(c) c.scrollIntoView({behavior:"smooth"}); }, 400); return; } } }catch(e){}
    pas();
  }

  /* ---------- outils de démonstration (collectivités) ---------- */
  var OUTILS = {
    demandes:{titre:"Demandes et interventions", sous:"Services techniques", etats:["À traiter","En cours","Fait"], defaut:[
      {t:"Lampadaire éteint", l:"Rue de la Mairie", s:"Voirie", e:0, d:"Signalé ce matin"},{t:"Banc cassé au terrain de jeux", l:"Parc du bourg", s:"Espaces verts", e:1, d:"Prévu jeudi"},
      {t:"Nid-de-poule", l:"Route de la gare", s:"Voirie", e:0, d:"Signalé hier"},{t:"Fuite au robinet des vestiaires", l:"Salle des sports", s:"Bâtiments", e:1, d:"Plombier mardi"},
      {t:"Haie à tailler", l:"Allée des écoles", s:"Espaces verts", e:2, d:"Fait le 8"},{t:"Panneau stop penché", l:"Carrefour de Kerlan", s:"Voirie", e:2, d:"Fait le 6"}]},
    projets:{titre:"Projets du mandat", sous:"Suivi des projets", defaut:[
      {t:"Rénovation de l'école", r:"Adjointe aux affaires scolaires", f:"Juin 2027", steps:[["Étude de faisabilité",1],["Choix de l'architecte",1],["Permis de construire",0],["Travaux",0],["Inauguration",0]]},
      {t:"Aire de jeux du bourg", r:"Services techniques", f:"Avril 2027", steps:[["Consultation des familles",1],["Devis",1],["Commande",1],["Installation",0]]},
      {t:"Nouveau site de la commune", r:"Secrétariat de mairie", f:"Mars 2027", steps:[["Cadrage",1],["Maquette",0],["Contenus",0],["Mise en ligne",0]]},
      {t:"Voie douce vers le collège", r:"Maire", f:"2028", steps:[["Étude",1],["Subventions",0],["Acquisitions",0],["Travaux",0]]}]},
    salles:{titre:"Réservation des salles", sous:"Salles municipales", jours:["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"], defaut:[
      {t:"Salle des fêtes", r:{"Sam":"Mariage","Ven":"Loto du club","Mar":"Gym douce"}},{t:"Salle polyvalente", r:{"Lun":"Judo","Mer":"Danse","Jeu":"Judo"}},{t:"Salle du conseil", r:{"Mar":"Conseil municipal","Jeu":"Permanence"}},{t:"Maison des associations", r:{"Mer":"Club des aînés","Sam":"Assemblée générale"}}]},
    com:{titre:"Calendrier de communication", sous:"Planning éditorial", canaux:{site:"Site",fb:"Facebook",mag:"Bulletin",pan:"Panneau"}, defaut:[
      {sem:"Semaine 43", items:[{c:"fb", t:"Vacances : horaires de la médiathèque", ok:1},{c:"site", t:"Compte rendu du conseil municipal", ok:1},{c:"pan", t:"Collecte des encombrants", ok:0}]},
      {sem:"Semaine 44", items:[{c:"fb", t:"Photos de la commémoration", ok:0},{c:"site", t:"Inscriptions à la cantine", ok:0}]},
      {sem:"Semaine 45", items:[{c:"mag", t:"Bouclage du bulletin d'hiver", ok:0},{c:"fb", t:"Marché de Noël : appel aux exposants", ok:0},{c:"pan", t:"Travaux de voirie route de la gare", ok:0}]}]}
  };
  /* Démonstrations d'outils v2 : une vraie petite application, en version ordinateur ou téléphone,
     avec des compteurs qui bougent, des cartes qui changent de colonne et des confirmations. */
  var OIC = {demandes:"M4 6h16M4 12h10M4 18h7M18 15l2 2 3-4", projets:"M4 19V9M10 19V5M16 19v-7M22 19H2", salles:"M3 5h18v15H3zM3 10h18M8 3v4M16 3v4", com:"M4 11l14-6v14L4 13zM4 11v2M8 13.5V18h3"};
  var POOL = [{t:"Éclairage du parking", l:"Place de l'église", s:"Voirie"},{t:"Poubelle renversée", l:"Arrêt de car", s:"Propreté"},{t:"Porte du local qui ferme mal", l:"Salle des associations", s:"Bâtiments"},{t:"Branche tombée", l:"Chemin de randonnée", s:"Espaces verts"},{t:"Tag sur le mur", l:"Abri bus", s:"Propreté"}];
  function svgI(p){ return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + p + '"/></svg>'; }
  function demos(ots, D){
    var box = document.getElementById("odemo"); if(!box) return;
    var cur = 0, etat = ots.map(function(x){ return JSON.parse(JSON.stringify((x.exemples && x.exemples.length) ? x.exemples : OUTILS[x.type].defaut)); });
    var mode = window.matchMedia("(max-width:700px)").matches ? "tel" : "pc", filtre = -1, neuf = null, msg = "", pi = 0, kpiAvant = {};
    var acc = couleur(D.accent, "#2450B8"), nomC = D.nom || "Commune", ini = nomC.replace(/^(Commune|Mairie|Ville)\s+(de\s+|du\s+|d'|des\s+)?/i, "").replace(/^(Le|La|Les)\s+/i, "").charAt(0).toUpperCase();
    function kpis(x, E){
      if(x.type === "demandes"){ var n = [0,0,0]; E.forEach(function(r){ n[r.e]++; }); return [["À traiter", n[0], "e0"],["En cours", n[1], "e1"],["Faites", n[2], "e2"]]; }
      if(x.type === "projets"){ var t = 0, f = 0; E.forEach(function(p){ p.steps.forEach(function(s){ t++; if(s[1]) f++; }); }); return [["Projets", E.length, ""],["Avancement", Math.round(f / Math.max(1, t) * 100), "", " %"],["Étapes restantes", t - f, ""]]; }
      if(x.type === "salles"){ var J = OUTILS.salles.jours, pr = 0, tot = E.length * J.length; E.forEach(function(s){ pr += Object.keys(s.r || {}).length; }); return [["Réservations", pr, ""],["Créneaux libres", tot - pr, ""],["Occupation", Math.round(pr / Math.max(1, tot) * 100), "", " %"]]; }
      var a = 0, o = 0; E.forEach(function(w){ w.items.forEach(function(it){ a++; if(it.ok) o++; }); }); return [["Publications", a, ""],["Faites", o, "e2"],["À venir", a - o, "e1"]];
    }
    function action(x){ return {demandes:"Nouvelle demande", projets:"Voir le tableau du conseil", salles:"Réserver une salle", com:"Programmer une publication"}[x.type]; }
    function corps(x, E){
      var O = OUTILS[x.type], h = "";
      if(x.type === "demandes"){
        if(mode === "pc"){ h = '<div class="kb">' + O.etats.map(function(t, c){ return '<div class="col c' + c + '"><b>' + t + ' <i>' + E.filter(function(r){ return r.e === c; }).length + '</i></b>' + E.map(function(r, k){ if(r.e !== c) return ""; return '<button type="button" data-r="' + k + '" class="crd' + (neuf === k ? " neuf" : "") + '"><span class="tg">' + esc(r.s) + '</span><strong>' + esc(r.t) + '</strong><small>' + esc(r.l) + '</small><em>' + esc(r.d || "") + '</em></button>'; }).join("") + '</div>'; }).join("") + '</div>'; }
        else { var n = [0,0,0]; E.forEach(function(r){ n[r.e]++; }); h = '<div class="pl2">' + ['<button type="button" data-f="-1" aria-pressed="' + (filtre < 0) + '">Tout</button>'].concat(O.etats.map(function(t, k){ return '<button type="button" data-f="' + k + '" aria-pressed="' + (filtre === k) + '">' + t + ' ' + n[k] + '</button>'; })).join("") + '</div><div class="lst">' + E.map(function(r, k){ if(filtre >= 0 && r.e !== filtre) return ""; return '<button type="button" data-r="' + k + '" class="ln e' + r.e + (neuf === k ? " neuf" : "") + '"><span class="pt"></span><span class="tt"><strong>' + esc(r.t) + '</strong><small>' + esc(r.l) + ' · ' + esc(r.s) + '</small></span><span class="st">' + O.etats[r.e] + '</span></button>'; }).join("") + '</div>'; }
      } else if(x.type === "projets"){
        h = '<div class="pj">' + E.map(function(p, k){ var f = p.steps.filter(function(s){ return s[1]; }).length, pc = Math.round(f / p.steps.length * 100), C = 2 * Math.PI * 22, nx = p.steps.filter(function(s){ return !s[1]; })[0];
          return '<div class="pjc"><div class="ph"><svg class="rg" viewBox="0 0 56 56"><circle cx="28" cy="28" r="22"/><circle class="v" cx="28" cy="28" r="22" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - pc / 100)).toFixed(1) + '"/></svg><span class="pc">' + pc + '<small>%</small></span><span class="tt"><strong>' + esc(p.t) + '</strong><small>' + esc(p.r) + ' · ' + esc(p.f) + '</small></span></div><div class="stp">' + p.steps.map(function(s, j){ return '<button type="button" data-p="' + k + '" data-s="' + j + '" aria-pressed="' + !!s[1] + '"><i></i>' + esc(s[0]) + '</button>'; }).join("") + '</div><p class="nx">' + (nx ? "Prochaine étape : " + esc(nx[0]) : "Projet terminé") + '</p></div>'; }).join("") + '</div>';
      } else if(x.type === "salles"){
        var J = O.jours, jj = mode === "pc" ? J : J.slice(0, 5);
        h = '<div class="sl" style="--n:' + jj.length + '"><span></span>' + jj.map(function(j){ return '<b>' + j + '</b>'; }).join("") + E.map(function(s, k){ return '<em>' + esc(s.t) + '</em>' + jj.map(function(j){ var r = (s.r || {})[j]; return '<button type="button" data-sl="' + k + '" data-j="' + j + '" class="' + (r ? "pris" : "") + (neuf === k + j ? " neuf" : "") + '">' + (r ? '<span>' + esc(r) + '</span>' : '<i>+</i>') + '</button>'; }).join(""); }).join("") + '</div>';
      } else {
        h = '<div class="cl">' + E.map(function(w, k){ return '<div class="wk"><b>' + esc(w.sem) + '</b>' + w.items.map(function(it, j){ return '<button type="button" data-w="' + k + '" data-i="' + j + '" aria-pressed="' + !!it.ok + '"><span class="cn c-' + esc(it.c) + '">' + esc(O.canaux[it.c] || it.c) + '</span><span class="tt">' + esc(it.t) + '</span><i></i></button>'; }).join("") + '</div>'; }).join("") + '</div>';
      }
      return h;
    }
    function rendreD(){
      var x = ots[cur], E = etat[cur], O = OUTILS[x.type], K = kpis(x, E), cle = cur + ":";
      var nav = ots.map(function(o, k){ return '<button type="button" data-t="' + k + '" aria-current="' + (k === cur) + '">' + svgI(OIC[o.type]) + '<span>' + esc(o.titre || OUTILS[o.type].titre) + '</span></button>'; }).join("");
      var kp = '<div class="kp">' + K.map(function(q, i){ return '<div class="k ' + q[2] + '"><small>' + q[0] + '</small><b data-v="' + q[1] + '" data-de="' + (kpiAvant[cle + i] != null ? kpiAvant[cle + i] : 0) + '" data-s="' + (q[3] || "") + '">' + q[1] + (q[3] || "") + '</b></div>'; }).join("") + '</div>';
      K.forEach(function(q, i){ kpiAvant[cle + i] = q[1]; });
      var tete = '<div class="hd"><div><small>' + esc(x.sous || O.sous) + '</small><h4>' + esc(x.titre || O.titre) + '</h4></div><button type="button" class="cta" data-a="1">' + (mode === "pc" ? esc(action(x)) : "+") + '</button></div>';
      var toast = msg ? '<div class="tst">' + esc(msg) + '</div>' : "";
      var h = '<div class="seg2" role="group" aria-label="Affichage"><button type="button" data-m="pc" aria-pressed="' + (mode === "pc") + '">Ordinateur</button><button type="button" data-m="tel" aria-pressed="' + (mode === "tel") + '">Téléphone</button></div>';
      if(mode === "pc") h += '<div class="pcw"><div class="pcs" style="--a:' + acc + '"><div class="bar"><i></i><i></i><i></i><span>services.' + esc(String(D.ville || "commune").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-")) + '.fr</span></div><div class="win"><aside><div class="lg"><span>' + esc(ini || "C") + '</span><b>' + esc(nomC) + '</b></div><nav>' + nav + '</nav><p class="who">Connecté : accueil de la mairie</p></aside><main>' + tete + kp + '<div class="bd">' + corps(x, E) + '</div>' + toast + '</main></div></div></div>';
      else h += '<div class="tlw"><div class="tls" style="--a:' + acc + '"><div class="isl"></div><div class="scr">' + tete + kp + '<div class="bd">' + corps(x, E) + '</div></div><nav>' + nav + '</nav>' + toast + '</div></div>';
      h += x.texte ? '<p class="otx">' + esc(x.texte) + '</p>' : '';
      box.innerHTML = h; ajuste(); compte(); neuf = null;
      if(msg){ var m0 = msg; setTimeout(function(){ if(msg === m0){ msg = ""; var t = box.querySelector(".tst"); if(t) t.classList.add("out"); } }, 2200); }
    }
    function compte(){ box.querySelectorAll(".kp b").forEach(function(b){ var v = +b.dataset.v, de = +b.dataset.de, s = b.dataset.s; if(de === v || matchMedia("(prefers-reduced-motion: reduce)").matches) return; var t0 = performance.now();
      (function pas(t){ var k = Math.min(1, (t - t0) / 600); b.textContent = Math.round(de + (v - de) * (1 - Math.pow(1 - k, 3))) + s; if(k < 1) requestAnimationFrame(pas); })(t0); }); }
    function ajuste(){ var w = box.querySelector(".pcw"), s = box.querySelector(".pcs"); if(!w || !s) return; var k = Math.min(1, w.clientWidth / 980); s.style.transform = "scale(" + k + ")"; w.style.height = Math.ceil(s.offsetHeight * k) + "px"; }
    window.addEventListener("resize", ajuste);
    var tabs = document.querySelector(".otabs"); if(tabs) tabs.remove();
    box.addEventListener("click", function(ev){ var b = ev.target.closest("button"); if(!b || !box.contains(b)) return; var x = ots[cur], E = etat[cur];
      if(b.dataset.m){ mode = b.dataset.m; filtre = -1; msg = ""; }
      else if(b.dataset.t != null){ cur = +b.dataset.t; filtre = -1; msg = ""; }
      else if(b.dataset.f != null){ filtre = +b.dataset.f; }
      else if(b.dataset.a){
        if(x.type === "demandes"){ var r = POOL[pi++ % POOL.length]; E.unshift({t:r.t, l:r.l, s:r.s, e:0, d:"Signalé à l'instant"}); neuf = 0; msg = "Demande enregistrée : les services techniques la voient tout de suite."; filtre = -1; }
        else if(x.type === "salles"){ var J = OUTILS.salles.jours; outer: for(var a = 0; a < E.length; a++) for(var j = 0; j < J.length; j++){ E[a].r = E[a].r || {}; if(!E[a].r[J[j]]){ E[a].r[J[j]] = "Réservé"; neuf = a + J[j]; msg = E[a].t + ", " + J[j] + " : réservé. Le demandeur reçoit sa confirmation."; break outer; } } }
        else if(x.type === "com"){ var w = E[E.length - 1]; w.items.push({c:"fb", t:"Nouvelle publication", ok:0}); msg = "Publication programmée en " + w.sem.toLowerCase() + "."; }
        else msg = "Le tableau se projette tel quel en conseil municipal.";
      }
      else if(b.dataset.r != null){ var q = E[+b.dataset.r]; q.e = (q.e + 1) % 3; q.d = ["Signalé à l'instant","Pris en charge aujourd'hui","Fait aujourd'hui"][q.e]; neuf = +b.dataset.r; msg = q.t + " : " + OUTILS.demandes.etats[q.e].toLowerCase() + "."; }
      else if(b.dataset.p != null){ var st = E[+b.dataset.p].steps[+b.dataset.s]; st[1] = st[1] ? 0 : 1; msg = st[1] ? "Étape validée : " + st[0] + "." : ""; }
      else if(b.dataset.sl != null){ var s2 = E[+b.dataset.sl]; s2.r = s2.r || {}; if(s2.r[b.dataset.j]){ delete s2.r[b.dataset.j]; msg = "Créneau libéré."; } else { s2.r[b.dataset.j] = "Réservé"; neuf = +b.dataset.sl + b.dataset.j; msg = s2.t + ", " + b.dataset.j + " : réservé."; } }
      else if(b.dataset.w != null){ var it = E[+b.dataset.w].items[+b.dataset.i]; it.ok = it.ok ? 0 : 1; msg = it.ok ? "Publié : " + it.t + "." : ""; }
      else return;
      rendreD(); });
    rendreD();
  }

  /* ancres internes : la page défile sans réécrire le # de l'adresse, qui peut porter la clé du dossier */
  function ancres(r){ r.addEventListener("click", function(ev){ var a = ev.target.closest('a[href^="#"]'); if(!a || ev.defaultPrevented) return; var t = document.getElementById(a.getAttribute("href").slice(1)); if(!t) return;
    ev.preventDefault(); t.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block:"start"});
    r.querySelectorAll(".cible").forEach(function(x){ x.classList.remove("cible"); }); t.classList.add("cible"); }); }

  /* retour de paiement : ?paye=<session> ; le serveur dit si l'acompte est reçu, puis l'adresse est nettoyée (le # est gardé) */
  function retourPaiement(ses){
    var cv = document.querySelector(".cv2 .w"); if(!cv) return; var bx = document.createElement("div"); bx.className = "paye"; bx.setAttribute("role", "status");
    bx.innerHTML = '<b>Vérification du paiement…</b>'; cv.insertBefore(bx, cv.firstChild);
    try{ var u = new URL(location.href); u.searchParams.delete("paye"); history.replaceState(null, "", u.pathname + u.search + u.hash); }catch(e){}
    var essais = 0;
    function attendre(){ bx.innerHTML = '<b>Paiement en cours de confirmation</b><p>Vous recevrez un e-mail dès qu\'il est confirmé.</p>'; }
    (function lire(){ fetch(ACOMPTE + "?session=" + encodeURIComponent(ses), {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(j){
      if(j && j.statut === "paye" && +j.mensuel > 0){ bx.innerHTML = '<b>Première mensualité reçue, commande ferme</b><p>' + esc(eurc(+j.montant)) + " reçus" + (j.devis ? " pour le devis n° " + esc(j.devis) : "") + '. Les ' + esc(String((+j.engagement || 1) - 1)) + ' mensualités suivantes, de ' + esc(eurc(+j.mensuel + (+j.suivi || 0))) + ', sont prélevées automatiquement chaque mois' + (+j.suivi ? ', puis le suivi seul, ' + esc(eurc(+j.suivi)) + ' par mois' : '') + '.</p><a class="btn" href="https://cal.com/studioes/30min" target="_blank" rel="noopener">Choisir un créneau ' + AR + '</a>'; return; }
      if(j && j.statut === "paye"){ bx.innerHTML = '<b>Acompte reçu, commande ferme</b><p>' + (j.montant != null ? "Acompte de " + esc(eurc(+j.montant)) + " reçu" : "Acompte reçu") + (j.devis ? " pour le devis n° " + esc(j.devis) : "") + '. La facture d\'acompte vous parvient sous 24 h.</p><a class="btn" href="https://cal.com/studioes/30min" target="_blank" rel="noopener">Choisir un créneau ' + AR + '</a>'; return; }
      if(j && j.statut === "en_attente" && ++essais <= 5){ setTimeout(lire, 2000); return; }
      if(j && j.statut === "inconnu"){ bx.innerHTML = '<b>Paiement introuvable</b><p>Ce paiement n\'a pas été retrouvé. Écrivez à <a href="mailto:contact@studioes.fr">contact@studioes.fr</a>.</p>'; return; }
      attendre(); }).catch(function(){ if(++essais <= 5) setTimeout(lire, 2000); else attendre(); }); })(); }

  /* dossier chiffré : data.json est une enveloppe AES-GCM, la clé suit le #k= du lien envoyé (elle ne quitte jamais le navigateur) */
  var CLE = (/[#&]k=([A-Za-z0-9_-]{16,})/.exec(location.hash) || [])[1] || "";
  function b64(s){ s = s.replace(/-/g, "+").replace(/_/g, "/"); while(s.length % 4) s += "="; var t = atob(s), a = new Uint8Array(t.length); for(var i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; }
  function ouvrir(u){ return fetch(u, {cache:"no-cache"}).then(function(r){ if(!r.ok) throw new Error("absent"); return r.json(); }).then(function(j){
    if(!j || !j.enc) return j;
    if(!CLE || !(window.crypto && crypto.subtle)) throw new Error("cle");
    return crypto.subtle.importKey("raw", b64(CLE), "AES-GCM", false, ["decrypt"]).then(function(k){ return crypto.subtle.decrypt({name:"AES-GCM", iv:b64(j.iv)}, k, b64(j.ct)); })
      .then(function(p){ return JSON.parse(new TextDecoder().decode(p)); }, function(){ throw new Error("cle"); }); }); }

  /* espaces insécables avant : ; ? ! » et après « */
  function typo(r){ var w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), n;
    while((n = w.nextNode())){ var t = n.nodeValue, u = t.replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0"); if(u !== t) n.nodeValue = u; } }
  function apparition(){
    document.documentElement.classList.add("js");
    var els = document.querySelectorAll(".rv, .gd, .rc, .ap");
    if(!("IntersectionObserver" in window)){ els.forEach(function(e){ e.classList.add("on"); }); }
    else { var io = new IntersectionObserver(function(en){ en.forEach(function(x){ if(x.isIntersecting){ x.target.classList.add("on"); io.unobserve(x.target); } }); }, {rootMargin:"0px 0px -6% 0px", threshold:.06});
      els.forEach(function(e){ io.observe(e); }); }
    /* rangées de cartes : l'observateur tient compte du défilement horizontal, chaque carte entre quand elle devient visible */
    var hd = document.getElementById("hd"), tic = false;
    function etat(){ tic = false; if(hd) hd.classList.toggle("on", scrollY > 10); }
    addEventListener("scroll", function(){ if(!tic){ tic = true; requestAnimationFrame(etat); } }, {passive:true}); etat();
  }

  ouvrir("data.json").then(rendre).catch(function(e){ var cle = e && e.message === "cle";
    document.getElementById("app").innerHTML = '<section class="cv2"><div class="w"><div class="hd2"><h1>' + (cle ? "Lien incomplet." : "Dossier introuvable.") + '</h1><p class="acc">' + (cle ? "Lien incomplet : utilisez le lien reçu par e-mail." : 'Écrivez à <a href="mailto:contact@studioes.fr">contact@studioes.fr</a>.') + '</p></div></div></section>';
  });
})();
