import { type ChildProcess, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CdpClient } from './cdp-client.js';
import { discoverChrome } from './chrome-discovery.js';
import {
  buildChromeArgs,
  isProcessRunning,
  removeTempDir,
  tryKillProcess,
  waitForChildExit,
  waitForDevToolsUrl,
} from './chrome-process.js';
import { buildHarnessUrl } from './harness.js';
import type { BrowserSession, BrowserSessionOptions, MountMode } from './types.js';

const DEFAULT_LAUNCH_TIMEOUT_MS = 15_000;
const DEFAULT_COMMAND_TIMEOUT_MS = 15_000;
const BLOCKED_URL_PATTERNS = ['http://*', 'https://*', 'ws://*', 'wss://*', 'ftp://*', 'file://*'];

interface EvaluateResponse {
  result?: { value?: unknown };
  exceptionDetails?: {
    text?: string;
    exception?: { description?: string };
  };
}

interface NavigateResponse {
  errorText?: string;
}

interface ScreenshotResponse {
  data: string;
}

interface ViewportProbe {
  width: number;
  height: number;
}

interface LoadWaiter {
  promise: Promise<void>;
  cancel: () => void;
  fail: (error: Error) => void;
}

export class ChromeUnavailableError extends Error {
  readonly code = 'MTR-ENV-001' as const;

  constructor(message: string) {
    super(message);
    this.name = 'ChromeUnavailableError';
  }
}

function normalizeDimension(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    return Math.max(1, Math.round(fallback));
  }
  return Math.max(1, Math.round(value));
}

function createLoadWaiter(
  client: CdpClient,
  targetSessionId: string,
  timeoutMs: number,
): LoadWaiter {
  let settled = false;
  let loadTimer: ReturnType<typeof setTimeout> | undefined;
  let unsubscribeLoad = (): void => {};
  let unsubscribeDisconnect = (): void => {};
  let resolvePromise = (): void => {};
  let rejectPromise = (_error: Error): void => {};

  const cleanup = (): void => {
    if (loadTimer !== undefined) {
      clearTimeout(loadTimer);
      loadTimer = undefined;
    }
    unsubscribeLoad();
    unsubscribeDisconnect();
  };

  const fail = (error: Error): void => {
    if (settled) return;
    settled = true;
    cleanup();
    rejectPromise(error);
  };

  const cancel = (): void => {
    if (settled) return;
    settled = true;
    cleanup();
    resolvePromise();
  };

  const promise = new Promise<void>((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
    loadTimer = setTimeout(() => {
      fail(new Error(`Timed out waiting for SVG load after ${timeoutMs}ms`));
    }, timeoutMs);

    unsubscribeLoad = client.on('Page.loadEventFired', (_params, eventSessionId) => {
      if (eventSessionId !== undefined && eventSessionId !== targetSessionId) return;
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    });

    unsubscribeDisconnect = client.onDisconnect((error) => {
      fail(error);
    });
  });

  return { promise, cancel, fail };
}

