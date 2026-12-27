import remandLintAll from '@judexlabs/remand-lint/oxlint/all' with { type: 'json' };
import { defineConfig, type UserConfig } from 'vite-plus';

const ignorePatterns = [
  'dist/**',
  'packages/*/dist/**',
  'packages/lucide/src/generated/**',
  'packages/lucide/svg/**',
  'specs/dist/**',
  'examples/dist/**',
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
    overrides: [
      {
        files: [
          'packages/motion/src/index.ts',
          'packages/motion/src/types.ts',
          'packages/lucide/src/types.ts',
          'packages/lucide/src/index.ts',
          'packages/renderer/src/browser.ts',
          'packages/cli/src/index.ts',
        ],
        rules: {
          'remand-lint/max-exports-per-module': 'off',
        },
      },
    ],
    ignorePatterns,
  },
  staged: {
    '*.{ts,tsx,js,jsx,mjs,json}': 'vp check --fix',
  },
  test: {
    globalSetup: ['./scripts/vitest-chrome-warmup.ts'],
    projects: [
      {
        test: {
          name: 'specs',
          environment: 'node',
          include: ['scripts/**/*.test.ts'],
          fileParallelism: false,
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
      {
        test: {
          name: 'motion',
          environment: 'node',
          include: ['packages/motion/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'lucide',
          environment: 'node',
          include: ['packages/lucide/**/*.test.ts'],
          fileParallelism: false,
        },
      },
    ],
    coverage: {
      reporter: ['text', 'html'],
    },
  },
});
