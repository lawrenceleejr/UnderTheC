import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { pack } from './scripts/pack.mjs';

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

// The town goes out as one small file. What is big or slow to come is asked for by the page itself, before its program runs, and
// every file of public/ that the game loads has a mark of its contents in its address: src/files.js, public/sw.js.
const PUBLIC = fileURLToPath(new URL('./public/', import.meta.url));
let marks = {};
const swift = {
  name: 'swift',
  config(_, { command, isPreview }) {
    if (isPreview) return;
    if (!pack()) console.warn('The town is not baked yet: npm run bake');
    if (command !== 'build') return;
    marks = Object.fromEntries(readdirSync(PUBLIC, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => /^(world\.pack|(sky|fonts|controllers|logos)\/.*\.(jpg|bin|woff2|glb|png))$/.test(f)).map((f) => [f, createHash('sha1').update(readFileSync(PUBLIC + f)).digest('hex').slice(0, 8)]));
    return { define: { __MARKS__: JSON.stringify(marks) } };
  },
  transformIndexHtml: { order: 'post', handler(html, { bundle }) {
    if (!bundle) return;
    const at = (f) => `./${f}?${marks[f]}`, css = readFileSync(`${PUBLIC}fonts/fonts.css`, 'utf8').replace(/\/\*.*?\*\//gs, '').replace(/url\('(.*?)'\)/g, (_, f) => `url(${at(`fonts/${f}`)})`).replace(/\s+/g, ' ');
    const first = ['inter-latin', 'inter-tight-latin'].map((f) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="${at(`fonts/${f}.woff2`)}">`).join('\n');
    const town = marks['world.pack'] ? `<link rel="preload" as="fetch" crossorigin href="${at('world.pack')}">\n` : '', later = `<script type="application/json">${JSON.stringify(Object.keys(marks).filter((f) => f.startsWith('sky/')).map(at))}</script>`; // for public/sw.js: the game loads these only after the town
    html = html.replace(/<link rel="stylesheet" href="\.\/fonts\/fonts\.css">\n?/, `<style>${css}</style>\n`);
    return html.replace('</head>', `${first}\n${town}${later}\n</head>`);
  } },
  closeBundle() { for (const f of ['world.bin.gz', 'world.json', 'ground.json']) rmSync(`${this.environment?.config.build.outDir ?? 'dist'}/${f}`, { force: true }); }, // what it was packed from
};

// Relative paths, so one build works in a sub-path (GitHub Pages) and at a root.
export default defineConfig({
  base: './',
  plugins: [uncounted, swift],
  // three.js changes rarely: as a file of its own it does not have to come again with every new version of the game.
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1200, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules\/three\/(build|src)\// }] } } } },
});
