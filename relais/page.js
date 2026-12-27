/* La page d'un relais en ligne : lit le lien (#jeton), interroge la fonction « projet », affiche (assets/relais.js). */
(function(){"use strict";
var FN="https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/projet",app=document.getElementById("app"),ouv=document.getElementById("ouv"),jeton=(location.hash||"").slice(1).split(/[&.]/)[0],q=new URLSearchParams(location.search),lu=0;
function api(c){return fetch(FN,{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:JSON.stringify(Object.assign({jeton:jeton},c))}).then(function(r){return r.json()})}
function mot(t,s){ouv.hidden=false;ouv.innerHTML="";var b=document.createElement("b"),p=document.createElement("p");b.textContent=t;p.textContent=s;ouv.appendChild(b);ouv.appendChild(p)}
function lire(n){return api({action:"relais"}).then(function(R){if(R.erreur)return n?0:mot(/effacé/.test(R.erreur)?"Dossier effacé":"Lien à vérifier",R.erreur);/* le relais se suit dans l'espace client ; cette page reste le dossier de passation */if(R.espace&&R.moment!=="termine"){var v=q.get("d")?"demande-"+q.get("d"):q.get("a")==="acces"?"comptes":"";return location.replace(R.espace+(v?"."+v:""))}lu=Date.now();document.title="Votre relais, "+R.nom;var y=scrollY;app.hidden=false;RELAIS.rendre(app,R,api);if(n)return scrollTo(0,y);ouv.hidden=true;
  var d=q.get("d"),i=d?(R.pieces||[]).findIndex(function(x){return x.id===d}):-1;if(i>=0){var b=app.querySelector('[data-n="'+i+'"]');if(b)b.click();history.replaceState(null,"",location.pathname+location.hash)}
  else if(q.get("a")){var z=document.getElementById(q.get("a"));if(z)z.scrollIntoView()}},function(){if(!n)mot("Un instant","La page ne répond pas. Rechargez-la, ou appelez le 06 51 22 21 07.")})}
if(!jeton)mot("Lien incomplet","Utilisez le lien reçu par mail.");else lire(0);
addEventListener("hashchange",function(){var j=location.hash.slice(1).split(/[&.]/)[0];if(/^[A-Za-z0-9]{20,}$/.test(j)&&j!==jeton)location.reload()});
/* de retour sur la page, elle se remet à jour, sauf s'il est en train d'écrire */
document.addEventListener("visibilitychange",function(){var a=document.activeElement;if(document.visibilityState==="visible"&&lu&&Date.now()-lu>6e4&&!document.getElementById("dg").open&&!(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))&&!app.querySelector("textarea:not(:placeholder-shown)"))lire(1)});
})();
