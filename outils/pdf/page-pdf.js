// Fabrique un vrai fichier PDF à partir de feuilles A4 déjà mises en page dans le navigateur (éléments .a4) : fonds arrondis,
// tracés SVG et textes sont redessinés un à un, donc nets et copiables. Remplace l'impression, que Safari décale ou rogne.
// Sert à la page de signature (assets/signer.js) et aux documents de l'Espace Fill. Construire : voir LISEZMOI.md.
import { PDFDocument, rgb, setCharacterSpacing, setLineJoin, LineJoinStyle } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import * as POL from "../projet/polices.js";
const W = 595.28, H = 841.89;
const couleur = (c) => { const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/.exec(c || ""); return !m || m[4] === "0" ? null : { color: rgb(m[1] / 255, m[2] / 255, m[3] / 255), opacity: m[4] ? +m[4] : 1 }; };
const arrondi = (w, h, [a, b, c, d]) => `M${a} 0H${w - b}A${b} ${b} 0 0 1 ${w} ${b}V${h - c}A${c} ${c} 0 0 1 ${w - c} ${h}H${d}A${d} ${d} 0 0 1 0 ${h - d}V${a}A${a} ${a} 0 0 1 ${a} 0Z`;
const num = (e, n) => parseFloat(e.getAttribute(n)) || 0;
const chemin = (e) => {
  if (e.tagName === "path") return e.getAttribute("d");
  if (e.tagName === "rect") { const w = num(e, "width"), h = num(e, "height"), r = num(e, "rx"); return `M${num(e, "x")} ${num(e, "y")}m${r} 0h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`; }
  const r = num(e, "r"); return `M${num(e, "cx") - r} ${num(e, "cy")}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z`;
};

const octets = (k) => Uint8Array.from(atob(POL[k]), (c) => c.charCodeAt(0));
const FACES = ["titre", "gras", "texte", "fort", "suite"];
// police du PDF pour un texte de la page ; une fois la page préparée (pdfDuHtml), son nom est déjà posé : P-titre, P-gras…
const choisir = (s) => /^"?P-(\w+)/.exec(s.fontFamily)?.[1] ?? (/Bricolage|Br\b/.test(s.fontFamily.split(",")[0]) ? parseFloat(s.fontSize) >= 30 ? "titre" : "gras" : /Urbanist|Ur\b/.test(s.fontFamily.split(",")[0]) ? "suite" : +s.fontWeight >= 550 ? "fort" : "texte");

