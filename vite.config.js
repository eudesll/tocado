import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { precacheManifest } from './scripts/precache-plugin.js';

// base relativa: o mesmo build funciona em /tocado/ (GitHub Pages) e em localhost.
export default defineConfig({
  base: './',
  plugins: [react(), precacheManifest()],
  build: { target: 'es2020', sourcemap: false },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{js,jsx}'],
    setupFiles: ['tests/setup.js']
  }
});
