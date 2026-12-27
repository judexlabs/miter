import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { buildExamples } from './build-examples.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miter-examples-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('build-examples', () => {
  it('verifies committed examples/dist/manifest.json has zero drift and 0 errors/warnings', async () => {
    const result = await buildExamples({
      repoRoot: REPO_ROOT,
      examplesDir: path.join(REPO_ROOT, 'examples'),
      outFile: path.join(REPO_ROOT, 'examples', 'dist', 'manifest.json'),
      lucideManifestPath: path.join(
        REPO_ROOT,
        'packages',
        'lucide',
        'src',
        'generated',
        'manifest.json',
      ),
      check: true,
    });

    expect(result.count).toBe(7);
  });

  it('fails closed on static lint violations', async () => {
    const root = makeTempDir();
    const exDir = path.join(root, 'examples', 'bad-hex');
    fs.mkdirSync(exDir, { recursive: true });
    fs.writeFileSync(
      path.join(exDir, 'meta.json'),
      JSON.stringify({
        slug: 'bad-hex',
        order: 1,
        profile: 'illustration',
        animated: false,
        dualTheme: false,
        title: { en: 'Bad', 'zh-cn': '错误' },
        summary: { en: 'Bad hex', 'zh-cn': '硬编码颜色' },
        craftNotes: { en: 'None', 'zh-cn': '无' },
        highlightRules: [],
        sourceFile: 'artwork.svg',
      }),
    );
    fs.writeFileSync(
      path.join(exDir, 'artwork.svg'),
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" data-miter-profile="illustration" role="img"><title>Bad</title><rect width="100" height="100" fill="#ff0000"/></svg>',
    );

    await expect(
      buildExamples({
        repoRoot: root,
        examplesDir: path.join(root, 'examples'),
        outFile: path.join(root, 'examples', 'dist', 'manifest.json'),
        lucideManifestPath: path.join(root, 'missing-lucide.json'),
        check: false,
      }),
    ).rejects.toThrow(/static Miter check failed/i);
  });

  it('fails on manifest drift in --check mode', async () => {
    const root = makeTempDir();
    const exDir = path.join(root, 'examples', 'clean');
    const outFile = path.join(root, 'examples', 'dist', 'manifest.json');
    fs.mkdirSync(exDir, { recursive: true });
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(
      path.join(exDir, 'meta.json'),
      JSON.stringify({
        slug: 'clean',
        order: 1,
        profile: 'illustration',
        animated: false,
        dualTheme: false,
        title: { en: 'Clean', 'zh-cn': '干净' },
        summary: { en: 'Clean svg', 'zh-cn': '干净示例' },
        craftNotes: { en: 'Note', 'zh-cn': '说明' },
        highlightRules: [],
        sourceFile: 'artwork.svg',
      }),
    );
    fs.writeFileSync(
      path.join(exDir, 'artwork.svg'),
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" data-miter-profile="illustration" role="img"><title>Clean</title><rect width="100" height="100" fill="var(--card)"/></svg>',
    );
    fs.writeFileSync(outFile, '{"schemaVersion":1,"count":0,"examples":[]}\n');

    await expect(
      buildExamples({
        repoRoot: root,
        examplesDir: path.join(root, 'examples'),
        outFile,
        lucideManifestPath: path.join(root, 'missing-lucide.json'),
        check: true,
      }),
    ).rejects.toThrow(/drift/i);
  });
});
