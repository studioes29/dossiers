/* Seulement sur l'essai : choisir le client et le moment. Rien n'est envoyé. */
(function(){"use strict";window.fillEssai=1;
if(!/[?&]demo/.test(location.search))return location.replace("?demo"+location.hash);
var C=[["mairie","Mairie à l’année"],["entreprise","Entreprise"],["relais","Relais"]],M=[["signe","Vient de signer"],["recu","Brief envoyé"],["ouvert","Lancé"]],c="mairie",m="signe",b;
function peindre(){b.innerHTML=[[C,c,"c"],[M,m,"m"]].map(function(g){return"<div>"+g[0].map(function(x){return'<button type="button" data-e'+g[2]+'="'+x[0]+'" aria-pressed="'+(x[0]===g[1])+'">'+x[1]+"</button>"}).join("")+"</div>"}).join("")}
addEventListener("fill-lancement",function(e){m=e.detail;peindre()});
function va(){window.fillLancement(c,m);scrollTo(0,0);peindre()}
function pret(){if(!window.fillLancement||!document.getElementById("m"))return setTimeout(pret,60);b=document.createElement("nav");b.id="essai";b.setAttribute("aria-label","Essai");document.body.prepend(b);b.onclick=function(e){var x=e.target.closest("button");if(!x)return;e.stopPropagation();if(x.dataset.ec)c=x.dataset.ec;else m=x.dataset.em;va()};va()}pret();
})();
