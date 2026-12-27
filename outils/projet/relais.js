// Le relais, côté serveur : ce que voit le client sur sa page (relais/), ce qu'il y fait, et ce qui part tout seul.
// Pur calcul ici ; la fonction « projet » lit la base (relais_vue), signe les fichiers et envoie les mails.
const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"], JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const plat = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\u2019\u2018`]/g, "'");
const plus = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const ecart = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
const min1 = (t) => /^\p{Lu}[\p{Ll}’' ]/u.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;

/* ---------- une demande écrite comme elle vient : titre, supports, date, urgence ---------- */
const SUPPORTS = [["presse", /communique|la presse|journalistes?/], ["news", /newsletter|infolettre|lettre d'information/], ["bulletin", /bulletin|magazine municipal/], ["flyer", /flyers?|tracts?/], ["depliant", /depliants?/], ["affiche", /affiches?\b/], ["invitation", /invitations?|carton d'/], ["discours", /discours/], ["edito", /\bedito/], ["agenda", /\bagenda\b/], ["story", /\bstor(y|ies)\b/], ["majpage", /(page|horaires|rubrique).{0,40}\bsite\b|\bsite\b.{0,40}(page|horaires|rubrique)/], ["actu", /\bsite\b|\bactu(alite)?s?\b/], ["post", /facebook|instagram|linkedin|reseaux|\bposts?\b|publications?/]];
const FOURNI = /(ci-?\s?joint|en piece jointe|voici|je vous envoie|j'ajoute)/;
export function lireDemande(texte, auj, nbPhotos = 0) {
  const t = String(texte ?? "").replace(/\s+\n/g, "\n").trim(), p = plat(t), urgente = /\burgen(t|ce)|au plus vite|tout de suite|des que possible|aujourd'hui/.test(p);
  const phrases = p.split(/[.!?\n]+/), pris = new Set();
  for (const f of phrases) for (const [id, re] of SUPPORTS) if (re.test(f) && !(FOURNI.test(f) && /affiche|flyer|depliant|invitation/.test(id)) && !/\bpas (sur|de|d')/.test(f)) pris.add(id);
  if (pris.has("majpage")) pris.delete("actu");
  // rien de nommé : prévenir tout le monde, c'est une publication et une actualité
  if (!pris.size) { pris.add("post"); if (/prevenir|annoncer|informer|tout le monde|habitants|ferme|fermeture|travaux|coupure/.test(p)) pris.add("actu"); }
  let m = (t.split(/\n|(?<=[.!?])\s/).map((x) => x.replace(/^(bonjour|bonsoir)[^,.!\n]*[,.!]?\s*/i, "").trim()).find((x) => x.length > 2) ?? t);
  for (let i = 0; i < 3; i++) m = m.replace(/^(urgent\s*[:,!]?|voici|ci-joint|il (?:nous )?(?:faudrait|faut)|(?:est-ce que )?(?:vous )?(?:pouvez|pourriez|peux|pourrais)[- ]?(?:vous|tu)?|merci de|(?:j['’]|nous |on |je )(?:aimerais|aimerions|aimerait|voudrais|voudrions|voudrait|souhaite|souhaitons)|besoin (?:de|d['’]))\s*/i, "");
  const v = m.search(/[,;:(]/); if (v >= 12) m = m.slice(0, v); let titre = "";
  for (const w of m.split(/\s+/)) { if ((titre + " " + w).trim().length > 56) { const c = titre.search(/\s(pour|sur|afin|avec|dans|qui|à)\s(?!.*\s(pour|sur|afin|avec|dans|qui|à)\s)/i); if (c >= 20) titre = titre.slice(0, c); break; } titre = (titre + " " + w).trim(); }
  titre = titre.replace(/\s(a|aura|ont|auront) lieu\b.*$|\sse (tient|tiendra|déroule|déroulera)\b.*$/i, "").replace(/[\s,;:.!?]+$/, "").replace(/\s+(de|du|des|le|la|les|un|une|à|au|aux|et|pour|sur|avec|en|dans|que|qui|son|sa|ses|notre|nos)$/i, ""); titre = titre.charAt(0).toUpperCase() + titre.slice(1);
  return { titre: titre.length >= 3 ? titre : nbPhotos ? "Photos à publier" : "Votre demande", lignes: [...pris].slice(0, 5).map((x) => ({ prestation: x, quantite: 1 })), urgente, parution: dateDite(p, auj, [...pris].some((x) => /affiche|flyer|depliant|invitation|bulletin/.test(x))) };
}
/* la date de parution : seulement si une date est écrite, et jamais plus tard que l'événement annoncé */
export function dateDite(p, auj, imprime = false) {
  const L = [], [a, mo] = auj.split("-").map(Number); let m;
  const re = new RegExp(`\\b(\\d{1,2})(?:er)?\\s+(${MOIS.join("|")})(?:\\s+(\\d{4}))?`, "g");
  while ((m = re.exec(p))) { const mm = MOIS.indexOf(m[2]) + 1, an = m[3] ? +m[3] : mm < mo ? a + 1 : a; L.push(`${an}-${String(mm).padStart(2, "0")}-${m[1].padStart(2, "0")}`); }
  const r2 = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/g; while ((m = r2.exec(p))) { const mm = +m[2]; if (mm > 12) continue; const an = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : mm < mo ? a + 1 : a; L.push(`${an}-${String(mm).padStart(2, "0")}-${m[1].padStart(2, "0")}`); }
  const js = new Date(auj + "T12:00:00Z").getUTCDay(); for (const [i, j] of JOURS.entries()) if (new RegExp(`\\b${j}\\b`).test(p) && !L.length) L.push(plus(auj, ((i - js + 7) % 7) || 7));
  if (/\bdemain\b/.test(p) && !/apres-demain/.test(p)) L.push(plus(auj, 1));
  const ok = L.filter((d) => !isNaN(Date.parse(d + "T12:00:00Z")) && new Date(d + "T12:00:00Z").toISOString().slice(0, 10) === d && d > auj && ecart(auj, d) < 300).sort()[0]; if (!ok) return null;
  // l'événement a lieu ce jour-là : on l'annonce quelques jours avant quand le temps le permet
  const e = ecart(auj, ok); if (imprime) return e > 25 ? plus(ok, -21) : e > 8 ? plus(auj, 4) : e > 2 ? plus(ok, -1) : auj; return e > 9 ? plus(ok, -5) : e > 4 ? plus(ok, -3) : e > 2 ? plus(ok, -1) : e > 1 ? plus(auj, 1) : auj;
}

/* ---------- la page ---------- */
export const CANAUX = [["site", "Site internet"], ["facebook", "Facebook"], ["instagram", "Instagram"], ["newsletter", "Lettre d’information"], ["panneau", "Panneau lumineux", 1], ["appli", "Application de la commune", 1], ["linkedin", "LinkedIn", 2], ["google", "Fiche Google", 2]];
const TEXTE = (F) => F.map((f) => typeof f?.contenu === "string" ? f.contenu : f?.legende).filter((t) => typeof t === "string" && t.trim()).join("\n\n");
const FAIT = /^(validee|livree)$/, ROUTE = /^(deposee|confirmee|production|correction)$/;
export function vueRelais(p, V, { signes = {}, passation = false, faits = new Set(), joints = [] } = {}) {
  const auj = V.auj, pub = p.type_client === "public", rdv = p.suivi?.rdv, fini = V.fin && (auj > V.fin || faits.has("livraison")), commence = faits.has("prise") && V.statut === "active", reste = V.fin ? ecart(auj, V.fin) : 99, duree = V.fin && V.debut ? ecart(V.debut, V.fin) + 1 : 30;
  const moment = passation || fini && commence ? "termine" : !commence ? "avant" : reste <= Math.max(5, Math.min(12, Math.round(duree / 3))) ? "fin" : "cours";
  const img = (c) => /\.(png|jpe?g|webp|gif|avif)$/i.test(String(c ?? ""));
  const pieces = (V.pieces ?? []).map((d) => { const F = d.version?.fichiers ?? [], imgs = F.flatMap((f) => img(f?.chemin) ? [signes[f.chemin]] : (f?.vues ?? []).map((v) => signes[v])).filter(Boolean), relire = d.statut === "a_valider";
    return { id: d.id, jour: d.jour, titre: d.titre, etat: relire ? "relire" : FAIT.test(d.statut) ? "fait" : d.statut === "attente_client" ? "attente" : "route", version: d.version?.id ?? null, imgs, texte: TEXTE(F) || (d.version ? "" : d.brief), mot: d.version?.note || "", avant: relire && d.parution && d.parution > auj ? plus(d.parution, -1) : null, reste: Math.max(0, 2 - (d.corrections ?? 0)),
      fichiers: FAIT.test(d.statut) ? F.filter((f) => f?.chemin && signes["dl:" + f.chemin]).map((f) => ({ t: f.libelle || f.nom || "Fichier", lien: signes["dl:" + f.chemin] })) : [] }; });
  const A = new Map((V.acces ?? []).map((a) => [a.canal, a])), acces = CANAUX.filter(([c, , pr]) => A.has(c) ? A.get(c).statut !== "sans_objet" : !pr || pr === (pub ? 1 : 2)).map(([c, nom]) => { const a = A.get(c); return { canal: c, nom: c === "appli" && !pub ? "Application" : nom, ok: a && a.statut !== "a_donner" ? a.le : null, qui: a?.note || "" }; });
  const R = { nom: p.structure, public: pub, moment, auj, debut: V.debut, fin: V.fin, prevue: V.prevue, prix: V.prix, fins: moment === "cours" || moment === "fin" ? V.fins : [], pieces, acces, visio: rdv?.le && !commence ? { le: rdv.le, lien: rdv.visio || null } : null, rdv: `https://cal.com/studioes/30min?name=${encodeURIComponent(p.contact ?? "")}&email=${encodeURIComponent(p.email ?? "")}`,
    contact: p.contact, rendus: faits.has("livraison"), point: moment === "cours" || moment === "fin" ? pointRelais(p, V, acces) : null };
  if (moment === "termine") { R.passation = passationDe(p, V, pieces, acces, passation);
    // trois mois après la fin, tout s'efface : le dernier jour en ligne est la veille (espace_echeance en base)
    if (V.fin) { const [a, m, d] = V.fin.split("-").map(Number); R.ferme = new Date(Date.UTC(a, m + 2, Math.min(d, new Date(Date.UTC(a, m + 3, 0)).getUTCDate()) - 1)).toISOString().slice(0, 10); } }
  // avant le premier jour : le brief à remplir, ou ce qu'il en a dit
  if (moment === "avant") { const B = p.suivi?.brief_relais; R.tot = V.tot; R.jours = V.jours ?? []; R.dsigne = p.suivi?.debut_signe ?? null; R.brief = B ? { moi: B.moi, qui: B.qui, tel: B.tel, hab: B.hab, n: pieces.length } : null; R.fichiers = joints; }
  if (!passation) { R.jeton = p.jeton; R.bon = /^https:\/\/dossiers\.studioes\.fr\//.test(p.suivi?.bon ?? "") ? p.suivi.bon : null; R.lecture = p.suivi?.passation ?? null; R.factures = pub ? [] : (V.factures ?? []).map((f) => ({ id: f.id, num: f.num, montant: f.montant, payee: !!f.payee_le, avant: f.echeance })); } else R.lecteur = true;
  return R;
}
/* le point de la semaine : ce qui est fait depuis sept jours, ce qui part, ce qui attend le client */
export function pointRelais(p, V, acces) {
  const il7 = plus(V.auj, -6), P = V.pieces ?? [], T = (d) => min1(d.titre);
  return { fait: P.filter((d) => FAIT.test(d.statut) && (d.fait_le ?? d.jour) >= il7).map(T), route: P.filter((d) => ROUTE.test(d.statut)).map(T),
    vous: [...P.filter((d) => d.statut === "a_valider").map((d) => T(d) + ", à relire"), ...P.filter((d) => /^(attente_client|accord_requis)$/.test(d.statut)).map((d) => T(d) + ", votre réponse"), ...(acces ?? []).filter((a) => !a.ok && V.acces?.some((x) => x.canal === a.canal)).map((a) => "l’accès : " + a.nom)] };
}
function passationDe(p, V, pieces, acces, lecteur) {
  const C = p.suivi?.cadrage ?? {}, L = [], ouv = acces.filter((a) => a.ok), F = pieces.filter((x) => x.fichiers.length), S = (V.pieces ?? []).filter((d) => d.parution && d.parution > V.fin || ROUTE.test(d.statut) || d.statut === "a_valider");
  if (ouv.length) L.push({ t: "Les accès", s: "Qui a la main, et où", l: ouv.map((a) => [a.nom, a.qui || "Ouvert le " + jour(a.ok)]) });
  if (F.length) L.push({ t: "Les fichiers", s: `${F.reduce((n, x) => n + x.fichiers.length, 0)} fichiers, rangés par date`, f: F.map((x) => ({ t: x.titre, d: x.jour, f: x.fichiers })) });
  if (S.length) L.push({ t: "La suite", s: "Ce qui reste à annoncer", l: S.map((d) => [d.titre, d.parution ? "Prévu le " + jour(d.parution) : "En préparation"]) });
  const H = [...(p.contact && !C["Qui valide"] ? [["Qui valide", [p.contact, p.fonction].filter(Boolean).join(", ")]] : []), ...acces.filter((a) => a.qui).map((a) => [a.nom, a.qui]), ...Object.entries(C), ...Object.entries(p.suivi?.habitudes ?? {})].filter(([, v]) => String(v).trim()); if (H.length) L.push({ t: "Vos habitudes", s: "Qui valide, qui répond", l: H });
  L.push({ t: "Le journal", s: `${pieces.length} demande${pieces.length > 1 ? "s" : ""}, du premier au dernier jour`, l: pieces.map((x) => [x.titre, jour(x.jour)]) }); return pieces.length ? L : L.slice(0, -1);
}
export const jour = (d) => d ? new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }).replace(/^1 /, "1er ") : "";
export const cheminsDe = (V) => { const v = [], d = []; for (const x of V.pieces ?? []) for (const f of x.version?.fichiers ?? []) { if (f?.chemin) { v.push(f.chemin); if (FAIT.test(x.statut)) d.push([f.chemin, f.nom || f.libelle || "fichier"]); } for (const w of f?.vues ?? []) v.push(w); } return { v: [...new Set(v)], d }; };
