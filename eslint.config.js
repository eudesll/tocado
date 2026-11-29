// eslint.config.js — Regras do projeto: JS recomendado, React, hooks e acessibilidade (jsx-a11y).
import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';

export default [
  { ignores: ['dist/**', 'node_modules/**', 'playwright-report/**', 'test-results/**'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser }
    },
    settings: { react: { version: 'detect' } },
    plugins: { react, 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react/prop-types': 'off',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      // Atalhos de teclado do app (Ctrl+K, teclas 1–4) e autofoco nos diálogos são intencionais.
      'jsx-a11y/no-autofocus': 'off'
    }
  },
  {
    files: ['src/sw-template.js'],
    // __PRECACHE__ e __VERSION__ são trocados no build (scripts/precache-plugin.js).
    languageOptions: { globals: { ...globals.serviceworker, __PRECACHE__: 'readonly' } }
  },
  {
    files: ['src/lib/keyWorker.js'],
    languageOptions: { globals: { ...globals.worker } }
  },
  {
    files: ['scripts/**', 'vite.config.js', 'eslint.config.js', 'playwright.config.js'],
    languageOptions: { globals: { ...globals.node } }
  },
  {
    files: ['tests/**', 'e2e/**'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } }
  }
];
