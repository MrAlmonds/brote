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
    chunkSizeWarningLimit: 900, // Three.js va en su propio fichero, que se carga después del menú.
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Algunos tests simulan decenas de partidas completas (Monte Carlo pequeño).
    testTimeout: 120_000,
  },
});
