/* Parcours du lecteur d'un dossier (21 décembre 2026). Sans cookie, sans identifiant, sans rien enregistrer sur
   l'appareil du lecteur : GoatCounter reçoit seulement un nom d'étape et l'adresse de la page, une fois par visite.
   Étapes : lu-30s, lu-moitie, lu-fin, clic-rdv, clic-mail, clic-tel, clic-site, lien-casse.
   Ewen : ouvrir une fois n'importe quel dossier avec « ?moi » (avant le #) exclut cet appareil des statistiques. */
(function(){
  if(location.hostname !== "dossiers.studioes.fr" || window.__mesure) return; window.__mesure = 1;
  if(/[?&]moi(&|$)/.test(location.search)){ try { localStorage.setItem("skipgc", "t"); } catch(e){} }
  if(!window.__gc){ window.__gc = 1; var g = document.createElement("script"); g.async = true; g.src = "https://gc.zgo.at/count.js"; g.dataset.goatcounter = "https://studioes.goatcounter.com/count"; document.head.appendChild(g); }
  var vu = {}, page = location.pathname.replace(/index\.html$/, "");
  function etape(nom, essais){
    if(vu[nom] === 2) return; vu[nom] = 1;
    if(window.goatcounter && goatcounter.count){ vu[nom] = 2; try { goatcounter.count({path: nom + page, title: nom, event: true}); } catch(e){} }
    else if((essais || 0) < 10) setTimeout(function(){ etape(nom, (essais || 0) + 1); }, 500);
  }
  /* 30 secondes d'attention réelle : l'onglet doit être affiché */
  var s = 0, h = setInterval(function(){ if(document.visibilityState === "visible" && ++s >= 30){ clearInterval(h); etape("lu-30s"); } }, 1000);
  /* moitié et fin : seulement après un vrai défilement, sur la hauteur réelle de la page affichée */
  addEventListener("scroll", function(){
    var t = document.documentElement.scrollHeight, b = window.scrollY + innerHeight;
    if(t < innerHeight * 1.3) return;
    if(b >= t * .5) etape("lu-moitie");
    if(b >= t * .92) etape("lu-fin");
  }, {passive: true});
  addEventListener("click", function(e){
    var a = e.target && e.target.closest && e.target.closest("a[href]"); if(!a) return; var u = a.href;
    if(/^mailto:/i.test(u)) etape("clic-mail");
    else if(/^tel:/i.test(u)) etape("clic-tel");
    else if(/^https:\/\/(app\.)?cal\.com\//i.test(u)) etape("clic-rdv");
    else if(/^https:\/\/(www\.|fill\.)?studioes\.fr(\/|$)/i.test(u)) etape("clic-site");
  }, true);
  /* lien reçu coupé ou dossier retiré : la page affiche son message d'erreur */
  setTimeout(function(){ if(/Lien incomplet|Dossier introuvable|n’est plus disponible/.test(document.body.innerText.slice(0, 600))) etape("lien-casse"); }, 5000);
})();
