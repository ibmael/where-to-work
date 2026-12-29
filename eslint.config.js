import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: [
      'desk/lib/',
      'desk/icons.js',
      'desk/letter.js',
      'desk/sounds/',
      'site/',
      'web/',
      'api/',
      'tools/',
      'mobile/android/',
      'mobile/.expo/',
      'test-results/',
      'playwright-report/',
    ],
  },
  js.configs.recommended,
  {
    rules: {
      'no-unused-vars': ['error', { args: 'after-used', caughtErrors: 'none' }],
      'no-unused-expressions': ['error', { allowShortCircuit: true, allowTernary: true }],
      'no-shadow-restricted-names': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'prefer-const': 'error',
    },
  },
  { files: ['desk/**/*.js'], languageOptions: { globals: globals.browser } },
  {
    files: ['accounts/**/*.js', 'scripts/**/*.mjs', 'e2e/**/*.js', '*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['mobile/**/*.{js,mjs}'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  { files: ['e2e/**/*.js'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
];
