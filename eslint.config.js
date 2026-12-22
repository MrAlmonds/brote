import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import i18next from 'eslint-plugin-i18next';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['public/godot/**', 'godot/**', 'dist', 'node_modules', 'reports', 'coverage'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },

  // Scripts sueltos: el trabajador de servicio corre en el navegador y los .cjs, en Node.
  { files: ['tools/sw.js'], languageOptions: { globals: globals.serviceworker } },
  {
    files: ['tools/*.cjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },

  // Regla de arquitectura: el motor es TS puro, sin Three.js, sin Preact y sin DOM.
  {
    files: ['src/engine/**/*.ts', 'src/scenarios/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['three', 'three/*'], message: 'El motor no puede depender de Three.js.' },
            { group: ['preact', 'preact/*', '@preact/*'], message: 'El motor no puede depender de Preact.' },
            {
              group: ['**/game/**', '**/ui/**', '**/app/**'],
              message: 'El motor no puede importar capas de presentación.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'navigator',
        'localStorage',
        'sessionStorage',
        'requestAnimationFrame',
        'performance',
      ],
      // Toda la aleatoriedad pasa por el RNG con semilla.
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Usa el RNG con semilla (src/engine/rng.ts).' },
        { object: 'Date', property: 'now', message: 'El motor usa ticks, no el reloj real.' },
      ],
    },
  },

  // Regla de i18n: ningún texto visible escrito en el código de presentación.
  {
    files: ['src/ui/**/*.tsx', 'src/game/**/*.ts'],
    plugins: { i18next },
    rules: {
      // jsx-only: texto JSX y atributos. Solo se validan los atributos que ve el usuario
      // (Preact usa `class` y los gráficos SVG llevan muchos atributos técnicos).
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'jsx-only',
          'jsx-attributes': {
            include: [
              'aria-label',
              'aria-description',
              'aria-valuetext',
              'title',
              'alt',
              'placeholder',
              'label',
            ],
          },
        },
      ],
    },
  },
);
