import { defineConfig } from 'astro/config';
// Static pages only: nothing to run on a server, so it is fast and cheap to host.
export default defineConfig({
  site: 'https://www.staymylo.com',
  trailingSlash: 'never',
  build: { inlineStylesheets: 'auto', format: 'file' },
  vite: { build: { target: 'es2022', chunkSizeWarningLimit: 900 } }
});
