// Copie de _partage/courriel.ts du dépôt « fill », sans les types : un seul gabarit pour les deux marques. Modifier là-bas, puis
// npx esbuild courriel.ts --format=esm --charset=utf8 --outfile=gabarit.js
const POLICE = "'Inter Tight',Arial,Helvetica,sans-serif";
const TITRES = "'Bricolage Grotesque','Arial Black',Arial,Helvetica,sans-serif";
const SUITE = "Urbanist,'Avenir Next',Avenir,'Helvetica Neue',Arial,sans-serif";
const RDV = "https://cal.com/studioes/30min";
const MARQUES = {
  fill: { nom: "Fill", site: "fill.studioes.fr", images: "https://fill.studioes.fr/assets/mail", polices: "https://fill.studioes.fr/assets/f", fond: "#EDE8DF", feuille: "#FBF9F6", encre: "#1A1A1A", clair: "#F8F5F2", doux: "#E9E1FF", trait: "#D3CBBF", vif: "#B8A4FF", pied: "#5F5953", signe: "Ewen Soupault, Fill, service de communication externalisé. Prendre rendez-vous", role: "Fill, le service de communication externalisé de Studio ES." },
  studio: { nom: "Studio ES", site: "studioes.fr", images: "https://studioes.fr/images/mail", polices: "https://studioes.fr/f", fond: "#141414", feuille: "#F6F1E7", encre: "#141414", clair: "#F6F1E7", doux: "#E6DECD", trait: "#CFC6B4", vif: "#F6F1E7", pied: "#B5AFA3", signe: "Ewen Soupault, Studio ES, photographie, saisons culturelles, sites et outils. Prendre rendez-vous", role: "Studio ES, photographie, saisons culturelles, sites et outils, en Bretagne." }
};
const ETAPES = { recue: "Reçue", confirmee: "Confirmée", relire: "À relire", livree: "Livrée" };
const LOGO = "https://fill.studioes.fr/assets/mail/fill.png";
const P = `margin:0 0 16px;font:400 16px/1.55 ${POLICE};color:#2A2724`;
const P2 = `margin:0 0 14px;font:400 14.5px/1.55 ${POLICE};color:#57514B`;
const T = 'role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"';
const encart = (e, m) => e ? `<table ${T} style="margin:8px 0 22px"><tr><td bgcolor="${m.encre}" style="background:${m.encre};border-radius:16px;padding:16px 20px">
        ${e.titre ? `<p style="margin:0 0 4px;font:italic 400 16px/1.3 ${SUITE};letter-spacing:-.02em;color:#C9C3BA">${e.titre}</p>` : ""}
        <p style="margin:0;font:700 ${/@/.test(nu(e.texte)) ? nu(e.texte).length > 36 ? 13 : nu(e.texte).length > 26 ? 14 : 16 : 17}px/1.3 ${TITRES};letter-spacing:-.03em;word-break:break-word;color:${m.clair}">${e.texte}</p>
      </td></tr></table>` : "";
