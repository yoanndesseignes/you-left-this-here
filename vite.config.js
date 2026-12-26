import { defineConfig } from 'vite';
import { FR, key } from './src/fr.js';

/** Le site en deux adresses : / en anglais, /fr/ en français. Google et les réseaux sociaux lisent chacune dans sa langue. */
const pages = {
  name: 'two-languages',
  transformIndexHtml: { order: 'post', handler(html) {
    const url = html.match(/og:url" content="([^"]+)"/)[1];
    const links = (canonical) => `  <link rel="canonical" href="${canonical}">
  <link rel="alternate" hreflang="en" href="${url}">
  <link rel="alternate" hreflang="fr" href="${url}fr/">
  <link rel="alternate" hreflang="x-default" href="${url}">
</head>`;
    const page = html.replace(/\s*<meta name="claude:search"[^>]*>/, '');
    const tr = (s) => (Object.hasOwn(FR, key(s)) ? s.replace(s.trim(), () => FR[key(s)]) : s);
    out.french = page
      .replace('<html lang="en">', '<html lang="fr" data-base="../" data-pages>')
      .replace(/>([^<>]+)</g, (_, s) => `>${tr(s)}<`)
      .replace(/(content|aria-label)="([^"]+)"/g, (_, a, s) => `${a}="${tr(s)}"`)
      .replace('en_GB', 'fr_FR')
      .replace(`og:url" content="${url}"`, `og:url" content="${url}fr/"`)
      .replace(/(src|href)="\.\//g, '$1="../')
      .replace('</head>', links(`${url}fr/`));
    out.sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[url, `${url}fr/`].map((u) => `  <url><loc>${u}</loc><xhtml:link rel="alternate" hreflang="en" href="${url}"/><xhtml:link rel="alternate" hreflang="fr" href="${url}fr/"/></url>`).join('\n')}
</urlset>
`;
    return page.replace('<html lang="en">', '<html lang="en" data-pages>').replace('</head>', links(url));
  } },
  generateBundle: { order: 'post', handler() {
    this.emitFile({ type: 'asset', fileName: 'fr/index.html', source: out.french });
    this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: out.sitemap });
  } },
};
const out = {};

export default defineConfig({
  base: './', // chemins relatifs : le dossier dist/ marche à n'importe quelle adresse
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [pages],
});
