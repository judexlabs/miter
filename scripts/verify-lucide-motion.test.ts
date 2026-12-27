import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { discoverChrome } from '../packages/renderer/dist/chrome-discovery.js';
import { verifyMotionSvg } from '../packages/renderer/dist/motion-verify.js';
import { createBrowserSession } from '../packages/renderer/dist/session.js';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const MANIFEST_PATH = path.join(
  REPO_ROOT,
  'packages',
  'lucide',
  'src',
  'generated',
  'manifest.json',
);
const detectedChrome = discoverChrome();

interface ManifestEntry {
  name: string;
  archetype: string;
  svg: string;
}

describe.skipIf(!detectedChrome.found)('all 32 curated Lucide icons (Chrome multi-frame)', () => {
  it('passes verifyMotionSvg with 0 errors across every single icon in one warm session', async () => {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as {
      icons: ManifestEntry[];
    };
    expect(manifest.icons).toHaveLength(32);

    const session = await createBrowserSession();
    const failures: string[] = [];
    try {
      for (const icon of manifest.icons) {
        const report = await verifyMotionSvg(
          { file: `${icon.name}.svg`, source: icon.svg },
          { frames: 5, tolerance: 1, session },
        );
        if (!report.ok || report.diagnostics.length > 0) {
          failures.push(
            `${icon.name}: ${report.diagnostics.map((d) => `[${d.code}] ${d.message}`).join(' | ')}`,
          );
        }
      }
    } finally {
      await session.close();
    }

    expect(failures).toEqual([]);
  });
});
