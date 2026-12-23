# PDF fabriqués dans le navigateur

`page-pdf.js` est la source. Le fichier servi est `assets/pdf/page-pdf.js` (pdf-lib, fontkit et les polices réunis), chargé au clic seulement.
Une copie identique sert à l'Espace Fill : `espace/assets/page-pdf.js` dans le dépôt fill.

Construire, depuis un dossier de travail où `pdf-lib@1.17.1`, `@pdf-lib/fontkit@1.1.1` et `esbuild` sont installés :

    NODE_PATH=node_modules npx esbuild <dépôt>/outils/pdf/page-pdf.js --bundle --minify --format=esm --target=es2020,safari15 --outfile=<dépôt>/assets/pdf/page-pdf.js

Si le fichier change, monter `?v=` là où il est appelé (`assets/signer.js`) et recopier dans fill.
