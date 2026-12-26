/* Dossier de saison Studio ES : la page commune est dans _modele-saison3/index.html, ce qui est propre au lieu dans data.json,
   les supports de chaque date dans d0.json, d1.json… (chiffrés : la clé suit #k= dans le lien). Voir README-saison.md. */
(function(){var ici=document.currentScript&&document.currentScript.src;if(!ici)return;window.__as=new URL('saison3/',ici).href;var m=document.createElement('script');m.src=new URL('mesure.js?v=2',ici).href;document.head.appendChild(m)})();
(function(){if(location.hostname!=='dossiers.studioes.fr'||window.__gc||/[?&]moi(&|$)/.test(location.search))return;window.__gc=1;var g=document.createElement('script');g.async=true;g.src='https://gc.zgo.at/count.js';g.dataset.goatcounter='https://studioes.goatcounter.com/count';document.head.appendChild(g)})();
(async()=>{const CLE=(/[#&]k=([A-Za-z0-9_-]{16,})/.exec(location.hash)||[])[1]||'',b64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)),I_={};
const ouvrir=async u=>{const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw Error('absent');const j=await r.json();if(!j.enc)return j;if(!CLE||!window.crypto||!crypto.subtle)throw Error('cle');try{const k=await crypto.subtle.importKey('raw',b64(CLE),'AES-GCM',false,['decrypt']);return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(j.iv)},k,b64(j.ct))))}catch(e){throw Error('cle')}};
const prend=o=>{for(const k in o||{})I_[k]=o[k]},U=s=>I_[s]||s;
let L;try{L=await ouvrir('data.json')}catch(e){document.getElementById('att').innerHTML=e.message==='cle'?'Lien incomplet.<br>Utilisez le lien reçu par e-mail.':'Dossier introuvable.<br>Écrivez à contact@studioes.fr.';document.querySelector('main').remove();document.querySelector('footer').remove();return}
prend(L.images);const DATES=L.dates,OUV=L.ouverture,DEPART=L.depart||0;document.title=L.titre||'Votre saison après la brochure · Studio ES';
document.querySelectorAll('[data-l]').forEach(e=>e.textContent=L[e.dataset.l]||'');document.getElementById('att').remove();document.documentElement.classList.remove('pret-non');
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],calme=matchMedia('(prefers-reduced-motion:reduce)').matches,D=DATES,E=n=>n.toLocaleString('fr-FR').replace(/\s/g,'\u00a0')+'\u00a0€';
const F=[['affiche','Affiche',900,1273],['post','Publication',640,800],['story','Story',480,853],['banniere','Bannière',1200,400],['ecran','Visuel d’écran',1000,563]];
// petits mots liés au mot suivant, ponctuation haute jamais seule
{const RE=/(^|[\s(«])((?:de|des|du|d’un|d’une|et|ou|à|au|aux|en|la|le|les|un|une|sur|par|pour|avec|sans|dès|puis|vos|votre|nos|notre|sa|son|ses|ce|ces|qui|il|est|ne|se)) (?=\S)/gi,w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(n.parentNode.closest('script'))continue;let t=n.nodeValue,u;do{u=t;t=t.replace(RE,'$1$2\u00a0')}while(t!==u);t=t.replace(/ ([:;?!])/g,'\u00a0$1');if(t!==n.nodeValue)n.nodeValue=t}}
// une pièce posée : bouton qui l'ouvre en grand, ou simple image dans une carte
const piece=(src,alt,w,h,cl,st,fixe)=>{const b=document.createElement(fixe?'span':'button');b.className='pi '+(cl||'');if(st)b.style.cssText=st;if(!fixe){b.type='button';b.setAttribute('aria-label','Voir en grand : '+alt);b.onclick=()=>{const g=$('#gr');g.querySelector('img').src=U(src);g.querySelector('img').alt=alt;g.showModal()}}const i=new Image(w,h);i.src=U(src);i.alt=fixe?alt:'';i.decoding='async';b.append(i);return b};
$('#gr').onclick=e=>{if(e.target.tagName!='IMG')$('#gr').close()};
// encoches : même découpe que les cartes de studioes.fr
const chemin=(W,H,r,g,d)=>{const A=(x,y,s,q=r)=>`A${q} ${q} 0 0 ${s} ${x.toFixed(2)} ${y.toFixed(2)}`,ok=n=>n&&n.w>2*r&&n.h>2*r;let p=`M0 ${r}`+A(r,0,1);if(ok(d))p+=`H${W-d.w-r}`+A(W-d.w,r,1)+`V${d.h-r}`+A(W-d.w+r,d.h,0)+`H${W-r}`+A(W,d.h+r,1);else p+=`H${W-r}`+A(W,r,1);
 if(ok(g)){const q=Math.max(1,Math.min(r,(W-g.w)/2));p+=`V${H-q}`+A(W-q,H,1,q)+`H${g.w+q}`+A(g.w,H-q,1,q)+`V${H-g.h+r}`+A(g.w-r,H-g.h,0)+`H${r}`+A(0,H-g.h-r,1)}else p+=`V${H-r}`+A(W-r,H,1)+`H${r}`+A(0,H-r,1);return`path('${p}Z')`};