function createSessionHandle(
  client: CdpClient,
  targetSessionId: string,
  child: ChildProcess,
  userDataDir: string,
  options: { idleTimeoutMs?: number; commandTimeoutMs: number },
): BrowserSession {
  let closed = false;
  let closePromise: Promise<void> | undefined;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  const activeLoadWaiters = new Set<LoadWaiter>();

  const clearIdleTimer = (): void => {
    if (idleTimer !== undefined) {
      clearTimeout(idleTimer);
      idleTimer = undefined;
    }
  };

  const abortLoadWaiters = (error: Error): void => {
    for (const waiter of activeLoadWaiters) {
      waiter.fail(error);
    }
    activeLoadWaiters.clear();
  };

  const detachSignalListeners = (): void => {
    process.off('exit', onExit);
    process.off('SIGINT', onSigint);
    process.off('SIGTERM', onSigterm);
  };

  const cleanupSync = (): void => {
    closed = true;
    clearIdleTimer();
    abortLoadWaiters(new Error('Browser session closed'));
    detachSignalListeners();
    tryKillProcess(child, 'SIGKILL');
    removeTempDir(userDataDir);
  };

  const onExit = (): void => {
    cleanupSync();
  };

  const onSigint = (): void => {
    const shouldReemit = process.listenerCount('SIGINT') === 1;
    cleanupSync();
    if (shouldReemit) {
      process.kill(process.pid, 'SIGINT');
    }
  };

  const onSigterm = (): void => {
    const shouldReemit = process.listenerCount('SIGTERM') === 1;
    cleanupSync();
    if (shouldReemit) {
      process.kill(process.pid, 'SIGTERM');
    }
  };

  process.on('exit', onExit);
  process.on('SIGINT', onSigint);
  process.on('SIGTERM', onSigterm);

  const close = (): Promise<void> => {
    if (closePromise !== undefined) return closePromise;
    closed = true;
    clearIdleTimer();
    abortLoadWaiters(new Error('Browser session closed'));
    detachSignalListeners();

    closePromise = (async () => {
      let browserCloseSent = false;
      try {
        await client.send('Browser.close', undefined, undefined, 2000);
        browserCloseSent = true;
      } catch {
        browserCloseSent = false;
      } finally {
        await client.close();
      }

      const exitedGracefully = browserCloseSent ? await waitForChildExit(child, 2000) : false;
      if (!exitedGracefully && isProcessRunning(child)) {
        tryKillProcess(child, 'SIGTERM');
        const exitedAfterTerm = await waitForChildExit(child, 1500);
        if (!exitedAfterTerm && isProcessRunning(child)) {
          tryKillProcess(child, 'SIGKILL');
          await waitForChildExit(child, 1000);
        }
      }

      removeTempDir(userDataDir);
    })();

    return closePromise;
  };

  const touchIdleTimer = (): void => {
    if (closed || options.idleTimeoutMs === undefined || options.idleTimeoutMs <= 0) return;
    clearIdleTimer();
    idleTimer = setTimeout(() => {
      void close();
    }, options.idleTimeoutMs);
    idleTimer.unref();
  };

  const ensureOpen = (): void => {
    if (closed) {
      throw new Error('Browser session is closed');
    }
  };

  const evaluate = async <T>(expression: string): Promise<T> => {
    ensureOpen();
    touchIdleTimer();
    const response = await client.send<EvaluateResponse>(
      'Runtime.evaluate',
      {
        expression,
        awaitPromise: true,
        returnByValue: true,
      },
      targetSessionId,
    );
    touchIdleTimer();
    if (response.exceptionDetails) {
      const description =
        response.exceptionDetails.exception?.description ??
        response.exceptionDetails.text ??
        'Runtime evaluation failed';
      throw new Error(description);
    }
    return response.result?.value as T;
  };

  const loadSvg = async (source: string, mountMode: MountMode): Promise<void> => {
    ensureOpen();
    touchIdleTimer();
    const url = buildHarnessUrl(source, mountMode);
    const waiter = createLoadWaiter(client, targetSessionId, options.commandTimeoutMs);
    activeLoadWaiters.add(waiter);

    try {
      await Promise.all([
        client.send<NavigateResponse>('Page.navigate', { url }, targetSessionId).then((nav) => {
          if (nav.errorText) {
            const error = new Error(`Page navigation failed: ${nav.errorText}`);
            waiter.fail(error);
            throw error;
          }
        }),
        waiter.promise,
      ]);
    } finally {
      activeLoadWaiters.delete(waiter);
      waiter.cancel();
    }

    await evaluate<boolean>(
      '(async () => { if (document.fonts && document.fonts.ready) { await document.fonts.ready; } return true; })()',
    );
    touchIdleTimer();
  };

  const capturePng = async (width?: number, height?: number): Promise<Buffer> => {
    ensureOpen();
    touchIdleTimer();
    const overrideViewport = width !== undefined || height !== undefined;
    let overrideApplied = false;
    let primaryError: unknown;

    try {
      if (overrideViewport) {
        const current = await evaluate<ViewportProbe>(
          '({ width: window.innerWidth || 800, height: window.innerHeight || 600 })',
        );
        await client.send(
          'Emulation.setDeviceMetricsOverride',
          {
            width: normalizeDimension(width, current.width),
            height: normalizeDimension(height, current.height),
            deviceScaleFactor: 1,
            mobile: false,
          },
          targetSessionId,
        );
        overrideApplied = true;
      }

      const screenshot = await client.send<ScreenshotResponse>(
        'Page.captureScreenshot',
        { format: 'png' },
        targetSessionId,
      );
      touchIdleTimer();
      return Buffer.from(screenshot.data, 'base64');
    } catch (error) {
      primaryError = error;
      throw error;
    } finally {
      if (overrideApplied && !closed) {
        if (primaryError !== undefined) {
          try {
            await client.send('Emulation.clearDeviceMetricsOverride', undefined, targetSessionId);
          } catch (cleanupError) {
            const message =
              cleanupError instanceof Error ? cleanupError.message : String(cleanupError);
            process.emitWarning(
              `Failed to clear device metrics override after screenshot error: ${message}`,
            );
          }
        } else {
          await client.send('Emulation.clearDeviceMetricsOverride', undefined, targetSessionId);
        }
      }
    }
  };

  touchIdleTimer();

  return {
    userDataDir,
    loadSvg,
    evaluate,
    capturePng,
    close,
  };
}

