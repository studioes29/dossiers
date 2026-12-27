/* Lancer depuis un dossier de saison : choisir ses dates, dire à quel nom, ouvrir son devis (page projet/).
   saison3.js appelle lancer({L, D, affiche, E, o, n}) ; o : 0 les dates jusqu'en juin, 1 la saison complète. Le serveur
   (fonction « projet », action « dossier ») relit le dossier lui-même et refait le calcul : rien de ce qui part d'ici ne fixe un prix. */
(function(){"use strict";
var API="https://nfnbseonwgmtouxsaajd.supabase.co/functions/v1/projet",I={x:'<path d="M6 6l12 12M18 6L6 18"/>',ok:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',m:'<path d="M6 12h12"/>',p:'<path d="M6 12h12M12 6v12"/>',a:'<path d="M5 12h14M13 6l6 6-6 6"/>'},sv=function(k){return'<svg viewBox="0 0 24 24" aria-hidden="true">'+I[k]+'</svg>'};
/* relecture (?moi) : le devis part chez nous, jamais chez le destinataire du dossier */
var MOI=/[?&]moi(&|=|$)/.test(location.search);
function h(t,a){var e=document.createElement(t);for(var k in a||{})if(a[k]!=null)k=="html"?e.innerHTML=a[k]:k=="on"?e.onclick=a[k]:e.setAttribute(k,a[k]);[].slice.call(arguments,2).forEach(function(c){if(c!=null)e.append(c)});return e}
var S=null;
window.lancer=function(C){
  var d=document.getElementById("la")||document.body.appendChild(h("dialog",{id:"la","aria-label":"Votre devis"})),L=C.L,D=C.D,K=L.client,pas=1;
  if(!S)S={on:{},garde:1,plus:0,photo:0,cah:0,nb:10,f:K?{structure:K.nom||L.salle||L.lieu,type:K.type||"",contact:K.contact||"",fonction:K.fonction||"",email:MOI?"contact@studioes.fr":K.email||""}:{structure:L.salle||L.lieu,type:""}},D.slice(0,30).forEach(function(q){S.on[q.id]=1});
  S.o=C.o;if(C.garde)S.garde=1;if(C.o)S.nb=C.n;else S.plus=Math.max(0,C.n-Math.max(10,choisies()));
  function choisies(){return D.filter(function(q){return S.on[q.id]}).length}
  function dates(){return S.o?S.nb:choisies()+S.plus}
  function prix(){var n=dates();return 1490+Math.max(0,n-10)*75+(S.o?1490+S.cah*180:0)+S.photo*350}
  function resume(){var n=dates();return S.o?28+S.cah*4+" pages, "+n+" dates":(n<10?n+" date"+(n>1?"s":"")+" sur les dix":n+" dates, gabarits compris")}
  function cpt(val,min,max,chg,fmt,nom){var o=h("output",{},""),a=h("button",{type:"button","aria-label":"Moins : "+nom,html:sv("m")}),b=h("button",{type:"button","aria-label":"Plus : "+nom,html:sv("p")});
    function m(){var v=val();o.textContent=fmt?fmt(v):v;a.disabled=v<=min;b.disabled=v>=max}a.onclick=function(){chg(-1);m();barre()};b.onclick=function(){chg(1);m();barre()};m();return h("div",{class:"q"},a,o,b)}
  function rang(t,s,c){return h("div",{class:"rg"},h("p",{},h("b",{},t),h("small",{},s)),c)}
  var corps=h("div",{class:"dl"}),ba=h("div",{class:"ba"});d.textContent="";d.append(corps,ba);
  function feuille(a,b){var t=h("h2",{tabindex:-1},a,h("i",{},b)),f=h("section",{class:"fe pa"},t,h("button",{class:"x",type:"button","aria-label":"Fermer",on:function(){d.close()},html:sv("x")}));corps.replaceChildren(f);corps.scrollTop=0;setTimeout(function(){t.focus({preventScroll:true})},30);return f}
  var tot,det;
  function barre(){if(!tot)return;tot.textContent=C.E(prix());det.textContent=resume()}
  function pied(lib,go,retour){ba.className=retour?"ba dx":"ba";tot=h("b");det=h("small");ba.replaceChildren(h("p",{"aria-live":"polite"},tot,det),h("div",{},retour?h("button",{class:"re",type:"button","aria-label":"Revenir",on:retour,html:sv("a")}):null,h("button",{class:"go",type:"button",on:go,html:"<span>"+lib+"</span>"+sv("a")})));barre()}
  var photo=function(){return rang("Une soirée photographiée","350 € la soirée",cpt(function(){return S.photo},0,9,function(x){S.photo+=x},null,"soirées photographiées"))};
  function un(){pas=1;
    if(S.o){var f=feuille("Votre saison","2027-2028, de la brochure aux dates");
      f.append(h("div",{class:"sc"},h("div",{class:"rgs"},rang("Pages de la brochure","28 pages comprises, puis 180 € par cahier de 4",cpt(function(){return S.cah},0,12,function(x){S.cah+=x},function(v){return 28+v*4},"pages")),rang("Dates déclinées","Dix comprises, puis 75 € l’une",cpt(function(){return S.nb},10,40,function(x){S.nb+=x},null,"dates")),photo()),h("img",{src:C.image("brochure"),alt:""})))}
    else{var g=h("div",{class:"gr"}),n=feuille("Vos dates","vos visuels, votre calendrier");
      function ga(v,t,s){var i=h("input",{type:"radio",name:"garde"});i.checked=S.garde==v;i.onchange=function(){S.garde=v};return h("label",{},i,h("span",{},h("b",{},t),h("small",{},s)))}
      n.append(h("fieldset",{class:"ty gv"},h("legend",{},"Les visuels de ce dossier"),ga(1,"Je les garde","Avec vos retouches s’il y en a"),ga(0,"Je veux autre chose","On refait d’abord une date avec vous")));
      D.forEach(function(q,i){var v=h("span",{class:"v"}),b=h("button",{class:"af",type:"button","aria-pressed":!!S.on[q.id]},v,h("b",{},q.nom),h("small",{},q.j+" "+q.n+" "+q.m));v.append(h("span",{class:"ck",html:sv("ok")}));C.affiche(i).then(function(u){v.prepend(h("img",{src:u,alt:""}))});
        b.onclick=function(){S.on[q.id]=S.on[q.id]?0:1;b.setAttribute("aria-pressed",!!S.on[q.id]);barre()};g.append(b)});
      g.append(h("div",{class:"pl"},h("b",{},"D’autres dates"),h("small",{},"Dix comprises, puis 75 € l’une"),cpt(function(){return S.plus},0,30,function(x){S.plus+=x},null,"autres dates")));
      n.append(h("p",{class:"tr"},"Vos dates : touchez pour retirer"),g,h("div",{class:"rgs"},photo()))}
    pied("Mon devis",deux)}
  function deux(){pas=2;var f=feuille(K&&K.contact?"C’est bien vous ?":"À quel nom ?","votre devis s’ouvre aussitôt"),F=h("form",{novalidate:""}),er=h("p",{class:"er w",role:"alert"});
    function ch(k,t,auto,ty,w){var i=h("input",{type:ty||"text",name:k,autocomplete:auto,value:S.f[k]||""});i.oninput=function(){S.f[k]=i.value};return h("label",{class:"c"+(w?" w":"")},h("b",{},t),i)}
    function op(v,t,s){var i=h("input",{type:"radio",name:"type",value:v});i.checked=S.f.type==v;i.onchange=function(){S.f.type=v};return h("label",{},i,h("span",{},h("b",{},t),h("small",{},s)))}
    var tous=[ch("structure","Établissement","organization","text",1),h("fieldset",{class:"ty w"},h("legend",{},"Qui règle ?"),op("public","Une collectivité","Facture après livraison, sur Chorus Pro"),op("prive","Une association, une entreprise","Acompte de 30 % à la commande"))],qui=tous;
    // dossier préparé pour cette salle : on sait déjà qui règle, il reste à confirmer
    if(K&&K.nom&&K.type&&!S.autre){var fa=h("div",{class:"fa w"},h("p",{},h("b",{},K.nom),h("small",{},K.type=="public"?"Reçoit la facture après la livraison, sur Chorus Pro. Rien à régler avant.":"Acompte de 30 % à la commande, le reste à la livraison.")),h("button",{type:"button"},"Modifier"));fa.lastChild.onclick=function(){S.autre=1;fa.replaceWith(tous[0],tous[1]);tous[0].lastChild.focus()};qui=[fa]}
    F.append(ch("contact","Votre nom","name"),ch("fonction","Votre fonction","organization-title"),ch("email","Votre adresse mail","email","email",1));if(K)F.append(qui[0],qui[1]||"");else F.prepend(qui[0],qui[1]);F.append(er);
    f.append(F);F.onsubmit=function(e){e.preventDefault();envoyer()};
    function envoyer(){var v=S.f,m=!v.structure||v.structure.trim().length<2?["structure","Indiquez le nom de votre établissement."]:!v.type?["type","Dites-nous qui règle : le devis en dépend."]:!v.contact||v.contact.trim().length<3?["contact","Indiquez votre prénom et votre nom."]:!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test((v.email||"").trim())?["email","Vérifiez votre adresse mail : le devis y part aussi."]:null;
      if(m){er.textContent=m[1];var c=F.elements[m[0]];(c.length?c[0]:c).focus();return}
      er.textContent="";var b=ba.querySelector(".go");b.disabled=true;b.firstChild.textContent="Un instant";
      var corpsD={action:"dossier",dossier:location.pathname.split("/").filter(Boolean)[0]||"",cle:(/[#&]k=([\w-]{16,})/.exec(location.hash)||[])[1]||"",saison:S.o,dates:D.filter(function(q){return S.on[q.id]}).map(function(q){return q.id}),plus:S.plus,nb:S.nb,cahiers:S.cah,photo:S.photo,garde:S.o?0:S.garde,structure:v.structure,type_client:v.type,contact:v.contact,fonction:v.fonction,email:v.email};
      (window.__lancer?window.__lancer(corpsD):fetch(API,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(corpsD)}).then(function(r){return r.json()})).then(function(r){if(r&&r.lien)return void(location.href=r.lien);throw r},function(){throw{}}).catch(function(r){er.textContent=(r&&r.erreur)||"Le devis n’a pas pu s’ouvrir. Réessayez, ou écrivez à contact@studioes.fr.";b.disabled=false;b.firstChild.textContent="Ouvrir mon devis"})}
    pied("Ouvrir mon devis",envoyer,un)}
  un();d.showModal();document.documentElement.style.overflow="hidden";d.onclose=function(){document.documentElement.style.overflow=""};
};})();
