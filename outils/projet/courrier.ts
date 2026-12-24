// Les réponses par mail rejoignent la conversation du projet. La boîte contact@ est ouverte en LECTURE SEULE : rien n'y est
// marqué lu, déplacé ni supprimé. Seuls sont lus : les réponses à un mail du suivi (reconnues à leur identifiant « pj. ») et
// les messages venus de l'adresse d'un client dont le projet est en cours. Tout le reste de la boîte est ignoré.
import { Imap } from "https://raw.githubusercontent.com/studioes29/fill/c38a54c85f11705f7a4adea66710b6c87c43cf87/supabase/functions/reception/imap.ts";
import { authentification, automatique, consigne, decouper, lireMail, sujetNettoye, trierPieces } from "https://raw.githubusercontent.com/studioes29/fill/c38a54c85f11705f7a4adea66710b6c87c43cf87/supabase/functions/_partage/regles/reception.ts";
import { lireIdentifiants } from "./identifiants.ts";
import { Buffer } from "node:buffer";
import { simpleParser } from "npm:mailparser@3.7.1";

const EWEN = ["contact@studioes.fr", "ewen@studioes.fr", "studio.es@outlook.fr"];
const enB64 = (o: Uint8Array) => { let t = ""; for (let i = 0; i < o.length; i += 8192) t += String.fromCharCode(...o.subarray(i, i + 8192)); return btoa(t); };

// ce que la personne a écrit, sans la salutation, la signature ni le mail cité ; un vrai texte après la politesse est gardé
export const texteUtile = (texte: string, sujet = "", nom = "") => { const { note, cite } = decouper(texte), transfere = sujetNettoye(sujet).transfert, base = note.trim() || (transfere ? cite.trim() : ""), prenom = nom.trim().split(/\s+/)[0].replace(/[^\p{L}-]/gu, ""), net = consigne(base).trim().replace(prenom ? new RegExp(`\\n\\s*${prenom}[^\\n]{0,30}$`, "iu") : /$^/, "").trim();
  if (!net) return base.length > 2 && !/^(cordialement|bonjour)[ ,.!]*$/i.test(base) && base.length < 60 ? base : transfere ? base.slice(0, 6000) : "";
  const apres = base.slice(base.lastIndexOf(net.slice(-20)) + 20); return (/\bp\.?-?\s?s\b|\?/i.test(apres) ? base : net).slice(0, 6000); };

const jourImap = (d: Date) => `${d.getUTCDate()}-${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()]}-${d.getUTCFullYear()}`;
const versItem = (p: any, octets: Map<string, Uint8Array>) => { const adr = (a: any) => (a?.value ?? []).map((x: any) => ({ Address: x.address ?? "", Name: x.name ?? "" })).filter((x: any) => x.Address), entetes: Record<string, string> = {};
  for (const h of p.headerLines ?? []) { const k = String(h.key ?? "").toLowerCase(), v = String(h.line ?? "").replace(/^[^:]*:\s?/, "").replace(/\r?\n\s+/g, " "); entetes[k] = entetes[k] ? `${entetes[k]}\n${v}` : v; }
  return { From: adr(p.from)[0] ?? null, To: adr(p.to), Cc: adr(p.cc), Recipients: [], Subject: p.subject ?? "", RawTextBody: p.text ?? "", RawHtmlBody: typeof p.html === "string" ? p.html : "", Headers: entetes, SentAtDate: p.date ? p.date.toISOString() : "", MessageId: p.messageId ?? "",
    Attachments: (p.attachments ?? []).map((a: any) => { const j = crypto.randomUUID(); octets.set(j, new Uint8Array(a.content)); return { Name: a.filename ?? "piece-jointe", ContentType: a.contentType ?? "", ContentLength: a.size ?? a.content?.length ?? 0, ContentID: a.related ? (a.cid ?? "") : "", DownloadToken: j }; }) }; };

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

