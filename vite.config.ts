/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// Ruta base relativa: el build funciona en GitHub Pages (subruta /<repo>/),
// Netlify o cualquier hosting estático sin reconfigurar.
// Se puede forzar con BASE_PATH=/brote/ si alguna vez hace falta una ruta absoluta.
export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  plugins: [preact()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000, // Phaser pesa ~1,2 MB minificado; va en su propio chunk.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser')) return 'phaser';
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Algunos tests simulan decenas de partidas completas (Monte Carlo pequeño).
    testTimeout: 30_000,
  },
});
