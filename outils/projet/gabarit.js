// Copie exacte de _partage/courriel.ts du dépôt « fill » : un seul gabarit pour les deux marques. Modifier là-bas, recopier ici.
// Gabarit unique des e-mails automatiques de Fill et de Studio ES. Même langage que les deux sites : des feuilles
// arrondies posées l'une sous l'autre, un grand titre suivi d'une ligne en italique, une carte sombre pour
// l'information à garder, un seul bouton. Le bandeau et la signature sont des images (outils/mail/images.py) : les
// messageries en mode sombre recolorent le HTML mais jamais les images. Tout le reste est du vrai texte.
//
//   marque     « fill » (par défaut) ou « studio »
//   etape      Fill : « recue », « confirmee », « relire », « livree » (gardée pour le suivi, le bandeau est le même partout)
//   titre      titre du message (HTML échappé par l'appelant)
//   suite      deuxième ligne du titre, en italique (facultatif, HTML échappé)
//   aperçu     ligne d'aperçu des messageries (facultatif)
//   bonjour    prénom du destinataire (« » accepté) : ouvre le message par « Bonjour Camille, » ; absent, rien n'est ajouté
//   texte      paragraphes principaux
//   lignes     [[libellé, valeur]] : une petite table (HTML échappé)
//   prix       true quand les valeurs sont des montants : libellé large à gauche, montant calé à droite
//   etapes     [{ titre, texte? }] : une liste numérotée, pour ce qu'il y a à faire dans l'ordre
//   encart     { titre?, texte } : l'information à garder sous la main (adresse, date, chiffres), sur carte sombre
//   bouton     { libelle, lien }
//   apres      paragraphes secondaires, toujours lisibles
//   fin        dernière ligne avant la signature (« À très vite, » par défaut, false pour ne rien mettre)
//   interne    true pour un message adressé à Ewen : ni signature ni pied de page
//   pied       phrase ajoutée au pied de page (désinscription, raison de l'envoi)
const POLICE = "'Inter Tight',Arial,Helvetica,sans-serif";
const TITRES = "'Bricolage Grotesque','Arial Black',Arial,Helvetica,sans-serif";
const SUITE = "Urbanist,'Avenir Next',Avenir,'Helvetica Neue',Arial,sans-serif";
const RDV = "https://cal.com/studioes/30min";

const MARQUES = {
  fill: { nom: "Fill", site: "fill.studioes.fr", images: "https://fill.studioes.fr/assets/mail", polices: "https://fill.studioes.fr/assets/f", fond: "#EDE8DF", feuille: "#FBF9F6", encre: "#1A1A1A", clair: "#F8F5F2", doux: "#E9E1FF", trait: "#D3CBBF", vif: "#B8A4FF", pied: "#5F5953", signe: "Ewen Soupault, Fill, service de communication externalisé. Prendre rendez-vous", role: "Fill, le service de communication externalisé de Studio ES." },
  studio: { nom: "Studio ES", site: "studioes.fr", images: "https://studioes.fr/images/mail", polices: "https://studioes.fr/f", fond: "#141414", feuille: "#F6F1E7", encre: "#141414", clair: "#F6F1E7", doux: "#E6DECD", trait: "#CFC6B4", vif: "#F6F1E7", pied: "#B5AFA3", signe: "Ewen Soupault, Studio ES, photographie, saisons culturelles, sites et outils. Prendre rendez-vous", role: "Studio ES, photographie, saisons culturelles, sites et outils, en Bretagne." },
};
const ETAPES = { recue: "Reçue", confirmee: "Confirmée", relire: "À relire", livree: "Livrée" };
export const LOGO = "https://fill.studioes.fr/assets/mail/fill.png"; // anciens messages et pages : adresse gardée
export const P = `margin:0 0 16px;font:400 17px/1.55 ${POLICE};color:#2A2724`;
const P2 = `margin:0 0 14px;font:400 15px/1.55 ${POLICE};color:#57514B`;
const T = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';

const encart = (e, m) => e ? `<table ${T} style="margin:8px 0 22px"><tr><td bgcolor="${m.encre}" style="background:${m.encre};border-radius:22px;padding:22px 24px">
        ${e.titre ? `<p style="margin:0 0 6px;font:italic 400 18px/1.3 ${SUITE};letter-spacing:-.02em;color:#C9C3BA">${e.titre}</p>` : ""}
        <p style="margin:0;font:800 ${/@/.test(nu(e.texte)) ? (nu(e.texte).length > 36 ? 13 : nu(e.texte).length > 26 ? 15 : 18) : 22}px/1.25 ${TITRES};letter-spacing:-.03em;word-break:break-word;color:${m.clair}">${e.texte}</p>
      </td></tr></table>` : "";

