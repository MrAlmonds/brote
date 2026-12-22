/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { pwa } from './tools/pwa';

// Ruta base relativa: el build funciona en GitHub Pages (subruta /<repo>/),
// Netlify o cualquier hosting estático sin reconfigurar.
// Se puede forzar con BASE_PATH=/brote/ si alguna vez hace falta una ruta absoluta.
export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  plugins: [preact(), pwa()],
  build: { target: 'es2022' },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Algunos tests simulan decenas de partidas completas (Monte Carlo pequeño).
    testTimeout: 120_000,
  },
});
