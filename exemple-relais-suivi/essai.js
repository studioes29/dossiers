/* Essai : la commune fictive de Lanvizec, en juillet 2027, à quatre moments du relais. */
fetch("../exemple-fill-relais/data.json").then(function(r){return r.json()}).then(function(d){
  var I=d.mois.items.map(function(x){return{jour:x.jour,titre:x.titre.replace(/^L’affiche de la/,"La"),texte:x.texte,img:"../exemple-fill-relais/"+x.img}});
  var ACC=[["Site internet","Marie, à l’accueil"],["Facebook","Le compte de la commune"],["Instagram","Le compte de la commune"],["Lettre d’information","Brevo"],["Panneau lumineux","Les services techniques"]];
  var base={exemple:true,nom:"Lanvizec",debut:"2027-07-01",fin:"2027-07-31",visio:{le:"2027-07-01T08:00:00Z"},public:true,contact:"Marie Le Bris"};
  var suite=[{jour:"2027-07-20",titre:"Le concert du 20"},{jour:"2027-07-26",titre:"La lettre d’août"}];
  var acc=function(n,j){return ACC.map(function(a,i){return{nom:a[0],qui:a[1],ok:i<n?(i===4?"2027-07-02":j):null}})};
  var rel=function(L,t){return L.map(function(x){return Object.assign({},x,x.titre===t?{etat:"relire",avant:"demain midi"}:{})})};
  var M={
    avant:Object.assign({},base,{moment:"avant",auj:"2027-06-30",pieces:I,acces:acc(0)}),
    cours:Object.assign({},base,{moment:"cours",auj:"2027-07-08",pieces:rel(I,"La fête du port").concat(suite),acces:acc(5,"2027-07-01"),point:{fait:["la baignade surveillée","les mardis du quai","la lettre de juillet"],route:["le programme de la fête","la veille de la fête"],vous:["l’affiche de la fête du port, à relire avant demain midi"]}}),
    fin:Object.assign({},base,{moment:"fin",auj:"2027-07-19",pieces:I.concat(suite),acces:acc(5,"2027-07-01"),point:{fait:["le programme de la fête","la veille de la fête","les photos du dimanche"],route:["le concert du 20","la lettre d’août"],vous:[]}}),
    termine:Object.assign({},base,{moment:"termine",auj:"2027-07-31",pieces:I,acces:acc(5,"2027-07-01"),passation:[{t:"Les accès",s:"Qui a la main, et où",l:ACC},{t:"Les fichiers",s:"Rangés par date",l:I.slice(0,5).map(function(x){return[x.titre,x.jour.slice(8)+" juillet"]})},{t:"Août et septembre",s:"Les dates à annoncer",l:[["Le forum des associations","Samedi 4 septembre"],["La rentrée des médiathèques","Mardi 7 septembre"]]},{t:"Vos habitudes",s:"Qui valide, qui répond",l:[["Qui valide","Marie, à l’accueil"],["Le site","Une actualité le mardi"]]}]})
  };
  var es=document.getElementById("es"),app=document.getElementById("app");
  function aller(k){window.RELAIS.rendre(app,M[k]);scrollTo(0,0);es.innerHTML=[["avant","Avant"],["cours","En cours"],["fin","Bientôt"],["termine","Fini"]].map(function(q){return'<button type="button" data-k="'+q[0]+'" aria-pressed="'+(q[0]===k)+'">'+q[1]+"</button>"}).join("");history.replaceState(null,"","#"+k)}
  es.onclick=function(e){var b=e.target.closest("[data-k]");if(b)aller(b.dataset.k)};
  aller(M[location.hash.slice(1)]?location.hash.slice(1):"cours");
});
