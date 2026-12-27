import fs from 'node:fs';
import path from 'node:path';

const RENDERER_DIST_DIR = path.resolve(import.meta.dirname, '..', 'packages', 'renderer', 'dist');
const WARMUP_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><text x="2" y="16">M</text></svg>';

export async function setup(): Promise<void> {
  if (
    !fs.existsSync(path.join(RENDERER_DIST_DIR, 'chrome-discovery.js')) ||
    !fs.existsSync(path.join(RENDERER_DIST_DIR, 'session.js'))
  ) {
    return;
  }

  const [{ discoverChrome }, { createBrowserSession }] = await Promise.all([
    import('../packages/renderer/dist/chrome-discovery.js'),
    import('../packages/renderer/dist/session.js'),
  ]);

  if (!discoverChrome().found) {
    return;
  }

  const session = await createBrowserSession({ launchTimeoutMs: 30_000 });
  try {
    await session.loadSvg(WARMUP_SVG, 'web');
    await session.evaluate<number>('document.querySelector("text").getBBox().width');
  } finally {
    await session.close();
  }
}
