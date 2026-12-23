// Le devis en PDF, une page A4 : même dessin que le devis de l'espace Fill. Fabriqué ici plutôt qu'imprimé par le
// navigateur, qui décale ou rogne la page selon les appareils. Sert à la page du client et aux mails de confirmation.
import { papier, typo } from "./papier-pdf.js";
import { acompteDe, jourFr, soireeDe } from "./mails.js";
const W = 210, H = 297;
export const siretFr = (s) => "SIRET " + String(s).replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, "$1\u00a0$2\u00a0$3\u00a0$4");
export const heureFr = (d) => d ? new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).replace(/^1 /, "1er ").replace(/(\d\d):(\d\d)$/, "$1\u00a0h\u00a0$2") : "";

export async function devisPdf(P, pdf, fontkit) {
  const F = P.marque === "fill", pub = P.type_client === "public", A = P.suivi?.accord?.nom && P.suivi.accord.mode !== "carte" || P.suivi?.paye ? P.suivi.accord : null;
  let d = P.devis ?? {}; if (A?.signe) try { d = JSON.parse(A.signe).devis ?? d; } catch { /* devis courant */ }
  const { T, bloc, lettres, tete, offres, totaux, carton, case_, pied, finir, feuille, prixT } = await papier(F, pdf, fontkit);
  const total = Number(d.total) || 0, mens = Number(d.mensuel) || 0;
  tete({ qui: P.structure || P.contact || "", sous: [P.contact !== P.structure ? P.contact : "", P.siret ? siretFr(P.siret) : P.adresse].filter(Boolean).join("\n"), date: jourFr(d.date, 1), num: String(d.num ?? ""), titre: "Devis" });

  const acompte = acompteDe({ ...P, devis: d }), moisF = F && !total, so = A?.fois ? null : soireeDe({ ...P, devis: d }), solde = Math.round((total - acompte - (so?.reste ?? 0)) * 100) / 100;
  const regl = pub ? (moisF ? "Facture à la fin de chaque mois, sur Chorus Pro, à 30 jours." : "Facture après la livraison, sur Chorus Pro, à 30 jours.") : F ? `Premier règlement de ${prixT(acompte)} à la commande.` : A?.fois ? `${A.fois} mensualités sans frais, par carte.` : `Acompte de 30 %, ${prixT(acompte)}, à la commande. Solde de ${prixT(solde)} à la livraison, sous 15 jours.${so ? ` ${so.n > 1 ? "Soirées" : "Soirée"} photo : ${prixT(so.reste)} après la prise de vue.` : ""}`;
  const HB = 49; let y = offres((d.lignes ?? []).map((l) => ({ l: l.l, d: l.d, q: l.q || 1, m: l.p * (l.q || 1), mois: l.mois })), 85);
  y = totaux([...(total ? [["Total", prixT(total), true]] : []), ...(mens ? [[total ? "Puis, chaque mois" : "Total par mois", prixT(mens), !total]] : [])].slice(0, 2), y, regl); y += 5;

  if (y > H - 23 - HB) feuille();
  const BAS = carton(HB), bt = T("Bon pour accord", 21.5, BAS + 11.6, "gras", 16, { ls: -.035 });
  T(A ? A.mode === "bon" ? "par bon de commande" : "signé en ligne" : d.jusquau ? `avant le ${jourFr(d.jusquau, 1)}` : "à signer", 21.5 + bt + 2.2, BAS + 11.6, "suite", 13.5, { ls: -.01 });
  const cw = (W - 30 - 13 - 2.4) / 2, x2 = 21.5 + cw + 2.4, yc = BAS + 15.8;
  if (A) { case_(21.5, yc, cw, 28.4, "Signature"); case_(x2, yc, cw, 13.2, "Date"); case_(x2, yc + 15.2, cw, 13.2, "Conditions générales");
    let s = 20; while (s > 11 && lettres(typo(A.nom), "main", s).w > cw - 8) s -= 1; T(A.nom, 25.5, yc + 16, "main", s, { ls: -.01 }); if (A.fonction) bloc(A.fonction, 25.5, yc + 22, "texte", 9.2, cw - 8, 4.3);
    T(heureFr(A.le), x2 + 4, yc + 10.6, "texte", 10); T(typeof A.cgv === "string" ? `Version du ${jourFr(A.cgv, 1)}` : F ? "fill.studioes.fr/conditions" : "studioes.fr/conditions", x2 + 4, yc + 25.8, "texte", 10);
  } else { case_(21.5, yc, cw, 13.2, "Nom et fonction"); case_(21.5, yc + 15.2, cw, 13.2, pub ? "N° d’engagement et code service" : "Date"); case_(x2, yc, cw, 28.4, pub ? "Date, signature et cachet" : "Signature"); }

  pied(d.date);
  return { nom: `Devis ${A ? "signé " : ""}${d.num ?? ""}.pdf`.replace(/ +/g, " "), octets: await finir(`Devis ${d.num ?? ""}, ${F ? "Fill" : "Studio ES"}`) };
}
