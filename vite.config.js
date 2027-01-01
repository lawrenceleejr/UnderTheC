import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Visits are counted on the live page only: served from here, by `npm run dev`, `npm run preview` or a test, the page goes without.
const COUNT = /<!-- Cloudflare Web Analytics -->.*?<!-- End Cloudflare Web Analytics -->\n?/s;
const uncounted = {
  name: 'uncounted',
  transformIndexHtml: { order: 'pre', handler: (html, { server }) => (server ? html.replace(COUNT, '') : html) },
  configurePreviewServer: ({ middlewares, config }) => {
    middlewares.use((q, r, next) => {
      if (!/^\/(index\.html)?(\?|$)/.test(q.url)) return next();
      r.setHeader('Content-Type', 'text/html'); r.end(readFileSync(`${config.root}/${config.build.outDir}/index.html`, 'utf8').replace(COUNT, ''));
    });
  },
};

// Relative paths, so one build works in a sub-path (GitHub Pages) and at a root.
export default defineConfig({
  base: './',
  plugins: [uncounted],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1200 },
});
