import js from '@eslint/js';
import globals from 'globals';

const HTML_SINKS = ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'setHTMLUnsafe', 'createContextualFragment', 'srcdoc'];

const sinkRules = [
  ...HTML_SINKS.map((property) => ({
    property,
    message: `${property} ist verboten (XSS). textContent/createElement/<template> nutzen.`,
  })),
  { object: 'document', property: 'write', message: 'document.write ist verboten (XSS).' },
  { object: 'document', property: 'writeln', message: 'document.writeln ist verboten (XSS).' },
];

export default [
  {
    ignores: [
      'node_modules/**', 'dist/**', 'release/**', 'test-results/**', 'playwright-report/**', 'blob-report/**',
      'test/fixtures/**', 'public/**', '.planning/**', 'server/node_modules/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'test/fixtures/**/*.js'],
    languageOptions: {
      sourceType: 'module',
      ecmaVersion: 'latest',
      globals: { ...globals.browser },
    },
    rules: {
      'no-restricted-properties': ['error', ...sinkRules],
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[computed=true][property.value=/^(innerHTML|outerHTML|insertAdjacentHTML)$/]",
          message: 'Computed Zugriff auf HTML-Sinks ist verboten (XSS).',
        },
        {
          selector: 'Property[key.name=/^(innerHTML|outerHTML)$/]',
          message: 'innerHTML/outerHTML (auch per Destrukturierung) ist verboten (XSS).',
        },
        {
          selector: "CallExpression[callee.property.name='parseFromString']",
          message: 'DOMParser.parseFromString ist verboten (XSS).',
        },
      ],
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      eqeqeq: 'error',
      'no-var': 'error',
    },
  },
  {
    files: ['src/boot/**/*.js'],
    languageOptions: { sourceType: 'script' },
  },
  {
    files: ['scripts/**', 'tools/**', 'test/**', 'server/**', '*.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['test/e2e/**'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ['test/contract/**'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
];
