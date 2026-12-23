/* Corriger en touchant l'image : on touche l'endroit, un repère numéroté se pose, on écrit ce qui doit changer.
   Même fichier dans dossiers/assets/pointer.js (page projet) et fill/espace/relecture/pointer.js (relecture des abonnés).
   var g = Pointer(change); g.image(img, "Affiche"); g.actif(true); g.points() -> [{i, nom, x, y, t}] ; g.texte() -> lignes lisibles */
(function(W){
  "use strict";
  var CSS = ".pt-z{position:relative;display:block}.pt-z img{display:block;width:100%}.pt-on .pt-z{cursor:crosshair;touch-action:manipulation}.pt-p{position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;padding:0;border:0;background:none;display:none;place-items:center;cursor:pointer;-webkit-tap-highlight-color:transparent}.pt-on .pt-p{display:grid}.pt-p b{display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:#FF8A6B;color:#141414;font:800 15px/1 system-ui,sans-serif;box-shadow:0 0 0 3px #fff,0 4px 14px rgba(0,0,0,.35)}.pt-p.vif b{background:#141414;color:#fff}.pt-p:focus-visible{outline:none}.pt-p:focus-visible b{outline:3px solid #141414;outline-offset:3px}"
    + ".pt-l{list-style:none;margin:12px 0 0;padding:0;display:none;gap:10px}.pt-on .pt-l{display:grid}.pt-l:empty{display:none}.pt-l li{display:grid;grid-template-columns:30px 1fr 44px;gap:10px;align-items:start}.pt-l li>b{display:grid;place-items:center;width:30px;height:30px;margin-top:8px;border-radius:50%;background:#FF8A6B;color:#141414;font:800 15px/1 system-ui,sans-serif}.pt-l textarea{box-sizing:border-box;width:100%;min-height:48px;padding:12px 14px;border:0;border-radius:14px;background:#fff;color:#141414;font:inherit;font-size:16px;line-height:1.35;resize:none;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(20,20,20,.16)}.pt-l textarea:focus{outline:2px solid #141414;outline-offset:1px}.pt-x{width:44px;height:48px;padding:0;border:0;background:none;color:inherit;font:400 26px/1 system-ui,sans-serif;cursor:pointer}";
  function el(t, c, a){ var x = document.createElement(t); if(c) x.className = c; for(var k in a || {}) x.setAttribute(k, a[k]); return x; }
  function ou(x, y){ var v = y < 34 ? "en haut" : y > 66 ? "en bas" : "au milieu", h = x < 34 ? "à gauche" : x > 66 ? "à droite" : ""; return v + (h ? " " + h : ""); }
  W.Pointer = function(change, racine){
    var ou0 = racine || document.head; if(!ou0.querySelector(".pt-css") && !document.querySelector("link[href*='pointer.css']")){ var st = el("style", "pt-css"); st.textContent = CSS; ou0.appendChild(st); }
    var P = [], I = [], on = false, dire = change || function(){};
    function numeroter(){ P.sort(function(a, b){ return a.i - b.i || a.o - b.o; }); P.forEach(function(p, n){ p.b.firstChild.textContent = n + 1; p.n.textContent = n + 1; p.b.setAttribute("aria-label", "Repère " + (n + 1)); p.ta.setAttribute("aria-label", "Ce qui doit changer au repère " + (n + 1)); }); dire(); }
    function poser(i, x, y, t){
      var z = I[i], p = {i:i, x:x, y:y, o:Date.now() + Math.random(), b:el("button", "pt-p", {type:"button"}), li:el("li"), n:el("b"), ta:el("textarea", "", {rows:1, maxlength:600, placeholder:"Ce qui doit changer ici"})}; p.b.appendChild(el("b")); p.b.style.left = x + "%"; p.b.style.top = y + "%"; p.ta.value = t || "";
      var haut = function(){ p.ta.style.height = "auto"; p.ta.style.height = Math.max(48, p.ta.scrollHeight) + "px"; }, X = el("button", "pt-x", {type:"button", "aria-label":"Retirer ce repère"}); X.textContent = "×";
      X.addEventListener("click", function(){ P.splice(P.indexOf(p), 1); p.b.remove(); p.li.remove(); numeroter(); }); p.ta.addEventListener("input", function(){ haut(); dire(); });
      p.b.addEventListener("click", function(e){ e.stopPropagation(); e.preventDefault(); p.ta.focus(); }); p.ta.addEventListener("focus", function(){ p.b.classList.add("vif"); }); p.ta.addEventListener("blur", function(){ p.b.classList.remove("vif"); if(!p.ta.value.trim() && p.neuf){ p.neuf = false; } });
      p.li.appendChild(p.n); p.li.appendChild(p.ta); p.li.appendChild(X); z.z.appendChild(p.b); z.l.appendChild(p.li); P.push(p); numeroter(); haut(); return p; }
    var g = {
      image:function(img, nom){ var i = I.length, z = el("span", "pt-z"), l = el("ol", "pt-l"), hote = el("div", "pt-h"); img.parentNode.insertBefore(hote, img); hote.appendChild(z); z.appendChild(img); hote.appendChild(l); I.push({z:z, l:l, nom:nom || "", hote:hote}); if(on) hote.classList.add("pt-on");
        z.addEventListener("click", function(e){ if(!on) return; e.preventDefault(); e.stopPropagation(); var r = z.getBoundingClientRect(), x = Math.round((e.clientX - r.left) / r.width * 1000) / 10, y = Math.round((e.clientY - r.top) / r.height * 1000) / 10; if(P.length >= 40) return; poser(i, Math.min(100, Math.max(0, x)), Math.min(100, Math.max(0, y))).ta.focus(); }); return g; },
      actif:function(v){ on = v; I.forEach(function(z){ z.hote.classList.toggle("pt-on", v); }); },
      points:function(){ return P.filter(function(p){ return p.ta.value.trim(); }).map(function(p){ return {i:p.i, nom:I[p.i].nom, x:p.x, y:p.y, t:p.ta.value.trim()}; }); },
      vides:function(){ return P.length - g.points().length; },
      remettre:function(L){ (L || []).forEach(function(q){ if(I[q.i]) poser(q.i, q.x, q.y, q.t); }); },
      texte:function(){ var n = I.length; return g.points().map(function(q, k){ return (k + 1) + ". " + (n > 1 && q.nom ? q.nom + ", " : "") + ou(q.x, q.y) + " (" + Math.round(q.x) + " %, " + Math.round(q.y) + " %) : " + q.t; }).join("\n"); }
    }; return g; };
})(window);
