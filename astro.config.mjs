import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://beardmoredevelopment.com',
  // three.js is one chunk of about 525 kB, loaded on demand after the page is readable.
  vite: { build: { chunkSizeWarningLimit: 600 } },
});