export async function pdfDe(feuilles, titre) {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  const po = {}, police = async (k) => po[k] ??= await doc.embedFont(octets(k), { subset: true, features: { liga: false, clig: false } });
  for (const k of FACES) await police(k);
  // un caractère absent des polices (alphabets lointains) perd son accent, ou devient un point d'interrogation
  const connu = (f, t) => [...t].map((c) => { const F = f.embedder.font, a = (x) => F.hasGlyphForCodePoint(x.codePointAt(0)); if (c === "\u202f" || c === "\u00a0") c = " "; if (a(c)) return c; const b = c.normalize("NFD")[0]; return a(b) ? b : "?"; }).join("");
  for (const A of feuilles) {
    const R = A.getBoundingClientRect(), win = A.ownerDocument.defaultView, k = W / R.width, zo = R.width / (parseFloat(win.getComputedStyle(A).width) || R.width), page = doc.addPage([W, H]);
    page.pushOperators(setLineJoin(LineJoinStyle.Round));
    const X = (x) => (x - R.left) * k, Y = (y) => H - (y - R.top) * k;
    // le mot garde la largeur qu'il a dans la page : l'écart de crénage se répartit entre ses lettres
    const ecrire = (t, r, f, s, c) => { const h = f.embedder.font, a = h.ascent, d = -h.descent, u = connu(f, t), m = u.trimEnd(); page.pushOperators(setCharacterSpacing(m.length > 1 ? (r.width * k - f.widthOfTextAtSize(m, s * k)) / m.length : 0)); page.drawText(u, { x: X(r.left), y: Y(r.top + r.height * a / (a + d)), size: s * k, font: f, ...c }); };
    const texte = (n) => {
      const s = win.getComputedStyle(n.parentElement), c = couleur(s.color), v = n.data, z = parseFloat(s.fontSize) * zo, f = po[choisir(s)], ls = parseFloat(s.letterSpacing) || 0, g = n.ownerDocument.createRange(); if (!c || s.visibility === "hidden") return;
      const boite = (i, j) => { g.setStart(n, i); g.setEnd(n, j); return [...g.getClientRects()].filter((r) => r.width > 0); };
      for (const m of v.matchAll(/[^\s\u00a0\u202f]+/g)) {
        const i = m.index, j = i + m[0].length, b = boite(i, j); if (!b.length) continue;
        if (!ls && b.length === 1) ecrire(m[0] + (/\s/.test(v[j] ?? "") ? " " : ""), b[0], f, z, c);
        else for (let p = i; p < j; p++) { const r = boite(p, p + 1)[0]; if (r) ecrire(v[p], r, f, z, c); }
      }
    };
    // un SVG se place d'après son cadre et sa viewBox (préservation des proportions, centré)
    const dessin = (e) => {
      const v = e.ownerSVGElement, r = v.getBoundingClientRect(), [a, b, w, h] = v.getAttribute("viewBox").split(/[ ,]+/).map(Number), q = Math.min(r.width / w, r.height / h);
      const s = win.getComputedStyle(e), o = { x: X(r.left + (r.width - w * q) / 2 - a * q), y: Y(r.top + (r.height - h * q) / 2 - b * q), scale: q * k }, F = couleur(s.fill), B = couleur(s.stroke);
      if (F) page.drawSvgPath(chemin(e), { ...o, color: F.color });
      if (B) page.drawSvgPath(chemin(e), { ...o, borderColor: B.color, borderWidth: +(e.closest("[stroke-width]")?.getAttribute("stroke-width") ?? 1), borderLineCap: 1 });
    };
    const voir = (e) => {
      const s = win.getComputedStyle(e); if (s.display === "none") return;
      if (e.tagName.toLowerCase() === "svg") { e.querySelectorAll("path,rect,circle").forEach(dessin); return; }
      const b = couleur(s.backgroundColor); if (b) { const r = e.getBoundingClientRect(), max = Math.min(r.width, r.height) / 2, C = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map((c) => Math.min((parseFloat(s[`border${c}Radius`]) || 0) * zo, max)); if (r.width && r.height && e !== A) page.drawSvgPath(arrondi(r.width, r.height, C), { x: X(r.left), y: Y(r.top), scale: k, color: b.color, opacity: b.opacity }); }
      e.childNodes.forEach((n) => n.nodeType === 3 ? texte(n) : n.nodeType === 1 && voir(n));
    };
    voir(A);
  }
  doc.setTitle(titre); doc.setAuthor("Ewen Soupault, Studio ES"); doc.setLanguage("fr");
  return doc.save();
}

// Met un document HTML complet en page hors de l'écran, à la largeur d'une feuille quel que soit l'appareil, puis en fait un PDF.
export async function pdfDuHtml(html, titre) {
  const c = document.createElement("iframe"); c.setAttribute("aria-hidden", "true"); c.tabIndex = -1; c.style.cssText = "position:fixed;left:-3000px;top:0;width:900px;height:1200px;border:0;visibility:hidden"; document.body.append(c);
  try {
    const d = c.contentDocument; d.open(); d.write(html); d.close();
    for (let i = 0; i < 200 && (d.readyState !== "complete" || [...d.querySelectorAll("link[rel=stylesheet]")].some((l) => !l.sheet)); i++) await new Promise((r) => setTimeout(r, 40));
    // la page est mise en page avec les polices mêmes du PDF : les largeurs sont identiques dans tous les navigateurs
    const w = c.contentWindow, L = await Promise.all(FACES.map((k) => new w.FontFace("P-" + k, octets(k), { weight: "100 900", style: k === "suite" ? "italic" : "normal" }).load())); L.forEach((f) => d.fonts.add(f));
    [...d.querySelectorAll(".a4, .a4 *")].filter((e) => !e.closest("svg")).map((e) => { const s = w.getComputedStyle(e); return [e, choisir(s), parseFloat(s.fontSize), parseFloat(s.letterSpacing) || 0]; })
      .forEach(([e, k, z, ls]) => { e.style.fontFamily = "P-" + k; e.style.letterSpacing = /titre|gras/.test(k) ? `${ls + z * (k === "titre" ? .02 : .026)}px` : `${ls}px`; }); // Bricolage est plus étroite dans le PDF qu'à l'écran
    d.documentElement.style.zoom = 4; // en grand : les largeurs de lettres ne sont plus arrondies au pixel
    await d.fonts.ready; await new Promise((r) => setTimeout(r, 60));
    return await pdfDe([...d.querySelectorAll(".a4")], titre);
  } finally { c.remove(); }
}
// Donne le fichier à enregistrer. « doc » : le document où le clic a eu lieu.
export function donner(octets, nom, doc = document) {
  const u = URL.createObjectURL(new Blob([octets], { type: "application/pdf" })), a = doc.createElement("a"); a.href = u; a.download = nom.replace(/[\\/:*?"<>|]+/g, " ").replace(/ +/g, " "); a.style.display = "none"; doc.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
}