export async function createBrowserSession(
  options: BrowserSessionOptions = {},
): Promise<BrowserSession> {
  const discovery = discoverChrome(options.chromePath);
  if (!discovery.found) {
    throw new ChromeUnavailableError(discovery.message);
  }

  const launchTimeoutMs = options.launchTimeoutMs ?? DEFAULT_LAUNCH_TIMEOUT_MS;
  const commandTimeoutMs = options.commandTimeoutMs ?? DEFAULT_COMMAND_TIMEOUT_MS;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'miter-chrome-'));
  let child: ChildProcess | undefined;
  let client: CdpClient | undefined;
  let startupCleaned = false;

  const detachStartupListeners = (): void => {
    process.off('exit', onStartupExit);
    process.off('SIGINT', onStartupSigint);
    process.off('SIGTERM', onStartupSigterm);
  };

  const cleanupStartupSync = (): void => {
    if (startupCleaned) return;
    startupCleaned = true;
    detachStartupListeners();
    if (child && isProcessRunning(child)) {
      tryKillProcess(child, 'SIGKILL');
    }
    removeTempDir(userDataDir);
  };

  const onStartupExit = (): void => {
    cleanupStartupSync();
  };

  const onStartupSigint = (): void => {
    const shouldReemit = process.listenerCount('SIGINT') === 1;
    cleanupStartupSync();
    if (shouldReemit) {
      process.kill(process.pid, 'SIGINT');
    }
  };

  const onStartupSigterm = (): void => {
    const shouldReemit = process.listenerCount('SIGTERM') === 1;
    cleanupStartupSync();
    if (shouldReemit) {
      process.kill(process.pid, 'SIGTERM');
    }
  };

  process.on('exit', onStartupExit);
  process.on('SIGINT', onStartupSigint);
  process.on('SIGTERM', onStartupSigterm);

  try {
    child = spawn(discovery.executablePath, buildChromeArgs(userDataDir), {
      stdio: ['ignore', 'ignore', 'pipe'],
      detached: process.platform !== 'win32',
    });
    const browserWsUrl = await waitForDevToolsUrl(child, launchTimeoutMs);
    client = await CdpClient.connect(browserWsUrl, commandTimeoutMs);

    const { targetId } = await client.send<{ targetId: string }>('Target.createTarget', {
      url: 'about:blank',
    });
    const { sessionId } = await client.send<{ sessionId: string }>('Target.attachToTarget', {
      targetId,
      flatten: true,
    });

    await client.send('Page.enable', undefined, sessionId);
    await client.send('Runtime.enable', undefined, sessionId);
    await client.send('Network.enable', undefined, sessionId);
    await client.send('Network.setBlockedURLs', { urls: BLOCKED_URL_PATTERNS }, sessionId);

    const handle = createSessionHandle(client, sessionId, child, userDataDir, {
      idleTimeoutMs: options.idleTimeoutMs,
      commandTimeoutMs,
    });
    detachStartupListeners();
    return handle;
  } catch (error) {
    try {
      await client?.close();
      if (child && isProcessRunning(child)) {
        tryKillProcess(child, 'SIGKILL');
        await waitForChildExit(child, 1000);
      }
      removeTempDir(userDataDir);
    } finally {
      detachStartupListeners();
    }
    throw error;
  }
}
