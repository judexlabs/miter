import remandLintAll from '@judexlabs/remand-lint/oxlint/all' with { type: 'json' };
import { defineConfig, type UserConfig } from 'vite-plus';

const ignorePatterns = [
  'dist/**',
  'packages/*/dist/**',
  'specs/dist/**',
  'apps/site/dist/**',
  'apps/site/.tanstack/**',
  'apps/site/.wrangler/**',
  'apps/site/src/routeTree.gen.ts',
  'apps/site/src/components/ui/**',
  'apps/site/components.json',
  'apps/site/src/content/docs/**/*.mdx',
];

export default defineConfig({
  fmt: {
    singleQuote: true,
    semi: true,
    sortPackageJson: true,
    ignorePatterns,
  },
  lint: {
    extends: [remandLintAll as NonNullable<UserConfig['lint']>],
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    options: {
      typeAware: true,
      typeCheck: true,
    },
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    ignorePatterns,
  },
  staged: {
    '*.{ts,tsx,js,jsx,mjs,json}': 'vp check --fix',
  },
  test: {
    projects: [
      {
        test: {
          name: 'specs',
          environment: 'node',
          include: ['scripts/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'core',
          environment: 'node',
          include: ['packages/core/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'renderer',
          environment: 'node',
          include: ['packages/renderer/**/*.test.ts'],
          fileParallelism: false,
        },
      },
      {
        test: {
          name: 'cli',
          environment: 'node',
          include: ['packages/cli/**/*.test.ts'],
        },
      },
    ],
    coverage: {
      reporter: ['text', 'html'],
    },
  },
});
