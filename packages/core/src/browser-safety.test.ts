import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vite-plus/test';
import { sha256Hex } from './fixer/sha256.js';
import { matchesPosixGlob } from './glob.js';

const DIST_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const BROWSER_ENTRIES = [
  'engine.js',
  'fixer.js',
  'parser.js',
  'catalog.js',
  'profile.js',
  'diagnostics.js',
  'types.js',
] as const;

const RELATIVE_IMPORT_RE = /(?:from|import)\s*['"](\.[^'"]+)['"]/g;
const NODE_IMPORT_RE = /\bfrom\s*['"]node:/;
const ROOT_CSS_TREE_RE = /\bfrom\s*['"]css-tree['"]/;

describe('miter-core browser safety', () => {
  it('matches Node crypto SHA-256 on empty, ASCII, and multi-byte Unicode strings', () => {
    const samples = ['', 'hello world', 'assets/diagrams/arch.svg', '中文路径 🎨 emoji SVG'];
    for (const sample of samples) {
      const expected = createHash('sha256').update(sample, 'utf8').digest('hex');
      expect(sha256Hex(sample)).toBe(expected);
    }
  });

  it('matches POSIX globs including *, **, ?, character classes, and braces', () => {
    expect(matchesPosixGlob('assets/icons/bell.svg', 'assets/icons/*.svg')).toBe(true);
    expect(matchesPosixGlob('assets/icons/sub/bell.svg', 'assets/icons/*.svg')).toBe(false);
    expect(matchesPosixGlob('assets/icons/sub/bell.svg', 'assets/**/*.svg')).toBe(true);
    expect(matchesPosixGlob('assets/bell.svg', 'assets/**/*.svg')).toBe(true);
    expect(matchesPosixGlob('diagrams/arch-1.svg', 'diagrams/arch-?.svg')).toBe(true);
    expect(matchesPosixGlob('diagrams/arch-12.svg', 'diagrams/arch-?.svg')).toBe(false);
    expect(matchesPosixGlob('diagrams/arch-a.svg', 'diagrams/arch-[a-z].svg')).toBe(true);
    expect(matchesPosixGlob('diagrams/arch-1.svg', 'diagrams/arch-[!0-9].svg')).toBe(false);
    expect(matchesPosixGlob('assets/logos/mark.svg', 'assets/{icons,logos}/*.svg')).toBe(true);
    expect(matchesPosixGlob('assets/banners/hero.svg', 'assets/{icons,logos}/*.svg')).toBe(false);
  });

  it('ships zero node: imports across browser-safe dist entrypoints and their imported chunks', () => {
    const queue: string[] = [...BROWSER_ENTRIES];
    const visited = new Set<string>();
    const violations: string[] = [];

    while (queue.length > 0) {
      const rel = queue.shift();
      if (!rel || visited.has(rel)) continue;
      visited.add(rel);

      const fullPath = path.resolve(DIST_DIR, rel);
      expect(fs.existsSync(fullPath), `missing built chunk ${rel}`).toBe(true);
      const code = fs.readFileSync(fullPath, 'utf8');
      if (NODE_IMPORT_RE.test(code)) {
        violations.push(`${rel} imports a node:* module`);
      }
      if (ROOT_CSS_TREE_RE.test(code)) {
        violations.push(`${rel} imports root 'css-tree' instead of subpath exports`);
      }
      if (code.includes('createRequire') || code.includes('patch.json')) {
        violations.push(`${rel} contains createRequire or patch.json reference`);
      }

      for (const match of code.matchAll(RELATIVE_IMPORT_RE)) {
        const spec = match[1];
        if (!spec) continue;
        const nextRel = path.relative(DIST_DIR, path.resolve(path.dirname(fullPath), spec));
        if (!visited.has(nextRel)) {
          queue.push(nextRel);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
