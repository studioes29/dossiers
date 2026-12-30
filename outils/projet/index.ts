// Suivi de projet (Studio ES et Fill) : la page unique du client (https://dossiers.studioes.fr/projet/#<jeton>), les
// mails du suivi, les alertes à Ewen et les rendez-vous cal.com. Source : dossiers/outils/projet/ (dépôt studioes29/dossiers).
//   POST {action, jeton, …}  depuis la page du client : lire, accepter, fil, question, cadrage, relire, suivi
//   POST ?cal                 depuis cal.com : réservation, report, annulation
//   POST {action:"entrer", jeton}  depuis l'espace Fill : le lien personnel ouvre la session du référent, sans mot de passe
//   POST {action:"espace_brief", brief}  (session du référent) : le brief de lancement, demandes et fichiers compris
//   POST {action:"relever"}  (jeton pilote) : les réponses par mail rejoignent la conversation (courrier.ts)
//   POST {action:"facturer_fill", organisation} (clé serveur, fonction « notifier ») : les factures réglées à joindre au mail des unités
//   POST {action:"tournee"}  (jeton pilote) : alertes à Ewen, mails dus, paiements à confirmer, rappels internes
// Un mail automatique ne part que si Ewen a validé son modèle dans Hors-champ (table projet_modele).
import { envoyerSmtp } from "https://raw.githubusercontent.com/studioes29/fill/9b1d63fcc724505199a78f6c3ada8a5998a35042/supabase/functions/_partage/smtp.ts";
import Stripe from "npm:stripe@17.7.0";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import * as PDF from "npm:pdf-lib@1.17.1";
import fontkit from "npm:@pdf-lib/fontkit@1.1.1";
import { devisPdf } from "./devis-pdf.js";
import { signerPdf } from "./signe-pdf.js";
import { facturePdf } from "./facture-pdf.js";
import { factureDe } from "./facturer.js";
import { cheminsDe, lireDemande, pointRelais, vueRelais } from "./relais.js";
import { identifiant } from "./identifiants.ts";
import { fermeDe, planDe, calendrierDe, ancre, acompteDe, alerteDe, eur, jourFr, MAILS, mailDe, objetDe, PAGE, enDates, enEspace, lienEspace, nDates, plusJours, plusOuvres, prixDe, soireeDe, soldeDe, suiviDe } from "./mails.js";

const lire = (nom: string) => { const v = Deno.env.get(nom); if (!v) return undefined; if (!v.trim().startsWith("{")) return v; try { const o = JSON.parse(v); return o.default ?? Object.values(o)[0]; } catch { return undefined; } };
const CLE = (lire("CLE_SECRETE") ?? lire("SUPABASE_SECRET_KEY") ?? lire("SUPABASE_SECRET_KEYS") ?? lire("SUPABASE_SERVICE_ROLE_KEY") ?? "") as string;
const sb = createClient(Deno.env.get("SUPABASE_URL")!, CLE, { auth: { persistSession: false } });
const EWEN = Deno.env.get("ALERTE_EMAIL") ?? "contact@studioes.fr";
const ORIGINE = "https://dossiers.studioes.fr", ORIGINE_FILL = "https://fill.studioes.fr";
const cors = { "Access-Control-Allow-Origin": ORIGINE, "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Max-Age": "86400", Vary: "Origin" };
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const net = (s: unknown, n = 300) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, " ").trim().slice(0, n);
const stripe = () => new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "");
type P = any;

// signature en ligne : le devis tel que signé est figé en texte, avec son empreinte SHA-256, pour servir de preuve.
// CGV : la version en ligne au moment de l'accord, à changer ici en même temps que sur les sites.
const CGV: Record<string, string> = { studio: "2026-12-23", fill: "2026-12-27" };
const empreinte = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map((o) => o.toString(16).padStart(2, "0")).join("");
const courte = (h: unknown) => h ? String(h).slice(0, 16).toUpperCase().replace(/(.{4})(?=.)/g, "$1 ") : null;

const enB64 = (o: Uint8Array) => { let t = ""; for (let i = 0; i < o.length; i += 8192) t += String.fromCharCode(...o.subarray(i, i + 8192)); return btoa(t); };
const pdfDe = async (p: P) => { const r = await devisPdf(p, PDF, (fontkit as any).default ?? fontkit); return { nom: r.nom, contenu: enB64(r.octets) }; };

// le bon à tirer en PDF : la pièce préparée avec la version reçoit le nom et la date à la première lecture qui suit la signature
const signerBat = async (x: any) => { if (x?.livrable !== "bat-signe" || !x.chemin) return x;
  const { data: p } = await sb.from("projet").select("suivi").eq("id", x.projet_id).maybeSingle(), v = (p?.suivi?.versions ?? []).filter((q: any) => q.etape === "bat").at(-1); if (v?.reponse !== "ok") return x;
  const { data: f } = await sb.storage.from("fichiers").download(x.chemin); if (!f) return x;
  const o = await signerPdf(new Uint8Array(await f.arrayBuffer()), { nom: v.par || p!.suivi?.accord?.nom || "", le: v.repondu_le }, PDF, (fontkit as any).default ?? fontkit), chemin = x.chemin.replace(/[^/]+$/, "signe/bon-a-tirer-signe.pdf");
  const { error } = await sb.storage.from("fichiers").upload(chemin, o, { contentType: "application/pdf", upsert: true }); if (error) throw new Error(error.message);
  await sb.from("hc_piece").update({ chemin, livrable: "bat-fini", taille: o.length }).eq("id", x.id); return { ...x, chemin, livrable: "bat-fini", taille: o.length }; };
// joint au mail quand il passe partout ; au-delà de 9 Mo, le lien de la page suffit
const batJoint = async (p: P) => { const v = (p.suivi?.versions ?? []).filter((q: any) => q.etape === "bat").at(-1), i = /[?&]i=([0-9a-f-]{36})/.exec(String(v?.lien ?? ""))?.[1]; if (!i) return null;
  const { data } = await sb.from("hc_piece").select("id, projet_id, mime, livrable, chemin, taille").eq("id", i).eq("projet_id", p.id).maybeSingle(), x = await signerBat(data); if (x?.mime !== "application/pdf" || !x.chemin || Number(x.taille) > 9e6) return null;
  const { data: f } = await sb.storage.from("fichiers").download(x.chemin); return f ? { name: `Bon à tirer ${v.reponse === "ok" ? "signé" : "à relire"}, ${String(p.structure ?? "votre saison").replace(/[\\/:*?"<>|]/g, " ")}.pdf`, content: enB64(new Uint8Array(await f.arrayBuffer())) } : null; };

const noter = (p: P, cle: string, qui: string, texte: string, detail: unknown = {}, alerte = true) => sb.rpc("projet_noter", { p: p.id, p_cle: cle, p_qui: qui, p_texte: texte, p_detail: detail, p_alerte: alerte });
const faits = async (id: string) => new Set(((await sb.from("projet_evenement").select("cle").eq("projet_id", id)).data ?? []).map((x: any) => x.cle));
const suivre = async (p: P, s: Record<string, unknown>) => { p.suivi = { ...p.suivi, ...s }; await sb.from("projet").update({ suivi: p.suivi, maj: new Date().toISOString() }).eq("id", p.id); };
const prevoir = async (p: P, cle: string, jours = 0) => { let quand = new Date();
  if (jours) { const { data } = await sb.rpc("ajouter_ouvres", { j: quand.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), n: jours }); quand = new Date(`${data}T09:07:00Z`); }
  await sb.from("projet_mail").insert({ projet_id: p.id, cle, prevu: quand.toISOString() }); };
// ---- factures : numéro pris dans la base (facture_emettre), PDF fabriqué ici puis rangé, jamais refait
const facturesDe = async (p: P) => { const { data } = await sb.from("facture_emise").select("id, num, quoi, montant, date, echeance, payee_le, moyen").eq("projet_id", p.id).order("cree"); p.factures = data ?? []; return p.factures; };
const pdfFacture = async (id: string) => {
  const { data: x } = await sb.from("facture_emise").select("*").eq("id", id).single();
  if (!x.pdf) { const { pdf: _, ...X } = x, r = await facturePdf(X, PDF, (fontkit as any).default ?? fontkit); const { error } = await sb.rpc("facture_ranger", { p_id: id, p_b64: enB64(r.octets) }); if (error) throw new Error(error.message); }
  const { data, error } = await sb.rpc("facture_pdf", { p_id: id }); if (error || !data?.b64) throw new Error(error?.message ?? "PDF absent"); return { nom: data.nom, contenu: data.b64 }; };
// rend la facture, ou null si elle ne peut pas partir (RIB pas encore saisi) : la tournée réessaie
const emettre = async (p: P, quoi: string, o: Record<string, unknown> = {}) => {
  await facturesDe(p); const { data, error } = await sb.rpc("facture_emettre", { d: factureDe(p, quoi, o) });
  if (error) throw new Error(error.message);
  if (data?.manque) { p.sans_rib = data.manque === "rib"; if (p.sans_rib && !(await faits(p.id)).has("rappel_rib")) await noter(p, "rappel_rib", "auto", "Sa facture attend ton RIB : saisis-le dans Hors-champ, « Mes factures », elle part aussitôt."); return null; }
  await pdfFacture(data.id).catch((e) => console.error("pdf facture", e)); await facturesDe(p); return data; };
// une facture ne part ni la nuit ni tard le soir : entre 20 h et 8 h, elle attend 8 heures
const jourOuvert = (d: Date, essai?: boolean) => { if (essai) return d; for (let n = 0; n < 60; n++) { const h = Number(new Date(d.getTime() + n * 9e5).toLocaleTimeString("fr-FR", { hour: "2-digit", timeZone: "Europe/Paris" }).slice(0, 2)); if (h >= 8 && h < 20) return n ? new Date(d.getTime() + n * 9e5) : d; } return d; };
const prevoirUne = async (p: P, cle: string, quand = new Date()) => { const { count } = await sb.from("projet_mail").select("id", { count: "exact", head: true }).eq("projet_id", p.id).eq("cle", cle).neq("statut", "annule"); if (count) return false; await sb.from("projet_mail").insert({ projet_id: p.id, cle, prevu: quand.toISOString() }); return true; };
const annuler = (p: P, motif: string) => sb.from("projet_mail").update({ statut: "annule" }).eq("projet_id", p.id).eq("statut", "prevu").like("cle", motif);

// ce que la page du client a le droit de connaître
const joints = async (id: string) => (await sb.from("hc_piece").select("id, nom").eq("projet_id", id).eq("genre", "jointe").order("cree")).data ?? [];
// la saison et ses soirées photo : deux pages, reliées l'une à l'autre
const liees = async (p: P) => { const par = p.suivi?.parent; if (!par && p.proc !== "saison") return []; const q = sb.from("projet").select("jeton, objet, proc, suivi"), { data } = par ? await q.eq("id", par) : await q.eq("suivi->>parent", p.id).order("cree"); return (data ?? []).map((x: any) => ({ jeton: x.jeton, objet: x.objet ?? objetDe(x), date: x.suivi?.date ?? null, proc: x.proc })); };
// les questions touchées dans la messagerie, avec leur réponse automatique : relues avec le fil, comptées dans Hors-champ
const autoDe = async (p: P) => ((await sb.from("question_auto").select("id, le, cle, question, reponse").eq("projet_id", p.id).order("id", { ascending: false }).limit(40)).data ?? []).reverse().map((x: any) => ({ id: x.id, le: new Date(x.le).toISOString(), cle: x.cle, q: x.question, r: x.reponse }));
const filDe = async (p: P) => ((await sb.rpc("projet_fil", { p: p.id })).data ?? []) as any[];
// le déroulé détaillé est montré aux vrais clients une fois son modèle validé dans Hors-champ
const planOk = async (p: P) => !!p.essai || !!(await sb.from("projet_modele").select("valide").eq("cle", "plan").maybeSingle()).data?.valide;
/* « dix dates » : la page montre chaque date avec sa photo. Celle que le client a déposée passe avant celle relevée pour lui. */
const auJour = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
const datesVue = async (p: P, f: Set<string>) => { const s = p.suivi ?? {}, { data } = await sb.from("hc_piece").select("id, livrable").eq("projet_id", p.id).eq("genre", "jointe").like("livrable", "photo-%").order("cree"), ph = new Map((data ?? []).map((x: any) => [x.livrable, `${Deno.env.get("SUPABASE_URL")}/functions/v1/projet?i=${x.id}&p=1`]));
  const avec = (L: any[]) => L.map((q: any) => ({ ...q, photo: ph.get("photo-" + q.id) ?? q.photo ?? null })), ouvert = !f.has("cadrage");
  return { dates: avec(s.dates ?? []), ...(ouvert ? { programme: avec(s.programme ?? []), identite: s.identite ?? null, brief: s.brief ?? null, apercu: s.apercu ?? null } : {}), suite: s.suite ?? null, suivante: s.suivante ?? null, suite_recu: s.suite_recu ?? null, garde: !!s.garde }; };
/* la page d'un projet livré se ferme au bout d'un moment ; un message d'Ewen ou une nouvelle livraison la rouvre. Rien n'est supprimé. */
const fermeture = async (p: P): Promise<string | null> => { if (p.marque !== "studio") return null; const { data: L } = await sb.from("projet_evenement").select("cle, qui, le").eq("projet_id", p.id).or("cle.eq.livraison,qui.eq.toi,cle.eq.question").order("le", { ascending: false }).limit(200); if (!L?.some((x: any) => x.cle === "livraison")) return null; return fermeDe(p, jourDe(L[0].le)); };
const jourDe = (d: string) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
const vue = async (p: P, f: Set<string>) => { const s = p.suivi ?? {}, DT = enDates(p), avant = DT && !f.has("accord") && !f.has("acompte"), depart = avant ? [plusOuvres(auJour(), 2), p.devis?.jusquau].filter(Boolean).sort()[0] : null, [, FIL, JO, LI, PO, DX, fermee, AU] = await Promise.all([facturesDe(p), filDe(p), joints(p.id), liees(p), planOk(p), DT ? datesVue(p, f) : {}, fermeture(p), autoDe(p)]); return { fil: FIL, auto: AU, ...(enEspace(p) ? { espace: lienEspace(p) } : {}), ...(depart ? { depart } : {}), /* onglets de la page : validés le 24 déc. 2026, pour tous */ menu: true, plan: PO || DT ? avant ? planDe(p, depart!) : planDe(DT && !s.calendrier && s.calendrier_propose ? { ...p, suivi: { ...s, calendrier: s.calendrier_propose } } : p) : [], factures: p.type_client === "public" && !f.has("facture") ? [] : p.factures, fichiers: JO,
  marque: p.marque, proc: p.proc, domaine: p.proc === "pret" ? p.champs?.domaine || null : null, site: p.proc === "pret" && p.champs?.site ? `https://studioes.fr/votre-site/?${p.champs.site}` : null, structure: p.structure, contact: p.contact, fonction: p.fonction, email: p.email, adresse: p.adresse, type_client: p.type_client, siret: p.siret,
  objet: objetDe(p), devis: p.devis, acompte: acompteDe(p), soiree: p.suivi?.accord?.fois ? null : soireeDe(p), liees: LI, etapes: [...f].filter((x) => !/^(fiche|rappel_|facture_prete|reponse|veille|retard|retenu|soir_|page_|fichiers|programmation)/.test(x as string)),
  suivi: { accord: s.accord ? { mode: s.accord.mode, le: s.accord.le, fois: s.accord.fois, nom: s.accord.nom ?? null, fonction: s.accord.fonction || null, cgv: typeof s.accord.cgv === "string" ? s.accord.cgv : null, preuve: courte(s.accord.empreinte) } : null, paye: s.paye ?? null, cadrage: s.cadrage ?? null, calendrier: s.calendrier ?? null, versions: s.versions ?? [], livraison: s.livraison ?? null, documents: s.documents ?? [], date: s.date ?? null, lieu: s.lieu ?? null, soir: s.soir ?? null, ferme: fermee ?? null, mensuel: suiviDe(p) ? { mode: suiviDe(p), actif: !!s.suivi_abo, fin: s.suivi_fin ?? null, proche: finSuivi(), reste: !!s.suivi_reste } : null, jalon: s.jalon ?? null, fil_vu: s.fil_vu ?? null, parent: !!s.parent, ...DX } }; };

