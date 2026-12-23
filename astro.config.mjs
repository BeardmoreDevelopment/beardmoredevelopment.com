import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://beardmoredevelopment.com',
  // three.js is one chunk of about 525 kB, loaded after the page is readable and only where WebGL works.
  vite: { build: { chunkSizeWarningLimit: 600 } },
  // No Markdown is rendered, and the highlighter's inline styles would not pass the policy below.
  markdown: { syntaxHighlight: false },
  // Nothing on the site comes from anywhere else. Astro adds the hashes of its own scripts and styles.
  security: { csp: { directives: ["default-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'"] } },
});
