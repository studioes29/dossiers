/* La page projet en ligne : lit le lien (#jeton), interroge la fonction « projet », affiche. */
(function(){
  "use strict";
  var FN = "https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/projet", app = document.getElementById("app"), q = new URLSearchParams(location.search), jeton = (location.hash || "").slice(1).split(/[&.]/)[0], moi = false, ouv = document.getElementById("ouv");
  try{ if(q.has("moi")) localStorage.setItem("pj-moi", "1"); moi = localStorage.getItem("pj-moi") === "1"; }catch(e){}
  function appel(corps){ return fetch(FN, {method:"POST", /* en texte : le navigateur n'a pas à demander l'autorisation avant, la page s'ouvre plus vite */ headers:{"Content-Type":"text/plain;charset=UTF-8"}, body:JSON.stringify(Object.assign({jeton:jeton, moi:moi}, corps))}).then(function(r){ return r.json(); }); }
  function api(corps){ return appel(corps).then(function(r){ if(!r.erreur && r.proc) r.jeton = jeton; return r; }); }
  /* le logo s'efface et la page monte à sa place, une seule fois */
  function entrer(sans){ app.hidden = false; if(!ouv) return; var o = ouv; ouv = null; o.classList.add("part"); if(!sans) app.classList.add("entre"); setTimeout(function(){ o.remove(); app.classList.remove("entre"); }, 900); }
  function mot(t, s){ app.className = "pj"; app.textContent = ""; var x = document.createElement("section"), h = document.createElement("h1"), e = document.createElement("em"); x.className = "pj-s pj-1"; h.textContent = t; e.textContent = s; h.appendChild(e); x.appendChild(h); app.appendChild(x); entrer(); }
  function ouvrir(n){
    var ses = q.get("paye") || "", sui = q.get("suivi") || "";
    appel({action:"lire", session:ses || undefined, suivi:sui || undefined}).then(function(d){
      if(d.erreur) return mot(d.fermee ? "Projet terminé" : "Lien à vérifier", d.erreur);
      if(ses && !d.suivi.paye && n < 6) return setTimeout(function(){ ouvrir(n + 1); }, 2000);
      if(sui && d.suivi.mensuel && !d.suivi.mensuel.actif && n < 6) return setTimeout(function(){ ouvrir(n + 1); }, 2000);
      if(ses || sui) history.replaceState(null, "", location.pathname + location.hash);
      /* Fill, une fois signé : tout se passe dans l'espace client. « ?lire » garde le devis signé consultable. */
      var neuf = ses && d.suivi.paye || q.has("merci") && d.suivi.accord; if(d.espace && !moi && !q.has("lire") && !neuf) return location.replace(d.espace + (q.has("m") ? ".question" : ""));
      d.jeton = jeton; if(neuf) d.signe = 1; document.documentElement.classList.toggle("fill", d.marque === "fill"); document.querySelector("meta[name=theme-color]").content = d.marque === "fill" ? "#EDE8DF" : "#141414"; try{ localStorage.setItem("pj-b-" + jeton, d.marque); }catch(e){} document.title = (d.structure ? d.structure + " · " : "") + (d.marque === "fill" ? "Fill" : "Studio ES");
      PageProjet.rendre(app, d, api); entrer(neuf); if(q.has("suivi") || q.has("soir") || q.has("m")){ var z = document.getElementById(q.has("m") ? "message" : q.has("soir") ? "soir" : "suivi"); if(z && app._aller && q.has("m")) app._aller("message"); else if(z) z.scrollIntoView({block:q.has("m") ? "start" : "center"}); }
    }, function(){ mot("Un instant", "La page ne répond pas. Rechargez-la, ou écrivez à contact@studioes.fr."); });
  }
  /* le navigateur garde parfois une ancienne page une dizaine de minutes : si une plus récente existe, elle s'ouvre toute seule, une fois */
  (function(){ var vs = function(t){ return (t.match(/\?v=\d+/g) || []).join(); }, ici = vs([].map.call(document.querySelectorAll("link[rel=stylesheet],script[src]"), function(e){ return e.getAttribute("href") || e.getAttribute("src"); }).join(" "));
    fetch(location.pathname + location.search, {cache:"no-cache"}).then(function(r){ return r.ok ? r.text() : ""; }).then(function(t){ var n = vs(t), a = document.activeElement; if(!n || n === ici || a && /^(INPUT|TEXTAREA)$/.test(a.tagName) || document.querySelector(".rx")) return; try{ if(sessionStorage.getItem("pj-maj") === n) return; sessionStorage.setItem("pj-maj", n); }catch(e){ return; } location.reload(); }, function(){}); })();
  if(!jeton) mot("Lien incomplet", "Utilisez le lien reçu par e-mail."); else ouvrir(0);
})();