async function confirmer(p: P, session: string) {
  if (!/^cs_(live|test)_[A-Za-z0-9]{10,}$/.test(session) || session !== p.suivi?.session) return false;
  if (p.suivi?.paye) return true;
  const st = stripe(), s = await st.checkout.sessions.retrieve(session);
  if (s.payment_status !== "paid") { if (s.status === "expired") { await suivre(p, { session: null }); const f = await faits(p.id); if (!f.has("page_quittee")) { await noter(p, "page_quittee", "client", "Page de paiement quittée sans régler.", {}); await prevoir(p, "rappel_accord"); } } return false; }
  const paye = (s.amount_total ?? 0) / 100;
  // le suivi mensuel : déjà dans l'abonnement si le paiement est étalé, sinon la carte est gardée pour la mise en ligne
  const garde = s.subscription ? { suivi_abo: String(typeof s.subscription === "string" ? s.subscription : s.subscription.id) } : s.customer && suiviDe(p) ? { carte: String(typeof s.customer === "string" ? s.customer : s.customer.id) } : {};
  const { data: pris } = await sb.from("projet").update({ suivi: { ...p.suivi, paye, paye_le: new Date().toISOString(), ...garde } }).eq("id", p.id).is("suivi->paye", null).select("id").maybeSingle();
  if (!pris) return true;
  p.suivi = { ...p.suivi, paye, ...garde };
  const fois = Number(p.suivi?.accord?.fois ?? 0), abo = s.subscription ? String(typeof s.subscription === "string" ? s.subscription : s.subscription.id) : "";
  let souci = "";
  if (fois > 1 && abo) {
    // les mensualités s'arrêtent seules après la dernière, le suivi mensuel continue (même calendrier que la fonction « mise-en-ligne »)
    const total = Number(p.devis.total), mens = Math.floor(total * 100 / fois) / 100, suivi = Number(p.devis.mensuel ?? 0); let fin: string | null = null;
    try {
      const sub = await st.subscriptions.retrieve(abo, { expand: ["items.data.price.product"] });
      const d = new Date(sub.start_date * 1000); d.setUTCMonth(d.getUTCMonth() + fois); fin = d.toISOString();
      const role = (it: any) => it.price.product?.metadata?.role ?? "";
      const ligne = (it: any) => ({ quantity: it.quantity ?? 1, price_data: { currency: "eur", product: it.price.product.id, unit_amount: it.price.unit_amount ?? 0, recurring: { interval: "month" as const } } });
      const tous = sub.items.data.map(ligne), seul = sub.items.data.filter((it: any) => role(it) === "suivi").map(ligne);
      const sch = await st.subscriptionSchedules.create({ from_subscription: sub.id });
      await st.subscriptionSchedules.update(sch.id, seul.length
        ? { end_behavior: "release", proration_behavior: "none", phases: [{ items: tous, start_date: sch.phases[0].start_date, iterations: fois, proration_behavior: "none" }, { items: seul, proration_behavior: "none" }] }
        : { end_behavior: "cancel", proration_behavior: "none", phases: [{ items: tous, start_date: sch.phases[0].start_date, iterations: fois, proration_behavior: "none" }] });
    } catch (e) { console.error("calendrier", e); souci = ` À régler dans Stripe : l'arrêt des mensualités de l'abonnement ${abo} après la ${fois}e échéance n'a pas pu être programmé.`; }
    // le webhook Stripe s'appuie sur cette ligne pour annoncer chaque échéance suivante
    await sb.from("acompte").insert({ id: s.metadata?.acompte, devis: p.devis.num, dossier: "projet", structure: p.structure, nom: p.contact, email: p.email, particulier: false, total_ponctuel: total, montant: 0, mensuel: mens, suivi, engagement: fois, statut: "paye", paye_le: new Date().toISOString(), stripe_abonnement: abo, fin_engagement: fin });
  }
  const fac = await emettre(p, fois > 1 ? "echeance" : p.marque === "fill" ? "commande" : "acompte", { payee_le: p.suivi.paye_le ?? new Date().toISOString(), montant: paye, n: 1, fois, mens: fois > 1 ? Math.floor(Number(p.devis.total) * 100 / fois) / 100 : 0, suffixe: fois > 1 ? "1" : "" }).catch((e) => { console.error("facture", e); return null; });
  await noter(p, "acompte", "client", `Devis accepté, ${eur(paye)} réglés par carte${fois > 1 ? ` (première de ${fois} mensualités)` : ""}. ${fac ? ` Facture ${fac.num} jointe à sa confirmation.` : " Sa facture n'est pas partie : je réessaie."}${souci}`);
  if (fac) await noter(p, "facture_a", "auto", `Facture ${fac.num} émise, ${eur(fac.montant)}, réglée par carte.`, {}, false);
  await prevoir(p, "confirme"); await prevoir(p, "rappel_cadrage1", 3); await prevoir(p, "rappel_cadrage2", 8);
  return true;
}

// ---- suivi mensuel d'un site ou d'un outil : il commence à la mise en ligne, sur la carte de la commande
const SUIVI_NOM = "Suivi mensuel : hébergement, sauvegardes, sécurité";
const suiviActif = async (p: P, abo: string) => {
  await suivre(p, { suivi_abo: abo, session_suivi: null });
  // le webhook Stripe s'appuie sur cette ligne pour annoncer chaque échéance suivante
  const { error } = await sb.from("acompte").insert({ id: p.id, devis: p.devis.num, dossier: "projet", structure: p.structure, nom: p.contact, email: p.email, particulier: p.type_client === "particulier", total_ponctuel: 0, montant: 0, mensuel: 0, suivi: Number(p.devis.mensuel), engagement: null, statut: "paye", paye_le: new Date().toISOString(), stripe_abonnement: abo });
  if (error) console.error("acompte suivi", error.message);
  const fs = await emettre(p, "suivi", { payee_le: new Date().toISOString(), suffixe: "1" }).catch((e) => { console.error("facture", e); return null; });
  await noter(p, "suivi_actif", "auto", `Suivi activé : ${eur(p.devis.mensuel)} par mois sur sa carte.${fs ? ` Facture ${fs.num} jointe au mail.` : ""}`); await prevoir(p, "suivi");
};
const metaSuivi = (p: P) => ({ type: "acompte", acompte: p.id, projet: p.id, devis: String(p.devis.num ?? ""), dossier: "projet", engagement: "0" });
async function activerSuivi(p: P) {
  const st = stripe(), carte = (await st.paymentMethods.list({ customer: p.suivi.carte, type: "card", limit: 1 })).data[0];
  if (!carte) throw new Error("aucune carte gardée");
  const produit = await st.products.create({ name: SUIVI_NOM, metadata: { role: "suivi", projet: p.id } }, { idempotencyKey: `suivi-produit-${p.id}` });
  const abo = await st.subscriptions.create({ customer: p.suivi.carte, default_payment_method: carte.id, off_session: true, payment_behavior: "error_if_incomplete", description: `Studio ES, devis ${p.devis.num} : suivi mensuel`,
    items: [{ price_data: { currency: "eur", product: produit.id, unit_amount: Math.round(Number(p.devis.mensuel) * 100), recurring: { interval: "month" } } }], metadata: metaSuivi(p) }, { idempotencyKey: `suivi-${p.id}` });
  await suiviActif(p, abo.id);
}
async function confirmerSuivi(p: P, session: string) {
  if (!/^cs_(live|test)_[A-Za-z0-9]{10,}$/.test(session) || session !== p.suivi?.session_suivi || p.suivi?.suivi_abo) return;
  const s = await stripe().checkout.sessions.retrieve(session);
  if (s.status === "expired") return suivre(p, { session_suivi: null });
  if (s.payment_status === "paid" && s.subscription) await suiviActif(p, String(typeof s.subscription === "string" ? s.subscription : s.subscription.id));
}

// chaque prélèvement suivant (mensualité ou suivi), annoncé par le webhook Stripe : une facture réglée, envoyée au client
// arrêter le suivi : un mois de préavis. Le mois déjà réglé est le dernier prélevé, l'hébergement est tenu jusqu'à la date.
// Des mensualités encore dues continuent : cet échéancier se reprend à la main chez Stripe, Ewen est prévenu.
const finSuivi = () => { const [a, m, j] = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }).split("-").map(Number), d = new Date(Date.UTC(a, m, j)); if (d.getUTCMonth() !== m % 12) d.setUTCDate(0); return d.toISOString().slice(0, 10); };
async function arreterSuivi(p: P, qui: string, voulue?: unknown, mot = "") {
  if (!suiviDe(p) || p.suivi?.suivi_fin) return;
  const fin = /^\d{4}-\d{2}-\d{2}$/.test(String(voulue ?? "")) && String(voulue) > new Date().toISOString().slice(0, 10) ? String(voulue) : finSuivi(), abo = p.suivi?.suivi_abo; let note = "", reste = false;
  if (abo) {
    const fois = Number(p.suivi?.accord?.fois ?? p.champs?.fois ?? 0), { count } = await sb.from("facture_emise").select("id", { count: "exact", head: true }).eq("projet_id", p.id).eq("quoi", "echeance");
    if (fois > 1 && (count ?? 0) < fois) { reste = true; note = ` Il lui reste ${fois - (count ?? 0)} mensualité${fois - (count ?? 0) > 1 ? "s" : ""} : retire seulement la ligne « suivi » de son abonnement chez Stripe.`; }
    else try { await stripe().subscriptions.update(abo, { cancel_at_period_end: true }); note = " Plus aucun prélèvement."; }
    catch (e) { console.error("arrêt suivi", e); note = " Stripe n'a pas répondu : arrête son prélèvement à la main."; }
  } else if (suiviDe(p) === "facture") note = " La dernière facture court jusqu'à cette date.";
  await suivre(p, { suivi_fin: fin, suivi_reste: reste || null });
  await noter(p, "resiliation", qui, `${qui === "client" ? "Il arrête le suivi" : "Suivi arrêté"} : fin le ${jourFr(fin, true)}.${note}`, mot ? { message: mot } : {}, qui === "client" || /Stripe/.test(note)); await prevoir(p, "suivi_fin");
}
async function garderSuivi(p: P, qui: string) {
  const fin = p.suivi?.suivi_fin; if (!fin || fin < new Date().toISOString().slice(0, 10)) return; let note = "", abo = p.suivi?.suivi_abo ?? null;
  if (abo && !p.suivi?.suivi_reste) try { const s = await stripe().subscriptions.retrieve(abo); if (s.status === "canceled") { abo = null; note = " Le prélèvement était déjà clos : il le réactive depuis sa page."; } else await stripe().subscriptions.update(abo, { cancel_at_period_end: false }); }
  catch (e) { console.error("reprise suivi", e); note = " Stripe n'a pas répondu : vérifie son prélèvement."; }
  await suivre(p, { suivi_fin: null, suivi_reste: null, suivi_abo: abo, ...(abo ? {} : { carte: null }) }); await annuler(p, "suivi_fin");
  await noter(p, "poursuite", qui, `Le suivi continue, la fin prévue le ${jourFr(fin, true)} est annulée.${note}`, {}, qui === "client" || !!note);
}

async function prelevement(b: any) {
  const uuid = (x: unknown) => /^[0-9a-f-]{36}$/.test(String(x ?? "")) ? String(x) : null; let id = uuid(b.projet), p: P = null;
  // un site « déjà fait » commandé en ligne : sa fiche se retrouve par la commande
  if (id) p = (await sb.from("projet").select("*").eq("id", id).maybeSingle()).data;
  else if (uuid(b.acompte)) { const { data: c } = await sb.from("site_commande").select("id").eq("acompte_id", uuid(b.acompte)).maybeSingle(); if (c) p = (await sb.from("projet").select("*").eq("ref", `site:${c.id}`).maybeSingle()).data; }
  if (!p) return { ok: false };
  const M = Math.round(Number(b.montant) * 100) / 100, ref = net(b.facture, 80); if (!(M > 0) || !/^in_[A-Za-z0-9]+$/.test(ref)) return { ok: false };
  const f0 = Number(p.suivi?.accord?.fois ?? p.champs?.fois ?? 0), fois = f0 > 1 ? f0 : 0, mens = fois ? Math.floor(Number(p.devis.total) * 100 / fois) / 100 : 0, { data: deja } = await sb.from("facture_emise").select("cle").eq("projet_id", p.id).eq("quoi", "echeance"), n = (deja ?? []).filter((x: any) => !x.cle.endsWith(ref)).length + 1;
  const f = await emettre(p, fois && n <= fois && M >= mens ? "echeance" : "suivi", { payee_le: new Date().toISOString(), montant: M, n, fois, mens, suffixe: ref });
  if (!f || f.deja) return { ok: !!f };
  await sb.from("projet_mail").insert({ projet_id: p.id, cle: "facture_mois", prevu: new Date().toISOString() });
  await noter(p, "facture_mois", "auto", `Prélèvement de ${eur(M)} reçu, facture ${f.num} envoyée.`); return { ok: true, num: f.num };
}

/* « Voir mon devis », depuis un dossier de saison (assets/lancer.js) : le dossier est relu et déchiffré ici avec la clé du lien, le calcul
   est refait ici. La fiche s'ouvre avec ses dates et son devis déjà émis, la prospection de cette adresse s'arrête, Ewen est prévenu. */