export async function traiterMail(sb: any, cle: string, item: any, octets: Map<string, Uint8Array>, projets: any[]) {
  const mail = lireMail(item); if (!mail) return "illisible";
  const refs = await lireIdentifiants(cle, `${mail.entetes["references"] ?? ""} ${mail.entetes["in-reply-to"] ?? ""}`), dEwen = EWEN.includes(mail.de);
  if (dEwen) { // il répond à l'alerte depuis sa boîte : son texte part au client, comme s'il l'avait envoyé de Hors-champ
    const a = refs.find((x) => x.genre === "a"); if (!a) return "a_toi";
    const { data: e } = await sb.from("projet_evenement").select("projet_id").eq("id", Number(a.id)).maybeSingle(); if (!e) return "inconnu";
    const t = texteUtile(mail.texte, mail.sujet, "Ewen"); if (t.length < 2) return "vide";
    const { data: r, error } = await sb.rpc("projet_agir", { p: e.projet_id, action: "mail", d: { cle: "message", etape: "reponse", texte: "Réponse envoyée depuis ta boîte mail.", suivi: { message: { objet: "", texte: t } } } }); if (error) throw new Error(error.message);
    return r?.ok ? "reponse" : "refuse"; }
  if (automatique(mail, { adressesFill: EWEN })) return "automatique";
  // un abonné Fill répond à un message de son espace : sa réponse rejoint le fil de la demande
  const dem = refs[0]?.genre === "d" ? refs[0].id : refs.length ? null : (await sb.rpc("demande_de_mail", { p_email: mail.de, p_sujet: mail.sujet })).data;
  if (dem) { const { data: d } = await sb.from("demande").select("organisation_id").eq("id", dem).maybeSingle();
    if (d) { const T = texteUtile(mail.texte, mail.sujet, mail.nom ?? ""), { gardees, ecartees } = trierPieces(mail.pieces), rangees: { nom: string; chemin: string }[] = [], ko = ecartees.map((x: any) => x.nom);
      for (const [n, q] of gardees.slice(0, 10).entries()) { const o = octets.get(q.jeton!), chemin = `${d.organisation_id}/${dem}/${Date.now() + n}-${String(q.nom).normalize("NFD").replace(/[^A-Za-z0-9._-]+/g, "-").slice(-80)}`, ext = (/\.([a-z0-9]{2,5})$/i.exec(q.nom)?.[1] ?? "").toLowerCase();
        if (o && o.length < 24e6 && !(await sb.storage.from("fichiers").upload(chemin, o, { contentType: TYPES[ext] ?? "application/octet-stream" })).error) rangees.push({ nom: q.nom, chemin }); else ko.push(q.nom); }
      const { data: r, error } = await sb.rpc("demande_reponse_mail", { p_demande: dem, p_email: mail.de, p_nom: mail.nom ?? "", p_texte: [T, ko.length ? `(Non joint, resté dans la boîte mail : ${ko.join(", ")})` : ""].filter(Boolean).join("\n\n"), p_pieces: rangees });
      if (error) throw new Error(error.message); if (r === "demande" || r === "vide") return r; } }
  let p: any = null; const m = refs.find((x) => x.genre === "m");
  if (m) { const { data } = await sb.from("projet_mail").select("projet_id").eq("id", m.id).maybeSingle(); if (data) p = (await sb.from("projet").select("*").eq("id", data.projet_id).maybeSingle()).data; }
  if (!p) { const j = /dossiers\.studioes\.fr\/projet\/[^\s"<>]*#([A-Za-z0-9]{20,40})/.exec(`${mail.texte}\n${item.RawHtmlBody ?? ""}`)?.[1]; if (j) p = (await sb.from("projet").select("*").eq("jeton", j).maybeSingle()).data; }
  const siens = projets.filter((x) => x.email === mail.de); if (!p) p = siens.find((x) => x.statut === "actif" && !x.suivi?.parent) ?? siens[0];
  if (!p) return "inconnu";
  const texte = texteUtile(mail.texte, mail.sujet, mail.nom ?? ""), { gardees, ecartees } = trierPieces(mail.pieces), pieces: { id: string; nom: string }[] = [], refusees = ecartees.map((x: any) => x.nom);
  if (texte.length < 2 && !gardees.length && !refusees.length) return "vide";
  for (const q of gardees.slice(0, 10)) { const o = octets.get(q.jeton!), ext = (/\.([a-z0-9]{2,5})$/i.exec(q.nom)?.[1] ?? "").toLowerCase(); if (!o || o.length > 12e6) { refusees.push(q.nom); continue; }
    const { data: id, error } = await sb.rpc("piece_ajouter", { p_projet: p.id, p_genre: "jointe", p_nom: q.nom, p_mime: TYPES[ext] ?? "application/octet-stream", p_b64: enB64(o), p_ordre: 0 }); if (error) refusees.push(q.nom); else pieces.push({ id, nom: q.nom }); }
  const doute = authentification(mail.entetes, mail.de) === "echec";
  await sb.from("projet_mail").update({ statut: "annule" }).eq("projet_id", p.id).eq("statut", "prevu").like("cle", "relance%");
  const { error } = await sb.rpc("projet_noter", { p: p.id, p_cle: "question", p_qui: "client", p_texte: "Il a répondu par mail.", p_detail: { message: texte || (pieces.length > 1 ? "Des fichiers, sans texte." : "Un fichier, sans texte."), par: "mail", mid: mail.id, sujet: mail.sujet.slice(0, 200), ...(mail.de !== p.email ? { de: mail.nom ? `${mail.nom} (${mail.de})` : mail.de } : {}), ...(pieces.length ? { pieces } : {}), ...(refusees.length ? { refusees: refusees.slice(0, 10) } : {}), ...(doute ? { doute: true } : {}) }, p_alerte: true });
  if (error) throw new Error(error.message); return "message";
}

export async function relever(sb: any, cle: string) {
  const user = (Deno.env.get("CONTACT_SMTP_USER") ?? "").trim() || "contact@studioes.fr", pass = Deno.env.get("CONTACT_SMTP_PASS") ?? ""; if (!pass) return { erreur: "boîte non réglée" };
  const { data: projets } = await sb.from("projet").select("id, email, statut, suivi, structure, contact, maj").not("email", "is", null).gte("maj", new Date(Date.now() - 180 * 864e5).toISOString()).neq("statut", "perdu").order("maj", { ascending: false }).limit(400);
  const { data: abo } = await sb.rpc("abonnes_adresses");
  const adresses = [...new Set([...(projets ?? []).map((x: any) => String(x.email).toLowerCase()), ...((abo ?? []) as any[]).map((x) => String(x?.abonnes_adresses ?? x))])].filter((a: any) => /^[a-z0-9._%+'-]+@[a-z0-9.-]+$/.test(a) && !EWEN.includes(a)) as string[]; if (!adresses.length) return { mails: [] };
  const { data: dep } = await sb.from("reglage").select("valeur").eq("cle", "courrier_depuis").maybeSingle(), depart = Date.parse(dep?.valeur ?? "") || Date.now();
  const imap = new Imap(), bilan: string[] = [], garde = setTimeout(() => imap.fermer(), 90e3);
  try {
    await imap.connecter((Deno.env.get("OVH_IMAP_HOST") ?? "").trim() || "ssl0.ovh.net"); await imap.connexion(user, pass, true);
    const depuis = `SINCE ${jourImap(new Date(Math.max(depart - 864e5, Date.now() - 3 * 864e5)))}`, uids = new Set(await imap.chercher(`${depuis} OR HEADER References "<pj." HEADER In-Reply-To "<pj."`));
    for (const a of adresses) for (const u of await imap.chercher(`${depuis} FROM "${a}"`)) uids.add(u);
    for (const uid of [...uids].sort((x, y) => x - y).slice(-60)) {
      const v = await imap.apercu(uid), mid = v.id || `uid:${uid}`; const { data: pris } = await sb.rpc("courrier_prendre", { p_mid: mid }); if (pris !== true) continue;
      let issue = "erreur";
      try { if (v.poids > 24e6) issue = "trop lourd"; else { const src = await imap.source(uid); if (src) { const octets = new Map<string, Uint8Array>(), mail = await simpleParser(Buffer.from(src)); issue = mail.date && mail.date.getTime() < depart ? "ancien" : await traiterMail(sb, cle, versItem(mail, octets), octets, projets ?? []); } } }
      catch (e) { console.error("courrier", e); }
      await sb.rpc("courrier_classer", { p_mid: mid, p_issue: issue }); bilan.push(issue);
    }
  } finally { clearTimeout(garde); await imap.fermer(); }
  return { mails: bilan };
}
