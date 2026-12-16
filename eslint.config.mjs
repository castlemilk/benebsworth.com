import eslint from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import reactPlugin from 'eslint-plugin-react';
import reactHooksPlugin from 'eslint-plugin-react-hooks';
import nextPlugin from '@next/eslint-plugin-next';

export default tseslint.config(
  // Global ignores
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      'dist/**',
      'coverage/**',
      '.git/**',
      // Build/tool output directories. .vercel/ in particular holds a full
      // bundled copy of the app — left unignored it contributed 5,939 of the
      // repo's 5,941 lint errors and made `task lint` useless as a gate.
      '.vercel/**',
      '.wrangler/**',
      '.cache/**',
      // Vendored book checkout and self-contained skill examples/tooling are
      // reference material, not site runtime code; linting them drowns the gate.
      'study/cs249r_book/**',
      '.agents/skills/**',
      'tmp/**',
      'public/lab-data/**',
      // Unmodified Three.js decoders. integrations/schol/assets.test.ts
      // compares these generated files with the locked dependency.
      'public/schol/draco/draco_decoder.js',
      'public/schol/draco/draco_wasm_wrapper.js',
      'test-results/**',
      'playwright-report/**',
      // Legacy Gatsby code - too different to lint
      'legacy/**',
      // CloudFront rewrite is deployed separately
      'infra/**',
      // Superpowers workflow DSL — log/parallel/agent/pipeline are injected
      // globals at run time, so no-undef false-positives on every file.
      '.superpowers/**',
    ],
  },

  // Base ESLint recommended
  eslint.configs.recommended,

  // TypeScript rules
  ...tseslint.configs.recommended,

  // React hooks rules
  {
    plugins: {
      'react-hooks': reactHooksPlugin,
    },
    rules: reactHooksPlugin.configs.recommended.rules,
  },

  // React rules with settings for React 19
  {
    plugins: {
      react: reactPlugin,
    },
    settings: {
      react: {
        version: '19.0',
      },
    },
    rules: {
      ...reactPlugin.configs.recommended.rules,
      'react/jsx-no-target-blank': 'warn',
      'react/no-unescaped-entities': 'off',
      'react/prop-types': 'off',
      'react/react-in-jsx-scope': 'off',
    },
  },

  // Next.js rules
  {
    plugins: {
      '@next/next': nextPlugin,
    },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      // Static export — images come from MDX frontmatter with unknown
      // dimensions; next/image isn't practical here.
      '@next/next/no-img-element': 'off',
    },
  },

  // Global rules
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/consistent-type-imports': ['warn', { prefer: 'type-imports' }],
      '@typescript-eslint/no-import-type-side-effects': 'error',
    },
  },

  // Test files - Vitest + browser globals
  {
    files: ['**/*.test.ts', '**/*.test.tsx', '**/*.spec.ts', '**/*.spec.tsx'],
    ignores: ['legacy/**'],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
        vi: 'readonly',
      },
    },
  },

  // Source files
  {
    files: ['**/*.ts', '**/*.tsx'],
    ignores: ['scripts/**', 'legacy/**'],
  },

  // Scripts
  {
    files: ['scripts/**/*.mjs', 'scripts/**/*.js'],
    rules: {
      'no-console': 'off',
    },
  },
);
