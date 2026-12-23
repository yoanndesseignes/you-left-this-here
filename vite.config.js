import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // chemins relatifs : le dossier dist/ marche à n'importe quelle adresse
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
