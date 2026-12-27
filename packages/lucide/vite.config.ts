import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite-plus';

const PACKAGE_ROOT = import.meta.dirname;
const GENERATED_MANIFEST = path.join(PACKAGE_ROOT, 'src', 'generated', 'manifest.json');
const DIST_MANIFEST = path.join(PACKAGE_ROOT, 'dist', 'manifest.json');

export default defineConfig({
  pack: {
    entry: ['src/index.ts', 'src/generated/icons/*.ts'],
    format: ['esm'],
    target: 'es2023',
    outDir: 'dist',
    clean: true,
    fixedExtension: false,
    dts: true,
    hooks: {
      'build:done'() {
        if (fs.existsSync(GENERATED_MANIFEST)) {
          fs.mkdirSync(path.dirname(DIST_MANIFEST), { recursive: true });
          fs.copyFileSync(GENERATED_MANIFEST, DIST_MANIFEST);
        }
      },
    },
  },
});
