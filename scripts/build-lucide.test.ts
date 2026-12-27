import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fingerprintSvg } from '../packages/motion/dist/index.js';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { buildLucidePack } from './build-lucide.ts';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miter-build-lucide-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

const SAMPLE_CHECK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>\n`;

function setupFixture(recipeOverrides?: Record<string, unknown>, upstreamSvg = SAMPLE_CHECK_SVG) {
  const root = makeTempDir();
  const recipesDir = path.join(root, 'recipes');
  const upstreamIconsDir = path.join(root, 'upstream');
  const generatedDir = path.join(root, 'src', 'generated');
  const svgOutDir = path.join(root, 'svg');
  const packageJsonPath = path.join(root, 'package.json');

  fs.mkdirSync(recipesDir, { recursive: true });
  fs.mkdirSync(upstreamIconsDir, { recursive: true });
  fs.writeFileSync(path.join(upstreamIconsDir, 'check.svg'), upstreamSvg, 'utf8');
  fs.writeFileSync(
    packageJsonPath,
    `${JSON.stringify(
      {
        name: '@judexlabs/miter-lucide',
        version: '0.1.0',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './manifest.json': './dist/manifest.json',
          './package.json': './package.json',
        },
      },
      null,
      2,
    )}\n`,
    'utf8',
  );

  const baseRecipe = {
    version: 1,
    pack: 'lucide',
    icon: 'check',
    aliases: ['check-mark'],
    lucideVersion: '1.96.0',
    geometryHash: fingerprintSvg(SAMPLE_CHECK_SVG),
    parts: {
      stroke: { index: 0, tag: 'path', description: 'Checkmark stroke' },
    },
    recipe: {
      version: 1,
      id: 'lucide/check',
      archetype: 'draw',
      description: 'Crisp checkmark stroke draw reveal.',
      trigger: 'hover',
      durationMs: 360,
      ease: 'smooth',
      tracks: [
        {
          part: 'stroke',
          target: { kind: 'index', index: 0, tag: 'path' },
          keyframes: [
            { at: 0, draw: 0 },
            { at: 1, draw: 1 },
          ],
        },
      ],
    },
  };

  fs.writeFileSync(
    path.join(recipesDir, 'check.json'),
    JSON.stringify({ ...baseRecipe, ...recipeOverrides }, null, 2),
    'utf8',
  );

  return { root, recipesDir, upstreamIconsDir, generatedDir, svgOutDir, packageJsonPath };
}

describe('buildLucidePack', () => {
  it('compiles valid recipes, writes generated modules/SVGs/manifest/exports, and passes --check', () => {
    const f = setupFixture();
    const res = buildLucidePack({
      recipesDir: f.recipesDir,
      upstreamIconsDir: f.upstreamIconsDir,
      lucideVersion: '1.96.0',
      generatedDir: f.generatedDir,
      svgOutDir: f.svgOutDir,
      packageJsonPath: f.packageJsonPath,
      check: false,
    });
    expect(res.count).toBe(1);
    expect(fs.existsSync(path.join(f.generatedDir, 'icons', 'check.ts'))).toBe(true);
    expect(fs.existsSync(path.join(f.generatedDir, 'registry.ts'))).toBe(true);
    expect(fs.existsSync(path.join(f.generatedDir, 'manifest.json'))).toBe(true);
    expect(fs.existsSync(path.join(f.svgOutDir, 'check.svg'))).toBe(true);

    const pkg = JSON.parse(fs.readFileSync(f.packageJsonPath, 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(Object.keys(pkg.exports['.'] as Record<string, unknown>)).toEqual(['types', 'import']);
    expect(Object.keys(pkg.exports['./check'] as Record<string, unknown>)).toEqual([
      'types',
      'import',
    ]);
    expect(pkg.exports['./check']).toEqual({
      types: './dist/generated/icons/check.d.ts',
      import: './dist/generated/icons/check.js',
    });
    expect(pkg.exports['./check-mark']).toEqual({
      types: './dist/generated/icons/check.d.ts',
      import: './dist/generated/icons/check.js',
    });
    expect(pkg.exports['./svg/check.svg']).toBe('./svg/check.svg');

    expect(() =>
      buildLucidePack({
        recipesDir: f.recipesDir,
        upstreamIconsDir: f.upstreamIconsDir,
        lucideVersion: '1.96.0',
        generatedDir: f.generatedDir,
        svgOutDir: f.svgOutDir,
        packageJsonPath: f.packageJsonPath,
        check: true,
      }),
    ).not.toThrow();

    fs.appendFileSync(path.join(f.svgOutDir, 'check.svg'), '\n', 'utf8');
    expect(() =>
      buildLucidePack({
        recipesDir: f.recipesDir,
        upstreamIconsDir: f.upstreamIconsDir,
        lucideVersion: '1.96.0',
        generatedDir: f.generatedDir,
        svgOutDir: f.svgOutDir,
        packageJsonPath: f.packageJsonPath,
        check: true,
      }),
    ).toThrow(/drift/i);
  });

  it('fails closed on geometryHash mismatch', () => {
    const f = setupFixture({ geometryHash: '0000000000000000' });
    expect(() =>
      buildLucidePack({
        recipesDir: f.recipesDir,
        upstreamIconsDir: f.upstreamIconsDir,
        lucideVersion: '1.96.0',
        generatedDir: f.generatedDir,
        svgOutDir: f.svgOutDir,
        packageJsonPath: f.packageJsonPath,
        check: false,
      }),
    ).toThrow(/geometryHash/i);
  });

  it('fails closed when compiled SVG triggers a Miter static rule warning or error', () => {
    const hardcodedColorSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ff0000" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>\n`;
    const f = setupFixture({ geometryHash: fingerprintSvg(hardcodedColorSvg) }, hardcodedColorSvg);
    expect(() =>
      buildLucidePack({
        recipesDir: f.recipesDir,
        upstreamIconsDir: f.upstreamIconsDir,
        lucideVersion: '1.96.0',
        generatedDir: f.generatedDir,
        svgOutDir: f.svgOutDir,
        packageJsonPath: f.packageJsonPath,
        check: false,
      }),
    ).toThrow(/no-hardcoded-color/i);
  });
});
