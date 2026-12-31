import { defineConfig } from 'vite';

// Relative paths, so one build works in a sub-path (GitHub Pages) and at a root.
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1200 },
});
