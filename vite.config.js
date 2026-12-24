import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

/** Aperçu du lien en français : une petite page /fr/ que lisent les réseaux sociaux, et qui renvoie vers le site. */
const french = {
  name: 'french-preview',
  transformIndexHtml: (html) => html.replace(/\s*<meta name="claude:search"[^>]*>/, ''),
  generateBundle() {
    const url = readFileSync('index.html', 'utf8').match(/og:url" content="([^"]+)"/)[1];
    const title = 'You left this here', text = 'Faites défiler le plastique qu’on jette à la mer : combien il y en a, combien de temps il reste, ce qu’il devient.';
    this.emitFile({
      type: 'asset', fileName: 'fr/index.html', source: `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <meta name="description" content="${text}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="fr_FR">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${text}">
  <meta property="og:url" content="${url}fr/">
  <meta property="og:image" content="${url}og.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <script>location.replace('../?lang=fr' + location.hash)</script>
  <noscript><meta http-equiv="refresh" content="0; url=../?lang=fr"></noscript>
</head>
<body><a href="../?lang=fr">${title}</a></body>
</html>
` });
  },
};

export default defineConfig({
  base: './', // chemins relatifs : le dossier dist/ marche à n'importe quelle adresse
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [french],
});