const MOISD: Record<string, number> = { "janv.": 1, "févr.": 2, mars: 3, "avr.": 4, mai: 5, juin: 6, "juil.": 7, "août": 8, "sept.": 9, "oct.": 10, "nov.": 11, "déc.": 12 };
const deB64 = (t: string) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function lireDossier(slug: string, cle: string) {
  const r = await fetch(`${ORIGINE}/${slug}/data.json`, { cache: "no-store" }); if (!r.ok) return null; const j = await r.json(); if (!j.enc) return { ...j, clair: true };
  try { const k = await crypto.subtle.importKey("raw", deB64(cle), "AES-GCM", false, ["decrypt"]); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(j.iv) }, k, deB64(j.ct)))); } catch { return null; }
}
async function depuisDossier(b: any) {
  const slug = String(b.dossier ?? ""), non = (erreur: string, s = 400) => json({ erreur }, s), entier = (v: unknown, a: number, z: number) => Math.min(z, Math.max(a, Math.round(Number(v)) || 0));
  if (!/^[a-z0-9][a-z0-9-]{2,80}$/.test(slug)) return non("Ce dossier n'est plus en ligne. Écrivez à contact@studioes.fr.", 404);
  const structure = net(b.structure, 120), contact = net(b.contact, 80), fonction = net(b.fonction, 80), email = net(b.email, 160).toLowerCase(), type = b.type_client === "public" ? "public" : "prive"; let coord: Record<string, unknown> = {};
  if (structure.length < 2 || contact.length < 3) return non("Il manque votre nom ou celui de votre établissement."); if (!/^[^@\s,;]+@[^@\s,;]+\.[a-z]{2,}$/.test(email)) return non("Vérifiez votre adresse mail : le devis y part aussi.");
  const { data: deja } = await sb.from("projet").select("id, email, jeton, devis, cree, projet_evenement(cle)").eq("source", "dossier:" + slug).gte("cree", new Date(Date.now() - 30 * 864e5).toISOString()).order("cree", { ascending: false });
  if ((deja ?? []).filter((x: any) => Date.parse(x.cree) > Date.now() - 864e5).length >= 6) return non("Plusieurs devis viennent d'être ouverts depuis ce dossier. Écrivez à contact@studioes.fr, je vous réponds.", 429);
  const L = await lireDossier(slug, String(b.cle ?? "")); if (!L || !Array.isArray(L.dates)) return non("Lien incomplet : utilisez le lien reçu par e-mail.", 403);
  const K = L.client; if (K && structure === net(K.nom, 120) && type === K.type) coord = { siret: String(K.siret ?? "").replace(/\D/g, "") || null, adresse: net(K.adresse, 300) || null };
  const saison = !!Number(b.saison), voulues = new Set(Array.isArray(b.dates) ? b.dates.map(String).slice(0, 40) : []), choisies = L.dates.filter((q: any) => voulues.has(q.id)), photo = entier(b.photo, 0, 9), cahiers = saison ? entier(b.cahiers, 0, 12) : 0;
  const n = Math.max(10, saison ? entier(b.nb, 10, 40) : choisies.length + entier(b.plus, 0, 30)), prixDates = 1490 + (n - 10) * 75, NBR = ["", "Une", "Deux", "Trois", "Quatre", "Cinq", "Six", "Sept", "Huit", "Neuf"];
  const lignes = [ ...(saison ? [{ l: "Brochure de saison", p: 1490, q: 1 }, ...(cahiers ? [{ l: cahiers > 1 ? `${cahiers} cahiers de quatre pages` : "Cahier de quatre pages", p: 180 * cahiers, q: 1 }] : []), { l: `Déclinaisons, ${n} événements`, p: prixDates, q: 1 }]
      : [{ l: `Habillage de la saison et déclinaisons pour ${n} événements`, p: prixDates, q: 1, d: `L'habillage\n• Tiré de l'identité de votre brochure\n• Gabarits gardés pour les dates suivantes\nPour chaque date\n• Affiche A3 et publication\n• Story, bannière, visuel d'écran${n > 10 ? `\nLe prix\n• ${eur(1490)} pour l'habillage et dix dates\n• ${NBR[n - 10] || n - 10} date${n > 11 ? "s" : ""} de plus, à ${eur(75)}` : ""}` }]),
    ...(photo ? [{ l: `Photographie de scène, ${photo > 1 ? photo + " soirées" : "une soirée"}`, p: 350 * photo, q: 1 }] : [])];
  // ses dates, sa brochure et trois affiches du dossier : le brief est déjà rempli à la signature
  const auj = auJour(), an = Number(auj.slice(0, 4)), J3 = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  const programme = L.clair ? [] : L.dates.map((q: any) => { const m = MOISD[q.m], j = parseInt(String(q.n)); if (!m || !j) return null; const y = [an, an + 1].find((y) => { const d = new Date(Date.UTC(y, m - 1, j)); return J3[d.getUTCDay()] === q.j && d.toISOString().slice(0, 10) >= auj; }); return y ? { id: String(q.id), t: net(q.nom, 120), d: `${y}-${String(m).padStart(2, "0")}-${String(j).padStart(2, "0")}`, h: net(q.h, 20), g: net(q.g, 40), on: saison || voulues.has(q.id) } : null; }).filter(Boolean);
  const suivi: Record<string, unknown> = { mot: "Voici le devis que vous venez de composer depuis votre dossier de saison. Sur la page, chaque ligne dit ce qu’elle comprend.", ...(!saison && programme.length ? { programme, garde: !!b.garde, dossier: `${slug}/#k=${net(b.cle, 80)}` } : {}) };
  // même personne, même dossier, rien de signé : son devis est mis à jour, pas doublé
  const pris = (deja ?? []).find((x: any) => x.email === email && !x.projet_evenement.some((e: any) => e.cle === "accord" || e.cle === "acompte")) as any; let id = pris?.id;
  const objet = saison ? "votre saison 2027-2028" : `vos ${n === 10 ? "dix" : n} dates`, { data: sq } = await sb.from("sequence_message").select("sequence(fiche, email)").like("corps", `%dossiers.studioes.fr/${slug}/%`).limit(1), S = (sq?.[0] as any)?.sequence;
  if (id) { await sb.from("projet").update({ structure, contact, fonction, type_client: type, objet, ...coord, devis: { num: pris.devis?.num, ...(await sb.rpc("projet_devis", { l: lignes })).data }, maj: new Date().toISOString() }).eq("id", id); }
  else { const { data: c, error } = await sb.from("projet").insert({ marque: "studio", proc: "saison", entree: "dossier", structure, contact, fonction, email, type_client: type, objet, ...coord, message: "Devis composé depuis son dossier de saison.", source: "dossier:" + slug, devis: (await sb.rpc("projet_devis", { l: lignes })).data, fiche_hc: S?.fiche ?? null, essai: (await sb.rpc("projet_essai", { e: email })).data === true, suivi: suivi.programme ? { programme: suivi.programme } : {} }).select("id").single(); if (error) throw new Error(error.message); id = c.id; }
  const { data: p } = await sb.from("projet").select("*").eq("id", id).single();
  if (!L.clair && !p.suivi?.apercu) { const ranger = async (nom: string, uri: unknown) => { const m = /^data:(image\/(?:webp|png|jpeg));base64,(.+)$/.exec(String(uri ?? "")); if (!m) return null; let h = "\\x"; for (const o of deB64(m[2])) h += o.toString(16).padStart(2, "0"); const { data } = await sb.from("hc_piece").insert({ projet_id: id, genre: "version", nom, mime: m[1], octets: h, livrable: nom }).select("id").single(); return data ? `${Deno.env.get("SUPABASE_URL")}/functions/v1/projet?i=${data.id}` : null; };
    const pile = (L.pile ?? []).slice(0, 3), A = (await Promise.all(pile.map((k: string, i: number) => ranger(`apercu-${i + 1}`, L.images?.[k + "-affiche"])))).filter(Boolean), br = await ranger("brochure", L.images?.brochure);
    suivi.apercu = A; suivi.identite = { ...(p.suivi?.identite ?? {}), mot: L.court ?? null, img: br, couleurs: [...new Set(L.dates.map((q: any) => q.c).filter((c: any) => /^#[0-9a-f]{6}$/i.test(c)))].slice(0, 7) }; }
  await suivre(p, suivi); if (saison && p.suivi.programme) { delete p.suivi.programme; delete p.suivi.garde; await sb.from("projet").update({ suivi: p.suivi }).eq("id", id); }
  const { data: r } = await sb.rpc("projet_agir", { p: id, action: "devis", d: {} }); if (!r?.ok) throw new Error(r?.raison ?? "devis");
  await noter(p, "demande", "client", `${pris ? "Devis recomposé" : "Devis demandé"} depuis son dossier : ${saison ? "saison complète" : n + " dates"}${suivi.garde ? ", visuels du dossier gardés" : ""}, ${eur(lignes.reduce((a, x) => a + x.p, 0))}. Il l'a sous les yeux.`);
  if (!p.essai) for (const e of new Set([email, S?.email].filter(Boolean))) await sb.rpc("sequence_arreter", { p_email: e, p_statut: "repondu", p_raison: "a demandé son devis depuis son dossier" });
  return json({ lien: `${ORIGINE}/projet/#${p.jeton}` });
}

// ---- le relais : une seule page pour le client, du jour de son accord au dossier de passation (relais/, assets/relais.js)
const serveur = (fn: string, corps: unknown) => fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/${fn}`, { method: "POST", headers: { Authorization: `Bearer ${CLE}`, "Content-Type": "application/json" }, body: JSON.stringify(corps) }).then((r) => r.ok, () => false);
const seul = (t: Promise<unknown>) => { try { (globalThis as any).EdgeRuntime.waitUntil(t); } catch { /* hors de Supabase */ } };
// l'espace s'ouvre à la signature (ou au premier règlement par carte), sans mot de passe : relais ou formule à l'année
async function ouvrirRelais(p: P) {
  if (p.champs?.organisation || !p.suivi?.accord || !p.email || !enEspace(p)) return;
  let { data: id } = await sb.rpc("relais_compte", { p_email: p.email });
  if (!id) { const { data, error } = await sb.auth.admin.createUser({ email: p.email, email_confirm: true }); id = data?.user?.id;
    // deux passages au même moment : l'autre vient de créer le compte, on le reprend
    if (!id) { await new Promise((r) => setTimeout(r, 1200)); id = (await sb.rpc("relais_compte", { p_email: p.email })).data; if (!id) throw new Error(error?.message ?? "compte"); } }
  const { data: org, error } = await sb.rpc("espace_ouvrir", { p_projet: p.id, p_user: id }); if (error) throw new Error(error.message);
  const { data: q } = await sb.from("projet").select("champs, suivi").eq("id", p.id).single(); p.champs = q?.champs ?? { ...p.champs, organisation: org }; p.suivi = q?.suivi ?? p.suivi;
}
/* le lien personnel de l'espace : celui de ses mails. Il ouvre la session du référent, et l'espace s'il ne l'est pas encore. */
async function entrer(p: P) {
  if (!enEspace(p)) return json({ page: `${PAGE}${ancre(p)}` });
  await ouvrirRelais(p); const org = p.champs?.organisation; if (!org) return json({ erreur: "Votre espace s'ouvre. Réessayez dans une minute." }, 409);
  const { data: o } = await sb.from("organisation").select("statut").eq("id", org).maybeSingle(); if (!o || o.statut === "resiliee") return json({ erreur: "Cet espace est fermé. Écrivez à contact@studioes.fr." }, 404);
  const { data: R } = await sb.from("profil").select("email").eq("organisation_id", org).eq("role", "referent").eq("actif", true).order("creee").limit(1), email = R?.[0]?.email; if (!email) return json({ erreur: "Accès introuvable. Écrivez à contact@studioes.fr." }, 404);
  const { data, error } = await sb.auth.admin.generateLink({ type: "magiclink", email }); if (error || !data?.properties?.hashed_token) throw new Error(error?.message ?? "lien");
  return json({ token_hash: data.properties.hashed_token, type: "magiclink", email });
}
/* le brief de lancement : une seule version pour Fill à l'année et le relais. Il note les demandes, les canaux, qui valide, et range les fichiers. */
const CANB: Record<string, string> = { site: "site internet", facebook: "Facebook", instagram: "Instagram", newsletter: "lettre d’information", bulletin: "bulletin", panneau: "panneau lumineux", appli: "application", linkedin: "LinkedIn", google: "fiche Google" };
async function espaceBrief(req: Request, b: any) {
  const { data: u } = await sb.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "")); if (!u?.user) return json({ erreur: "Votre session s'est fermée. Rouvrez le lien de votre mail." }, 401);
  const { data: q } = await sb.from("profil").select("id, nom, role, actif, organisation_id").eq("id", u.user.id).maybeSingle(); if (!q?.actif || q.role !== "referent") return json({ erreur: "Le brief s'envoie depuis le compte du référent." }, 403);
  const { data: o } = await sb.from("organisation").select("*").eq("id", q.organisation_id).single(), { data: p } = await sb.from("projet").select("*").eq("champs->>organisation", o.id).order("cree", { ascending: false }).limit(1).maybeSingle(), B = b.brief ?? {}, av = o.brief, rel = o.formule === "relais", f = p ? await faits(p.id) : new Set();
  if (JSON.stringify(B).length > 40000) return json({ erreur: "Votre brief est trop long. Gardez l'essentiel, le reste s'écrit en message." }, 400);
  if (rel && (o.statut === "active" || f.has("prise"))) return json({ erreur: "Le relais a commencé. Écrivez-nous ce qui change." }, 409);
  const moi = B.moi ? 1 : 0, qui = net(B.qui, 120), mail = net(B.mail, 160).toLowerCase(), liste = (x: unknown, n: number) => (Array.isArray(x) ? x : []).slice(0, n);
  if (!moi && (qui.length < 3 || !/^[^@\s,;]+@[^@\s,;]+\.[a-z]{2,}$/.test(mail))) return json({ erreur: "Indiquez le nom et l'adresse mail de la personne qui valide." }, 400);
  // le premier jour d'un relais ; une visio déjà réservée l'a fixé avant le brief
  let jour: string | null = null; if (rel && p) { const { data: V } = await sb.rpc("relais_vue", { p_projet: p.id }); jour = /^\d{4}-\d{2}-\d{2}$/.test(String(B.jour ?? "")) ? String(B.jour) : V?.tot;
    if (jour !== p.suivi?.debut) { const { data: ok } = await sb.rpc("relais_jour_possible", { p_projet: p.id, p_jour: jour }); if (!ok) return json({ erreur: `Ce jour n'est pas possible. Choisissez un jour ouvré, au plus tôt le ${jourFr(V.tot)}.` }, 400); } }
  const auj = auJour(), dates = liste(B.dates, 20).map((x: any) => ({ t: net(x?.t, 140), d: /^\d{4}-\d{2}-\d{2}$/.test(String(x?.d ?? "")) && x.d >= auj ? String(x.d) : "" })).filter((x: any) => x.t.length > 2), deja = new Set((av?.dates ?? []).map((x: any) => x.t + "|" + x.d)), hors: string[] = [], n0 = dates.filter((x: any) => !deja.has(x.t + "|" + x.d));
  for (const x of n0) { const quand = x.d ? `le ${jourFr(x.d)} ${x.d.slice(0, 4)}` : "", L = lireDemande(`${x.t}${quand ? ", " + quand : ""}`, auj); const { data: idD, error } = await sb.rpc("brief_demander", { p_org: o.id, p_titre: L.titre, p_lignes: L.lignes, p_parution: L.parution, p_brief: x.t + (quand ? `, ${quand}.` : ".") });
    if (error) { console.error("espace_brief", error.message); hors.push(x.t + (quand ? `, ${quand}` : "")); } else if (o.statut === "active") seul(serveur("pilote", {}).then(() => serveur("notifier", { evenement: "depot", demande: idD }))); }
  // les fichiers sont déjà dans son espace ; logo, charte et photos sont aussi rangés à portée des créations
  const F: Record<string, any[]> = {}, pris = new Set(Object.values(av?.f ?? {}).flat().map((x: any) => x?.c)); let joint = 0;
  for (const k of ["cal", "charte", "photos", "cours"]) { F[k] = liste(B.f?.[k], 40).map((x: any) => ({ n: net(x?.n, 120), c: String(x?.c ?? "") })).filter((x: any) => x.n && x.c.startsWith(o.id + "/") && !x.c.includes(".."));
    if (p) for (const x of F[k].filter((x: any) => !pris.has(x.c)).slice(0, k === "photos" ? 12 : 8)) { const { data: d } = await sb.storage.from("fichiers").download(x.c); if (!d || d.size > 8e6) continue; const { error } = await sb.rpc("piece_ajouter", { p_projet: p.id, p_genre: "jointe", p_nom: (k === "charte" ? "Charte, " : k === "cal" ? "Calendrier, " : k === "cours" ? "Déjà en cours, " : "Photo, ") + x.n, p_mime: d.type || "application/octet-stream", p_b64: enB64(new Uint8Array(await d.arrayBuffer())), p_ordre: 0 }); if (!error) joint++; else console.error("brief fichier", error.message); } }
  const can = liste(B.can, 12).map(String).filter((c: string) => CANB[c]), pub = B.pub === "client" ? "client" : B.pub === "fill" || rel ? "fill" : "", info = liste(B.info, 12).map((x: any) => ({ s: net(x?.s, 80), n: net(x?.n, 160) })).filter((x: any) => x.n);
  const G = { jour, moi, qui: moi ? "" : qui, mail: moi ? "" : mail, info, dates, cours: net(B.cours, 4000), att: liste(B.att, 12).map((x: any) => net(x, 80)).filter(Boolean), attx: net(B.attx, 2000), can, pub, hab: net(B.hab, 3000), f: F, vu: {}, fin: rel && p && jour ? (await sb.rpc("relais_etat", { p_projet: p.id })).data?.fin ?? null : null, le: new Date().toISOString() };
  const C: Record<string, string> = { ...(G.att.length || G.attx ? { "Vos attentes": [G.att.join(", "), G.attx].filter(Boolean).join(". ") } : {}), ...(can.length ? { "Vos canaux": can.map((c: string) => CANB[c]).join(", ") } : {}), ...(!rel && pub ? { "Qui publie": pub === "fill" ? "Fill" : "Vous" } : {}), "Qui valide": moi ? [q.nom, p?.fonction].filter(Boolean).join(", ") : `${qui}, ${mail}` };
  for (const x of info) C[x.s ? "Pour une précision, " + x.s.charAt(0).toLowerCase() + x.s.slice(1) : "Pour une précision"] = x.n; if (G.cours) C["Déjà en cours"] = G.cours; if (G.hab) C["Vos habitudes"] = G.hab;
  if (rel && p && jour) { await suivre(p, { cadrage: C, debut: jour, brief_relais: { jour, moi, qui, tel: mail, hab: G.hab, le: G.le } }); G.fin = (await sb.rpc("relais_etat", { p_projet: p.id })).data?.fin ?? null; } else if (p) await suivre(p, { cadrage: C });
  const { error: e1 } = await sb.from("organisation").update({ brief: G, valideur: moi ? null : { nom: qui, email: mail } }).eq("id", o.id); if (e1) throw new Error(e1.message);
  if (rel && !can.length) { /* les canaux d'un relais se déclarent en ouvrant les comptes */ } else await sb.rpc("brief_canaux", { p_org: o.id, p_can: can, p_pub: pub, p_par: q.id });
  if (p) { await annuler(p, "rappel_cadrage%"); if (rel) { await annuler(p, "relais_visio"); if (!av || av.jour !== jour) { await annuler(p, "relais_pret"); await prevoir(p, "relais_pret"); } }
    const nb = n0.length - hors.length, paye = f.has("acompte"), suite = rel ? ` Premier jour ${jourFr(jour!)}.` : o.statut === "active" ? "" : o.type === "collectivite" ? " Vérifie son accord, puis crédite ses premières unités dans Hors-champ : il les attend au prochain jour ouvré." : paye ? " Ses unités sont créditées." : " Ses unités partent dès son règlement.";
    await noter(p, "cadrage", "client", `${av ? "Brief mis à jour" : "Brief reçu"}.${suite}${nb ? ` ${nb} demande${nb > 1 ? "s" : ""} notée${nb > 1 ? "s" : ""}.` : ""}${joint ? ` ${joint} fichier${joint > 1 ? "s" : ""} joint${joint > 1 ? "s" : ""}.` : ""}${hors.length ? " Certaines dépassent ses unités : à chiffrer." : ""}`, { message: [...Object.entries(C).map(([k, v]) => `${k} : ${v}`), ...n0.map((x: any) => `Ce qui arrive : ${x.t}${x.d ? ", " + jourFr(x.d) : ""}`), ...hors.map((x) => `À chiffrer : ${x}`)].join("\n") }); }
  return json({ ok: true, hors: hors.length });
}
async function relaisVu(p: P, passation = false) {
  await ouvrirRelais(p).catch((e) => console.error("espace relais", e));
  const [{ data: V, error }, f] = await Promise.all([sb.rpc("relais_vue", { p_projet: p.id }), faits(p.id)]); if (error) throw new Error(error.message);
  const C = cheminsDe(V), signes: Record<string, string> = {}, st = sb.storage.from("fichiers");
  if (C.v.length) for (const x of (await st.createSignedUrls(C.v, 6 * 3600)).data ?? []) if (x.signedUrl && x.path) signes[x.path] = x.signedUrl;
  await Promise.all(C.d.slice(0, 80).map(async ([c, nom]: any) => { const { data } = await st.createSignedUrl(c, 6 * 3600, { download: nom }); if (data?.signedUrl) signes["dl:" + c] = data.signedUrl; }));
  return { ...vueRelais(p, V, { signes, passation, faits: f, joints: f.has("prise") ? [] : await joints(p.id) }), ...(passation ? {} : { espace: lienEspace(p) }) };
}
async function relaisAgir(p: P, b: any, req: Request) {
  if (p.proc !== "relais" || !p.suivi?.accord) return json({ erreur: "Votre accord est attendu avant cette étape." }, 409);
  const a = String(b.action), rendre = async (o: Record<string, unknown> = {}) => { const { data: q } = await sb.from("projet").select("*").eq("id", p.id).single(); return json({ ...(await relaisVu(q)), ...o }); }, motif = (e: any) => e?.code === "P0001" ? e.message : "Cela n'est pas passé. Réessayez dans un instant.", idD = /^[0-9a-f-]{36}$/.test(String(b.demande ?? "")) ? b.demande : null;
  if (a === "relais") return rendre();
  await ouvrirRelais(p).catch((e) => console.error("espace relais", e));
  const org = p.champs?.organisation; if (!org) return json({ erreur: "Votre page s'ouvre. Réessayez dans une minute, ou appelez le 06 51 22 21 07." }, 409);
  if (a === "relais_demander") {
    const t = net(b.texte, 6000), P = (Array.isArray(b.photos) ? b.photos : []).slice(0, 8).filter((x: any) => typeof x?.contenu === "string" && x.contenu.length < 9e6 && /^[A-Za-z0-9+/=]+$/.test(x.contenu)); if (t.length < 3 && !P.length) return json({ erreur: "Écrivez votre demande, même en trois mots." }, 400);
    const auj = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), L = lireDemande(t, auj, P.length); if (L.titre.length < 3) L.titre = "Votre demande";
    let { data: d, error } = await sb.rpc("relais_demander", { p_projet: p.id, p_titre: L.titre, p_lignes: L.lignes, p_urgente: L.urgente, p_parution: L.parution, p_brief: t || "Voir les photos jointes." });
    // au-delà des unités du relais, ou refusée par une règle : la demande arrive quand même, comme un message
    if (error) { console.error("relais_demander", error.message); if (/terminé|bien arrivées|s'ouvre/.test(error.message)) return json({ erreur: error.message }, 409); await noter(p, "question", "client", "Une demande à chiffrer : elle dépasse les unités de son relais.", { message: t }); return rendre({ fait: "message" }); }
    for (const [i, x] of P.entries()) { const o = deB64(x.contenu), nom = net(x.nom, 80).replace(/[^\p{L}0-9._ -]+/gu, "-") || `photo-${i + 1}.jpg`, type = o[0] === 0x89 ? "image/png" : o[0] === 0x25 ? "application/pdf" : o[0] === 0x52 ? "image/webp" : "image/jpeg", chemin = `${org}/${d}/${Date.now()}-${i}-${nom.normalize("NFD").replace(/[^A-Za-z0-9._-]+/g, "-")}`;
      const { error: e2 } = await sb.storage.from("fichiers").upload(chemin, o, { contentType: type }); if (e2) { console.error("photo", e2.message); continue; } await sb.from("piece_jointe").insert({ demande_id: d, organisation_id: org, nom, chemin }); }
    // le pilote confirme et donne la date ; Ewen est prévenu dans tous les cas
    seul(serveur("pilote", {}).then(() => serveur("notifier", { evenement: "depot", demande: d })));
    return rendre({ fait: "demande", demande: d });
  }
  if (a === "relais_relire") {
    const ok = b.reponse === "ok", rem = net(b.remarque, 4000), { data: d } = await sb.from("demande").select("id, statut").eq("id", idD ?? crypto.randomUUID()).eq("organisation_id", org).maybeSingle(), { data: v } = d ? await sb.from("version_livrable").select("id").eq("demande_id", d.id).order("numero", { ascending: false }).limit(1).maybeSingle() : { data: null };
    if (!d || d.statut !== "a_valider" || v?.id !== b.version) return json({ erreur: "Cette version a changé entre-temps : rechargez la page." }, 409); if (!ok && rem.length < 3) return json({ erreur: "Écrivez ce qui doit changer." }, 400);
    const { data: q } = await sb.from("profil").select("id, nom, email").eq("organisation_id", org).eq("role", "referent").eq("actif", true).order("creee").limit(1).single(), e = await empreinte(crypto.randomUUID() + crypto.randomUUID());
    const { error: e1 } = await sb.rpc("relecture_creer", { p_demande: d.id, p_usage: "referent", p_nom: q!.nom, p_fonction: null, p_email: q!.email, p_empreinte: e, p_par: q!.id, p_parent: null, p_jours: 1 }); if (e1) return json({ erreur: motif(e1) }, 409);
    const { error: e2 } = await sb.rpc("relecture_repondre", { p_empreinte: e, p_reponse: ok ? "accord" : "correction", p_remarque: rem || null }); if (e2) return json({ erreur: motif(e2) }, 409);
    seul(serveur("notifier", { evenement: "statut", demande: d.id })); return rendre({ fait: ok ? "ok" : "corriger" });
  }
  // le brief : il remplace la visio pour qui veut avancer par écrit, et fixe le premier jour
  if (a === "relais_brief") {
    if ((await faits(p.id)).has("prise")) return json({ erreur: "Le relais a commencé. Écrivez-nous ce qui change dans une demande." }, 409);
    const { data: V } = await sb.rpc("relais_vue", { p_projet: p.id }), av = p.suivi.brief_relais, visio = p.suivi.rdv?.le && p.suivi.debut && !av, jour = visio ? p.suivi.debut : /^\d{4}-\d{2}-\d{2}$/.test(String(b.jour ?? "")) ? String(b.jour) : V?.tot;
    if (!visio && jour !== p.suivi.debut) { const { data: ok } = await sb.rpc("relais_jour_possible", { p_projet: p.id, p_jour: jour }); if (!ok) return json({ erreur: `Ce jour n'est pas possible. Choisissez un jour ouvré, au plus tôt le ${jourFr(V.tot)}.` }, 400); }
    const moi = b.moi ? 1 : 0, qui = net(b.qui, 120), tel = net(b.tel, 120), hab = net(b.habitudes, 3000); if (!moi && qui.length < 3) return json({ erreur: "Indiquez qui valide." }, 400);
    const auj = auJour(), D = (Array.isArray(b.dates) ? b.dates : []).slice(0, 20).map((x: any) => ({ t: net(x?.t, 140), d: /^\d{4}-\d{2}-\d{2}$/.test(String(x?.d ?? "")) && x.d >= auj ? String(x.d) : null })).filter((x: any) => x.t.length > 2), hors: string[] = [];
    for (const x of D) { const quand = x.d ? `le ${jourFr(x.d)} ${x.d.slice(0, 4)}` : "", L = lireDemande(`${x.t}${quand ? ", " + quand : ""}`, auj); const { error } = await sb.rpc("relais_demander", { p_projet: p.id, p_titre: L.titre, p_lignes: L.lignes, p_urgente: false, p_parution: L.parution, p_brief: x.t + (quand ? `, ${quand}.` : ".") }); if (error) { console.error("relais_brief", error.message); hors.push(x.t + (quand ? `, ${quand}` : "")); } }
    const C: Record<string, string> = { "Qui valide": moi ? [p.contact, p.fonction].filter(Boolean).join(", ") : [qui, tel].filter(Boolean).join(", ") }; if (hab) C["Vos habitudes"] = hab;
    const J = await joints(p.id), change = av && av.jour !== jour; await suivre(p, { cadrage: C, debut: jour, brief_relais: { jour, moi, qui, tel, hab, le: new Date().toISOString() } }); await annuler(p, "relais_visio");
    if (!av || change) { await annuler(p, "relais_pret"); await prevoir(p, "relais_pret"); }
    await noter(p, "cadrage", "client", `${av ? "Brief du relais mis à jour" : "Brief du relais reçu"} : premier jour ${jourFr(jour)}.${D.length ? ` ${D.length - hors.length} demande${D.length - hors.length > 1 ? "s" : ""} notée${D.length - hors.length > 1 ? "s" : ""}.` : ""}${J.length ? ` ${J.length} fichier${J.length > 1 ? "s" : ""} joint${J.length > 1 ? "s" : ""}.` : ""}${hors.length ? " Certaines dépassent ses unités : à chiffrer." : ""}`, { message: [...Object.entries(C).map(([k, v]) => `${k} : ${v}`), ...D.map((x: any) => `Ce qui arrive : ${x.t}${x.d ? ", " + jourFr(x.d) : ""}`), ...hors.map((x) => `À chiffrer : ${x}`)].join("\n") });
    return rendre({ fait: "brief" });
  }
  if (a === "relais_repondre") { const { error } = await sb.rpc("relais_repondre", { p_projet: p.id, p_demande: idD, p_texte: net(b.texte, 4000) }); if (error) return json({ erreur: motif(error) }, 409); return rendre({ fait: "reponse" }); }
  if (a === "relais_acces") { const { error } = await sb.rpc("relais_acces", { p_projet: p.id, p_canal: String(b.canal ?? ""), p_statut: String(b.statut ?? ""), p_note: net(b.note, 200) || null }); if (error) return json({ erreur: motif(error) }, 409); return rendre({ fait: "acces" }); }
  if (a === "relais_fin") {
    if (!b.accord) return json({ erreur: "Cochez la case pour confirmer." }, 400);
    const { error } = await sb.rpc("relais_choisir_fin", { p_projet: p.id, p_fin: /^\d{4}-\d{2}-\d{2}$/.test(String(b.fin ?? "")) ? b.fin : null, p_nom: net(b.nom, 120), p_engagement: net(b.engagement, 60) || null }); if (error) return json({ erreur: motif(error) }, 409); return rendre({ fait: "fin" });
  }
  return json({ erreur: "Action inconnue" }, 400);
}

async function page(req: Request, b: any) {
  const jeton = String(b.jeton ?? "");
  if (!/^[A-Za-z0-9]{20,40}$/.test(jeton)) return json({ erreur: "Lien incomplet : utilisez le lien reçu par e-mail." }, 400);
  const { data: p } = await sb.from("projet").select("*").eq("jeton", jeton).maybeSingle();
  if (!p && b.action === "relais") { const { data: q } = await sb.from("projet").select("*").eq("suivi->>passation", jeton).maybeSingle(); if (q?.proc === "relais" && q.statut !== "perdu") {
      const { data: o } = await sb.from("organisation").select("efface_le").eq("id", q.champs?.organisation ?? "00000000-0000-0000-0000-000000000000").maybeSingle(); if (o?.efface_le) return json({ erreur: "Ce dossier était en ligne pendant trois mois après la fin du relais. Il est maintenant fermé. Besoin d'un fichier ? Écrivez à contact@studioes.fr." }, 404);
      return json(await relaisVu(q, true)); } }
  if (!p || p.statut === "perdu") return json({ erreur: "Ce projet n'est plus en ligne. Écrivez à contact@studioes.fr." }, 404);
  if (b.action === "entrer") return await entrer(p);
  if (/^relais/.test(String(b.action ?? ""))) return await relaisAgir(p, b, req);
  if (!b.moi) { const fin = await fermeture(p); if (fin && fin < auJour()) return json({ erreur: "Ce projet est terminé et sa page est fermée. Besoin d'un fichier ? Écrivez à contact@studioes.fr.", fermee: 1 }, 404); }
  const f = await faits(p.id), action = String(b.action ?? "lire");
  const rendre = async () => { const { data: q } = await sb.from("projet").select("*").eq("id", p.id).single(); return json(await vue(q, await faits(p.id))); };

  if (action === "lire") {
    if (b.suivi) { try { await confirmerSuivi(p, String(b.suivi)); } catch (e) { console.error("suivi", e); } return rendre(); }
    if (b.session) { try { await confirmer(p, String(b.session)); } catch (e) { console.error("paiement", e); } return rendre(); }
    if (f.has("devis") && !f.has("devis_vu") && !b.moi) { await noter(p, "devis_vu", "client", "Devis ouvert."); f.add("devis_vu"); }
    const V = await vue(p, f); if (!b.moi && V.fil.some((x: any) => x.qui === "toi")) await sb.rpc("projet_fil_vu", { p: p.id }); return json(V);
  }
  // la conversation seule, relue pendant que la page est ouverte
  if (action === "fil") { const L = await filDe(p); if (!b.moi && L.at(-1)?.qui === "toi") await sb.rpc("projet_fil_vu", { p: p.id }); return json({ fil: L }); }
  if (action === "pdf") {
    if (!f.has("devis")) return json({ erreur: "Ce devis n'est pas encore prêt." }, 409);
    if (p.suivi?.parent) return json({ erreur: "Le devis est sur la page de votre saison." }, 409);
    try { return json(await pdfDe(p)); } catch (e) { console.error("pdf", e); return json({ erreur: "Le PDF n'est pas passé. Réessayez." }, 500); }
  }
  if (action === "facture") {
    const { data: x } = await sb.from("facture_emise").select("id").eq("id", /^[0-9a-f-]{36}$/.test(String(b.id ?? "")) ? b.id : crypto.randomUUID()).eq("projet_id", p.id).maybeSingle();
    if (!x || p.type_client === "public" && !f.has("facture")) return json({ erreur: "Cette facture n'est pas disponible." }, 404);
    try { return json(await pdfFacture(x.id)); } catch (e) { console.error("facture", e); return json({ erreur: "Le PDF n'est pas passé. Réessayez." }, 500); }
  }
  // une question toute prête : gardée dans son fil, sans alerte ni mail. En relecture par Ewen (« ?moi »), rien n'est compté.
  if (action === "auto") {
    const cle = String(b.cle ?? ""), question = net(b.question, 200), reponse = net(b.reponse, 700);
    if (!/^[a-z_]{2,40}$/.test(cle) || question.length < 2 || reponse.length < 2) return json({ erreur: "Question illisible." }, 400);
    if (b.moi) return json({ ok: true });
    const { count } = await sb.from("question_auto").select("id", { count: "exact", head: true }).eq("projet_id", p.id).gte("le", new Date(Date.now() - 3600e3).toISOString());
    if ((count ?? 0) >= 40) return json({ ok: true });
    const { error } = await sb.from("question_auto").insert({ projet_id: p.id, offre: p.proc, etape: net(b.etape, 40), cle, question, reponse }); if (error) { console.error("auto", error.message); return json({ erreur: "Question non gardée." }, 500); }
    return json({ ok: true });
  }
  if (action === "question") {
    const t = net(b.texte, 6000), ids = (Array.isArray(b.pieces) ? b.pieces : []).map(String).filter((x: string) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 10);
    const pieces = ids.length ? (await sb.from("hc_piece").select("id, nom").in("id", ids).eq("projet_id", p.id).eq("genre", "jointe")).data ?? [] : [];
    if (t.length < 2 && !pieces.length) return json({ erreur: "Écrivez votre message." }, 400);
    const { count } = await sb.from("projet_evenement").select("id", { count: "exact", head: true }).eq("projet_id", p.id).eq("cle", "question").gte("le", new Date(Date.now() - 3600e3).toISOString());
    if ((count ?? 0) >= 20) return json({ erreur: "Vos messages sont bien arrivés. Pour la suite, écrivez à contact@studioes.fr." }, 429);
    await annuler(p, "relance%"); await noter(p, "question", "client", "Il t'a écrit depuis sa page.", { message: t || (pieces.length > 1 ? "Des fichiers, sans texte." : "Un fichier, sans texte."), ...(pieces.length ? { pieces } : {}) }); return json({ ok: true, fil: await filDe(p) });
  }
  if (action === "accepter") {
    if (!f.has("devis")) return json({ erreur: "Ce devis n'est pas encore ouvert à l'accord." }, 409);
    if (f.has("acompte") || (f.has("accord") && p.suivi?.accord?.mode !== "carte")) return rendre();
    const pub = p.type_client === "public", mode = pub ? (b.mode === "bon" ? "bon" : "signature") : (b.mode === "virement" ? "virement" : "carte");
    const nom = net(b.nom, 120), fonction = net(b.fonction, 120), adresse = net(b.adresse, 300), siret = String(b.siret ?? "").replace(/\D/g, "");
    if (!nom) return json({ erreur: "Indiquez votre nom." , champ: "nom" }, 400);
    if (!b.cgv) return json({ erreur: "Acceptez les conditions générales pour continuer.", champ: "cgv" }, 400);
    if (!pub && !adresse) return json({ erreur: "Indiquez l'adresse de facturation.", champ: "adresse" }, 400);
    if (pub && siret.length !== 14) return json({ erreur: "Le SIRET compte 14 chiffres.", champ: "siret" }, 400);
    if (p.type_client === "particulier" && !b.anticipe) return json({ erreur: "Cochez la demande de démarrage avant la fin du délai de rétractation, ou écrivez-nous pour attendre 14 jours.", champ: "anticipe" }, 400);
    if (p.devis?.jusquau && p.devis.jusquau < new Date().toISOString().slice(0, 10)) return json({ erreur: "Ce devis est arrivé à échéance. Écrivez-nous, nous le remettons à jour." }, 409);
    let fichier: any = null;
    if (b.fichier?.contenu) { const c = String(b.fichier.contenu); if (c.length > 8e6 || !/^[A-Za-z0-9+/=]+$/.test(c) || !/\.(pdf|jpe?g|png)$/i.test(String(b.fichier.nom ?? ""))) return json({ erreur: "Le document doit être un PDF ou une image de moins de 6 Mo.", champ: "fichier" }, 400); fichier = { name: net(b.fichier.nom, 100), content: c }; }
    if (mode === "bon" && !fichier) return json({ erreur: "Ajoutez le devis signé ou votre bon de commande, ou signez en ligne.", champ: "fichier" }, 400);
    const fois = !pub && mode === "carte" && ["site", "outil"].includes(p.proc) && p.type_client === "prive" && [6, 12].includes(Number(b.fois)) ? Number(b.fois) : 0;
    const le = new Date().toISOString(), signe = JSON.stringify({ devis: p.devis, objet: objetDe(p), structure: p.structure, client: { nom, fonction, adresse: adresse || p.adresse || null, siret: siret || p.siret || null, email: p.email }, reglement: { mode, fois, premier: pub ? 0 : acompteDe(p) }, conditions: CGV[p.marque] ?? CGV.studio, le });
    const accord = { nom, fonction, mode, fois, le, cgv: CGV[p.marque] ?? CGV.studio, email: p.email, ip: net((req.headers.get("x-forwarded-for") ?? "").split(",")[0], 60) || null, signe, empreinte: await empreinte(signe), ...(b.anticipe ? { anticipe: true } : {}), total: p.devis.total, devis: p.devis.num, agent: net(req.headers.get("user-agent"), 160) };
    const coord = { adresse: adresse || p.adresse, siret: siret || p.siret, code_service: net(b.code_service, 60) || p.code_service, engagement: net(b.engagement, 60) || p.engagement, fonction: fonction || p.fonction, ...(p.contact && p.contact !== p.structure ? {} : { contact: nom }) };
    await sb.from("projet").update(coord).eq("id", p.id); Object.assign(p, coord);
    await annuler(p, "relance%");
    if (fichier) await envoyerSmtp({ sender: { name: "Studio ES", email: EWEN }, to: [{ email: EWEN }], replyTo: { email: p.email, name: p.structure ?? undefined }, subject: `${p.structure} : ${pub ? "devis signé ou bon de commande" : "devis signé"} reçu, n° ${p.devis.num}`, htmlContent: `<p>Document joint, déposé par ${nom}.</p>`, attachment: [fichier] });
    if (mode === "carte") {
      const st = stripe(), num = p.devis.num, idA = crypto.randomUUID(), retour = `${PAGE}?paye={CHECKOUT_SESSION_ID}${ancre(p)}`, commun = { locale: "fr" as const, client_reference_id: `projet:${p.id}`, customer_email: p.email, metadata: { type: "projet", projet: p.id, devis: num, acompte: idA }, success_url: retour, cancel_url: `${PAGE}${ancre(p)}`, expires_at: Math.floor(Date.now() / 1000) + 3600 * 23 };
      const suivi = Number(p.devis.mensuel ?? 0), total = Number(p.devis.total), mens = fois ? Math.floor(total * 100 / fois) / 100 : 0;
      try {
        const s = fois
          ? await st.checkout.sessions.create({ ...commun, mode: "subscription", line_items: [
              { quantity: 1, price_data: { currency: "eur", unit_amount: Math.round(mens * 100), recurring: { interval: "month" }, product_data: { name: `Studio ES, devis ${num} : ${fois} mensualités`, metadata: { role: "echeance" } } } },
              ...(suivi ? [{ quantity: 1, price_data: { currency: "eur", unit_amount: Math.round(suivi * 100), recurring: { interval: "month" as const }, product_data: { name: "Suivi mensuel", metadata: { role: "suivi" } } } }] : [])],
              subscription_data: { description: `Studio ES, devis ${num}`, metadata: { type: "acompte", acompte: idA, projet: p.id, devis: num, dossier: "projet", engagement: String(fois) } } })
          : await st.checkout.sessions.create({ ...commun, mode: "payment", payment_method_types: ["card"],
              // la carte est gardée pour le suivi mensuel, qui commence à la mise en ligne
              ...(suiviDe(p) ? { customer_creation: "always" as const, payment_intent_data: { setup_future_usage: "off_session" as const }, custom_text: { submit: { message: `Le suivi mensuel (hébergement, sauvegardes, sécurité), ${eur(suivi)} par mois, commence à la mise en ligne, sur cette même carte. Résiliable avec un mois de préavis.` } } } : {}), line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: Math.round(acompteDe(p) * 100), product_data: { name: p.marque === "fill" ? `Fill, premier règlement, devis ${num}` : `Acompte de 30 %, devis ${num}`, description: objetDe(p) } } }] });
        await suivre(p, { accord, session: s.id });
        if (!f.has("accord")) await noter(p, "accord", "client", `Accord donné par ${nom}, page de paiement ouverte.`, {}, false);
        return json({ url: s.url });
      } catch (e) { console.error("checkout", e); return json({ erreur: "La page de paiement ne s'ouvre pas pour le moment. Choisissez le virement, ou réessayez." }, 502); }
    }
    await suivre(p, { accord: { ...accord, fichier: fichier?.name ?? null } });
    const fac = mode === "virement" ? await emettre(p, p.marque === "fill" ? "commande" : "acompte").catch((e) => { console.error("facture", e); return null; }) : null;
    await noter(p, "accord", "client", mode === "virement" ? `Devis accepté par ${nom}, virement de ${eur(acompteDe(p))} attendu.${fac ? ` Facture ${fac.num} jointe à son mail.` : " Sa facture part dès que ton RIB est saisi."}` : mode === "bon" ? `Devis signé ou bon de commande déposé : ${prixDe(p)}.` : `Commande signée en ligne par ${nom} : ${prixDe(p)}.`);
    if (fac) await noter(p, "facture_a", "auto", `Facture ${fac.num} émise, ${eur(fac.montant)}, avec ton RIB.`, {}, false);
    if (enEspace(p)) await ouvrirRelais(p).catch((e) => console.error("espace", e));
    if (p.proc === "relais") { if (mode === "virement") await prevoir(p, "virement"); await prevoir(p, "relais_ouvert"); await prevoir(p, "relais_visio", 2); return rendre(); }
    await prevoir(p, mode === "virement" ? "virement" : "confirme"); await prevoir(p, "rappel_cadrage1", 3); await prevoir(p, "rappel_cadrage2", 8);
    return rendre();
  }
  if (action === "suivi") {
    if (!f.has("livraison") || suiviDe(p) !== "lien" || p.suivi?.suivi_abo) return rendre();
    try {
      const s = await stripe().checkout.sessions.create({ mode: "subscription", locale: "fr", payment_method_types: ["card"], client_reference_id: `suivi:${p.id}`, customer_email: p.email,
        line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: Math.round(Number(p.devis.mensuel) * 100), recurring: { interval: "month" }, product_data: { name: SUIVI_NOM, description: "Résiliable à tout moment, un mois de préavis.", metadata: { role: "suivi" } } } }],
        metadata: { type: "projet", projet: p.id }, subscription_data: { description: `Studio ES, devis ${p.devis.num} : suivi mensuel`, metadata: metaSuivi(p) },
        success_url: `${PAGE}?suivi={CHECKOUT_SESSION_ID}${ancre(p)}`, cancel_url: `${PAGE}${ancre(p)}`, expires_at: Math.floor(Date.now() / 1000) + 3600 * 23 });
      await suivre(p, { session_suivi: s.id }); return json({ url: s.url });
    } catch (e) { console.error("suivi", e); return json({ erreur: "La page de paiement ne s'ouvre pas pour le moment. Réessayez dans un instant." }, 502); }
  }
  // le client arrête son suivi, ou change d'avis avant la date
  if (action === "arreter_suivi" || action === "garder_suivi") {
    if (!f.has("livraison") || !suiviDe(p)) return rendre();
    if (action === "arreter_suivi") { if (!p.suivi?.suivi_fin && b.fin && b.fin !== finSuivi()) return json({ erreur: "La date a changé : rechargez la page." }, 409); await arreterSuivi(p, "client", undefined, net(b.mot, 2000)); } else await garderSuivi(p, "client");
    return rendre();
  }
  // logo, photos, textes : le client les dépose depuis sa page, sans passer par un service de transfert
  if (action === "joindre" || action === "retirer") {
    const libre = b.fil === true; if (!f.has("accord") && !f.has("acompte") && !(libre && (await joints(p.id)).length < 10)) return json({ erreur: libre ? "Dix fichiers au plus avant votre accord. Pour la suite, collez un lien." : "Votre accord est attendu avant cette étape." }, 409);
    if (action === "retirer") { if (/^[0-9a-f-]{36}$/.test(String(b.id ?? ""))) await sb.from("hc_piece").delete().eq("id", b.id).eq("projet_id", p.id).eq("genre", "jointe"); return json({ fichiers: await joints(p.id) }); }
    const nom = net(b.nom, 100).replace(/[\\/:*?"|]+/g, " ").trim(), ext = (/\.([a-z0-9]{2,5})$/i.exec(nom)?.[1] ?? "").toLowerCase(), c = String(b.contenu ?? "");
    const T: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };
    if (!T[ext] && !/^(svg|ai|eps|psd|indd|docx?|xlsx?|pptx?|odt|ods|csv|txt|zip|heic)$/.test(ext)) return json({ erreur: `Ce type de fichier n'est pas accepté : ${nom}.` }, 400);
    if (!c || c.length > 11e6 || !/^[A-Za-z0-9+/=]+$/.test(c)) return json({ erreur: `${nom} dépasse 8 Mo. Envoyez-le par un lien, dans vos réponses.` }, 400);
    const DT = enDates(p), max = DT ? 60 : 30; if ((await joints(p.id)).length >= max) return json({ erreur: `${max} fichiers au plus. Pour la suite, collez un lien dans un message.` }, 409);
    const { data: idP, error } = await sb.rpc("piece_ajouter", { p_projet: p.id, p_genre: "jointe", p_nom: nom, p_mime: T[ext] ?? "application/octet-stream", p_b64: c, p_ordre: 0 });
    if (error) { console.error("joindre", error.message); return json({ erreur: "Ce fichier n'est pas passé. Réessayez." }, 500); }
    if (libre) return json({ piece: { id: idP, nom }, fichiers: await joints(p.id) });
    // la photo d'une date remplace la précédente, avec sa vignette
    if (DT && b.date && /^[A-Za-z0-9_-]{1,40}$/.test(String(b.date))) { const liv = "photo-" + b.date; await sb.from("hc_piece").delete().eq("projet_id", p.id).eq("genre", "jointe").eq("livrable", liv); await sb.rpc("piece_dater", { p_id: idP, p_livrable: liv, p_mini: typeof b.mini === "string" && b.mini.length < 6e5 && /^[A-Za-z0-9+/=]+$/.test(b.mini) ? b.mini : null }); }
    // la programmation de la saison suivante : une nouvelle fiche s'ouvre, son devis est prêt à relire
    if (DT && b.suite && f.has("livraison")) { const { error: e2 } = await sb.rpc("projet_saison_suivante", { p: p.id, p_piece: idP }); if (e2) { console.error("suite", e2.message); await noter(p, "programmation", "client", "Il a déposé sa prochaine programmation : devis à préparer."); } return json({ fichiers: await joints(p.id) }); }
    // déposé après les réponses : une seule alerte par quart d'heure, même pour vingt photos
    if (f.has("cadrage")) { const { count } = await sb.from("projet_evenement").select("id", { count: "exact", head: true }).eq("projet_id", p.id).eq("cle", "fichiers").gte("le", new Date(Date.now() - 900e3).toISOString()); if (!count) await noter(p, "fichiers", "client", "Fichiers ajoutés sur sa page."); }
    return json({ fichiers: await joints(p.id) });
  }
  if (action === "brief") {
    if (!enDates(p) || f.has("cadrage") || !f.has("accord") && !f.has("acompte")) return json({ ok: false });
    const B = JSON.stringify(b.brief ?? {}); if (B.length > 30000) return json({ ok: false }); await sb.rpc("projet_brief_garder", { p: p.id, p_brief: JSON.parse(B) }); return json({ ok: true });
  }
  if (action === "cadrage") {
    if (!f.has("accord") && !f.has("acompte")) return json({ erreur: "Votre accord est attendu avant cette étape." }, 409);
    if (enDates(p)) {
      if (f.has("cadrage")) return rendre();
      const PR = new Map((p.suivi?.programme ?? []).map((q: any) => [q.id, q.photo ?? null])), D = (Array.isArray(b.dates) ? b.dates : []).map((q: any) => ({ id: String(q?.id ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40), t: net(q?.t, 160), d: String(q?.d ?? ""), h: net(q?.h, 30), g: net(q?.g, 60), photo: PR.get(q?.id) ?? null })).filter((q: any) => q.id && q.t && /^\d{4}-\d{2}-\d{2}$/.test(q.d)).sort((x: any, y: any) => x.d < y.d ? -1 : 1).slice(0, nDates(p));
      if (!D.length && !(await joints(p.id)).length) return json({ erreur: "Choisissez vos dates, ou déposez votre programme." }, 400);
      const { data: frais } = await sb.from("projet").select("suivi").eq("id", p.id).single(); p.suivi = frais?.suivi ?? p.suivi; await suivre(p, { dates: D, brief: null });
    }
    const r: Record<string, string> = {}; for (const [k, v] of Object.entries(b.reponses ?? {}).slice(0, 12)) { const t = net(v, 4000); if (t) r[net(k, 160)] = t; }
    const J = (await joints(p.id)).length; if (!Object.keys(r).length && !J) return json({ erreur: "Répondez à une question au moins." }, 400);
    await suivre(p, { cadrage: r }); await annuler(p, "rappel_cadrage%");
    const { data: part } = await sb.rpc("projet_calendrier_auto", { p: p.id });
    if (part) await suivre(p, { calendrier_propose: calendrierDe(p, new Date(part).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" })), calendrier_part: part });
    const suite = part ? ` Son déroulé part ${new Date(part).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).replace(":", " h ")}, sauf si tu le changes ou le retiens.` : "";
    await noter(p, "cadrage", "client", (f.has("cadrage") ? "Réponses de cadrage complétées." : "Réponses de cadrage reçues.") + (J ? ` ${J} fichier${J > 1 ? "s" : ""} joint${J > 1 ? "s" : ""}.` : "") + suite, { message: Object.entries(r).map(([k, v]) => `${k} : ${v}`).join("\n") }); return rendre();
  }
  if (action === "relire") {
    const V = [...(p.suivi?.versions ?? [])], i = V.findIndex((x: any) => x.id === b.version); if (i < 0 || i !== V.length - 1) return json({ erreur: "Une version plus récente est en ligne : rechargez la page." }, 409);
    const ok = b.reponse === "ok", brut = net(b.remarque, 6000), signe = ok && enDates(p) && V[i].etape === "bat" ? net(b.nom, 80) || p.suivi?.accord?.nom || p.contact : "", points = (ok || !Array.isArray(b.points) ? [] : b.points).slice(0, 40).map((q: any) => ({ i: Math.max(0, Math.min(99, Math.round(Number(q?.i) || 0))), x: Math.max(0, Math.min(100, Number(q?.x) || 0)), y: Math.max(0, Math.min(100, Number(q?.y) || 0)), t: net(q?.t, 600) })).filter((q: any) => q.t);
    const pages = (V[i].imgs ?? []).length > 1, remarque = [...points.map((q: any, n: number) => `${n + 1}. ${pages ? `${enDates(p) && V[i].noms?.[q.i] || `Page ${q.i + 1}`} : ` : ""}${q.t}`), brut].filter(Boolean).join("\n"); if (!ok && remarque.length < 3) return json({ erreur: (V[i].imgs ?? []).length || V[i].img ? "Touchez l'image là où quelque chose doit changer, ou écrivez une remarque." : "Écrivez ce qui doit changer." }, 400);
    V[i] = { ...V[i], reponse: ok ? "ok" : "corriger", remarque, ...(points.length ? { points } : {}), ...(signe ? { par: signe } : {}), repondu_le: new Date().toISOString() }; await suivre(p, { versions: V }); await annuler(p, "rappel_version%");
    await noter(p, ok ? (V[i].etape ? V[i].etape + "_ok" : "version_ok") : "corrections", "client", ok ? signe ? `Bon à tirer signé par ${signe}.` : `« ${V[i].t} » : d'accord.` : `« ${V[i].t} » : corrections demandées.`, remarque ? { message: remarque } : {}); return rendre();
  }
  return json({ erreur: "Action inconnue" }, 400);
}

// aucune clé à garder dans cal.com : chaque réservation annoncée est relue sur l'API publique de cal.com avant d'être prise en compte
const reservationVraie = async (uid: string, email: string) => {
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(uid)) return false;
  const r = await fetch(`https://api.cal.com/v2/bookings/${uid}`, { headers: { "cal-api-version": "2024-08-13" } });
  if (!r.ok) { if (r.status === 404 || r.status === 400) return false; throw new Error(`cal.com ${r.status}`); }
  const d = (await r.json().catch(() => ({})))?.data, l = Array.isArray(d) ? d : [d], hotes = l.flatMap((x: any) => x?.hosts ?? []).map((h: any) => h?.username).filter(Boolean);
  const mails = l.flatMap((x: any) => [...(x?.attendees ?? []).map((y: any) => y?.email), x?.bookingFieldsResponses?.email]).filter(Boolean).map((m: string) => m.toLowerCase());
  return (!hotes.length || hotes.includes("studioes")) && (!mails.length || mails.includes(email));
};
async function calcom(b: any) {
  const x = b.payload ?? {}, type = String(b.triggerEvent ?? ""), q = x.attendees?.[0] ?? {}, email = net(q.email, 160).toLowerCase();
  if (!email || !/^BOOKING_(CREATED|RESCHEDULED|CANCELLED)$/.test(type)) return new Response("ok");
  if (!await reservationVraie(String(x.uid ?? ""), email)) return new Response("Réservation inconnue de cal.com", { status: 401 });
  const rep = Object.entries(x.responses ?? {}).map(([k, v]: any) => [net(v?.label ?? k, 80), net(typeof v?.value === "string" ? v.value : Array.isArray(v?.value) ? v.value.join(", ") : v?.value?.optionValue ?? "", 600)]).filter(([k, v]) => v && !/^(email|e-mail|name|nom|your_name|location|guests)$/i.test(k));
  const quand = x.startTime ? new Date(x.startTime).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).replace(":", " h ").replace(" h 00", " h") : "";
  let { data: p } = await sb.from("projet").select("*").eq("email", email).eq("statut", "actif").order("maj", { ascending: false }).limit(1).maybeSingle();
  const texte = rep.map(([k, v]) => `${k} : ${v}`).join("\n");
  if (!p) { if (type === "BOOKING_CANCELLED") return new Response("ok");
    const { data: proc } = await sb.rpc("projet_proc", { marque: /fill|communication|relais/i.test(texte) ? "fill" : "studio", t: texte }); const { data: es } = await sb.rpc("projet_essai", { e: email });
    p = (await sb.from("projet").insert({ marque: /fill|relais/i.test(texte) ? "fill" : "studio", proc, entree: "rdv", structure: rep.find(([k]) => /structure|entreprise|soci/i.test(k))?.[1] ?? net(q.name, 120), contact: net(q.name, 120), email, tel: net(q.phoneNumber, 40) || null, message: texte, source: "cal.com", champs: Object.fromEntries(rep), essai: es === true }).select("*").single()).data; }
  if (!p) return new Response("ok");
  await suivre(p, { rdv: type === "BOOKING_CANCELLED" ? null : { le: x.startTime, visio: net(x.metadata?.videoCallUrl ?? x.videoCallData?.url, 300) } }); await annuler(p, "relance%");
  // la visio d'un relais signé fixe son premier jour, jamais avant celui du bon de commande ; un brief déjà reçu l'a fixé avant elle
  if (p.proc === "relais" && p.suivi?.accord && !p.suivi.brief_relais && !(await faits(p.id)).has("prise")) { const j = type === "BOOKING_CANCELLED" ? null : new Date(x.startTime).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }); await suivre(p, { debut: j && p.suivi.debut_signe > j ? p.suivi.debut_signe : j }); if (j) await annuler(p, "relais_visio"); else await prevoir(p, "relais_visio", 1); }
  // la visio tient lieu de brief : l'étape est faite, ou de nouveau à faire si elle est annulée
  if (p.proc === "relais" && p.suivi?.accord && !p.suivi.brief_relais) { const c = (await faits(p.id)).has("cadrage"); if (type === "BOOKING_CANCELLED") { if (c) await sb.from("projet_evenement").delete().eq("projet_id", p.id).eq("cle", "cadrage"); } else if (!c) await noter(p, "cadrage", "client", "Visio choisie plutôt qu'un brief : elle fixe le premier jour.", {}, false); }
  await noter(p, type === "BOOKING_CANCELLED" ? "rdv_annule" : "rdv", "client", type === "BOOKING_CANCELLED" ? `Rendez-vous annulé (${quand}).` : `${type === "BOOKING_RESCHEDULED" ? "Rendez-vous déplacé" : "Rendez-vous réservé"} : ${quand}.`, { quand, message: texte });
  return new Response("ok");
}

// ---- Fill : premier mois, chaque mois, unités en plus. La base dit quoi facturer (fill_facturer), ici le PDF, la fiche et l'envoi.
// direct : l'appelant (fonction « notifier ») joint lui-même la facture au mail « Vos unités sont là », le client n'en reçoit qu'un.
async function facturerFill(org: string | null, direct = false) {
  const { error } = await sb.rpc("fill_facturer", { p_org: org }); if (error) throw new Error(error.message);
  const { data } = await sb.rpc("fill_a_envoyer", { p_org: org }), jointes: any[] = [];
  for (const x of (data ?? []) as any[]) try {
    const d = await pdfFacture(x.id), p = { id: x.projet }, parti = () => sb.from("facture_emise").update({ envoyee_le: new Date().toISOString() }).eq("id", x.id), per = x.du ? ` du ${jourFr(x.du)} au ${jourFr(x.au)}` : "";
    if (x.type === "collectivite") { await parti(); await noter(p, "facture_prete", "auto", `Facture ${x.num} prête, ${eur(x.montant)}${per} : à déposer sur Chorus Pro. Le PDF est joint.`); continue; }
    const credit = x.payee_le && (x.quoi === "ouverture" || x.quoi === "unites" && !x.plus);
    if (credit && direct) { await parti(); jointes.push({ name: d.nom, content: d.contenu }); await noter(p, "facture_mois", "client", `${x.quoi === "ouverture" ? "Premier mois réglé" : `${x.unites} unités achetées`}, ${eur(x.montant)}. Facture ${x.num} envoyée, unités créditées.`); continue; }
    if (credit && Date.now() - Date.parse(x.cree) < 9e5) continue; // le mail des unités part au même moment avec elle ; sinon, celui-ci prend le relais
    const { data: deja } = await sb.from("projet_mail").select("id").eq("projet_id", x.projet).eq("cle", "fill_facture").eq("corps->fac->>id", x.id).neq("statut", "annule").limit(1).maybeSingle(); if (deja) continue;
    await sb.from("projet_mail").insert({ projet_id: x.projet, cle: "fill_facture", prevu: new Date().toISOString(), corps: { fac: x } });
    await noter(p, "facture_mois", "auto", `Facture ${x.num} envoyée, ${eur(x.montant)}${per}${x.payee_le ? ", déjà réglée" : x.echeance ? `, à régler avant le ${jourFr(x.echeance)}` : ""}.`);
  } catch (e) { console.error("facture Fill", x.num, e); }
  return jointes;
}

async function tournee() {
  const bilan = { alertes: 0, mails: 0, attente: 0 };
  // 1. paiements dont le client n'est pas revenu sur la page
  const { data: ps } = await sb.from("projet").select("*").eq("statut", "actif").not("suivi->>session", "is", null).is("suivi->paye", null).limit(20);
  for (const p of ps ?? []) try { await confirmer(p, p.suivi.session); } catch (e) { console.error("rattrapage", e); }
  const { data: ss } = await sb.from("projet").select("*").eq("statut", "actif").not("suivi->>session_suivi", "is", null).limit(20);
  for (const p of ss ?? []) try { await confirmerSuivi(p, p.suivi.session_suivi); } catch (e) { console.error("rattrapage suivi", e); }
  // 2. ce qu'Ewen ne doit pas laisser passer (une fois par fiche)
  const { data: act } = await sb.from("projet").select("*, projet_evenement(cle, le)").eq("statut", "actif").limit(400);
  const auj = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), demain = new Date(Date.now() + 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), hier = new Date(Date.now() - 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), heure = Number(new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", timeZone: "Europe/Paris" }).slice(0, 2));
  for (const p of act ?? []) { const E = p.projet_evenement ?? [], a = (k: string) => E.find((x: any) => x.cle === k), age = (k: string) => (Date.now() - Date.parse(a(k)?.le ?? "")) / 36e5;
    if (a("demande") && !a("devis") && !a("rdv") && !a("echange") && !a("rappel_devis") && age("demande") > 36 && age("demande") < 240) await noter(p, "rappel_devis", "auto", "Réponse promise sous 48 heures : il reste moins de 12 heures.");
    // les factures partent seules : l'acompte dès l'accord, le solde à la livraison. Ici, celles qui n'ont pas pu partir (RIB absent, coupure).
    const vir = p.suivi?.accord?.mode === "virement", pubc = p.type_client === "public", d0 = vir ? "accord" : "acompte";
    if (!pubc && a(d0) && p.suivi?.accord && !a("facture_a") && age(d0) > .2 && age(d0) < 24 * 60 && (vir || p.suivi?.paye)) try { const n = Number(p.suivi.accord.fois ?? 0), paye = p.suivi?.paye && !vir ? { payee_le: p.suivi.paye_le ?? a(d0).le, montant: p.suivi.paye, n: 1, fois: n, mens: n > 1 ? Math.floor(Number(p.devis.total) * 100 / n) / 100 : 0, suffixe: n > 1 ? "1" : "" } : vir && a("acompte") ? { payee_le: a("acompte").le, moyen: "virement" } : {};
      const fac = await emettre(p, n > 1 && !vir ? "echeance" : p.marque === "fill" ? "commande" : "acompte", paye); if (fac && await prevoirUne(p, "facture_a")) { await noter(p, "facture_a", "auto", `Facture ${fac.num} envoyée, ${eur(fac.montant)}.`); } } catch (e) { console.error("facture", e); }
    // site « déjà fait », payé en ligne en une ou plusieurs fois
    if (p.proc === "pret" && a("acompte") && !p.suivi?.accord && !a("facture_a") && age("acompte") > .2 && age("acompte") < 24 * 60) try { const f0 = Number(p.champs?.fois ?? 1), T = Number(p.devis?.total) || 0, m = Number(p.devis?.mensuel) || 0, mens = f0 > 1 ? Math.floor(T * 100 / f0) / 100 : 0;
      const fac = await emettre(p, f0 > 1 ? "echeance" : "commande", { payee_le: a("acompte").le, montant: Math.round((mens + m) * 100) / 100, n: 1, fois: f0, mens, suffixe: f0 > 1 ? "1" : "" });
      if (fac) { p.suivi = { ...p.suivi, paye: Number(fac.montant) }; await suivre(p, { paye: Number(fac.montant) }); if (await prevoirUne(p, "facture_a")) await noter(p, "facture_a", "auto", `Facture ${fac.num} envoyée, ${eur(fac.montant)}.`); } } catch (e) { console.error("facture", e); }
    if (a("livraison") && !a("facture") && !a("facture_prete") && age("livraison") < 24 * 60 && soldeDe(p) > 0 && (p.marque !== "fill" || Number(p.devis?.total)) && (pubc || a("acompte"))) try {
      if (p.proc === "relais") p.relais = (await sb.rpc("relais_etat", { p_projet: p.id })).data;
      const fac = await emettre(p, pubc ? "total" : "solde");
      if (fac && pubc) await noter(p, "facture_prete", "auto", `Facture ${fac.num} prête, ${eur(fac.montant)} : à déposer sur Chorus Pro. Le PDF est joint.`);
      else if (fac && await prevoirUne(p, "facture", jourOuvert(new Date(Date.parse(a("livraison").le) + 36e5), p.essai))) await noter(p, "facture", "auto", `Facture de solde ${fac.num} émise, ${eur(fac.montant)}. ${jourOuvert(new Date(), p.essai).getTime() > Date.now() + 36e5 ? "Elle part à partir de 8 heures." : "Elle part une heure après la livraison."}`); } catch (e) { console.error("facture", e); }
    // une date qui change en cours de saison : il apprend, trois jours ouvrés après ses fichiers, que sa page sait poser la bande
    if (p.proc === "saison" && a("livraison") && !a("atelier") && heure >= 9 && heure < 18 && age("livraison") < 24 * 30 && (enDates(p) ? (p.suivi?.versions ?? []).some((v: any) => v.cles?.length) && (p.suivi?.dates ?? []).some((q: any) => q.d > auj) : (p.devis?.lignes ?? []).some((x: any) => /d[ée]clinaison|[ée]v[ée]nement/i.test(x.l))) && auj >= plusOuvres(a("livraison").le.slice(0, 10), 3) && plusOuvres(plusJours(auj, -1), 1) === auj) await prevoirUne(p, "atelier");
    if (p.proc === "saison" && a("livraison") && !a("suite") && heure >= 9 && heure < 18 && enDates(p) && (p.suivi?.dates ?? []).length) { const der = p.suivi.dates.map((q: any) => q.d).sort().at(-1), le = [plusJours(der, -70), plusJours(a("livraison").le, 30)].sort()[1], jour = plusOuvres(plusJours(auj, -1), 1) === auj;
      if (jour && auj >= le && auj < plusJours(der, 60) && !p.suivi.suite) { const y = Number(der.slice(0, 4)); await suivre(p, { suite: auj, suivante: Number(der.slice(5, 7)) < 9 ? `${y}-${y + 1}` : null }); await noter(p, "suite", "auto", "La prochaine saison lui est proposée, sur sa page et par mail.", {}, false); await prevoirUne(p, "suite"); } }
    if (vir && a("facture_a") && !a("acompte") && !a("retard_virement") && age("facture_a") > 15 * 24) await noter(p, "retard_virement", "auto", "Quinze jours sans virement depuis la facture d'acompte. Tu lui écris, ou tu libères la date ?");
    if (a("facture") && !a("regle") && !a("retard") && age("facture") > (p.type_client === "public" ? 31 : 16) * 24) await noter(p, "retard", "auto", "Facture arrivée à échéance sans règlement. On relance ?");
    if (p.suivi?.date === demain && (a("accord") || a("acompte")) && !a("veille")) await noter(p, "veille", "auto", "C'est demain. Sa fiche a les horaires, le contact et l'accès. Pense aux trois photos à lui envoyer le soir même.");
    if (a("livraison") && suiviDe(p) && !p.suivi?.suivi_abo && !a("suivi_actif") && !a("suivi_facture") && !a("suivi_echec")) {
      const mode = suiviDe(p);
      if (mode === "facture") await noter(p, "suivi_facture", "auto", `En ligne : le suivi, ${eur(p.devis.mensuel)} par mois, est à facturer sur Chorus Pro.`);
      else if (mode === "carte" && p.suivi?.carte) try { await activerSuivi(p); } catch (e) { console.error("suivi", e); await suivre(p, { carte: null });
        await noter(p, "suivi_echec", "auto", "Le premier prélèvement du suivi n'est pas passé : un lien pour l'activer lui est envoyé.", { message: net((e as Error)?.message ?? e, 200) }); await prevoir(p, "suivi_lien"); }
    }
    // trois photos le soir même : Ewen est prévenu à 21 h, puis le lendemain matin s'il a oublié
    if (p.proc === "photo" && p.suivi?.date && (a("accord") || a("acompte")) && !a("soir") && !a("livraison")) {
      if (p.suivi.date === auj && heure >= 21 && !a("soir_rappel")) await noter(p, "soir_rappel", "auto", "Trois photos à déposer ce soir : choisis-les dans sa fiche, le mail est prêt.");
      if (p.suivi.date === hier && heure >= 9 && !a("soir_relance")) await noter(p, "soir_relance", "auto", "Les trois photos d'hier soir ne sont pas parties. Elles l'aident à publier ce matin.");
    }
    if (p.suivi?.suite_le && p.suivi.suite_le <= auj && !a("rappel_suite")) await noter(p, "rappel_suite", "auto", "C'est le moment de reprendre contact.");
    if (p.suivi?.date && p.proc === "photo" && a("cadrage") && !a("recap_prevu") && (Date.parse(p.suivi.date) - Date.now()) / 864e5 < 7.5 && p.suivi.date > auj) { await noter(p, "recap_prevu", "auto", "Récapitulatif d'avant soirée préparé.", {}, false); await prevoir(p, "recap"); }
  }
  // les relais : l'espace à la signature, le premier jour, le point du vendredi, la fin, et des nouvelles un mois après
  for (const p of (act ?? []).filter((x: any) => x.proc === "relais" && x.suivi?.accord) as any[]) try { const a = (k: string) => p.projet_evenement.some((y: any) => y.cle === k), sem = new Date(auj + "T12:00:00Z").getUTCDay();
    if (!p.champs?.organisation) { try { await ouvrirRelais(p); } catch (e) { if (!a("erreur")) await noter(p, "erreur", "auto", "Son espace ne s'est pas ouvert : " + net((e as Error).message, 160) + "."); throw e; } }
    if (!a("prise")) { const jd = p.suivi.debut; if (jd && jd <= auj && (heure >= 8 || p.essai)) { await annuler(p, "relais_visio"); await noter(p, "prise", "auto", "Le relais commence aujourd'hui.", {}, true); } else if (!jd && !a("rappel_visio") && Date.now() - Date.parse(p.suivi.accord.le) > 4 * 864e5) await noter(p, "rappel_visio", "auto", "Relais signé il y a quatre jours, sans brief ni visio : un appel aiderait."); continue; }
    if (a("livraison")) continue; const { data: V } = await sb.rpc("relais_vue", { p_projet: p.id }); if (!V?.fin) continue; const R = vueRelais(p, V, { faits: new Set(p.projet_evenement.map((y: any) => y.cle)) }), J = Math.round((Date.parse(V.fin) - Date.parse(auj)) / 864e5);
    if (auj > V.fin) { const { data: apres } = await sb.rpc("ajouter_ouvres", { j: plusJours(V.fin, 29), n: 1 }); await sb.from("projet_mail").insert({ projet_id: p.id, cle: "relais_apres", prevu: `${apres}T08:17:00Z` }); await noter(p, "livraison", "auto", "Relais terminé. Sa page est devenue le dossier de passation. Il te reste à retirer Fill de ses comptes."); continue; }
    if (sem === 5 && heure >= 14 && heure < 18 && p.suivi.point_le !== auj && V.debut < plusJours(auj, -1) && J >= 0) { await suivre(p, { point_le: auj }); await sb.from("projet_mail").insert({ projet_id: p.id, cle: "relais_point", prevu: new Date().toISOString(), corps: { point: R.point, fin: V.fin, bientot: R.moment === "fin", dernier: J <= 3 } }); }
  } catch (e) { console.error("relais", p.id, e); }
  // une formule à l'année signée : son espace s'ouvre sans attendre qu'il touche le lien
  for (const p of (act ?? []).filter((x: any) => x.proc === "fill" && x.suivi?.accord && !x.champs?.organisation && enEspace(x)) as any[]) try { await ouvrirRelais(p); } catch (e) { console.error("espace", p.id, e); if (!p.projet_evenement.some((y: any) => y.cle === "erreur")) await noter(p, "erreur", "auto", "Son espace ne s'est pas ouvert : " + net((e as Error).message, 160) + "."); }
  // la fin d'un relais ou d'un abonnement : deux semaines avant, puis le jour même
  try { const { data: fins } = await sb.rpc("contrats_fins");
    for (const x of (fins ?? []) as any[]) { const p = (act ?? []).find((y: any) => y.id === x.projet), a = (k: string) => (p?.projet_evenement ?? []).some((y: any) => y.cle === k && Date.parse(y.le) > Date.parse(x.fin) - 20 * 864e5), J = Math.round((Date.parse(x.fin) - Date.parse(auj)) / 864e5); if (!p || x.relais && a("livraison")) continue;
      if (J <= 14 && J > 0 && !a("rappel_fin")) await noter(p, "rappel_fin", "auto", x.relais ? `Le relais se termine le ${jourFr(x.fin)}. La suite se choisit sur sa page, tu es prévenu.` : `L'abonnement se termine le ${jourFr(x.fin)}. Son dossier de fin est à préparer : colle le lien dans sa fiche, le mail part seul.`);
      if (J <= 0 && !(x.relais && J < 0) && !a("rappel_passation")) await noter(p, "rappel_passation", "auto", x.relais ? "Dernier jour du relais. Demain, sa page devient le dossier de passation : ajoute dans les demandes ce qui manque encore." : `Dernier jour de l'abonnement.${x.dossier ? " Son dossier lui est envoyé." : " Il manque le lien de son dossier : colle-le dans sa fiche."}`); } } catch (e) { console.error("fins de contrat", e); }
  // la fin d'un suivi : une semaine avant, puis le jour même
  const { data: arrets } = await sb.from("projet").select("*, projet_evenement(cle, le)").neq("statut", "perdu").not("suivi->>suivi_fin", "is", null).limit(200);
  for (const p of (arrets ?? []) as any[]) { const fin = p.suivi.suivi_fin; const J = Math.round((Date.parse(fin) - Date.parse(auj)) / 864e5), a = (k: string) => p.projet_evenement.some((y: any) => y.cle === k && Date.parse(y.le) > Date.parse(fin) - 20 * 864e5);
    if (J <= 7 && J > 0 && !a("rappel_fin")) await noter(p, "rappel_fin", "auto", `Le suivi se termine le ${jourFr(fin)} : fichiers et nom de domaine à lui remettre.`);
    if (J <= 0 && !a("rappel_passation")) await noter(p, "rappel_passation", "auto", "Dernier jour du suivi : l'hébergement peut être coupé, une fois le transfert vérifié."); }
  await facturerFill(null).catch((e) => console.error("factures Fill", e));
  // PDF pas encore fabriqués (un avoir demandé dans Hors-champ, une coupure)
  const { data: np } = await sb.from("facture_emise").select("id").is("pdf", null).limit(10); for (const x of np ?? []) await pdfFacture(x.id).catch((e) => console.error("pdf facture", e));
  // 3. alertes à Ewen
  const { data: al } = await sb.from("projet_evenement").update({ alerte_le: new Date().toISOString() }).eq("alerte", true).is("alerte_le", null).select("*, projet(*)");
  for (const e of (al ?? []).sort((x: any, y: any) => x.id - y.id)) { const m = alerteDe(e.projet, e); let joint: any[] = [];
    // sa copie de la facture, à ranger dans sa comptabilité
    const nf = /\bFacture(?: de solde)? ((?:F-\d{4}|ESSAI)-\d+)/i.exec(e.texte)?.[1]; if (nf) try { const { data: x } = await sb.from("facture_emise").select("id").eq("num", nf).maybeSingle(); if (x) { const d = await pdfFacture(x.id); joint = [{ name: d.nom, content: d.contenu }]; } } catch (er) { console.error("copie facture", er); }
    const r = await envoyerSmtp({ sender: { name: e.projet.marque === "fill" ? "Hors-champ · Fill" : "Hors-champ", email: EWEN }, to: [{ email: EWEN }], replyTo: { email: "contact@studioes.fr" }, headers: { "Message-ID": await identifiant(CLE, "a", e.id) }, subject: m.objet, htmlContent: m.html, ...(joint.length ? { attachment: joint } : {}) });
    if (r.ok) bilan.alertes++; else await sb.from("projet_evenement").update({ alerte_le: null }).eq("id", e.id); }
  // 4. mails aux clients
  const { data: mod } = await sb.from("projet_modele").select("cle, valide"), OK = new Set((mod ?? []).filter((x: any) => x.valide).map((x: any) => x.cle));
  const { data: dus } = await sb.from("projet_mail").select("*, projet(*)").eq("statut", "prevu").lte("prevu", new Date().toISOString()).order("prevu").limit(30);
  for (const m of dus ?? []) { const p = m.projet, def = (MAILS as any)[m.cle]; if (!def) { await sb.from("projet_mail").update({ statut: "erreur", erreur: "modèle inconnu" }).eq("id", m.id); continue; }
    // sur une commande d'essai, le mail part vers la boîte d'essai sans attendre la validation de son modèle
    if (def.auto && !OK.has(m.cle) && !p.essai) { bilan.attente++; continue; }
    const { data: pris } = await sb.from("projet_mail").update({ statut: "envoi" }).eq("id", m.id).eq("statut", "prevu").select("id").maybeSingle(); if (!pris) continue;
    /* « ne plus recevoir de message » arrête les relances et les avis, jamais ce qui concerne une commande en cours */ if (/^relance|^avis|^suite|^relais_apres/.test(m.cle) && (await sb.from("mail_stop").select("email").eq("email", p.email).maybeSingle()).data) { await sb.from("projet_mail").update({ statut: "annule", erreur: "ne souhaite plus de mails" }).eq("id", m.id); continue; }
    // le travail est allé plus vite que le calendrier : annoncer des dates déjà passées n'aurait pas de sens
    if (m.cle === "calendrier") { const F = await faits(p.id); if (["brochure_ok", "bat", "livraison", ...(p.proc === "saison" ? [] : ["essai", "version"])].some((x) => F.has(x))) { await sb.from("projet_mail").update({ statut: "annule", erreur: "déjà dépassé par l'avancement" }).eq("id", m.id); await suivre(p, { calendrier: p.suivi?.calendrier ?? p.suivi?.calendrier_propose ?? null, calendrier_part: null }); continue; } }
    // le calendrier part seul avec les dates proposées, si Ewen n'y a pas touché
    if (m.cle === "calendrier" && !p.suivi?.calendrier && p.suivi?.calendrier_propose) await suivre(p, { calendrier: p.suivi.calendrier_propose, calendrier_part: null });
    if (m.cle === "calendrier") p.plan_ok = !!p.essai || OK.has("plan");
    if (m.corps) { p.suivi = { ...p.suivi, message: m.corps }; if (!m.corps.objet && m.repond) { const { data: q } = await sb.from("projet_evenement").select("detail").eq("projet_id", p.id).eq("cle", "question").eq("detail->>mid", m.repond).limit(1).maybeSingle(); if (q?.detail?.sujet) p.suivi.message = { ...m.corps, re: q.detail.sujet }; } }
    await facturesDe(p); if (m.cle === "virement" && !p.factures.length) p.sans_rib = true;
    const c = mailDe(m.cle, p)!, nom = p.marque === "fill" ? "Fill" : "Studio ES";
    let jointe: any[] = []; if (/^(confirme|virement)$/.test(m.cle) && p.suivi?.accord?.nom && p.suivi.accord.mode !== "bon") try { const d = await pdfDe(p); jointe = [{ name: d.nom, content: d.contenu }]; } catch (e) { console.error("devis joint", e); }
    if (enDates(p) && (m.cle === "livraison" || m.cle === "version" && p.suivi?.versions?.at(-1)?.etape === "bat")) try { const d = await batJoint(p); if (d) jointe.push(d); } catch (e) { console.error("bon à tirer joint", e); }
    const Q: Record<string, string[]> = { virement: ["acompte", "commande"], confirme: p.suivi?.accord?.mode === "virement" ? [] : ["acompte", "commande", "echeance"], facture_a: ["acompte", "commande", "echeance"], facture: p.type_client === "public" ? [] : ["solde"], rappel_facture: ["solde", "total", "commande"], facture_mois: ["echeance", "suivi"], suivi: ["suivi"] };
    const fj = m.corps?.fac ? { id: m.corps.fac.id } : [...p.factures].reverse().find((x: any) => (Q[m.cle] ?? []).includes(x.quoi)); if (fj) try { const d = await pdfFacture(fj.id); jointe.push({ name: d.nom, content: d.contenu }); } catch (e) { console.error("facture jointe", e); if (/^facture|^fill_facture/.test(m.cle)) { await sb.from("projet_mail").update({ statut: "prevu" }).eq("id", m.id); continue; } }
    const r = await envoyerSmtp({ sender: { name: nom, email: EWEN }, to: [{ email: m.corps?.fac?.email ?? p.email, name: m.corps?.fac?.contact ?? p.contact ?? undefined }], replyTo: { email: "contact@studioes.fr", name: `Ewen Soupault, ${nom}` }, headers: { "Message-ID": await identifiant(CLE, "m", m.id), ...(m.repond ? { "In-Reply-To": m.repond, References: m.repond } : {}) }, subject: (p.essai && !p.suivi?.message?.re ? "[Essai] " : "") + c.objet, htmlContent: c.html, ...(jointe.length ? { attachment: jointe } : {}) });
    if (r.ok) { bilan.mails++; await sb.from("projet_mail").update({ statut: "envoye", envoye_le: new Date().toISOString(), objet: c.objet, html: c.html }).eq("id", m.id);
      if (fj) await sb.from("facture_emise").update({ envoyee_le: new Date().toISOString() }).eq("id", fj.id);
      if (m.cle === "calendrier" && !(await faits(p.id)).has("calendrier")) await noter(p, "calendrier", "auto", "Déroulé envoyé, avec ses dates.");
      else if ((def.auto || /relance/.test(m.cle)) && m.cle !== "fill_facture") await noter(p, m.cle, "auto", `Mail envoyé : ${def.n.charAt(0).toLowerCase()}${def.n.slice(1)}.`); }
    else { const t = (await r.text()).slice(0, 200); await sb.from("projet_mail").update({ statut: "erreur", erreur: t }).eq("id", m.id); await noter(p, "erreur", "auto", `Un mail n'est pas parti (${def.n.toLowerCase()}).`, { message: t }); } }
  return bilan;
}

// deux sites appellent cette fonction : la page des devis et l'espace Fill
Deno.serve(async (req) => { const r = await servir(req), o = req.headers.get("Origin") ?? ""; if (o !== ORIGINE_FILL) return r; const h = new Headers(r.headers); h.set("Access-Control-Allow-Origin", o); h.set("Access-Control-Allow-Headers", "content-type, authorization, apikey, x-client-info"); return new Response(r.body, { status: r.status, headers: h }); });
async function servir(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method === "GET") { // une page ou une photo déposée pour un client : l'adresse ne se devine pas
    const i = new URL(req.url).searchParams.get("i") ?? "", tele = new URL(req.url).searchParams.has("t"); if (!/^[0-9a-f-]{36}$/.test(i)) return new Response("Introuvable", { status: 404 });
    const { data: x } = await sb.from("hc_piece").select("id, projet_id, livrable, nom, mime, octets, mini, chemin").eq("id", i).or("genre.in.(version,soir),and(genre.eq.jointe,projet_id.not.is.null),and(genre.eq.apercu,projet_id.not.is.null),chemin.not.is.null").maybeSingle(); if (!x) return new Response("Introuvable", { status: 404 });
    if (x.livrable === "bat-signe") try { Object.assign(x, await signerBat(x)); } catch (e) { console.error("bon à tirer signé", e); return new Response("Votre bon à tirer signé se prépare. Réessayez dans un instant.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
    if (x.chemin) { // un gros fichier : une adresse signée, valable une heure, à chaque ouverture
      const zip = !/pdf$/.test(x.mime), nomF = `${String(x.nom).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "")}${/\.[a-z0-9]{2,4}$/i.exec(x.chemin)?.[0] ?? ""}`;
      const { data: l } = await sb.storage.from("fichiers").createSignedUrl(x.chemin, 3600, zip || tele ? { download: nomF } : undefined); if (!l?.signedUrl) return new Response("Introuvable", { status: 404 });
      return new Response(null, { status: 302, headers: { Location: l.signedUrl, "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" } }); }
    const petite = new URL(req.url).searchParams.has("p") && x.mini; if (petite) { x.octets = x.mini; x.mime = "image/jpeg"; }
    const o = String(x.octets).slice(2), u8 = new Uint8Array(o.length / 2); for (let n = 0; n < u8.length; n++) u8[n] = parseInt(o.substr(n * 2, 2), 16);
    return new Response(u8, { headers: { "Content-Type": /^(image\/(jpeg|png|webp)|application\/pdf)$/.test(x.mime) ? x.mime : "application/octet-stream", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, immutable", "Cross-Origin-Resource-Policy": "cross-origin", "X-Robots-Tag": "noindex", ...(tele || x.mime === "application/octet-stream" ? { "Content-Disposition": `attachment; filename="${String(x.nom).normalize("NFD").replace(/[^A-Za-z0-9._-]+/g, "-")}"` } : {}) } });
  }
  if (req.method !== "POST") return json({ erreur: "Méthode" }, 405);
  const u = new URL(req.url); let b: any; try { b = await req.json(); } catch { return json({ erreur: "Requête illisible" }, 400); }
  try {
    if (u.searchParams.has("cal")) return await calcom(b);
    if (b.action === "tournee" || b.action === "prelevement" || b.action === "relever" || b.action === "facturer_fill" || b.action === "finir_suivi" || b.action === "garder_suivi" && !b.jeton) { const j = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!(j.length >= 32 && (j === CLE || (await sb.rpc("verifier_jeton_pilote", { p: j })).data === true))) return json({ erreur: "Refusé" }, 403);
      if (/_suivi$/.test(b.action)) { const { data: p } = /^[0-9a-f-]{36}$/.test(String(b.projet ?? "")) ? await sb.from("projet").select("*").eq("id", b.projet).maybeSingle() : { data: null }; if (!p) return json({ erreur: "Fiche introuvable" }, 404); await (b.action === "finir_suivi" ? arreterSuivi(p, "toi", b.fin) : garderSuivi(p, "toi")); return json({ ok: true }); }
      if (b.action === "facturer_fill") return json({ jointes: /^[0-9a-f-]{36}$/.test(String(b.organisation ?? "")) ? await facturerFill(b.organisation, true) : [] });
      return json(b.action === "relever" ? await (await import("./courrier.ts")).relever(sb, CLE) : b.action === "prelevement" ? await prelevement(b) : await tournee()); }
    const org = req.headers.get("Origin") ?? ""; if (org === ORIGINE_FILL) { if (b.action === "espace_brief") return await espaceBrief(req, b); if (b.action !== "entrer") return json({ erreur: "Action inconnue" }, 400); }
    else if (org !== ORIGINE) return json({ erreur: "Origine non autorisée" }, 403);
    if (b.action === "dossier") return await depuisDossier(b);
    // juste après la signature d'un relais dans son dossier : l'adresse de sa page
    if (b.action === "commande") { const { data: q } = await sb.from("projet").select("jeton, cree, suivi").eq("ref", "commande:" + net(b.reference, 60)).maybeSingle(); return q && b.empreinte && q.suivi?.accord?.empreinte === b.empreinte && Date.now() - Date.parse(q.cree) < 36e5 ? json({ jeton: q.jeton }) : json({ erreur: "Commande introuvable" }, 404); }
    return await page(req, b);
  } catch (e) { console.error(e); return json({ erreur: "Le service ne répond pas pour le moment. Réessayez dans un instant." }, 500); }
}