const montants = (l, m) => `<table ${T} style="margin:6px 0 24px">
        ${l.map(([k, v], i) => `<tr><td valign="baseline" style="padding:13px 14px 13px 0;${i ? `border-top:1px solid ${m.trait};` : ""}font:400 17px/1.4 ${POLICE};color:#2A2724">${k}</td><td valign="baseline" align="right" style="padding:13px 0;${i ? `border-top:1px solid ${m.trait};` : ""}font:800 18px/1.3 ${TITRES};letter-spacing:-.03em;white-space:nowrap;color:${m.encre}">${v}</td></tr>`).join("")}
      </table>`;

const table = (l, m, prix) => !l?.length ? "" : prix ? montants(l, m) : `<table ${T} style="margin:6px 0 24px">
        ${l.map(([k, v], i) => `<tr><td valign="baseline" width="34%" style="padding:13px 10px 13px 0;${i ? `border-top:1px solid ${m.trait};` : ""}font:italic 400 18px/1.35 ${SUITE};letter-spacing:-.02em;color:#57514B">${k}</td><td valign="baseline" style="padding:13px 0;${i ? `border-top:1px solid ${m.trait};` : ""}font:800 18px/1.3 ${TITRES};letter-spacing:-.03em;color:${m.encre}">${v}</td></tr>`).join("")}
      </table>`;

const etapes = (l, m) => l?.length ? `<table ${T} style="margin:4px 0 16px">
        ${l.map((x, i) => `<tr>
          <td width="58" valign="top" style="padding:0 0 22px;font:800 54px/.86 ${TITRES};letter-spacing:-3px;color:${m.encre}">${i + 1}</td>
          <td valign="top" style="padding:0 0 22px">
            <p style="margin:0;font:800 20px/1.15 ${TITRES};letter-spacing:-.7px;color:${m.encre}">${x.titre}</p>
            ${x.texte ? `<p style="margin:5px 0 0;font:400 16px/1.5 ${POLICE};color:#4A453F">${x.texte}</p>` : ""}
          </td></tr>`).join("")}
      </table>` : "";