const coupe=()=>$$('.enc,.rc').forEach(c=>{const f=c.querySelector(':scope>.im'),q=s=>{const e=c.querySelector(':scope>'+s);return e&&getComputedStyle(e).position=='absolute'?{w:e.offsetWidth-f.offsetLeft,h:e.offsetHeight-f.offsetTop}:null};f.style.clipPath=chemin(f.offsetWidth,f.offsetHeight,parseFloat(getComputedStyle(c).getPropertyValue('--r'))||16,q('.lab'),q('.lab-d'));f.style.borderRadius='0'});
// l'ouverture : quatre affiches de la saison sur la table
OUV.forEach((id,k)=>{const d=D.find(x=>x.id==id);$('#ta').append(piece(`${id}-affiche`,`Affiche ${d.nom}`,900,1273,'o'+(k+1)))});
const teinte=(c,k=.72)=>{const n=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),b=[222,212,194];return'rgb('+n.map((v,i)=>Math.round(v*(1-k)+b[i]*k)).join()+')'};
// vos dates
const li=$('#li'),tb=$('#tb'),sur=c=>{const [r,g,b]=[1,3,5].map(i=>{const v=parseInt(c.slice(i,i+2),16)/255;return v<=.04?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b>.18?'#141414':'#F7F4EC'};li.style.setProperty('--n',D.length<7?D.length:D.length<9?4:5);let cur=-1,auto=null;
D.forEach((d,i)=>{const b=document.createElement('button');b.type='button';b.style.setProperty('--c',d.c);b.style.setProperty('--t',sur(d.c));b.innerHTML=`<span>${d.j} ${d.n} ${d.m}</span><b>${d.nom}</b><small>${d.g}</small>`;b.onclick=()=>{arret();voir(i)};b.onpointerenter=()=>charge(i);li.append(b)});
const lots={},charge=async i=>{await(lots[i]=lots[i]||ouvrir(`d${i}.json`).then(o=>prend(o.images)));return Promise.all(F.map(f=>{const m=new Image;m.src=U(`${D[i].id}-${f[0]}`);return m.decode().catch(()=>{})}))};
async function voir(i,sec){if(i==cur)return;cur=i;const d=D[i];[...li.children].forEach((b,k)=>b.setAttribute('aria-pressed',k==i));
 const b=li.children[i];if(li.scrollWidth>li.clientWidth+4)li.scrollTo({left:b.offsetLeft-18,behavior:calme||sec?'auto':'smooth'});
 await charge(i);if(cur!=i)return;const old=[...tb.children];tb.style.setProperty('--tc',teinte(d.c));$('#nom').textContent=d.nom;$('#inf').textContent=`${d.g}, ${d.j} ${d.n} ${d.m}, ${d.h}`;requestAnimationFrame(coupe);
 F.forEach((f,k)=>{const p=piece(`${d.id}-${f[0]}`,`${f[1]} ${d.nom}`,f[2],f[3],'p'+(k+1));tb.append(p);if(!calme&&!sec)p.animate([{transform:`translate(${[-6,10,16,8,4][k]}%,-22%) rotate(${[-5,4,6,3,-4][k]}deg) scale(1.07)`,opacity:0,offset:0},{opacity:1,offset:.35},{transform:`rotate(${getComputedStyle(p).getPropertyValue('--a')})`,opacity:1}],{duration:820,delay:k*85,easing:'cubic-bezier(.2,.9,.25,1)',fill:'backwards'})});
 old.forEach(o=>{o.tabIndex=-1;setTimeout(()=>o.remove(),calme||sec?0:760)});charge((i+1)%D.length)}
const arret=()=>{clearInterval(auto);auto=0};
li.addEventListener('pointerdown',arret,{passive:true});tb.addEventListener('pointerdown',arret);li.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))arret()});
new IntersectionObserver(es=>{if(auto===0||calme)return;clearInterval(auto);auto=null;if(es[0].isIntersecting)auto=setInterval(()=>voir((cur+1)%D.length),3800)},{threshold:.45}).observe(tb);
voir(DEPART,1);
// du gabarit au bon à tirer
{const g=$('#ga');g.append(piece('gabarit','le gabarit d’affiche',900,1273,'g1'),piece('avant','l’affiche relue, avec sa correction',900,1273,'g2'),piece('valide','l’affiche corrigée et validée',900,1273,'g3'));
 {const c=L.correction;if(c)g.children[1].insertAdjacentHTML('beforeend',`<svg class="sty"${c.c?` style="--enc:${c.c}"`:""} viewBox="0 0 900 1273" aria-hidden="true"><path d="M262 1210c-5-19 14-29 40-28 25 1 40 11 39 26-2 17-24 25-48 22-19-2-32-9-31-22 0-9 9-17 24-20" transform="translate(${c.x} ${c.y}) scale(${c.l||1} 1) translate(-300 -1207)"/><path d="M${c.x+42*(c.l||1)+4} ${c.y-3}c20-6 ${(c.tx-c.x)*.18} -9 ${Math.max(20,c.tx-c.x-42*(c.l||1)-16)} -9"/><text x="${c.tx}" y="${c.ty}" transform="rotate(-5 ${c.tx} ${c.ty})">${c.t}</text></svg>`)}
 g.children[2].insertAdjacentHTML('beforeend',`<span class="vu"${L.tampon?` style="left:${L.tampon[0]}%;top:${L.tampon[1]}%"`:''}>Bon à tirer<small>${L.bat||'validé'}</small></span>`)}
