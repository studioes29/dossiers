// Le bon à tirer signé : le PDF préparé avec la version (outils/livret/livret.py) reçoit le nom et la date de celui qui signe.
// Les emplacements, en millimètres depuis le haut de la page, sont rangés dans les mots-clés du fichier.
import * as POL from "./polices.js";
const MM = 72 / 25.4, NB = "\u00a0";
export async function signerPdf(octets, { nom, le }, { PDFDocument, rgb }, fontkit) {
  const doc = await PDFDocument.load(octets), Z = JSON.parse(doc.getKeywords() ?? "[]"); doc.registerFontkit(fontkit);
  const po = {}; for (const k of ["main", "fort", "texte"]) po[k] = await doc.embedFont(Uint8Array.from(atob(POL[k]), (c) => c.charCodeAt(0)), { subset: true, features: { liga: false, clig: false } });
  const d = new Date(le), o = { timeZone: "Europe/Paris" }, jour = d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", ...o }).replace(/^1 /, "1er "), heure = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", ...o }).replace(":", `${NB}h${NB}`);
  const T = { nom: { t: nom, f: "main", s: 44, max: 132 * MM, b: 4 }, le: { t: `${jour}, à${NB}${heure}`, f: "fort", s: 13, max: 66 * MM, b: 1.6 }, jour: { t: `Signé le ${jour}`, f: "texte", s: 12.5, droite: 1, b: 1.6 } };
  for (const z of Z) { const q = T[z.z]; if (!q) continue; const page = doc.getPage(z.page); let s = q.s; while (q.max && s > 9 && po[q.f].widthOfTextAtSize(q.t, s) > q.max) s -= .5;
    page.drawText(q.t, { x: q.droite ? z.droite * MM - po[q.f].widthOfTextAtSize(q.t, s) : z.x * MM, y: page.getHeight() - (z.y - q.b) * MM, size: s, font: po[q.f], color: rgb(.078, .078, .078) }); }
  doc.setKeywords([]); doc.setTitle(`${doc.getTitle() ?? "Bon à tirer"}, signé`); return await doc.save();
}
