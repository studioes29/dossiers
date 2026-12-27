/* Essai : la commune fictive de Lanvizec, en juillet 2027, à quatre moments du relais. */
fetch("../exemple-fill-relais/data.json").then(function(r){return r.json()}).then(function(d){
  var I=d.mois.items.map(function(x){return{jour:x.jour,titre:x.titre.replace(/^L’affiche de la/,"La"),texte:x.texte,img:"../exemple-fill-relais/"+x.img}});
  var ACC=[["Site internet","Marie, à l’accueil"],["Facebook","Le compte de la commune"],["Instagram","Le compte de la commune"],["Lettre d’information","Brevo"],["Panneau lumineux","Les services techniques"]];
  var base={exemple:true,nom:"Lanvizec",debut:"2027-07-01",fin:"2027-07-31",visio:{le:"2027-07-01T08:00:00Z"},public:true,contact:"Marie Le Bris"};
  var suite=[{jour:"2027-07-20",titre:"Le concert du 20"},{jour:"2027-07-26",titre:"La lettre d’août"}];
  var acc=function(n,j){return ACC.map(function(a,i){return{nom:a[0],qui:a[1],ok:i<n?(i===4?"2027-07-02":j):null}})};
  var rel=function(L,t){return L.map(function(x){return Object.assign({},x,x.titre===t?{etat:"relire",avant:"demain midi"}:{})})};
  var M={
    avant:Object.assign({},base,{moment:"avant",auj:"2027-06-28",debut:null,fin:null,visio:null,tot:"2027-07-01",jours:["2027-07-01","2027-07-02","2027-07-05","2027-07-06","2027-07-07"],dsigne:"2027-07-01",pieces:[],acces:acc(0)}),
    recu:Object.assign({},base,{moment:"avant",auj:"2027-06-28",visio:null,tot:"2027-07-01",jours:["2027-07-01","2027-07-02","2027-07-05","2027-07-06","2027-07-07"],brief:{moi:1,hab:"Le vouvoiement partout.",n:3},pieces:I.slice(1,4).map(function(x){return{jour:x.jour,titre:x.titre,etat:"route"}}),acces:acc(1,"2027-06-28")}),
    cours:Object.assign({},base,{moment:"cours",auj:"2027-07-08",pieces:rel(I,"La fête du port").concat(suite),acces:acc(5,"2027-07-01"),point:{fait:["la baignade surveillée","les mardis du quai","la lettre de juillet"],route:["le programme de la fête","la veille de la fête"],vous:["l’affiche de la fête du port, à relire avant demain midi"]}}),
    fin:Object.assign({},base,{moment:"fin",auj:"2027-07-19",pieces:I.concat(suite),acces:acc(5,"2027-07-01"),point:{fait:["le programme de la fête","la veille de la fête","les photos du dimanche"],route:["le concert du 20","la lettre d’août"],vous:[]}}),
    termine:Object.assign({},base,{moment:"termine",auj:"2027-07-31",pieces:I,acces:acc(5,"2027-07-01"),passation:[{t:"Les accès",s:"Qui a la main, et où",l:ACC},{t:"Les fichiers",s:"Rangés par date",l:I.slice(0,5).map(function(x){return[x.titre,x.jour.slice(8)+" juillet"]})},{t:"Août et septembre",s:"Les dates à annoncer",l:[["Le forum des associations","Samedi 4 septembre"],["La rentrée des médiathèques","Mardi 7 septembre"]]},{t:"Vos habitudes",s:"Qui valide, qui répond",l:[["Qui valide","Marie, à l’accueil"],["Le site","Une actualité le mardi"]]}]})
  };
  var es=document.getElementById("es"),app=document.getElementById("app");
  /* rien ne part : l'essai répond à la place du serveur */
  var ici="avant",FI=[],api=function(c){var R=M[ici];if(c.action==="relais_brief"){ici="recu";R=Object.assign({},M.recu,{debut:c.jour,fin:"2027-07-31",fichiers:FI,brief:{moi:c.moi,qui:c.qui,tel:c.tel,hab:c.habitudes,n:c.dates.length},pieces:c.dates.map(function(x){return{jour:x.d||c.jour,titre:x.t,etat:"route"}})});boutons("recu")}
    else if(c.action==="joindre"){FI=FI.concat({id:"e"+Date.now(),nom:c.nom});R={fichiers:FI}}else if(c.action==="retirer"){FI=FI.filter(function(x){return x.id!==c.id});R={fichiers:FI}}return new Promise(function(ok){setTimeout(function(){ok(R)},350)})};
  function boutons(k){es.querySelectorAll("button").forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.k===k))})}
  function aller(k){ici=k;window.RELAIS.rendre(app,M[k],api);scrollTo(0,0);es.innerHTML=[["avant","Signé"],["recu","Prêt"],["cours","En cours"],["fin","Bientôt"],["termine","Fini"]].map(function(q){return'<button type="button" data-k="'+q[0]+'" aria-pressed="'+(q[0]===k)+'">'+q[1]+"</button>"}).join("");history.replaceState(null,"","#"+k)}
  es.onclick=function(e){var b=e.target.closest("[data-k]");if(b)aller(b.dataset.k)};
  aller(M[location.hash.slice(1)]?location.hash.slice(1):"cours");
});