// le prix
const nb=$('#nb');let o=0;const maj=()=>{const n=+nb.value,s=(n-10)*75,P=[1490+s,2980+s];nb.style.setProperty('--v',(n-10)/20*100+'%');$('#nbo').textContent=n;$('#p0').textContent=E(P[0]);$('#p1').textContent='dès\u00a0'+E(P[1]);
 const Li=[[['Les gabarits de la saison','cinq formats'],['Dix dates déclinées','cinq formats chacune']],[['La brochure','jusqu’à 28 pages'],['Les gabarits de la saison','cinq formats'],['Dix dates déclinées','cinq formats chacune']]][o];if(n>10)Li.push([`${n-10} date${n>11?'s':''} de plus, à 75\u00a0€`,E(s)]);if(o)Li.push(['Photographie, en option','350\u00a0€ la soirée']);
 $('#fi').innerHTML=Li.map(x=>`<li><span>${x[0]}</span><span>${x[1]}</span></li>`).join('');$('#ml').href='mailto:contact@studioes.fr?subject='+encodeURIComponent(`${L.court} : ${o?'saison 2027-2028':'nos dates de janvier à juin'}, ${n} dates`);requestAnimationFrame(coupe)};
nb.oninput=maj;$$('.fc .ca').forEach(c=>c.onclick=()=>{o=+c.dataset.o;$$('.fc .ca').forEach(x=>x.setAttribute('aria-pressed',x==c));maj()});
[[L.pile[0],'left:44%;top:19%;width:56%;--a:7deg'],[L.pile[1],'left:3%;top:13%;width:54%;--a:-6deg'],[L.pile[2],'left:20%;top:17%;width:58%;--a:1.5deg']].forEach(([id,s])=>$('#c0').append(piece(`${id}-affiche`,'',900,1273,'',s,1)));
$('#c1').append(piece('brochure','',900,1277,'bk','left:17%;top:17%;width:68%;--a:-4deg',1));maj();
// réalisations
$('#rl').innerHTML=[['la-soute','La Soute','Saison culturelle 2026/2027'],['ellipse-saison-septembre-decembre-2026','L’Ellipse','Saison culturelle 2026/2027'],['festin-d-mouettes-2026','Fest’in d’mouettes','Édition 2026'],['mjc-la-marelle','La Marelle','Saison culturelle 2025/2026'],['atrium','Atrium','Saison culturelle 2025/2026']].map(([s,t,p])=>`<li><a class="rc" href="https://studioes.fr/projets/${s}/"><span class="im"><img src="${__as}r-${s}.webp" alt="" loading="lazy"></span><span class="lab"><b>${t}</b><span>${p}</span></span></a></li>`).join('');
// l'introduction s'encre au défilement
const br=$('#br');br.innerHTML=br.textContent.split(' ').map(m=>`<span class="mo">${m}</span>`).join(' ');const mo=[...br.children],enc=()=>{const r=br.getBoundingClientRect(),k=calme?1:(innerHeight*.9-r.top)/(innerHeight*.45);mo.forEach((m,i)=>m.classList.toggle('v',i/mo.length<k))};addEventListener('scroll',enc,{passive:true});enc();
coupe();addEventListener('resize',coupe);document.fonts.ready.then(coupe);addEventListener('load',coupe)})();
