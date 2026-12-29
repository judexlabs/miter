import path from 'node:path';
import remandLintAll from '@judexlabs/remand-lint/oxlint/all' with { type: 'json' };
import { defineConfig, type UserConfig } from 'vite-plus';

const sharedIgnorePatterns = [
  'dist/**',
  '.vitepress/cache/**',
  '.vitepress/dist/**',
  '.wrangler/**',
  '**/*.md',
];

const srcAlias = {
  '@': path.resolve(import.meta.dirname, 'src'),
};

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: srcAlias,
  },
  fmt: {
    singleQuote: true,
    semi: true,
    sortPackageJson: true,
    ignorePatterns: sharedIgnorePatterns,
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
    ignorePatterns: sharedIgnorePatterns,
  },
  staged: {
    '*.{ts,tsx,js,jsx,mjs,json}': 'vp check --fix',
  },
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
  },
});
