/* Fiche avant audit : data.json chiffré (AES-GCM), clé après #k= du lien envoyé.
   data : nom, site, date, expire, theme {noir, accent, accent2, gris, police, poids, chiffre, surAccent}, titre, lead, taches [{service, titre, temps, unite, vu, outil}], audit {titre, texte, lignes [[libellé, prix]], bouton, lien}, pied */
(function(){ var ici = document.currentScript && document.currentScript.src; if(!ici) return; var m = document.createElement("script"); m.src = new URL("mesure.js?v=2", ici).href; document.head.appendChild(m); })(); /* parcours du lecteur : voir mesure.js */
(function () {
  var CLE = (/[#&]k=([A-Za-z0-9_-]{16,})/.exec(location.hash) || [])[1] || ''
  function b64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var t = atob(s), a = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a }
  function ouvrir(u) {
    return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('absent'); return r.json() }).then(function (j) {
      if (!j || !j.enc) return j
      if (!CLE || !(window.crypto && crypto.subtle)) throw new Error('cle')
      return crypto.subtle.importKey('raw', b64(CLE), 'AES-GCM', false, ['decrypt']).then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(j.iv) }, k, b64(j.ct)) })
        .then(function (p) { return JSON.parse(new TextDecoder().decode(p)) }, function () { throw new Error('cle') })
    })
  }
  function e(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;') }
  /* typographie : espaces insécables avant : ; ? ! et après les petits mots, pour qu'ils restent avec le mot suivant */
  function t(s) { return e(s).replace(/ ([:;?!»%])/g, '\u00a0$1').replace(/(^|[\s(])(à|de|la|le|les|et|des|du|un|une|en|au|aux|sur|par|ce|sa|son|ses|d’un|d’une|chaque|puis|avec|dans) /g, '$1$2\u00a0') }
  /* pas de mot seul en fin de titre, et une adresse de site jamais coupée */
  function ti(s) { return t(s).replace(/ (\S+)$/, '\u00a0$1') }
  function nw(h) { return h.replace(/([a-z0-9-]+\.(?:bzh|fr|com|net|org))/g, '<span style="white-space:nowrap">$1</span>') }
  function rendre(d) {
    var th = d.theme || {}, r = document.documentElement.style
    if (th.noir) r.setProperty('--noir', th.noir); if (th.accent) r.setProperty('--mag', th.accent); if (th.accent2) r.setProperty('--jaune', th.accent2); if (th.gris) r.setProperty('--gris', th.gris); if (th.chiffre) r.setProperty('--chiffre', th.chiffre); if (th.surAccent) r.setProperty('--sur', th.surAccent)
    if (th.police) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(th.police).replace(/%20/g, '+') + ':wght@' + (th.poids || '400;700;900') + '&display=swap'; document.head.appendChild(l); r.setProperty('--f', '"' + th.police + '",Arial,sans-serif') }
    document.title = d.titre ? d.nom + ' : ' + d.titre.toLowerCase() : 'Studio ES'
    var h = '<header class="hd"><div class="w"><b>Studio ES</b><span>Pour ' + t(d.nom) + '</span></div></header>'
      + '<section class="ti"><div class="w"><h1>' + ti(d.titre) + '</h1><p>' + nw(t(d.lead)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>') + '</p></div></section>'
      + '<section class="w"><ol class="ta">' + (d.taches || []).map(function (x) {
        return '<li class="t"><span class="sv">' + t(x.service) + '</span><h2>' + ti(x.titre) + '</h2><p class="h"><b>' + t(x.temps) + '</b><small>' + t(x.unite) + '</small></p>'
          + '<dl><div><dt>Sur votre site</dt><dd>' + t(x.vu) + '</dd></div><div><dt>Avec un outil</dt><dd class="o">' + t(x.outil) + '</dd></div></dl></li>'
      }).join('') + '</ol></section>'
    var a = d.audit || {}
    h += '<section class="au"><div class="w"><div><h2>' + t(a.titre || 'Ce que l’audit ajoute') + '</h2><p>' + t(a.texte) + '</p></div><div><ul>'
      + (a.lignes || []).map(function (l) { return '<li><span>' + t(l[0]) + '</span><b>' + t(l[1]) + '</b></li>' }).join('') + '</ul>'
      + (a.lien ? '<a href="' + e(a.lien) + '">' + t(a.bouton || 'Voir le déroulé de l’audit') + ' <span aria-hidden="true">→</span></a>' : '') + '</div></div></section>'
      + '<footer class="ft"><div class="w">' + t(d.pied || 'Document réalisé par Studio ES à partir de l’identité actuelle de votre site. Les temps indiqués sont des estimations. studioes.fr') + '</div></footer>'
    document.getElementById('app').innerHTML = h
  }
  ouvrir('data.json').then(rendre).catch(function (x) {
    document.getElementById('app').innerHTML = '<p class="vide">' + (x && x.message === 'cle' ? 'Lien incomplet : utilisez le lien reçu par e-mail.' : 'Document introuvable. Écrivez à contact@studioes.fr.') + '</p>'
  })
})()
