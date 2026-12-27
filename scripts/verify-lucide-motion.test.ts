import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';
import { discoverChrome } from '../packages/renderer/dist/chrome-discovery.js';
import { verifyMotionSvg } from '../packages/renderer/dist/motion-verify.js';
import { createBrowserSession } from '../packages/renderer/dist/session.js';
import type { BrowserSession } from '../packages/renderer/dist/types.js';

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

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as {
  icons: ManifestEntry[];
};

function requireSession(session: BrowserSession | undefined): BrowserSession {
  if (!session) {
    throw new Error('Chrome BrowserSession was not initialized.');
  }
  return session;
}

describe.skipIf(!detectedChrome.found)('all 32 curated Lucide icons (Chrome multi-frame)', () => {
  let session: BrowserSession | undefined;

  beforeAll(async () => {
    session = await createBrowserSession();
  });

  afterAll(async () => {
    await session?.close();
    session = undefined;
  });

  it('covers all 32 curated Lucide icons in manifest.json', () => {
    expect(manifest.icons).toHaveLength(32);
  });

  it.each(manifest.icons)('passes verifyMotionSvg for $name', async (icon) => {
    const report = await verifyMotionSvg(
      { file: `${icon.name}.svg`, source: icon.svg },
      { frames: 5, tolerance: 1, session: requireSession(session) },
    );
    expect(report.diagnostics).toEqual([]);
    expect(report.ok).toBe(true);
  });
});
