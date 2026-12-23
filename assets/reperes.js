/* Corriger sur l'image, en grand : on touche un endroit, on écrit ce qui doit changer, tout reste visible et modifiable.
   Un seul fichier pour Hors-champ, l'Espace Fill, la relecture par lien et la page projet. Source : fill/espace/relecture/reperes.js
   (copie dans dossiers/assets). Styles : reperes.css, à côté.
   var g = Reperes({images:[{nom, src, mini}], points:[], mots:{}, change, fin, lecture, racine});   racine : élément, ou fonction qui le rend
   src et mini : une adresse, ou une fonction qui rend une promesse d'adresse. Point : {i, x, y, t, apercu} (x et y en pourcentage).
   g.ouvrir(i, point, corriger) ; g.liste(filtre) -> élément tenu à jour ; g.points() ; g.texte() ; g.peindre() */
(function(W){
  "use strict";
  var VOUS = {corriger:"Corriger sur l’image", aide:"Touchez l’endroit à changer.", encore:"Touchez un autre endroit pour en ajouter.", ecrire:"Ce qui doit changer ici", garder:"Valider la correction", retirer:"Retirer", annuler:"Annuler", finir:"Terminer", retiree:"Correction retirée", revenir:"Annuler", un:"correction", des:"corrections", ferme:"Fermer", deplacer:"Pour déplacer un repère, faites-le glisser."};
  function el(t, c, a){ var x = document.createElement(t); if(c) x.className = c; for(var k in a || {}) x.setAttribute(k, a[k]); for(var i = 3; i < arguments.length; i++) if(arguments[i] != null) x.append(arguments[i]); return x; }
  function trait(d){ var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", d); s.appendChild(p); return s; }
  var CROIX = "M6 6l12 12M18 6L6 18", SUITE = "M9 5l7 7-7 7", AVANT = "M15 5l-7 7 7 7";
  function ou(x, y){ var v = y < 34 ? "en haut" : y > 66 ? "en bas" : "au milieu", h = x < 34 ? "à gauche" : x > 66 ? "à droite" : ""; return v + (h ? " " + h : ""); }
  function adresse(s){ return typeof s === "function" ? Promise.resolve().then(s) : s ? Promise.resolve(s) : Promise.reject(); }
  function borne(v){ return Math.max(0, Math.min(100, Math.round(v * 10) / 10)); }
  W.Reperes = function(o){
    var I = o.images || [], P = o.points || [], M = Object.assign({}, VOUS, o.mots), lect = !!o.lecture, D = null, V = [], cur = -1, sel = null, neuf = false, corr = false, S, E, B, T1, T2, prec, suiv, listes = [], ote = null;
    function nomDe(k){ return I[k] ? I[k].nom || (I.length > 1 ? "Image " + (k + 1) : "") : ""; }
    function ranger(){ P.forEach(function(q, n){ if(q.o == null) q.o = n; if(q.i == null || !I[q.i]) q.i = I.map(function(a){ return a.nom; }).indexOf(q.apercu); }); P.sort(function(a, b){ return a.i - b.i || a.o - b.o; }); }
    function dire(){ if(o.change) o.change(P); }
    function pluriel(n){ return n + "\u00a0" + (n > 1 ? M.des : M.un); }
    function peindre(){ ranger(); listes = listes.filter(function(l){ if(l._vu && !l.isConnected) return false; if(l.isConnected) l._vu = true; remplir(l); return true; }); if(D){ pins(); pied(); } }

    /* la liste : un morceau de l'image, ce qui est écrit, et le geste pour revenir dessus */
    function remplir(l){ ranger(); l.textContent = ""; P.forEach(function(q, n){ if(!q.t || q === sel || l._f && !l._f(q)) return;
      var c = el("span", "rx-v", {"aria-hidden":"true"}), m = el("b", "", null, String(n + 1)), a = I[q.i]; c.appendChild(m); m.style.left = q.x + "%"; m.style.top = q.y + "%";
      if(a){ var f = function(s){ return adresse(s).then(function(u){ c.style.backgroundImage = 'url("' + u + '")'; c.style.backgroundPosition = q.x + "% " + q.y + "%"; }); }; f(a.mini || a.src).catch(function(){ if(a.mini) f(a.src).catch(function(){}); }); }
      var b = el("button", "rx-o", {type:"button", "aria-label":(lect ? "Voir" : "Modifier") + " la remarque " + (n + 1) + " : " + q.t}, c, el("span", "rx-tx", null, nomDe(q.i) ? el("small", "", null, nomDe(q.i)) : null, el("span", "", null, q.t || "…"))), li = el("li", q === sel ? "vif" : "", null, b);
      b.addEventListener("click", function(){ g.ouvrir(Math.max(0, q.i), a ? q : null, true); });
      if(!lect){ var x = el("button", "rx-x", {type:"button", "aria-label":M.retirer + " la remarque " + (n + 1)}, trait(CROIX)); x.addEventListener("click", function(){ oter(q); }); li.appendChild(x); } l.appendChild(li); });
      if(ote && !lect && (!l._f || l._f(ote))){ var an = el("button", "", {type:"button"}, M.revenir); an.addEventListener("click", function(){ var q = ote; ote = null; P.push(q); dire(); peindre(); }); l.appendChild(el("li", "rx-u", null, el("span", "", null, M.retiree), an)); } l.hidden = !l.childNodes.length; }
    /* une remarque retirée par erreur revient d'une touche, pendant quelques secondes */
    function oter(q){ var n = P.indexOf(q); if(n >= 0) P.splice(n, 1); q.t = (q.t || "").trim(); if(q.t){ ote = q; setTimeout(function(){ if(ote === q){ ote = null; if(!sel) peindre(); else peindreListe(); } }, 8000); } if(sel === q) fermerE(true); dire(); peindre(); }

    /* les repères posés sur les images */
    function pins(){ V.forEach(function(v, k){ [].slice.call(v.c.querySelectorAll(".rx-r")).forEach(function(e){ e.remove(); }); P.forEach(function(q, n){ if(q.i !== k) return;
      var b = el("button", "rx-r" + (q === sel ? " vif" : ""), {type:"button", "aria-label":"Remarque " + (n + 1) + (q.t ? " : " + q.t : "")}, el("b", "", null, String(n + 1))), d = null, tire = false; b._q = q; place(b, q); v.c.appendChild(b);
      if(!lect){
        b.addEventListener("pointerdown", function(e){ if(e.button) return; e.stopPropagation(); d = {x:e.clientX, y:e.clientY}; tire = false; try{ b.setPointerCapture(e.pointerId); }catch(_){} });
        b.addEventListener("pointermove", function(e){ if(!d) return; if(!tire && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return; tire = true; b.classList.add("tire"); var r = v.im.getBoundingClientRect(); q.x = borne((e.clientX - r.left) / r.width * 100); q.y = borne((e.clientY - r.top) / r.height * 100); place(b, q); });
        var lache = function(){ if(!d) return; d = null; b.classList.remove("tire"); if(tire){ b._tire = Date.now(); dire(); setTimeout(function(){ if(sel) titreE(); peindreListe(); }, 0); } }; b.addEventListener("pointerup", lache); b.addEventListener("pointercancel", lache);
        b.addEventListener("keydown", function(e){ var m = {ArrowLeft:[-2, 0], ArrowRight:[2, 0], ArrowUp:[0, -2], ArrowDown:[0, 2]}[e.key]; if(!m) return; e.preventDefault(); e.stopPropagation(); q.x = borne(q.x + m[0]); q.y = borne(q.y + m[1]); place(b, q); dire(); peindreListe(); }); }
      b.addEventListener("click", function(e){ e.stopPropagation(); if(b._tire && Date.now() - b._tire < 500) return; if(lect){ if(!o.compare) montrerQ(q); return; } if(sel && sel !== q) fermerE(); editer(q); }); }); }); }
    function place(b, q){ b.style.left = q.x + "%"; b.style.top = q.y + "%"; }
    function pinDe(q){ return D && [].filter.call(D.querySelectorAll(".rx-r"), function(b){ return b._q === q; })[0]; }
    function peindreListe(){ listes.forEach(remplir); }

    /* écrire : le champ est en haut, au-dessus du clavier, et l'image vient se placer dessous */
    function titreE(){ E.firstChild.lastChild.textContent = [nomDe(sel.i), ou(sel.x, sel.y)].filter(Boolean).join(", "); }
    function editer(q, frais){ sel = q; neuf = !!frais; D.classList.add("ed"); var ta = el("textarea", "", {rows:"2", maxlength:"600", placeholder:M.ecrire, "aria-label":M.ecrire}), r = el("button", "rx-b cl", {type:"button"}, frais ? M.annuler : M.retirer), k = el("button", "rx-b", {type:"button"}, M.garder), haut = function(){ ta.style.height = "auto"; ta.style.height = Math.min(168, ta.scrollHeight + 2) + "px"; };
      E.textContent = ""; E.append(el("p", "", null, el("b", "", null, String(P.indexOf(q) + 1)), el("span")), ta, el("div", "rx-d", null, r, k)); ta.value = q.t || ""; titreE(); E.hidden = false;
      ta.addEventListener("input", function(){ q.t = ta.value; haut(); dire(); }); ta.addEventListener("keydown", function(e){ if(e.key === "Enter" && (e.metaKey || e.ctrlKey)) fermerE(); });
      r.addEventListener("click", function(){ oter(q); }); k.addEventListener("click", function(){ fermerE(); });
      pins(); pied(); haut(); ta.focus({preventScroll:true}); ta.setSelectionRange(ta.value.length, ta.value.length); requestAnimationFrame(function(){ viser(q); }); }
    function fermerE(deja){ if(!sel) return; var q = sel; sel = null; q.t = (q.t || "").trim(); if(!deja && !q.t){ var n = P.indexOf(q); if(n >= 0) P.splice(n, 1); } E.hidden = true; E.textContent = ""; D.classList.remove("ed"); if(V[cur]) V[cur].raz(); dire(); peindre(); }
    function viser(q){ var v = V[q.i]; if(!v || !sel) return; v.viser(q.x, q.y); }
    function montrerQ(q){ aller(q.i); var b = pinDe(q), n = P.indexOf(q); if(b && b.animate) b.animate([{transform:"scale(1)"}, {transform:"scale(1.5)"}, {transform:"scale(1)"}], {duration:520}); listes.forEach(function(l){ [].forEach.call(l.children, function(x, m){ x.classList.toggle("vif", m === n); if(m === n && D && D.contains(l)) x.scrollIntoView({block:"nearest"}); }); }); }
    function toucher(k, x, y){ if(lect) return; if(sel){ if((sel.t || "").trim()){ fermerE(); return; } sel.i = k; sel.x = borne(x); sel.y = borne(y); sel.apercu = I[k].nom; pins(); titreE(); E.querySelector("textarea").focus({preventScroll:true}); viser(sel); return; }
      if(P.length >= 40) return; var q = {i:k, x:borne(x), y:borne(y), t:"", apercu:I[k].nom, o:Date.now()}; P.push(q); ranger(); editer(q, true); }

    /* le bas : ce qu'il y a déjà, et la suite */
    function pied(){ B.textContent = "";
      if(o.compare){ B.append(el("p", "rx-q", null, o.compare), el("div", "rx-s2", {role:"group", "aria-label":"Avant ou après"})); ["Avant", "Après"].forEach(function(t, k){ var b = el("button", "rx-b", {type:"button", "aria-pressed":String(k === cur)}, t); b.addEventListener("click", function(){ aller(k); }); B.lastChild.appendChild(b); }); return; } var n = P.filter(function(q){ return q.t && q !== sel; }).length;
      if(lect || n || ote){ var l = el("ol", "rx-l"); l._vu = true; listes = listes.filter(function(z){ return !z._bas; }); l._bas = true; listes.push(l); remplir(l); if(n) B.append(el("h3", "", null, pluriel(n))); if(n || ote) B.append(l); }
      if(lect){ return; } if(!corr && !n){ var c = el("button", "rx-b", {type:"button"}, M.corriger); c.addEventListener("click", function(){ corr = true; D.classList.add("corr"); pied(); }); B.appendChild(c); return; }
      corr = true; D.classList.add("corr"); B.appendChild(el("p", "rx-a", null, n ? M.encore : M.aide)); if(n){ var f = el("button", "rx-b", {type:"button"}, M.finir); f.addEventListener("click", fermer); if(o.suite){ f.className = "rx-b cl"; f.textContent = o.suite.retour; var su = el("button", "rx-b", {type:"button"}, o.suite.texte); su.addEventListener("click", function(){ fermer(); o.suite.faire(); }); B.appendChild(el("div", "rx-d", null, f, su)); } else B.appendChild(f); } }

    /* une image : pincer pour agrandir, glisser pour se déplacer */
    function image(k){ var im = el("img", "att", {alt:nomDe(k) || "Image " + (k + 1), draggable:"false"}), c = el("div", "rx-c", null, im), b = el("div", "rx-i", {tabindex:"0", role:"group", "aria-label":nomDe(k)}, c), z = 1, x = 0, y = 0, T = {}, deb = null, bouge = 0, dern = 0, libre = false, plein = false, rate = 0;
      function caler(){ if(!im.naturalWidth || !b.clientWidth) return; var r = im.naturalWidth / im.naturalHeight, w = Math.min(b.clientWidth - 24, (b.clientHeight - 16) * r); c.style.width = w + "px"; c.style.height = w / r + "px"; mettre(); }
      function charger(){ if(plein) return; plein = true; var a = I[k]; if(a.mini && !im.src) adresse(a.mini).then(function(u){ if(!im.dataset.p){ im.src = u; } }).catch(function(){}); adresse(a.src).then(function(u){ im.dataset.p = "1"; im.src = u; }).catch(function(){ plein = false; if(rate++ < 2) setTimeout(charger, 1500 * rate); else c.classList.add("ko"); }); }
      /* loin de ce qu'on regarde, l'image redevient légère : une saison entière ne sature pas la mémoire d'un téléphone */
      function rendre(){ var a = I[k]; if(!im.dataset.p || !a.mini) return; plein = false; delete im.dataset.p; adresse(a.mini).then(function(u){ if(!im.dataset.p) im.src = u; }).catch(function(){}); }
      im.addEventListener("load", function(){ im.classList.remove("att"); caler(); }); 
      function mettre(){ if(!libre){ var mx = Math.max(0, (c.offsetWidth * z - b.clientWidth) / 2 + (z > 1 ? 30 : 0)), my = Math.max(0, (c.offsetHeight * z - b.clientHeight) / 2 + (z > 1 ? 30 : 0)); x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); } c.style.transform = z === 1 && !x && !y ? "" : "translate(" + x + "px," + y + "px) scale(" + z + ")"; c.style.setProperty("--k", 1 / z); b.classList.toggle("z", z > 1); S.classList.toggle("fige", z > 1 || !!sel); }
      function autour(zz, px, py){ var r = b.getBoundingClientRect(), cx = px - r.left - r.width / 2, cy = py - r.top - r.height / 2; x = cx - (cx - x) * zz / z; y = cy - (cy - y) * zz / z; z = zz; mettre(); }
      function L(){ return Object.keys(T).map(function(i){ return T[i]; }); }
      b.addEventListener("pointerdown", function(e){ if(e.button) return; T[e.pointerId] = {x:e.clientX, y:e.clientY}; var p = L(); if(p.length === 1){ bouge = 0; deb = {x:e.clientX, y:e.clientY, ox:x, oy:y}; } if(p.length === 2){ bouge = 99; deb = {e:Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1, z:z}; } if(z > 1 && p.length === 1 || p.length === 2) try{ b.setPointerCapture(e.pointerId); }catch(_){} });
      b.addEventListener("pointermove", function(e){ if(!T[e.pointerId]) return; T[e.pointerId] = {x:e.clientX, y:e.clientY}; var p = L(); if(!deb) return; if(p.length === 2 && deb.e){ libre = false; autour(Math.max(1, Math.min(5, deb.z * Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) / deb.e)), (p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2); } else if(p.length === 1 && !deb.e){ bouge = Math.max(bouge, Math.hypot(e.clientX - deb.x, e.clientY - deb.y)); if(z > 1 && bouge > 6){ x = deb.ox + e.clientX - deb.x; y = deb.oy + e.clientY - deb.y; mettre(); } } });
      var lever = function(e){ delete T[e.pointerId]; deb = null; if(e.type === "pointercancel") bouge = 99; var p = L(); if(p.length === 1) deb = {x:p[0].x, y:p[0].y, ox:x, oy:y}; }; b.addEventListener("pointerup", lever); b.addEventListener("pointercancel", lever);
      b.addEventListener("touchmove", function(e){ if(e.touches.length > 1 || z > 1) if(e.cancelable) e.preventDefault(); }, {passive:false}); b.addEventListener("gesturestart", function(e){ e.preventDefault(); });
      b.addEventListener("wheel", function(e){ if(!e.ctrlKey) return; e.preventDefault(); autour(Math.max(1, Math.min(5, z * (e.deltaY < 0 ? 1.12 : .89))), e.clientX, e.clientY); }, {passive:false});
      /* le toucher passe par « click » : c'est le seul geste qui ouvre le clavier à coup sûr sur iPhone */
      b.addEventListener("click", function(e){ if(bouge > 9) return; var r = im.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * 100, py = (e.clientY - r.top) / r.height * 100, dedans = px >= -2 && px <= 102 && py >= -2 && py <= 102;
        if(sel || corr){ if(dedans) toucher(k, px, py); else if(sel) fermerE(); return; } if(Date.now() - dern < 320){ dern = 0; z > 1 ? raz() : autour(2.6, e.clientX, e.clientY); } else dern = Date.now(); });
      b.addEventListener("keydown", function(e){ if(e.target === b && e.key === "Enter" && corr && !lect){ e.preventDefault(); toucher(k, 50, 50); } });
      function raz(){ libre = false; z = 1; x = y = 0; mettre(); }
      return {b:b, c:c, im:im, raz:raz, caler:caler, charger:charger, rendre:rendre, viser:function(px, py){ if(large()){ raz(); return; } libre = true; z = Math.max(1, Math.min(2.2, 1.5)); x = (50 - px) / 100 * c.offsetWidth * z; y = (50 - py) / 100 * c.offsetHeight * z - b.clientHeight / 2 + Math.min(130, b.clientHeight / 2); mettre(); }}; }
    function large(){ return D && D.clientWidth >= 900; }
    function aller(k, doux){ if(!V[k]) return; S.classList.remove("fige"); S.scrollTo({left:V[k].b.offsetLeft - S.offsetLeft, behavior:doux ? "smooth" : "instant"}); suivre(k); }
    function suivre(f){ var k = f != null ? f : Math.round(S.scrollLeft / Math.max(1, S.clientWidth)); if(k === cur || !V[k]) return; if(V[cur]) V[cur].raz(); cur = k; T1.textContent = nomDe(k); T2.textContent = I.length > 1 ? (k + 1) + " sur " + I.length : ""; prec.disabled = k === 0; suiv.disabled = k === I.length - 1; if(o.compare) [].forEach.call(B.querySelectorAll(".rx-s2 button"), function(b, n){ b.setAttribute("aria-pressed", String(n === k)); }); [k, k + 1, k - 1].forEach(function(n){ if(V[n]) V[n].charger(); }); V.forEach(function(v, n){ if(Math.abs(n - k) > 1) v.rendre(); }); }
    function fermer(){ if(!D) return; fermerE(); var d = D; D = null; V = []; cur = -1; listes = listes.filter(function(l){ return !l._bas; }); if(obs) obs.disconnect(); try{ d.close(); }catch(e){} d.remove(); peindre(); if(o.fin) o.fin(P); if(retour && retour.isConnected) try{ retour.focus({preventScroll:true}); }catch(e){} }
    var obs = null, retour = null;
    var g = {
      ouvrir:function(k, q, c){ if(D){ if(sel && sel !== q) fermerE(); aller(k); if(q && !lect) editer(q); else if(q) montrerQ(q); return; }
        var hote = typeof o.racine === "function" ? o.racine() : o.racine; retour = (hote && hote.getRootNode().activeElement) || document.activeElement; corr = !lect && !!(c || P.length); T1 = el("b"); T2 = el("small"); E = el("div", "rx-e"); E.hidden = true; S = el("div", "rx-s"); B = el("div", "rx-p"); var x = el("button", "rx-f", {type:"button", "aria-label":M.ferme}, trait(CROIX)); x.addEventListener("click", fermer);
        prec = el("button", "rx-n", {type:"button", "aria-label":"Image précédente"}, trait(AVANT)); suiv = el("button", "rx-n", {type:"button", "aria-label":"Image suivante"}, trait(SUITE)); prec.addEventListener("click", function(){ if(sel) fermerE(); aller(cur - 1, true); }); suiv.addEventListener("click", function(){ if(sel) fermerE(); aller(cur + 1, true); });
        D = el("dialog", "rx" + (corr ? " corr" : "") + (lect ? " lect" : "") + (o.compare ? " comp" : "") + (I.length > 1 ? "" : " seul"), {"aria-label":o.titre || M.corriger}, el("div", "rx-h", null, el("span", "rx-t", null, T1, T2), el("span", "rx-g", null, prec, suiv, x)), E, S, B);
        V = I.map(function(a, n){ var v = image(n); S.appendChild(v.b); return v; }); S.addEventListener("scroll", function(){ if(!sel) suivre(); }, {passive:true});
        D.addEventListener("cancel", function(e){ e.preventDefault(); e.stopPropagation(); if(sel) fermerE(); else fermer(); }); D.addEventListener("close", function(e){ e.stopPropagation(); fermer(); });
        D.addEventListener("keydown", function(e){ e.stopPropagation(); if(e.target.tagName === "TEXTAREA") return; if(e.key === "ArrowRight") aller(Math.min(I.length - 1, cur + 1), true); if(e.key === "ArrowLeft") aller(Math.max(0, cur - 1), true); });
        (hote || document.body).appendChild(D); if(D.showModal) D.showModal(); else D.setAttribute("open", ""); 
        if(W.ResizeObserver){ obs = new ResizeObserver(function(){ V.forEach(function(v){ v.caler(); }); if(D && cur >= 0){ S.scrollLeft = V[cur].b.offsetLeft - S.offsetLeft; if(sel) viser(sel); } }); obs.observe(S); }
        pins(); pied(); aller(k || 0); if(q && !lect) editer(q); else if(q) montrerQ(q); else if(!lect) V[k || 0].b.focus({preventScroll:true}); },
      liste:function(f){ var l = el("ol", "rx-l"); l._f = f; listes.push(l); remplir(l); return l; },
      points:function(){ ranger(); return P.filter(function(q){ return (q.t || "").trim(); }).map(function(q){ return {i:q.i, apercu:q.apercu || nomDe(q.i), x:q.x, y:q.y, t:q.t.trim()}; }); },
      texte:function(f){ return g.points().filter(function(q){ return !f || f(q); }).map(function(q, n){ return (n + 1) + ". " + [q.apercu, q.i >= 0 ? ou(q.x, q.y) : ""].filter(Boolean).join(", ") + " : " + q.t; }).join("\n"); },
      vider:function(){ P.length = 0; dire(); peindre(); }, peindre:peindre, fermer:fermer
    }; return g; };
  /* avant, après : chaque remarque, l'endroit sur l'ancienne version et sur la nouvelle ; une touche les ouvre en grand */
  W.Reperes.comparer = function(o){
    var nomme = function(L, n){ return (L || []).filter(function(a){ return a.nom === n; })[0]; }, l = el("ol", "rx-l rx-av");
    (o.points || []).forEach(function(q){ var a = nomme(o.avant, q.apercu), b = nomme(o.apres, q.apercu); if(!a || !b) return;
      var vue = function(x, t){ var c = el("span", "rx-v"), f = function(s){ return adresse(s).then(function(u){ c.style.backgroundImage = 'url("' + u + '")'; c.style.backgroundPosition = q.x + "% " + q.y + "%"; }); }; f(x.mini || x.src).catch(function(){ if(x.mini) f(x.src).catch(function(){}); }); return el("span", "rx-w", {"aria-hidden":"true"}, c, el("small", "", null, t)); };
      var bt = el("button", "rx-o", {type:"button", "aria-label":"Comparer avant et après : " + q.t}, vue(a, "Avant"), vue(b, "Après"), el("span", "rx-tx", null, el("small", "", null, q.apercu), el("span", "", null, q.t)));
      bt.addEventListener("click", function(){ var I = [Object.assign({}, a, {nom:a.nom + ", avant"}), Object.assign({}, b, {nom:b.nom + ", après"})]; W.Reperes({images:I, lecture:true, racine:o.racine, titre:"Avant et après", compare:q.t, points:I.map(function(z, i){ return {i:i, x:q.x, y:q.y, t:q.t, apercu:z.nom}; })}).ouvrir(1, null); });
      l.appendChild(el("li", "", null, bt)); });
    return l.childNodes.length ? l : null; };
})(window);