const montants = (l, m, voix) => `<table ${T} style="margin:6px 0 24px">
        ${l.map(([k, v], i) => `<tr><td valign="baseline" style="padding:10px 14px 10px 0;${i ? `border-top:1px solid ${m.trait};` : ""}font:400 15.5px/1.4 ${POLICE};color:${voix === "#57514B" ? "#2A2724" : voix}">${k}</td><td valign="baseline" align="right" style="padding:10px 0;${i ? `border-top:1px solid ${m.trait};` : ""}font:600 15.5px/1.4 ${POLICE};white-space:nowrap;color:${m.encre}">${v}</td></tr>`).join("")}
      </table>`;
const table = (l, m, prix, voix = "#57514B") => !l?.length ? "" : prix ? montants(l, m, voix) : `<table ${T} style="margin:6px 0 24px">
        ${l.map(([k, v], i) => `<tr><td valign="baseline" width="34%" style="padding:10px 10px 10px 0;${i ? `border-top:1px solid ${m.trait};` : ""}font:400 14.5px/1.45 ${POLICE};color:${voix}">${k}</td><td valign="baseline" style="padding:10px 0;${i ? `border-top:1px solid ${m.trait};` : ""}font:600 15.5px/1.4 ${POLICE};color:${m.encre}">${v}</td></tr>`).join("")}
      </table>`;
const etapes = (l, m, voix = "#4A453F") => l?.length ? `<table ${T} style="margin:4px 0 16px">
        ${l.map((x, i) => `<tr>
          <td width="36" valign="top" style="padding:0 0 16px;font:700 26px/.95 ${TITRES};letter-spacing:-1px;color:${m.encre}">${i + 1}</td>
          <td valign="top" style="padding:0 0 16px">
            <p style="margin:0;font:700 16.5px/1.3 ${TITRES};letter-spacing:-.3px;color:${m.encre}">${x.titre}</p>
            ${x.texte ? `<p style="margin:3px 0 0;font:400 15px/1.5 ${POLICE};color:${voix}">${x.texte}</p>` : ""}
          </td></tr>`).join("")}
      </table>` : "";
const bouton = (b, fond, voix) => b ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 22px"><tr><td bgcolor="${fond}" style="border-radius:14px;background:${fond}"><a href="${b.lien}" style="display:inline-block;padding:14px 20px;font:700 16px/1.2 ${TITRES};letter-spacing:-.015em;color:${voix};text-decoration:none;border-radius:14px">${b.libelle}&nbsp;&nbsp;<span style="font-family:Arial,sans-serif;font-weight:400">&rarr;</span></a></td></tr></table>` : "";
const liste = (l, voix) => l?.length ? `<table ${T} style="margin:2px 0 16px">
        ${l.map((t) => `<tr><td width="24" valign="top" style="padding:8px 0 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="8" height="8" bgcolor="#FF8A6B" style="width:8px;height:8px;border-radius:4px;background:#FF8A6B;font-size:0;line-height:0">&nbsp;</td></tr></table></td><td valign="top" style="padding:0 0 10px;font:400 15.5px/1.5 ${POLICE};color:${voix}">${t}</td></tr>`).join("")}
      </table>` : "";
const image = (i) => i ? `<tr><td style="padding:0 0 8px;font-size:0;line-height:0">${i.lien ? `<a href="${i.lien}" style="text-decoration:none">` : ""}<img src="${i.src}" width="600" alt="${i.alt}" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:24px;font:700 20px/1.4 ${POLICE};color:#1A1A1A">${i.lien ? "</a>" : ""}</td></tr>` : "";
const carte = (k) => k ? `<tr><td style="padding:0 0 8px"><table ${T}><tr><td bgcolor="${k.fond}" style="background:${k.fond};border-radius:24px;overflow:hidden">
      ${k.photo ? `<a href="${k.lien}" style="text-decoration:none"><img src="${k.photo}" width="600" alt="" style="display:block;width:100%;max-width:600px;height:260px;object-fit:cover;border:0;border-radius:24px 24px 0 0"></a>` : ""}
      <table ${T}><tr><td class="cr" style="padding:24px 32px 26px">
        <p style="margin:0;font:800 28px/1.05 ${TITRES};letter-spacing:-.045em;color:${k.voix}">${k.titre}</p>
        <p style="margin:4px 0 18px;font:italic 300 22px/1.15 ${SUITE};letter-spacing:-.03em;color:${k.accent}">${k.suite}</p>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${k.accent}" style="border-radius:14px;background:${k.accent}"><a href="${k.lien}" style="display:inline-block;padding:14px 20px;font:700 16px/1.2 ${TITRES};letter-spacing:-.015em;color:${k.fond};text-decoration:none;border-radius:14px">${k.bouton}&nbsp;&nbsp;<span style="font-family:Arial,sans-serif;font-weight:400">&rarr;</span></a></td></tr></table>
      </td></tr></table>
    </td></tr></table></td></tr>` : "";
