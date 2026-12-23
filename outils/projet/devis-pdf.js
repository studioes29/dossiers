// Le devis en PDF, une page A4 : même dessin que le devis de l'espace Fill. Fabriqué ici plutôt qu'imprimé par le
// navigateur, qui décale ou rogne la page selon les appareils. Sert à la page du client et aux mails de confirmation.
import * as POL from "./polices.js";
import { acompteDe, eur, jourFr } from "./mails.js";
const MM = 72 / 25.4, W = 210, H = 297;
const typo = (t) => String(t ?? "").replace(/'/g, "’").replace(/\u202f/g, "\u00a0").replace(/ (?=[:;?!€»])|(?<=«) |(?<=\d) (?=(?:h|jours?|mois|unités?|pages?|%|\d{3})\b)|(?<=(?:^|[\s\u00a0])[àÀ]) (?=\S)|(?<=n°) /g, "\u00a0");
const rond = (w, h, r, bas) => bas ? `M0 0H${w}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}Z` : `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
export const heureFr = (d) => d ? new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).replace(/^1 /, "1er ").replace(/(\d\d):(\d\d)$/, "$1\u00a0h\u00a0$2") : "";

export async function devisPdf(P, { PDFDocument, rgb }, fontkit) {
  const F = P.marque === "fill", pub = P.type_client === "public", A = P.suivi?.accord?.nom && P.suivi.accord.mode !== "carte" || P.suivi?.paye ? P.suivi.accord : null;
  let d = P.devis ?? {}; if (A?.signe) try { d = JSON.parse(A.signe).devis ?? d; } catch { /* devis courant */ }
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  const po = {}; for (const k of ["titre", "gras", "texte", "fort", "suite", "main"]) po[k] = await doc.embedFont(Uint8Array.from(atob(POL[k]), (c) => c.charCodeAt(0)), { subset: true, features: { liga: false, clig: false } });
  const hex = (h) => rgb(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
  const C = F ? { p: hex("#E9E1FF"), q: hex("#F0EDE8"), a: hex("#1A1A1A") } : { p: hex("#EFE7D8"), q: hex("#F3EEE4"), a: hex("#141414") }, blanc = rgb(1, 1, 1), gris = hex("#4A4641");
  let page; const feuille = () => { page = doc.addPage([W * MM, H * MM]); }; feuille();
  const Y = (y) => (H - y) * MM, trace = (path, x, y, o) => page.drawSvgPath(path, { x: x * MM, y: Y(y), scale: MM, ...o });
  // largeur et tracé lettre à lettre : approche et crénage maîtrisés
  const lettres = (t, f, s, ls = 0) => { const g = po[f].embedder.font.layout(t, { liga: false, clig: false }), u = po[f].embedder.font.unitsPerEm; let x = 0; const l = [...t].map((c, i) => { const p = { c, x }; x += (g.positions[i]?.xAdvance ?? 0) / u * s + ls * s; return p; }); return { l, w: (x - ls * s) / MM }; };
  const T = (t, x, y, f, s, o = {}) => { t = typo(t); const { l, w } = lettres(t, f, s, o.ls); const x0 = o.droite ? x - w : x; if (!o.ls && !/titre|gras/.test(f)) page.drawText(t, { x: x0 * MM, y: Y(y), size: s, font: po[f], color: o.c ?? C.a }); else for (const q of l) if (q.c.trim()) page.drawText(q.c, { x: x0 * MM + q.x, y: Y(y), size: s, font: po[f], color: o.c ?? C.a }); return w; };
  const couper = (t, f, s, w, ls) => { const L = []; for (const par of typo(t).split("\n")) { let c = ""; for (const m of par.split(" ")) { const e = c ? c + " " + m : m; if (c && lettres(e, f, s, ls).w > w) { L.push(c); c = m; } else c = e; } L.push(c); } if (L.length > 1 && L.at(-1).length < 9 && !L.at(-1).includes(" ")) { const m = L.at(-2).split(" "); if (m.length > 2) { L[L.length - 1] = m.pop() + " " + L.at(-1); L[L.length - 2] = m.join(" "); } } return L.filter(Boolean); };
  const bloc = (t, x, y, f, s, w, il, o = {}) => { const L = couper(t, f, s, w, o.ls); L.forEach((l, i) => T(l, x, y + i * il, f, s, o)); return L.length * il; };
  const prixT = (n) => eur(n).replace(/\u202f/g, "\u00a0");

  // en-tête
  trace(rond(W, 76, 9, 1), 0, 0, { color: C.p });
  if (F) { const k = 19 / 1360, L = (p, o) => page.drawSvgPath(p, { x: (15 - 18 * k) * MM, y: Y(12.4 - 60 * k), scale: k * MM, ...o });
    for (const p of ["M100 700V262C100 158 168 90 274 90H300V214H282C246 214 224 236 224 274V700Z", "M26 330H292A8 8 0 0 1 300 338V426A8 8 0 0 1 292 434H26A8 8 0 0 1 18 426V338A8 8 0 0 1 26 330Z", "M368 330H476A8 8 0 0 1 484 338V692A8 8 0 0 1 476 700H368A8 8 0 0 1 360 692V338A8 8 0 0 1 368 330Z", "M350 178A72 72 0 1 1 494 178A72 72 0 1 1 350 178Z"]) L(p, { color: C.a });
    for (const [p, c] of [["M560 655C590 540 672 260 732 144C762 74 854 59 860 120C866 234 800 400 660 570C630 620 640 668 710 664C750 662 763 640 788 600", "#A78FF7"], ["M788 600C818 540 900 260 960 144C990 74 1082 59 1088 120C1094 234 1028 400 888 570C858 620 868 668 938 664C1038 660 1088 615 1188 612C1258 610 1288 600 1318 575", "#FF8A6B"]]) L(p, { borderColor: hex(c), borderWidth: 96, borderLineCap: 1 });
  } else { const k = 13 / 186, L = (p, o) => page.drawSvgPath(p, { x: (15 - 102 * k) * MM, y: Y(12 - 58 * k), scale: k * MM, ...o });
    L("M103.7 60H196.3V240H103.7Z", { borderColor: C.a, borderWidth: 1.4 }); L("M179.42 76.92V158.43H136.95V174.56H179.42V223.32H120.58V207.07H163.05V190.93H120.58V142.05H163.05V125.92H120.58V109.55H163.05V93.3H120.58V76.92Z", { color: C.a }); }
  const qui = P.structure || P.contact || "";
  T(qui, 64, 15.4, "gras", 10.6, { ls: -.02 });
  bloc([P.contact !== P.structure ? P.contact : "", P.siret ? "SIRET " + String(P.siret).replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, "$1\u00a0$2\u00a0$3\u00a0$4") : P.adresse].filter(Boolean).join(", "), 64, 20.2, "texte", 9.2, 82, 4.5);
  T(jourFr(d.date, 1), W - 15, 15.4, "gras", 10.6, { ls: -.02, droite: 1 }); T(String(d.num ?? ""), W - 15, 20.2, "texte", 9.2, { droite: 1 });
  const total = Number(d.total) || 0, mens = Number(d.mensuel) || 0, sous = total ? mens ? `puis ${prixT(mens)} par mois` : "" : "par mois";
  T("Devis", 14.6, 64.5, "titre", 60, { ls: -.055 });
  T(prixT(total || mens), W - 15, sous ? 57.5 : 64.5, "titre", 32, { ls: -.045, droite: 1 }); if (sous) T(sous, W - 15, 64.5, "suite", 14, { ls: -.01, droite: 1 });

  // lignes
  const acompte = acompteDe({ ...P, devis: d }), moisF = F && !total;
  const regl = pub ? (moisF ? "Facture à la fin de chaque mois, sur Chorus Pro, à 30 jours." : "Facture après la livraison, sur Chorus Pro, à 30 jours.") : F ? `Premier règlement de ${prixT(acompte)} à la commande.` : A?.fois ? `${A.fois} mensualités sans frais, par carte.` : `Acompte de 30 %, ${prixT(acompte)}, à la commande. Solde de ${prixT(total - acompte)} à la livraison, sous 15 jours.`;
  let y = 90; const HB = 58, BAS = H - 22 - HB;
  for (const [t, x, m] of [...(d.lignes ?? []).map((l) => [l.l, l.d ?? "", prixT(l.p * (l.q || 1)) + (l.mois ? " par mois" : "")]), ["Règlement", regl, ""]]) {
    const LT = couper(t, "gras", 10.4, 45, -.02), LX = x ? couper(x, "texte", 9.6, 84) : [], h = Math.max(LT.length, LX.length, 1) * 5.1;
    if (y + h > H - 18) { feuille(); y = 22; }
    LT.forEach((l, i) => T(l, 15, y + i * 5.1, "gras", 10.4, { ls: -.02 })); LX.forEach((l, i) => T(l, 64, y + i * 5.1, "texte", 9.6)); if (m) T(m, W - 15, y, "fort", 9.6, { droite: 1 });
    y += h + 5.6;
  }

  // accord
  if (y > BAS + 2) feuille();
  trace(rond(W - 30, HB, 7), 15, BAS, { color: C.q });
  const bt = T("Bon pour accord", 21.5, BAS + 11.6, "gras", 16, { ls: -.035 });
  T(A ? A.mode === "bon" ? "par bon de commande" : "signé en ligne" : d.jusquau ? `avant le ${jourFr(d.jusquau, 1)}` : "à signer", 21.5 + bt + 2.2, BAS + 11.6, "suite", 13.5, { ls: -.01 });
  const cw = (W - 30 - 13 - 2.4) / 2, x2 = 21.5 + cw + 2.4, case_ = (x, yy, w, h, lab) => { trace(rond(w, h, 3.4), x, yy, { color: blanc }); T(lab, x + 4, yy + 5.4, "fort", 8.4); }, yc = BAS + 17;
  if (A) { const hc = 34.5; case_(21.5, yc, cw, hc, "Signature"); case_(x2, yc, cw, 16.05, "Date"); case_(x2, yc + 18.45, cw, 16.05, "Conditions générales");
    let s = 20; while (s > 11 && lettres(typo(A.nom), "main", s).w > cw - 8) s -= 1; T(A.nom, 25.5, yc + 19, "main", s, { ls: -.01 }); if (A.fonction) bloc(A.fonction, 25.5, yc + 26, "texte", 9.2, cw - 8, 4.3);
    T(heureFr(A.le), x2 + 4, yc + 11.4, "texte", 10); T(typeof A.cgv === "string" ? `Version du ${jourFr(A.cgv, 1)}` : F ? "fill.studioes.fr/conditions" : "studioes.fr/conditions", x2 + 4, yc + 29.85, "texte", 10);
  } else { case_(21.5, yc, cw, 16.05, "Nom et fonction"); case_(21.5, yc + 18.45, cw, 16.05, pub ? "N° d’engagement et code service" : "Date"); case_(x2, yc, cw, 34.5, pub ? "Date, signature et cachet" : "Signature"); }

  // pied, sur chaque page
  const N = doc.getPages(); N.forEach((p, i) => { page = p; T(`${F ? "Fill, Studio ES" : "Studio ES"}, Ewen Soupault, entrepreneur individuel, SIRET 834 922 486 00016`.replace(/(?<=\d) (?=\d)/g, "\u00a0"), 15, H - 13.5, "texte", 7.6, { c: gris }); T(`contact@studioes.fr, 06 51 22 21 07. Conditions générales : ${F ? "fill.studioes.fr/conditions" : "studioes.fr/conditions"}`, 15, H - 9.6, "texte", 7.6, { c: gris });
    T("TVA non applicable,", W - 15, H - 13.5, "texte", 7.6, { c: gris, droite: 1 }); T("article 293 B du CGI" + (N.length > 1 ? `, page ${i + 1} sur ${N.length}` : ""), W - 15, H - 9.6, "texte", 7.6, { c: gris, droite: 1 }); });
  doc.setTitle(`Devis ${d.num ?? ""}, ${F ? "Fill" : "Studio ES"}`); doc.setAuthor("Ewen Soupault, Studio ES"); doc.setLanguage("fr");
  return { nom: `Devis ${A ? "signé " : ""}${d.num ?? ""}.pdf`.replace(/ +/g, " "), octets: await doc.save() };
}
