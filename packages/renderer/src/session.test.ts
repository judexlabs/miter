import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { discoverChrome } from './chrome-discovery.js';
import { buildChromeArgs } from './chrome-process.js';
import { createFakeChromeFixture, type FakeChromeMode } from './fake-chrome-fixture.js';
import { buildHarnessDocument, buildHarnessUrl } from './harness.js';
import { ChromeUnavailableError, createBrowserSession } from './session.js';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SAMPLE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><text x="10" y="25">Hello</text></svg>';
const detectedChrome = discoverChrome();

function waitForDirectoryRemoval(dirPath: string): Promise<boolean> {
  if (!fs.existsSync(dirPath)) return Promise.resolve(true);
  const parentDir = path.dirname(dirPath);
  return new Promise((resolve, reject) => {
    const watcher = fs.watch(parentDir, () => {
      if (!fs.existsSync(dirPath)) {
        watcher.close();
        resolve(true);
      }
    });
    watcher.on('error', (error) => {
      watcher.close();
      reject(error);
    });
    if (!fs.existsSync(dirPath)) {
      watcher.close();
      resolve(true);
    }
  });
}

describe('harness', () => {
  it('builds a data:image/svg+xml URL for standalone mode', () => {
    const doc = buildHarnessDocument(SAMPLE_SVG, 'standalone');
    expect(doc.mountMode).toBe('standalone');
    expect(doc.url.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    const decoded = decodeURIComponent(doc.url.slice('data:image/svg+xml;charset=utf-8,'.length));
    expect(decoded).toBe(SAMPLE_SVG);
    expect(buildHarnessUrl(SAMPLE_SVG, 'standalone')).toBe(doc.url);
  });

  it('builds a neutral HTML wrapper for web mode', () => {
    const doc = buildHarnessDocument(SAMPLE_SVG, 'web');
    expect(doc.mountMode).toBe('web');
    expect(doc.url.startsWith('data:text/html;charset=utf-8,')).toBe(true);
    const decoded = decodeURIComponent(doc.url.slice('data:text/html;charset=utf-8,'.length));
    expect(decoded).toContain('margin: 0');
    expect(decoded).toContain('color: CanvasText');
    expect(decoded).toContain('background: Canvas');
    expect(decoded).toContain(SAMPLE_SVG);
  });
});

async function withFakeChromeMode<T>(
  mode: FakeChromeMode,
  fn: (executablePath: string) => Promise<T>,
): Promise<T> {
  const fixture = createFakeChromeFixture();
  const prev = process.env.MITER_FAKE_CHROME_MODE;
  process.env.MITER_FAKE_CHROME_MODE = mode;
  try {
    return await fn(fixture.executablePath);
  } finally {
    if (prev === undefined) {
      delete process.env.MITER_FAKE_CHROME_MODE;
    } else {
      process.env.MITER_FAKE_CHROME_MODE = prev;
    }
    fixture.cleanup();
  }
}

describe('createBrowserSession', () => {
  it('builds hardened headless Chrome args without disabling the sandbox', () => {
    const args = buildChromeArgs('/tmp/miter-profile');
    expect(args).toContain('--headless=new');
    expect(args).toContain('--password-store=basic');
    expect(args).toContain('--use-mock-keychain');
    expect(args).toContain('--disable-breakpad');
    expect(args).toContain('--disable-crash-reporter');
    expect(args).toContain('--disable-background-networking');
    expect(args).toContain('--disable-dev-shm-usage');
    expect(args).toContain('--user-data-dir=/tmp/miter-profile');
    expect(args).not.toContain('--no-sandbox');
  });

  it('rejects with ChromeUnavailableError (MTR-ENV-001) when chromePath is invalid', async () => {
    const call = createBrowserSession({ chromePath: '/nonexistent/miter-chrome-binary' });
    await expect(call).rejects.toBeInstanceOf(ChromeUnavailableError);
    await expect(call).rejects.toMatchObject({ code: 'MTR-ENV-001' });
  });

  it.skipIf(!detectedChrome.found)(
    'launches, blocks external URLs, evaluates getBBox, captures PNG, and cleans up',
    async () => {
      const chromePath = detectedChrome.found ? detectedChrome.executablePath : '';
      const beforeSigint = process.listenerCount('SIGINT');
      const beforeSigterm = process.listenerCount('SIGTERM');
      const beforeExit = process.listenerCount('exit');

      const session = await createBrowserSession({ chromePath });
      const tmpDir = session.userDataDir;
      expect(fs.existsSync(tmpDir)).toBe(true);

      try {
        await session.loadSvg(SAMPLE_SVG, 'web');
        const width = await session.evaluate<number>(
          'document.querySelector("text").getBBox().width',
        );
        expect(width).toBeGreaterThan(0);

        const fetchBlocked = await session.evaluate<boolean>(`
          fetch('https://example.com/miter-blocked-check')
            .then(() => false)
            .catch(() => true)
        `);
        expect(fetchBlocked).toBe(true);

        const imgBlocked = await session.evaluate<boolean>(`
          new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve(false);
            img.onerror = () => resolve(true);
            img.src = 'https://example.com/miter-blocked-image.png';
          })
        `);
        expect(imgBlocked).toBe(true);

        const png = await session.capturePng(200, 100);
        expect(png.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);

        await session.loadSvg(SAMPLE_SVG, 'standalone');
        const contentType = await session.evaluate<string>('document.contentType');
        expect(contentType).toBe('image/svg+xml');
        const standaloneWidth = await session.evaluate<number>(
          'document.querySelector("text").getBBox().width',
        );
        expect(standaloneWidth).toBeGreaterThan(0);
      } finally {
        await session.close();
        await session.close();
      }

      expect(fs.existsSync(tmpDir)).toBe(false);
      expect(process.listenerCount('SIGINT')).toBe(beforeSigint);
      expect(process.listenerCount('SIGTERM')).toBe(beforeSigterm);
      expect(process.listenerCount('exit')).toBe(beforeExit);
    },
  );

  it.skipIf(!detectedChrome.found)(
    'closes session and removes temp user-data-dir when idleTimeoutMs expires',
    async () => {
      const chromePath = detectedChrome.found ? detectedChrome.executablePath : '';
      const session = await createBrowserSession({
        chromePath,
        idleTimeoutMs: 150,
      });
      try {
        const tmpDir = session.userDataDir;
        expect(fs.existsSync(tmpDir)).toBe(true);

        const cleaned = await waitForDirectoryRemoval(tmpDir);
        expect(cleaned).toBe(true);
      } finally {
        await session.close();
      }
    },
  );

  it.skipIf(process.platform === 'win32')(
    'cleans up startup signal listeners when Chrome exits before DevTools URL',
    async () => {
      await withFakeChromeMode('exit-before-devtools', async (executablePath) => {
        const beforeSigint = process.listenerCount('SIGINT');
        const beforeSigterm = process.listenerCount('SIGTERM');
        const beforeExit = process.listenerCount('exit');

        await expect(createBrowserSession({ chromePath: executablePath })).rejects.toThrow(
          /exited before DevTools endpoint was ready/,
        );

        expect(process.listenerCount('SIGINT')).toBe(beforeSigint);
        expect(process.listenerCount('SIGTERM')).toBe(beforeSigterm);
        expect(process.listenerCount('exit')).toBe(beforeExit);
      });
    },
  );

  it.skipIf(process.platform === 'win32')(
    'drains child stderr after DevTools URL so warm sessions never deadlock',
    async () => {
      await withFakeChromeMode('drain-stderr', async (executablePath) => {
        const session = await createBrowserSession({
          chromePath: executablePath,
          commandTimeoutMs: 5000,
        });
        try {
          const drained = await session.evaluate<boolean>('__stderr_done');
          expect(drained).toBe(true);
        } finally {
          await session.close();
        }
      });
    },
  );

  it.skipIf(process.platform === 'win32')(
    'rejects loadSvg promptly when the CDP WebSocket disconnects mid-load',
    async () => {
      await withFakeChromeMode('drop-on-navigate', async (executablePath) => {
        const session = await createBrowserSession({
          chromePath: executablePath,
          commandTimeoutMs: 60_000,
        });
        try {
          await expect(session.loadSvg(SAMPLE_SVG, 'web')).rejects.toThrow(/closed|error/i);
        } finally {
          await session.close();
        }
      });
    },
  );

  it.skipIf(process.platform === 'win32')(
    'rejects loadSvg promptly when close() is called mid-load',
    async () => {
      await withFakeChromeMode('stall-on-navigate', async (executablePath) => {
        const session = await createBrowserSession({
          chromePath: executablePath,
          commandTimeoutMs: 60_000,
        });
        const loadPromise = session.loadSvg(SAMPLE_SVG, 'web');
        const assertion = expect(loadPromise).rejects.toThrow(/closed/i);
        await session.close();
        await assertion;
      });
    },
  );

  it.skipIf(process.platform === 'win32')(
    'clears device metrics override when captureScreenshot fails without masking the primary error',
    async () => {
      await withFakeChromeMode('fail-screenshot', async (executablePath) => {
        const session = await createBrowserSession({ chromePath: executablePath });
        try {
          await expect(session.capturePng(320, 240)).rejects.toThrow('screenshot boom');
          const methods = await session.evaluate<string[]>('__methods');
          const setIdx = methods.indexOf('Emulation.setDeviceMetricsOverride');
          const shotIdx = methods.indexOf('Page.captureScreenshot');
          const clearIdx = methods.indexOf('Emulation.clearDeviceMetricsOverride');
          expect(setIdx).toBeGreaterThanOrEqual(0);
          expect(shotIdx).toBeGreaterThan(setIdx);
          expect(clearIdx).toBeGreaterThan(shotIdx);
        } finally {
          await session.close();
        }
      });
    },
  );

  it.skipIf(process.platform === 'win32')(
    'preserves the primary screenshot error even when clearing device metrics override also fails',
    async () => {
      await withFakeChromeMode('fail-screenshot-and-clear', async (executablePath) => {
        const session = await createBrowserSession({ chromePath: executablePath });
        try {
          await expect(session.capturePng(320, 240)).rejects.toThrow('screenshot boom');
        } finally {
          await session.close();
        }
      });
    },
  );
});
