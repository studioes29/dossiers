// Ce que contient chaque facture, d'après le devis signé : lignes et détail repris tels quels, puis les totaux.
// Pur calcul, sans base : la fonction « projet » l'envoie à facture_emettre, qui prend le numéro.
import { acompteDe, eur, soireeDe, soldeDe } from "./mails.js";
const cent = (n) => Math.round(n * 100) / 100;
const signeDe = (p) => { try { return JSON.parse(p.suivi?.accord?.signe ?? "null")?.devis ?? p.devis ?? {}; } catch { return p.devis ?? {}; } };
const enLignes = (l) => l.map((x) => ({ l: x.l, d: x.d ?? "", q: Number(x.q) || 1, pu: Number(x.p) || 0 }));
const jour = (d) => new Date(d ?? Date.now()).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
export const moisFr = (d) => new Date(d ?? Date.now()).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "Europe/Paris" });

// quoi : acompte (30 % Studio ES), commande (Fill, réglée d'avance), echeance (n sur fois), solde, total (collectivité, après livraison), suivi (un mois)
export function factureDe(p, quoi, o = {}) {
  const d = signeDe(p), T = Number(d.total) || 0, m = Number(d.mensuel) || 0, une = enLignes((d.lignes ?? []).filter((x) => !x.mois)), mois = enLignes((d.lignes ?? []).filter((x) => x.mois)), A = acompteDe({ ...p, devis: d }), so = p.suivi?.accord?.fois ? null : soireeDe({ ...p, devis: d }), sl = so?.n > 1 ? "Soirées photo" : "Soirée photo";
  const fac = (q) => (p.factures ?? []).filter((x) => x.quoi === q && !x.annulee), paye = o.payee_le ? jour(o.payee_le) : null;
  const base = { cle: `${p.id}:${quoi}${o.suffixe ? ":" + o.suffixe : ""}`, marque: p.marque, projet_id: p.id, essai: !!p.essai, quoi, payee_le: paye, moyen: paye ? o.moyen ?? "carte" : null, devis: d.num ?? null, devis_le: d.date ?? null,
    client: { structure: p.structure, contact: p.contact, adresse: p.adresse, siret: p.siret, type: p.type_client, engagement: p.engagement || null, code_service: p.code_service || null, email: p.email } };
  if (quoi === "acompte") return { ...base, montant: A, reste: cent(T - A), jours: 15, lignes: une, totaux: [["Total de la commande", eur(T)], ["Solde, facturé à la livraison", eur(cent(T - A - (so?.reste ?? 0)))], ...(so ? [[`${sl}, après la prise de vue`, eur(so.reste)]] : []), [paye ? "Acompte de 30 %, réglé" : "Acompte de 30 % à régler", eur(A)]] };
  if (quoi === "commande") return { ...base, montant: cent(T + m), reste: 0, jours: 15, lignes: [...une, ...mois.map((x) => ({ ...x, l: `${x.l}, premier mois` }))], totaux: [["Total", eur(T + m)]] };
  if (quoi === "echeance") { const M = Number(o.montant), s = cent(M - (Number(o.mens) || 0)); return { ...base, montant: M, reste: o.n >= o.fois ? 0 : Math.max(0, cent(T - o.mens * o.n)), lignes: [...une, ...(s > 0 ? mois : [])], totaux: [["Total de la commande", eur(T)], [`Mensualité ${o.n} sur ${o.fois}`, eur(o.mens)], ...(s > 0 ? [["Suivi du mois", eur(s)]] : []), ["Total réglé", eur(M)]] }; }
  if (quoi === "solde") { const S = soldeDe({ ...p, devis: d }), f = fac("acompte")[0]; return { ...base, montant: S, reste: 0, jours: 15, lignes: une, totaux: [["Total de la commande", eur(T)], [p.suivi?.parent ? `Acompte réglé avec la saison${p.suivi.acompte_num ? `, ${p.suivi.acompte_num}` : ""}` : `Acompte réglé${f ? `, ${f.num}` : ""}`, `moins ${eur(A)}`], ...(so ? [[`${sl}, facturée${so.n > 1 ? "s" : ""} à part`, `moins ${eur(so.reste)}`]] : []), ["Solde à régler", eur(S)]] }; }
  // un relais à la semaine, raccourci ou prolongé : ce qui a été fait, au prix de la semaine commencée
  if (quoi === "total" && p.relais?.fin && Number(p.relais.prix) !== T) { const j = (x) => new Date(x + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(/^1 /, "1er "), P = Number(p.relais.prix); return { ...base, montant: P, reste: 0, jours: 30, lignes: [{ l: "Relais", d: `Du ${j(p.relais.debut)} au ${j(p.relais.fin)}, passation comprise. Le bon signé allait jusqu’au ${j(p.relais.prevue)}.`, q: 1, pu: P }], totaux: [["Total", eur(P)]] }; }
  if (quoi === "total") return { ...base, montant: cent((T || m) - (so?.total ?? 0)), reste: 0, jours: 30, lignes: T ? une : mois, totaux: so ? [["Total de la commande", eur(T)], [`${sl}, facturée${so.n > 1 ? "s" : ""} à part`, `moins ${eur(so.total)}`], ["Total", eur(cent(T - so.total))]] : [["Total", eur(T || m)]] };
  if (quoi === "suivi") return { ...base, montant: Number(o.montant ?? m), reste: 0, lignes: mois.map((x) => ({ ...x, l: `${x.l}, ${moisFr(o.payee_le)}` })), totaux: [["Total", eur(o.montant ?? m)]] };
  throw new Error("facture inconnue : " + quoi);
}
