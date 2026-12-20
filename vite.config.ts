import { defineConfig } from 'vite';

export default defineConfig({
  // The same build works at the site root and under a self-hosted subdirectory.
  base: './',
  build: {
    outDir: 'docs',
    target: 'es2022',
    modulePreload: false,
  },
});
