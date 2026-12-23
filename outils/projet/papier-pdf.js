// Le papier commun aux devis et aux factures en PDF : polices, couleurs, texte réglé à la main, en-tête, sections et pied.
import * as POL from "./polices.js";
import { eur } from "./mails.js";
export const MM = 72 / 25.4, W = 210, H = 297;
export const typo = (t) => String(t ?? "").replace(/'/g, "’").replace(/\u202f/g, "\u00a0").replace(/ (?=[:;?!€»])|(?<=«) |(?<=\d) (?=(?:h|jours?|mois|unités?|pages?|événements?|services?|%|\d{3})\b)|(?<=(?:^|[\s\u00a0])[àÀ]) (?=\S)|(?<=n°) /g, "\u00a0");
export const rond = (w, h, r, bas) => bas ? `M0 0H${w}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}Z` : `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
// la mention change de code le 1er janvier 2027 (ordonnance n° 2026-671) ; l'ancienne reste admise jusqu'au 30 juin 2028
export const mentionTva = (jour) => String(jour ?? "") >= "2027-01-01" ? ["TVA non applicable,", "article L. 233-3 du CIBS"] : ["TVA non applicable,", "article 293 B du CGI"];

export async function papier(F, { PDFDocument, rgb }, fontkit) {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  const po = {}; for (const k of ["titre", "gras", "texte", "fort", "suite", "main"]) po[k] = await doc.embedFont(Uint8Array.from(atob(POL[k]), (c) => c.charCodeAt(0)), { subset: true, features: { liga: false, clig: false } });
  const hex = (h) => rgb(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
  const C = F ? { p: hex("#E9E1FF"), q: hex("#F0EDE8"), a: hex("#1A1A1A") } : { p: hex("#EFE7D8"), q: hex("#F3EEE4"), a: hex("#141414") }, blanc = rgb(1, 1, 1), gris = hex("#4A4641");
  let page; const feuille = () => { page = doc.addPage([W * MM, H * MM]); }; feuille();
  const Y = (y) => (H - y) * MM, trace = (path, x, y, o) => page.drawSvgPath(path, { x: x * MM, y: Y(y), scale: MM, ...o });
  // largeur et tracé lettre à lettre : approche et crénage maîtrisés
  const lettres = (t, f, s, ls = 0) => { const g = po[f].embedder.font.layout(t, { liga: false, clig: false }), u = po[f].embedder.font.unitsPerEm; let x = 0; const l = [...t].map((c, i) => { const p = { c, x }; x += (g.positions[i]?.xAdvance ?? 0) / u * s + ls * s; return p; }); return { l, w: (x - ls * s) / MM }; };
  const T = (t, x, y, f, s, o = {}) => { t = typo(t); const { l, w } = lettres(t, f, s, o.ls); const x0 = o.droite ? x - w : x; if (!o.ls && !/titre|gras/.test(f)) page.drawText(t, { x: x0 * MM, y: Y(y), size: s, font: po[f], color: o.c ?? C.a }); else for (const q of l) if (q.c.trim()) page.drawText(q.c, { x: x0 * MM + q.x, y: Y(y), size: s, font: po[f], color: o.c ?? C.a }); return w; };
  const couper = (t, f, s, w, ls) => { const L = []; for (const par of typo(t).split("\n")) { let c = ""; for (const m of par.split(" ")) { const e = c ? c + " " + m : m; if (c && lettres(e, f, s, ls).w > w) { L.push(c); c = m; } else c = e; } L.push(c); } if (L.length > 1 && L.at(-1).length < 13 && !L.at(-1).includes(" ")) { const m = L.at(-2).split(" "); if (m.length > 2) { L[L.length - 1] = m.pop() + " " + L.at(-1); L[L.length - 2] = m.join(" "); } } return L.filter(Boolean); };
  const bloc = (t, x, y, f, s, w, il, o = {}) => { const L = couper(t, f, s, w, o.ls); L.forEach((l, i) => T(l, x, y + i * il, f, s, o)); return L.length * il; };
  const prixT = (n) => eur(n).replace(/\u202f/g, "\u00a0");

  const logo = () => {
  if (F) { const k = 19 / 1360, L = (p, o) => page.drawSvgPath(p, { x: (15 - 18 * k) * MM, y: Y(12.4 - 60 * k), scale: k * MM, ...o });
    for (const p of ["M100 700V262C100 158 168 90 274 90H300V214H282C246 214 224 236 224 274V700Z", "M26 330H292A8 8 0 0 1 300 338V426A8 8 0 0 1 292 434H26A8 8 0 0 1 18 426V338A8 8 0 0 1 26 330Z", "M368 330H476A8 8 0 0 1 484 338V692A8 8 0 0 1 476 700H368A8 8 0 0 1 360 692V338A8 8 0 0 1 368 330Z", "M350 178A72 72 0 1 1 494 178A72 72 0 1 1 350 178Z"]) L(p, { color: C.a });
    for (const [p, c] of [["M560 655C590 540 672 260 732 144C762 74 854 59 860 120C866 234 800 400 660 570C630 620 640 668 710 664C750 662 763 640 788 600", "#A78FF7"], ["M788 600C818 540 900 260 960 144C990 74 1082 59 1088 120C1094 234 1028 400 888 570C858 620 868 668 938 664C1038 660 1088 615 1188 612C1258 610 1288 600 1318 575", "#FF8A6B"]]) L(p, { borderColor: hex(c), borderWidth: 96, borderLineCap: 1 });
  } else { const k = 13 / 186, L = (p, o) => page.drawSvgPath(p, { x: (15 - 102 * k) * MM, y: Y(12 - 58 * k), scale: k * MM, ...o });
    L("M103.7 60H196.3V240H103.7Z", { borderColor: C.a, borderWidth: 1.4 }); L("M179.42 76.92V158.43H136.95V174.56H179.42V223.32H120.58V207.07H163.05V190.93H120.58V142.05H163.05V125.92H120.58V109.55H163.05V93.3H120.58V76.92Z", { color: C.a }); }
  };
  // bandeau du haut, sur les deux colonnes de la page : à gauche le document, à droite le client, posés sur la même ligne
  const tete = ({ qui, sous, date, num, titre, note }) => {
    trace(rond(W, 65, 9, 1), 0, 0, { color: C.p }); logo();
    T(num, 109, 15.6, "fort", 9.8); T(date, W - 15, 15.6, "texte", 9.8, { droite: 1 });
    T(titre, 15 - 50 * .007, note ? 46 : 53, "titre", 50, { ls: -.055 }); if (note) T(note, 15, 53, "suite", 16, { ls: -.01 });
    const LQ = couper(qui, "gras", 17, 86, -.035), LS = couper(sous, "texte", 9.8, 86); let y = 53 - LS.length * 5 - (LQ.length - 1) * 6.8 - (LS.length ? .6 : 0);
    LQ.forEach((l, k) => T(l, 109, y + k * 6.8, "gras", 17, { ls: -.035 })); LS.forEach((l, k) => T(l, 109, 53 - (LS.length - 1 - k) * 5, "texte", 9.8));
  };
  // Une offre : { l, d, q, pu, m, mois }. Son nom et son prix en grand, puis le détail en deux colonnes. Dans « d », une ligne suivie
  // de lignes « • » est l'intitulé d'un groupe ; sans groupe, le texte se lit d'un bloc. Rend la hauteur atteinte.
  const XM = W - 15, COL = [15, 109], LC = 86;
  const groupes = (d) => { const G = []; for (const x of String(d ?? "").split("\n").filter(Boolean)) { if (x.startsWith("• ")) { if (!G.length) G.push({ t: "", L: [] }); G.at(-1).L.push(x.slice(2)); } else G.push({ t: x, L: [] }); } return G; };
  const offres = (S, y) => { S.forEach((r, n) => { const G = groupes(r.d), seul = G.every((g) => !g.L.length), haut = (g) => (g.t ? 5.4 : 0) + g.L.reduce((h, l) => h + couper(l, "texte", 9.8, LC).length * 5, 0);
      const R = []; if (!seul) for (let i = 0; i < G.length; i += 2) R.push([G[i], G[i + 1]].filter(Boolean));
      const total = 11 + (seul ? couper(G.map((g) => g.t).join(" "), "texte", 9.8, 150).length * 5 : R.reduce((h, p) => h + Math.max(...p.map(haut)) + 5.5, 0));
      if (y + total > H - 24) { feuille(); y = 26; }
      T(r.l + (r.q > 1 ? ` × ${r.q}` : ""), 15, y, "gras", 17, { ls: -.035 }); const w = r.mois ? T("par mois", XM, y, "suite", 11.5, { droite: 1 }) + 1.8 : 0; T(prixT(r.m), XM - w, y, "gras", 17, { ls: -.035, droite: 1 });
      y += 9.6; if (seul) y += bloc(G.map((g) => g.t).join(" "), 15, y, "texte", 9.8, 150, 5, { c: gris }) + 3;
      else for (const p of R) { p.forEach((g, i) => { let yy = y; if (g.t) { T(g.t, COL[i], yy, "fort", 9.8); yy += 5.4; } g.L.forEach((l) => { yy += bloc(l, COL[i], yy, "texte", 9.8, LC, 5, { c: gris }); }); }); y += Math.max(...p.map(haut)) + 5.5; }
      y += n < S.length - 1 ? 9 : 5; }); return y; };
  // totaux dans la colonne de droite ; à gauche, la référence du devis
  const totaux = (R, y, ref) => { const h = R.length * 6.4 + 4; if (y + h > H - 24) { feuille(); y = 26; } trace(`M0 0H${W - 30}`, 15, y, { borderColor: C.a, borderWidth: .6 }); y += 8; if (ref) bloc(ref, 15, y, "texte", 9.8, 80, 5, { c: gris });
    R.forEach(([l, m, fort], i) => { const g = fort ?? i === R.length - 1, o = g ? { ls: -.02 } : {}; T(l, COL[1], y, g ? "gras" : "texte", g ? 11.5 : 9.8, o); T(m, XM, y, g ? "gras" : "texte", g ? 11.5 : 9.8, { ...o, droite: 1 }); y += 6.4; }); return y; };
  const carton = (h, bas = 22) => { trace(rond(W - 30, h, 7), 15, H - bas - h, { color: C.q }); return H - bas - h; };
  const case_ = (x, y, w, h, lab) => { trace(rond(w, h, 3.4), x, y, { color: blanc }); T(lab, x + 4, y + 5.4, "fort", 8.4); };
  const pied = (jour, G) => { const N = doc.getPages(), M = mentionTva(jour); G ??= [`${F ? "Fill, Studio ES" : "Studio ES"}, Ewen Soupault, entrepreneur individuel, SIRET 834 922 486 00016`, `contact@studioes.fr, 06 51 22 21 07. Conditions générales : ${F ? "fill.studioes.fr/conditions" : "studioes.fr/conditions"}`];
    N.forEach((p, i) => { page = p; G.forEach((l, k) => T(l.replace(/(?<=\d) (?=\d)/g, "\u00a0"), 15, H - 9.6 - (G.length - 1 - k) * 3.9, "texte", 7.6, { c: gris }));
    T(M[0], XM, H - 13.5, "texte", 7.6, { c: gris, droite: 1 }); T(M[1] + (N.length > 1 ? `, page ${i + 1} sur ${N.length}` : ""), XM, H - 9.6, "texte", 7.6, { c: gris, droite: 1 }); }); };
  const finir = async (titre) => { doc.setTitle(titre); doc.setAuthor("Ewen Soupault, Studio ES"); doc.setLanguage("fr"); return await doc.save(); };
  return { T, bloc, lettres, couper, tete, offres, totaux, carton, case_, pied, finir, feuille, C, prixT };
}
