// La facture en PDF, sur le même papier que le devis. X : la ligne figée de facture_emise (jamais recalculée après coup).
import { papier } from "./papier-pdf.js";
import { siretFr } from "./devis-pdf.js";
import { jourFr } from "./mails.js";
const W = 210, H = 297;
export async function facturePdf(X, pdf, fontkit) {
  const F = X.marque === "fill", c = X.client ?? {}, e = X.emetteur ?? {}, pub = c.type === "public", regle = !!X.payee_le, avoir = X.quoi === "avoir";
  const { T, tete, offres, totaux, carton, pied, finir, feuille, prixT } = await papier(F, pdf, fontkit);
  const nom = { acompte: "d’acompte", solde: "de solde", echeance: "d’échéance", avoir: "" }[X.quoi] ?? "";
  tete({ qui: c.structure || c.contact || "", sous: [c.contact !== c.structure ? c.contact : "", c.adresse, c.siret ? siretFr(c.siret) : ""].filter(Boolean).join("\n"), date: jourFr(X.date, 1), num: X.num, titre: avoir ? "Avoir" : "Facture", note: nom });
  // le détail du devis est repris ligne par ligne, puis ce qui est déjà réglé et ce que cette facture demande
  let y = offres((X.lignes ?? []).map((l) => ({ l: l.l, d: l.d, q: l.q || 1, m: l.pu * (l.q || 1) })), 85);
  y = totaux(X.totaux ?? [["Total", prixT(X.montant)]], y, X.devis ? `${/^SP-/.test(X.devis) ? "Commande" : "Devis"} ${X.devis}${X.devis_le ? ` du ${jourFr(X.devis_le, 1)}` : ""}${c.engagement ? `\nEngagement ${c.engagement}` : ""}${c.code_service ? `, service ${c.code_service}` : ""}` : "");
  const HB = 36; if (y > H - 30 - HB) feuille();
  const BAS = carton(HB, 25), bt = T(`${avoir ? "Avoir de" : regle ? "Réglée :" : "À régler :"} ${prixT(X.montant)}`, 22, BAS + 13, "gras", 17, { ls: -.035 });
  T(regle ? `le ${jourFr(X.payee_le, 1)}${X.moyen ? `, par ${X.moyen}` : ""}` : avoir ? "" : pub ? "à 30 jours, par mandat" : X.echeance ? `avant le ${jourFr(X.echeance, 1)}, par virement` : "à réception, par virement", 22 + bt + 2.2, BAS + 13, "suite", 13.5, { ls: -.01 });
  const iban = String(e.iban ?? "").replace(/\s/g, "").replace(/(.{4})(?=.)/g, "$1\u00a0"), info = (x, l, t) => { T(l, x, BAS + 23, "fort", 8.4); T(t, x, BAS + 28.2, "texte", 9.8); };
  if (!regle && !avoir) { info(22, "IBAN", iban || "à compléter"); info(109, "BIC", e.bic || "à compléter"); info(149, "Référence", X.num); }
  else { info(22, "Montant", prixT(X.montant)); info(109, "Reste à régler", prixT(X.reste ?? 0)); }
  const men = avoir ? [] : [pub ? "En cas de retard, intérêts moratoires prévus par le code de la commande publique." : c.type === "particulier" ? "Pas d’escompte pour paiement anticipé." : "Pas d’escompte. En cas de retard : intérêts au taux de la BCE majoré de 10 points, et indemnité de 40 €."];
  pied(X.date, [`${F ? "Fill, Studio ES" : "Studio ES"}, ${e.adresse}. SIRET 834 922 486 00016. contact@studioes.fr, 06 51 22 21 07`, ...men]);
  return { nom: `${avoir ? "Avoir" : "Facture"} ${X.num}.pdf`, octets: await finir(`${avoir ? "Avoir" : "Facture"} ${X.num}, ${F ? "Fill" : "Studio ES"}`) };
}
