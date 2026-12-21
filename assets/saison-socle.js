/* Socle 2027 : menu rideau de l'accueil, pastille de menu au défilement, monogramme qui se retrace au survol,
   et cartes de réalisations découpées par l'encoche de leur titre. Indépendant d'app.js. */
(() => {
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // typographie : un petit mot (de, et, à, ou…) ne reste jamais seul en fin de ligne, il suit le mot d'après
  {
    const RE = /(^|[\s(«])((?:de|des|du|d’un|d’une|et|ou|à|au|aux|en|la|le|les|un|une|sur|par|pour|avec|sans|dès|puis|vos|votre|nos|notre|sa|son|ses|ce|ces|qui|que|il|est|ne|se)) (?=\S)/gi;
    const lie = n => { let t = n.nodeValue, u; do { u = t; t = t.replace(RE, '$1$2\u00a0'); } while (t !== u); if (t !== n.nodeValue) n.nodeValue = t; };
    document.querySelectorAll('h1, h2, h3, .lab, .ds, .inc li, .ck-t, .cz-q label, .lead, .manif, .note, .fq-i summary, .q button, .sec-t, .obj, .fiche, .ca, .mh p, .hero p, summary').forEach(el => {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) lie(n);
    });
  }
  const R = document.documentElement, P = $('#panneau'), top = $('.top');
  if (!P || !top) return;
  const carte = $('main > section, main > .ag > section, main > .mh') || document.body;
  // l'en-tête prend la couleur de la première carte
  if (carte && !carte.hasAttribute('data-dark')) top.classList.add('clair');

  // monogramme : son contour se retrace au survol
  const sg = $('.sigle');
  if (sg && !calme) sg.addEventListener('pointerenter', () => { const c = $('.ct', sg); if (c && c.animate) c.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1100, easing: 'cubic-bezier(.65,0,.35,1)' }); });

  // menu rideau : le rideau descend, les traits se tirent, les rubriques montent dans leur ligne, l'aperçu se pose
  const voile = $('#mvoile'), lis = $$('li', P), liens = $$('ol a', P);
  lis.forEach(li => { const t = document.createElement('i'); t.className = 'trait'; li.appendChild(t); });
  const mots = $$('ol a span', P), traits = $$('.trait', P), basMenu = $$('.contact', P);
  const RID = 'cubic-bezier(.65,0,.35,1)', SORT = 'cubic-bezier(.16,1,.3,1)';
  let ouvert = false, anims = [], apCourant = '', apVisible = $('#ap'), apCache = $('#ap2'), tx = 0, depuis = null;
  const joue = (el, k, o) => { if (!el || !el.animate) return { finished: Promise.resolve() }; const a = el.animate(k, Object.assign({ fill: 'both' }, o)); anims.push(a); return a; };
  const coupe = () => { anims.forEach(a => { try { a.commitStyles(); } catch (e) {} a.cancel(); }); anims = []; };
  const rayon = () => getComputedStyle(P).borderTopLeftRadius || '30px';
  const boutons = $$('[data-menu]');
  const ouvrir = () => {
    if (ouvert) return; ouvert = true; depuis = document.activeElement; coupe(); clearTimeout(tx); R.classList.add('menu-ouvert');
    P.style.visibility = 'visible'; P.setAttribute('aria-hidden', 'false'); boutons.forEach(b => b.setAttribute('aria-expanded', 'true'));
    const r = rayon(), d = calme ? 0 : 1;
    joue(P, [{ clipPath: `inset(0 0 100% 0 round ${r})` }, { clipPath: `inset(0 0 0% 0 round ${r})` }], { duration: 850 * d, easing: RID });
    if (carte !== document.body && scrollY < innerHeight) joue(carte, [{ transform: 'none' }, { transform: 'translateY(2.5vh)' }], { duration: 850 * d, easing: RID });
    joue(voile, [{ opacity: 0 }, { opacity: .5 }], { duration: 850 * d, easing: RID });
    traits.forEach((t, i) => joue(t, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1100 * d, delay: (260 + i * 55) * d, easing: RID }));
    mots.forEach((m, i) => joue(m, [{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 1100 * d, delay: (330 + i * 55) * d, easing: SORT }));
    basMenu.forEach(el => joue(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 800 * d, delay: 700 * d, easing: 'ease-out' }));
    tx = setTimeout(() => P.classList.add('x'), 380 * d);
    apCourant = ''; if (liens[0]) montre(liens.find(a => a.hasAttribute('aria-current')) || liens[0], 520 * d);
    setTimeout(() => { const f = $('#fermer'); if (f) f.focus({ preventScroll: true }); }, 400);
  };
  const fermer = () => {
    if (!ouvert) return; ouvert = false; coupe(); clearTimeout(tx); P.classList.remove('x');
    P.setAttribute('aria-hidden', 'true'); boutons.forEach(b => b.setAttribute('aria-expanded', 'false'));
    const r = rayon(), d = calme ? 0 : 1;
    mots.forEach((m, i) => joue(m, [{ transform: 'none' }, { transform: 'translateY(-105%)' }], { duration: 480 * d, delay: i * 28 * d, easing: 'cubic-bezier(.7,0,.84,0)' }));
    traits.concat(basMenu, [apVisible]).forEach(el => el && joue(el, [{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: 300 * d, easing: 'ease-in' }));
    joue(P, [{ clipPath: `inset(0 0 0% 0 round ${r})` }, { clipPath: `inset(0 0 100% 0 round ${r})` }], { duration: 750 * d, delay: 260 * d, easing: RID });
    if (carte !== document.body) joue(carte, [{ transform: getComputedStyle(carte).transform === 'none' ? 'none' : 'translateY(2.5vh)' }, { transform: 'none' }], { duration: 750 * d, delay: 260 * d, easing: RID });
    const fin = joue(voile, [{ opacity: .5 }, { opacity: 0 }], { duration: 750 * d, delay: 260 * d, easing: RID });
    fin.finished.then(() => { if (ouvert) return; coupe(); if (carte.style) carte.style.transform = ''; if (voile) voile.style.opacity = ''; P.style.cssText = ''; P.style.visibility = 'hidden';
      mots.concat(traits, basMenu, [$('#ap'), $('#ap2')]).forEach(el => { if (!el) return; el.style.transform = ''; el.style.opacity = ''; el.style.clipPath = ''; }); R.classList.remove('menu-ouvert');
      if (depuis && depuis.focus) depuis.focus({ preventScroll: true }); }).catch(() => {});
  };
  function montre(a, retard = 0) {
    if (!a || !apVisible || apCourant === a.dataset.ap) return; apCourant = a.dataset.ap;
    const i = liens.indexOf(a), r = i % 2 ? 2.5 : -2.5;
    const entre = apCache, sort = apVisible; apVisible = entre; apCache = sort;
    entre.src = a.dataset.ap; entre.style.zIndex = 2; sort.style.zIndex = 1;
    entre.getAnimations().forEach(x => x.cancel());
    entre.animate([{ opacity: 1, clipPath: 'inset(100% 0 0 0)', transform: `rotate(${r}deg) scale(1.08)` }, { opacity: 1, clipPath: 'inset(0 0 0 0)', transform: `rotate(${r}deg)` }], { duration: calme ? 0 : 900, delay: retard, easing: SORT, fill: 'both' });
    sort.animate([{ opacity: getComputedStyle(sort).opacity }, { opacity: 0 }], { duration: calme ? 0 : 500, delay: retard + 250, easing: 'ease-out', fill: 'both' });
  }
  boutons.forEach(b => b.addEventListener('click', () => ouvert ? fermer() : ouvrir()));  // la pastille ouvre et referme
  const f = $('#fermer'); if (f) f.addEventListener('click', fermer);
  addEventListener('keydown', e => { if (e.key === 'Escape' && ouvert) fermer(); });
  const va = a => { const h = a.getAttribute('href') || ''; if (h.startsWith('#')) { const t = document.querySelector(h); if (t) t.scrollIntoView({ behavior: calme ? 'auto' : 'smooth' }); return; } if (a.target === '_blank') { window.open(a.href, '_blank', 'noopener'); return; } location.href = a.href; };
  // départ vers une autre page : toutes les animations du menu sont menées à leur terme et figées, aucun survol ne grise les rubriques pendant le chargement
  const part = a => { anims.forEach(x => { try { x.finish(); } catch (e) {} }); P.getAnimations({ subtree: true }).forEach(x => { try { x.finish(); } catch (e) {} }); P.classList.add('part'); location.href = a.href; };
  liens.forEach(a => {
    a.addEventListener('pointerenter', () => montre(a)); a.addEventListener('focus', () => montre(a));
    // vers une autre page : on part tout de suite, le menu reste en place jusqu'à l'arrivée (ni fermeture ni attente)
    a.addEventListener('click', e => { const h = a.getAttribute('href') || ''; e.preventDefault(); if (!h.startsWith('#') && a.target !== '_blank') { part(a); return; } fermer(); setTimeout(() => va(a), calme ? 0 : 420); });
  });
  $$('.contact a', P).forEach(a => a.addEventListener('click', e => { e.preventDefault(); fermer(); setTimeout(() => va(a), calme ? 0 : 420); }));

  // pastille de menu : visible dès que l'en-tête est sorti de l'écran
  const bulle = $('.bulle');
  if (bulle && 'IntersectionObserver' in window) new IntersectionObserver(es => bulle.classList.toggle('on', !es[0].isIntersecting)).observe(top);

  // cartes : la fenêtre photo est découpée par les encoches (titre en bas à gauche, prix en haut à droite), tous les angles arrondis
  const chemin = (W, H, r, g, d) => {
    // une bande plus étroite que deux rayons se termine en demi-cercle, sans pointe
    const A = (x, y, s, q = r) => `A${q.toFixed(2)} ${q.toFixed(2)} 0 0 ${s} ${x.toFixed(2)} ${y.toFixed(2)}`;
    const ok = n => n && n.w > 2 * r && n.h > 2 * r;
    let p = `M0 ${r}` + A(r, 0, 1);
    if (ok(d)) { p += `H${(W - d.w - r).toFixed(2)}` + A(W - d.w, r, 1) + `V${(d.h - r).toFixed(2)}` + A(W - d.w + r, d.h, 0) + `H${(W - r).toFixed(2)}` + A(W, d.h + r, 1); }
    else p += `H${W - r}` + A(W, r, 1);
    if (ok(g)) { const q = Math.max(1, Math.min(r, (W - g.w) / 2));
      p += `V${(H - q).toFixed(2)}` + A(W - q, H, 1, q) + `H${(g.w + q).toFixed(2)}` + A(g.w, H - q, 1, q) + `V${(H - g.h + r).toFixed(2)}` + A(g.w - r, H - g.h, 0) + `H${r}` + A(0, H - g.h - r, 1); }
    else p += `V${(H - r).toFixed(2)}` + A(W - r, H, 1) + `H${r}` + A(0, H - r, 1);
    return `path('${p}Z')`;
  };
  const decoupe = c => {
    const fen = $(':scope > .im', c) || $(':scope > .cc-w', c) || $('.im', c), lg = $(':scope > .lab', c), ld = $(':scope > .lab-d', c); if (!fen) return;
    const W = fen.offsetWidth, H = fen.offsetHeight, f = fen.offsetLeft, r = parseFloat(getComputedStyle(c).getPropertyValue('--r')) || 16;
    if (!W || !H) return;
    const t = el => el && { w: el.offsetWidth - f, h: el.offsetHeight - f };
    fen.style.clipPath = chemin(W, H, r, t(lg), t(ld)); fen.style.borderRadius = '0';
  };
  // formules : le prix passe dans l'encoche du haut (« 550 € », puis « par jour »)
  $$('.grp > .of').forEach(of => {
    const px = $('.px', of); if (!px || !$('.im', of)) return;
    const b = $('.prix', px), u = $('.u', px), sm = $('small', px);
    const d = document.createElement('div'); d.className = 'lab-d';
    const reste = u ? u.textContent.replace(/^\s*€\s*/, '').trim() : '';
    const m = (of.dataset.fm || '').match(/(\d[\d\s\u00a0\u202f]*)\s*€/), pa = (of.dataset.fm || '').match(/\(([^)]*)\)/), n = m ? m[1].trim() : (pa ? pa[1].charAt(0).toUpperCase() + pa[1].slice(1) : '');
    const eu = m ? '\u00a0€' : '';  // « Sur devis » s'écrit sans euro
    d.innerHTML = (sm && m ? `<small>${sm.textContent}</small>` : '') + `<em>${n}${eu}</em>` + (reste ? `<span>${reste}</span>` : '');
    of.dataset.prix = n + eu + (reste ? ' ' + reste : ''); of.dataset.des = sm ? sm.textContent : '';
    of.appendChild(d);
  });
  // formules : on choisit une carte, sa fiche (ce qui est compris, le bouton) s'affiche à côté
  $$('.grp').forEach(grp => {
    const cs = [...grp.children].filter(c => c.matches('.of') && $('.im', c)); if (!cs.length) return;
    const w = grp.parentElement, st = $(':scope > .sec-t', w);
    const fi = document.createElement('div'); fi.className = 'fiche-of'; fi.setAttribute('aria-live', 'polite');
    fi.innerHTML = '<div class="fo-c"></div>'; (st ? st.after(fi) : w.prepend(fi));
    const ok = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    // la mention de délai rejoint la liste de la fiche
    const nt = $(':scope > .note', w), note = nt ? nt.textContent.trim().replace(/\.$/, '') : '';
    if (nt) nt.hidden = true;
    let cur = null;
    const choisit = (c, doux) => {
      if (c === cur) return; cur = c; grp.classList.add('a-choix');
      cs.forEach(x => { x.classList.toggle('choisie', x === c); x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); });
      const remplit = () => {
        const nom = $('h3', c).textContent, inc = $$('.inc li', c).map(li => li.textContent.trim()), bt = $('.pied .bt', c);
        if (note && !c.matches('.au')) inc.push(note);  // le suivi mensuel ne concerne pas l'audit
        $('.fo-c', fi).innerHTML =
          (inc.length ? `<ul>${inc.map(x => `<li>${ok}${x}</li>`).join('')}</ul>` : '') +
          (bt ? `<button type="button" class="bt">${bt.textContent.trim()} <span class="ar"><svg viewBox="0 0 24 24" style="width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></button>` : '');
        const nb = $('.fo-c .bt', fi); if (nb && bt) nb.addEventListener('click', () => bt.click());
      };
      if (doux && !calme) { fi.classList.add('change'); setTimeout(() => { remplit(); fi.classList.remove('change'); }, 260); } else remplit();
    };
    cs.forEach(c => {
      c.tabIndex = 0; c.setAttribute('role', 'button'); // pas d'aria-label : le nom accessible reprend le texte visible de la carte (titre, ligne, prix)
      c.addEventListener('click', e => { if (e.target.closest('.pied')) return; choisit(c, true); if (matchMedia('(max-width:860px)').matches) c.scrollIntoView({ behavior: calme ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); });
      c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choisit(c, true); } });
    });
    choisit(cs[0], false);
    // sur mobile, la carte qui passe au centre de la rangée devient la carte choisie
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (!matchMedia('(max-width:860px)').matches) return; es.forEach(e => { if (e.isIntersecting) choisit(e.target, true); }); }, { root: grp, threshold: .75 });
      cs.forEach(c => io.observe(c));
    }
  });
  // tarifs, essai « deck » : /tarifs/?deck ; les cartes choisies rejoignent la main, en éventail
  const tq = $('.tq[data-tq]');
  if (tq && /[?&]deck\b/.test(location.search)) {
    tq.classList.add('deck');
    const tb = $('.tb', tq), main = document.createElement('span'); main.className = 'main'; tb.prepend(main);
    const maj = () => { tb.hidden = false; const L = $$('.tl-b[aria-pressed=true]', tq); main.style.setProperty('--n', L.length - 1);
      const clef = L.map(b => b.parentElement.dataset.id).join(); if (clef === main.dataset.c) return; const avant = (main.dataset.c || '').split(','); main.dataset.c = clef;
      main.innerHTML = L.length ? L.map((b, k) => `<i style="--k:${k};background-image:url(${$('img', b).getAttribute('src')})${avant.includes(b.parentElement.dataset.id) ? ';animation:none' : ''}"></i>`).join('') : '<em>Choisissez vos cartes</em>'; };
    new MutationObserver(maj).observe(tq, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'hidden'] }); maj();
  }
  // l'encoche suit aussi le prix quand il change
  const cartes = $$('.rc, .grp > .of, .ck, .tq.deck .tl-b, .cs-hero');  // (les cartes des rangées redessinées sont reprises plus bas)
  if (cartes.length && 'ResizeObserver' in window) { const ro = new ResizeObserver(es => es.forEach(e => decoupe(e.target.matches('.lab, .lab-d') ? e.target.parentElement : e.target))); cartes.forEach(c => { decoupe(c); ro.observe(c); $$(':scope > .lab, :scope > .lab-d', c).forEach(x => ro.observe(x)); }); }
  if (document.fonts) document.fonts.ready.then(() => cartes.forEach(decoupe));
  // rangées défilantes de choix (Saison, audit) : atteignables au clavier
  $$('.cz-c').forEach(c => { if (!c.hasAttribute('tabindex')) c.tabIndex = 0; c.setAttribute('role', 'region'); c.setAttribute('aria-label', 'Prestations à choisir'); });
  // « Voir tout » : toutes les cartes de la rangée, sur place, sans changer de page
  $$('main .rail').forEach(r => { if (r.closest('.cs-sp, .cs-vo')) return;  // études de cas : un seul bouton, celui de la rubrique
    const b = document.createElement('button'); b.type = 'button'; b.className = 'bt vt'; b.textContent = 'Voir tout';
    const hote = r.closest('.w') ? r : r.parentElement; (r.closest('.w') ? r : r).after(b);
    // le bouton se cale sur la marge du titre de la rubrique (ou, à défaut, sur la première carte)
    const cale = () => { if (b.hidden) return; b.style.marginLeft = '0px'; const t = r.closest('section') && r.closest('section').querySelector('h2'); const ref = t ? t.getBoundingClientRect().left : r.getBoundingClientRect().left + parseFloat(getComputedStyle(r).paddingLeft); const d = Math.round(ref - b.getBoundingClientRect().left); if (d) b.style.marginLeft = d + 'px'; };
    const utile = () => { b.hidden = !r.classList.contains('sx-tout') && r.scrollWidth <= r.clientWidth + 4; };
    b.addEventListener('click', () => { const o = r.classList.toggle('sx-tout'); b.textContent = o ? 'Voir moins' : 'Voir tout'; if (!o) r.scrollIntoView({ block: 'nearest' }); cartes.forEach(decoupe); });
    new MutationObserver(utile).observe(r, { childList: true }); addEventListener('resize', () => { utile(); cale(); }); setTimeout(() => { utile(); cale(); }, 600); cale();
  });
  // études de cas : la couverture glisse doucement dans sa carte (ordinateur) ; les visuels font leur mise au point en entrant
  const hero = $('.cs-hero .im');
  if (hero && !calme && matchMedia('(min-width: 861px)').matches) {
    let pp = 0; const glisse = () => { pp = 0; const r = hero.getBoundingClientRect(); $('img', hero).style.setProperty('--py', (Math.min(0, r.top) * -.12).toFixed(1) + 'px'); };
    addEventListener('scroll', () => { if (!pp) pp = requestAnimationFrame(glisse); }, { passive: true }); glisse();
  }
  const flous = $$('.cs-im');
  if (flous.length && !calme) {
    flous.forEach(f => f.classList.add('flou'));
    const net = f => setTimeout(() => f.classList.remove('flou'), 150);
    const iof = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { net(e.target); iof.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    flous.forEach(f => iof.observe(f));
    // filet de sécurité : au repos, rien de visible ne reste flou
    let tf = 0; addEventListener('scroll', () => { clearTimeout(tf); tf = setTimeout(() => $$('.flou').forEach(f => { const r = f.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) f.classList.remove('flou'); }), 250); }, { passive: true });
  }
  // le site filmé : chaque film se charge et joue quand il entre à l'écran, s'arrête quand il en sort ;
  // si l'appareil demande moins d'animations, l'image d'attente reste et un toucher lance le film
  $$('video[data-mo]').forEach(v => {
    if (calme) { v.controls = true; return; }
    new IntersectionObserver(es => { if (es[0].isIntersecting) { if (v.preload !== 'auto') { v.preload = 'auto'; v.load(); } const p = v.play(); if (p) p.catch(() => {}); } else v.pause(); }, { threshold: .25 }).observe(v);
  });
  // texte d'appui : il s'allume mot à mot au fil du défilement, comme le texte du studio sur l'accueil
  $$('.pv-c').forEach(el => {
    el.innerHTML = el.textContent.trim().split(/[ \n\t]+/).map(w => `<span class="m">${w}</span>`).join(' ');
    const mots = $$('.m', el); let pas = 0;
    const allume = () => { pas = 0; const r = el.getBoundingClientRect(), H = innerHeight, p = calme ? 1 : Math.min(1, Math.max(0, (H * .82 - r.top) / (r.height + H * .35))), n = Math.round(p * mots.length); mots.forEach((m, i) => m.classList.toggle('on', i < n)); };
    addEventListener('scroll', () => { if (!pas) pas = requestAnimationFrame(allume); }, { passive: true }); allume();
  });
})();