const feuille = (f, m, fin) => {
  const sombre = f.ton === "sombre", fond = sombre ? m === MARQUES.studio ? "#242424" : m.encre : m.doux;
  const encre = sombre ? m.clair : m.encre, voix = sombre ? "#D8D2C9" : "#2A2724", mm = { ...m, encre, trait: sombre ? "#4A4744" : "#C6B9E3" };
  return `<tr><td style="padding:8px 0 0"><table ${T}><tr><td class="cr" bgcolor="${fond}" style="background:${fond};border-radius:24px;padding:26px 32px 10px">
      <h2 style="margin:0 0 14px;font:800 24px/1.1 ${TITRES};letter-spacing:-.045em;color:${encre}">${colle(f.titre)}${f.suite ? `<br><span style="font:italic 300 20px/1.2 ${SUITE};letter-spacing:-.03em">${colle(f.suite)}</span>` : ""}</h2>
      ${(f.texte ?? []).map((t) => `<p style="margin:0 0 16px;font:400 16px/1.55 ${POLICE};color:${voix}">${t}</p>`).join("\n      ")}
      ${table(f.lignes, mm, f.prix, voix)}
      ${etapes(f.etapes, mm, voix)}
      ${liste(f.liste, voix)}
      ${bouton(f.bouton, encre, sombre ? "#1A1A1A" : m.clair)}
      ${(f.apres ?? []).map((t) => `<p style="margin:0 0 14px;font:400 14.5px/1.55 ${POLICE};color:${sombre ? "#BDB6AC" : "#57514B"}">${t.replace(/<a (?!style)/g, `<a style="color:${encre}" `)}</p>`).join("\n      ")}
      ${fin ? `<p style="margin:18px 0 14px;font:italic 400 18px/1.3 ${SUITE};letter-spacing:-.02em;color:${encre}">${fin}</p>` : ""}
    </td></tr></table></td></tr>`;
};
const nu = (t) => String(t ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const lettres = (b) => `@font-face{font-family:'Bricolage Grotesque';font-weight:200 800;src:url(${b}/br.woff2) format('woff2')}@font-face{font-family:'Inter Tight';font-weight:100 900;src:url(${b}/it.woff2) format('woff2')}@font-face{font-family:Urbanist;font-style:italic;font-weight:100 900;src:url(${b}/ur-i.woff2) format('woff2')}`;
const insecables = (h) => h.replace(/>([^<]+)</g, (_, t) => ">" + t.replace(/ ([:;?!»€%])/g, "&nbsp;$1").replace(/« /g, "«&nbsp;").replace(/(\d) (h|heures?|€|unités?|mois|semaines?|jours?|minutes?|créneaux?)(?![a-zà-ÿ])/g, "$1&nbsp;$2").replace(/(\d(?:er)?) (janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)/g, "$1&nbsp;$2") + "<");
const colle = (t) => String(t ?? "").replace(/(?<=^|[ >])(à|au|aux|avec|ça|ces|de|des|du|en|est|et|la|le|les|on|où|par|pour|se|sont|sur|un|une|votre|vos|je|vous) (?=\S)/gi, "$1&nbsp;");
const prenomDe = (nom) => {
  const n = String(nom ?? "").trim();
  return !n || /@|^(m\.?|mme\.?|monsieur|madame|mairie|ville|commune|communauté|service|secrétariat|syndicat|office|association|sarl|sas|société|l['’]|la|le|les) /i.test(n + " ") ? "" : n.split(/\s+/)[0].replace(/[<>&"]/g, "").slice(0, 30);
};
const gabarit = (c) => insecables(message({ ...c, titre: colle(c.titre), suite: c.suite ? colle(c.suite) : c.suite }));
const message = (c) => {
  const m = MARQUES[c.marque === "studio" ? "studio" : "fill"], fill = m === MARQUES.fill;
  const etape = fill && ETAPES[c.etape] ? c.etape : null;
  const entete = `${m.images}/entete.png`;
  const alt = m.nom;
  const n = nu(c.titre).replace(/&nbsp;/g, " ").length, taille = n > 46 ? 23 : n > 26 ? 26 : 31;
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${nu(c.titre).replace(/&nbsp;/g, " ")}</title>
<style>${lettres(m.polices)}a{color:${m.encre}}@media (max-width:480px){.cr{padding:24px 20px 8px!important}}</style></head>
<body style="margin:0;padding:0;background:${m.fond}">
<div style="display:none;max-height:0;overflow:hidden;font-size:1px;color:${m.fond}">${nu(c.aperçu ?? c.texte?.[0])}</div>
<table ${T} bgcolor="${m.fond}" style="background:${m.fond}"><tr><td align="center" style="padding:14px 10px 30px">
  <table ${T} style="max-width:600px">
    <tr><td style="padding:0 0 8px;font-size:0;line-height:0"><a href="https://${m.site}" style="text-decoration:none"><img src="${entete}" width="600" alt="${alt}" style="display:block;width:100%;max-width:600px;height:auto;border:0;font:700 20px/1.4 ${POLICE};color:${fill ? m.encre : m.clair}"></a></td></tr>
    ${image(c.image)}${carte(c.carte)}
    <tr><td class="cr" bgcolor="${m.feuille}" style="background:${m.feuille};border-radius:24px;padding:30px 32px 10px">
      <h1 style="margin:0 0 18px;font:800 ${taille}px/1.08 ${TITRES};letter-spacing:-.045em;color:${m.encre}">${c.titre}${c.suite ? `<br><span style="font:italic 300 ${nu(c.suite).replace(/&nbsp;/g, " ").length > 34 ? 19 : Math.min(taille - 6, 24)}px/1.2 ${SUITE};letter-spacing:-.03em">${c.suite}</span>` : ""}</h1>
      ${c.bonjour == null ? "" : `<p style="${P}">Bonjour${c.bonjour ? " " + c.bonjour : ""},</p>`}
      ${(c.texte ?? []).map((t) => `<p style="${P}">${t}</p>`).join("\n      ")}
      ${table(c.lignes, m, c.prix)}
      ${etapes(c.etapes, m)}
      ${encart(c.encart, m)}
      ${bouton(c.bouton, m.encre, m.clair)}
      ${(c.apres ?? []).map((t) => `<p style="${P2}">${t}</p>`).join("\n      ")}
      ${c.interne || c.fin === false || c.feuilles?.length ? "" : `<p style="margin:18px 0 14px;font:italic 400 18px/1.3 ${SUITE};letter-spacing:-.02em;color:${m.encre}">${c.fin ?? "À très vite,"}</p>`}
    </td></tr>
    ${(c.feuilles ?? []).map((f, i, l) => feuille(f, m, i === l.length - 1 && c.fin !== false ? c.fin ?? "À très vite," : "")).join("\n    ")}
    ${c.interne ? "" : `<tr><td style="padding:8px 0 0;font-size:0;line-height:0"><a href="${RDV}" style="text-decoration:none"><img src="${m.images}/sig.png" width="600" alt="${m.signe}" style="display:block;width:100%;max-width:600px;height:auto;border:0;font:400 15px/1.5 ${POLICE};color:${fill ? m.encre : m.clair}"></a></td></tr>
    <tr><td style="padding:18px 16px 0;font:400 13px/1.6 ${POLICE};color:${m.pied}">
      ${m.role} <a href="https://${m.site}" style="color:${m.pied};text-decoration:none">${m.site}</a><br>
      <a href="mailto:contact@studioes.fr" style="color:${m.pied};text-decoration:none">contact@studioes.fr</a> · <a href="tel:+33651222107" style="color:${m.pied};text-decoration:none">06 51 22 21 07</a>${c.pied ? `<br>${c.pied}` : ""}
    </td></tr>`}
  </table>
</td></tr></table>
</body></html>`;
};
export {
  LOGO,
  P,
  gabarit,
  prenomDe
};
