import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    // Local browser profiles/screenshots and their bundled third-party assets are not app source.
    ignores: ['dist/**', 'node_modules/**', '.taste-skill/**'],
  },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: {
      globals: globals.node,
    },
  },
];
