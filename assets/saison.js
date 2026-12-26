/* Dossier de saison Studio ES : la page commune est dans _modele-saison/index.html ;
   ce qui est propre au lieu (fil, exemple, objet du mail, mention) est dans data.json, chiffré (clé après #k= dans le lien). */
(function(){ var ici = document.currentScript && document.currentScript.src; if(!ici) return; var m = document.createElement("script"); m.src = new URL("mesure.js?v=2", ici).href; document.head.appendChild(m); })(); /* parcours du lecteur : voir mesure.js */
(function(){ if(location.hostname !== "dossiers.studioes.fr" || window.__gc || /[?&]moi(&|$)/.test(location.search)) return; window.__gc = 1; var g = document.createElement("script"); g.async = true; g.src = "https://gc.zgo.at/count.js"; g.dataset.goatcounter = "https://studioes.goatcounter.com/count"; document.head.appendChild(g); })();
(function(){
  var CLE = (/[#&]k=([A-Za-z0-9_-]{16,})/.exec(location.hash) || [])[1] || "";
  function b64(s){ s = s.replace(/-/g, "+").replace(/_/g, "/"); while(s.length % 4) s += "="; var t = atob(s), a = new Uint8Array(t.length); for(var i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a; }
  function ouvrir(u){ return fetch(u, {cache:"no-cache"}).then(function(r){ if(!r.ok) throw new Error("absent"); return r.json(); }).then(function(j){
    if(!j || !j.enc) return j;
    if(!CLE || !(window.crypto && crypto.subtle)) throw new Error("cle");
    return crypto.subtle.importKey("raw", b64(CLE), "AES-GCM", false, ["decrypt"]).then(function(k){ return crypto.subtle.decrypt({name:"AES-GCM", iv:b64(j.iv)}, k, b64(j.ct)); })
      .then(function(p){ return JSON.parse(new TextDecoder().decode(p)); }, function(){ throw new Error("cle"); }); }); }
  function $(s){ return document.querySelector(s); }
  function socle(){ var s = document.createElement("script"); s.src = "../assets/saison-socle.js?v=1"; document.body.appendChild(s); }
  /* les petits mots restent avec le mot suivant ; espace insécable avant : ; ? ! */
  function typo(r){ var RE = /(^|\s)(à|a|de|du|des|la|le|les|et|en|au|aux|un|une|ses|son|sa|par|sur|qui|ce|vos|nos|votre|notre|l'|d')\s/gi;
    var w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), n;
    while((n = w.nextNode())){ var t = n.nodeValue, u = t.replace(/ ([:;?!»])/g, "\u00a0$1").replace(RE, "$1$2\u00a0").replace(RE, "$1$2\u00a0"); if(u !== t) n.nodeValue = u; } }
  ouvrir("data.json").then(function(d){
    if(d.titre) document.title = d.titre;
    if(d.polices){ var l = document.createElement("link"); l.rel = "stylesheet"; l.href = d.polices; document.head.appendChild(l); }
    if(d.css){ var st = document.createElement("style"); st.textContent = d.css; document.head.appendChild(st); }
    $("#fil-lieu").textContent = d.fil || "";
    $("#ex-st").textContent = d.sousTitre || "";
    $("#ex-lead").textContent = d.lead || "";
    $("#ex-sup").innerHTML = d.supports || "";
    $("#mention").textContent = d.mention || "© 2026 Studio ES";
    var m = $("#ct-mail"); if(m && d.objet) m.href = "mailto:contact@studioes.fr?subject=" + encodeURIComponent(d.objet);
    typo(document.body);
    document.querySelectorAll(".rv").forEach(function(e){ e.classList.add("in"); });
    document.documentElement.classList.add("pret");
    socle();
  }).catch(function(e){
    $("main").innerHTML = '<section class="mh rh u-papier"><div class="w"><h1 class="d">' + (e && e.message === "cle" ? "Lien incomplet." : "Dossier introuvable.") + '</h1><div class="rh-b"><p class="lead">' + (e && e.message === "cle" ? "Utilisez le lien reçu par e-mail." : 'Écrivez à <a href="mailto:contact@studioes.fr">contact@studioes.fr</a>.') + '</p></div></div></section>';
    document.documentElement.classList.add("pret");
  });
})();
