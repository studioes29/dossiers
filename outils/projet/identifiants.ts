// identifiant posé sur chaque mail envoyé : « m » pour un mail au client, « a » pour une alerte à Ewen, « d » pour une demande de l'Espace Fill ; la fin le signe
const signer = async (cle: string, t: string) => { const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(cle), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("pj:" + t)))].slice(0, 12).map((o) => o.toString(16).padStart(2, "0")).join(""); };
export const identifiant = async (cle: string, genre: "m" | "a" | "d", id: string | number) => `<pj.${genre}.${id}.${await signer(cle, `${genre}.${id}`)}${genre === "d" ? "." + crypto.randomUUID().slice(0, 8) : ""}@studioes.fr>`;
export const lireIdentifiants = async (cle: string, t: string) => { const L: { genre: string; id: string }[] = [];
  for (const m of String(t ?? "").matchAll(/<pj\.([mad])\.([0-9a-f-]{1,36})\.([0-9a-f]{24})(?:\.[0-9a-f]{8})?@/g)) if (m[3] === await signer(cle, `${m[1]}.${m[2]}`)) L.push({ genre: m[1], id: m[2] }); return L.reverse(); };