const nu = (t) => String(t ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const lettres = (b) => `@font-face{font-family:'Bricolage Grotesque';font-weight:200 800;src:url(${b}/br.woff2) format('woff2')}@font-face{font-family:'Inter Tight';font-weight:100 900;src:url(${b}/it.woff2) format('woff2')}@font-face{font-family:Urbanist;font-style:italic;font-weight:100 900;src:url(${b}/ur-i.woff2) format('woff2')}`;

// espaces insécables : ponctuation, guillemets, nombres et unités (jamais dans une balise ni une adresse)
const insecables = (h) => h.replace(/>([^<]+)</g, (_, t) => ">" + t.replace(/ ([:;?!»€%])/g, "&nbsp;$1").replace(/« /g, "«&nbsp;").replace(/(\d) (h|heures?|€|unités?|mois|semaines?|jours?|minutes?|créneaux?)(?![a-zà-ÿ])/g, "$1&nbsp;$2").replace(/(\d(?:er)?) (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)/g, "$1&nbsp;$2") + "<");

// dans un titre, un petit mot reste sur la même ligne que le mot qui suit
const colle = (t) => String(t ?? "").replace(/(?<=^|[ >])(à|au|aux|avec|ça|ces|de|des|du|en|est|et|la|le|les|on|où|par|pour|se|sont|sur|un|une|votre|vos|je|vous) (?=\S)/gi, "$1&nbsp;");

// prénom à saluer : rien quand le nom est celui d'une structure ou commence par une civilité
export const prenomDe = (nom) => { const n = String(nom ?? "").trim(); return !n || /@|^(m\.?|mme\.?|monsieur|madame|mairie|ville|commune|communauté|service|secrétariat|syndicat|office|association|sarl|sas|société|l['’]|la|le|les) /i.test(n + " ") ? "" : n.split(/\s+/)[0].replace(/[<>&"]/g, "").slice(0, 30); };

export const gabarit = (c) => insecables(message({ ...c, titre: colle(c.titre), suite: c.suite ? colle(c.suite) : c.suite }));
const message = (c) => {
  const m = MARQUES[c.marque === "studio" ? "studio" : "fill"], fill = m === MARQUES.fill;
  const etape = fill && ETAPES[c.etape] ? c.etape : null;
  const entete = `${m.images}/entete.png`;
  const alt = m.nom;
  // un titre long (nom de demande, de structure) descend d'un cran pour tenir sur un téléphone
  const n = nu(c.titre).replace(/&nbsp;/g, " ").length, taille = n > 46 ? 29 : n > 26 ? 36 : 46;
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${nu(c.titre).replace(/&nbsp;/g, " ")}</title>
<style>${lettres(m.polices)}a{color:${m.encre}}@media (max-width:480px){.cr{padding:28px 22px 10px!important}}</style></head>
<body style="margin:0;padding:0;background:${m.fond}">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;color:${m.fond}">${nu(c.aperçu ?? c.texte?.[0])}</div>
<table ${T} bgcolor="${m.fond}" style="background:${m.fond}"><tr><td align="center" style="padding:14px 10px 30px">
  <table ${T} style="max-width:600px">
    <tr><td style="padding:0 0 8px;font-size:0;line-height:0"><a href="https://${m.site}" style="text-decoration:none"><img src="${entete}" width="600" alt="${alt}" style="display:block;width:100%;max-width:600px;height:auto;border:0;font:700 20px/1.4 ${POLICE};color:${fill ? m.encre : m.clair}"></a></td></tr>
    <tr><td class="cr" bgcolor="${m.feuille}" style="background:${m.feuille};border-radius:30px;padding:36px 36px 14px">
      <h1 style="margin:0 0 22px;font:800 ${taille}px/1.02 ${TITRES};letter-spacing:-.045em;color:${m.encre}">${c.titre}${c.suite ? `<br><span style="font:italic 300 ${nu(c.suite).replace(/&nbsp;/g, " ").length > 34 ? 27 : Math.min(taille, 38)}px/1.1 ${SUITE};letter-spacing:-.03em">${c.suite}</span>` : ""}</h1>
      ${c.bonjour == null ? "" : `<p style="${P}">Bonjour${c.bonjour ? " " + c.bonjour : ""},</p>`}
      ${(c.texte ?? []).map((t) => `<p style="${P}">${t}</p>`).join("\n      ")}
      ${table(c.lignes, m, c.prix)}
      ${etapes(c.etapes, m)}
      ${encart(c.encart, m)}
      ${c.bouton ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:10px 0 24px"><tr><td bgcolor="${m.encre}" style="border-radius:18px;background:${m.encre}"><a href="${c.bouton.lien}" style="display:inline-block;padding:20px 28px;font:800 19px/1.1 ${TITRES};letter-spacing:-.02em;color:${m.clair};text-decoration:none;border-radius:18px">${c.bouton.libelle}&nbsp;&nbsp;<span style="font-family:Arial,sans-serif;font-weight:400">&rarr;</span></a></td></tr></table>` : ""}
      ${(c.apres ?? []).map((t) => `<p style="${P2}">${t}</p>`).join("\n      ")}
      ${c.interne || c.fin === false ? "" : `<p style="margin:22px 0 16px;font:italic 400 21px/1.3 ${SUITE};letter-spacing:-.02em;color:${m.encre}">${c.fin ?? "À très vite,"}</p>`}
    </td></tr>
    ${c.interne ? "" : `<tr><td style="padding:8px 0 0;font-size:0;line-height:0"><a href="${RDV}" style="text-decoration:none"><img src="${m.images}/sig.png" width="600" alt="${m.signe}" style="display:block;width:100%;max-width:600px;height:auto;border:0;font:400 15px/1.5 ${POLICE};color:${fill ? m.encre : m.clair}"></a></td></tr>
    <tr><td style="padding:18px 16px 0;font:400 13px/1.6 ${POLICE};color:${m.pied}">
      ${m.role} <a href="https://${m.site}" style="color:${m.pied};text-decoration:none">${m.site}</a><br>
      <a href="mailto:contact@studioes.fr" style="color:${m.pied};text-decoration:none">contact@studioes.fr</a> · <a href="tel:+33651222107" style="color:${m.pied};text-decoration:none">06 51 22 21 07</a>${c.pied ? `<br>${c.pied}` : ""}
    </td></tr>`}
  </table>
</td></tr></table>
</body></html>`;
};
