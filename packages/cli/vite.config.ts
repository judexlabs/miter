import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite-plus';

const PACKAGE_ROOT = import.meta.dirname;
const REPO_ROOT = path.resolve(PACKAGE_ROOT, '..', '..');
const SKILLS_SOURCE_DIR = path.join(REPO_ROOT, 'plugins', 'miter', 'skills');
const SKILLS_DEST_DIR = path.join(PACKAGE_ROOT, 'dist', 'skills');
const CLI_OUT_PATH = path.join(PACKAGE_ROOT, 'dist', 'cli.js');
const ROOT_LEGAL_FILES = ['LICENSE', 'LICENSE-DOCS', 'NOTICE'] as const;

function syncBundleAssets(): void {
  if (fs.existsSync(SKILLS_SOURCE_DIR) && fs.statSync(SKILLS_SOURCE_DIR).isDirectory()) {
    fs.rmSync(SKILLS_DEST_DIR, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(SKILLS_DEST_DIR), { recursive: true });
    fs.cpSync(SKILLS_SOURCE_DIR, SKILLS_DEST_DIR, { recursive: true });
  }

  for (const filename of ROOT_LEGAL_FILES) {
    const src = path.join(REPO_ROOT, filename);
    const dest = path.join(PACKAGE_ROOT, filename);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
    }
  }

  if (fs.existsSync(CLI_OUT_PATH)) {
    fs.chmodSync(CLI_OUT_PATH, 0o755);
  }
}

export default defineConfig({
  pack: {
    entry: ['src/cli.ts'],
    format: ['esm'],
    platform: 'node',
    target: 'node24',
    outDir: 'dist',
    clean: true,
    fixedExtension: false,
    deps: {
      alwaysBundle: [/^@judexlabs\/miter-(core|renderer|motion)(\/.*)?$/],
    },
    hooks: {
      'build:done'() {
        syncBundleAssets();
      },
    },
  },
});
