import { type ChildProcess, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CdpClient } from './cdp-client.js';
import { discoverChrome } from './chrome-discovery.js';
import { buildHarnessUrl } from './harness.js';
import type { BrowserSession, BrowserSessionOptions, MountMode } from './types.js';

const DEFAULT_LAUNCH_TIMEOUT_MS = 15_000;
const DEFAULT_COMMAND_TIMEOUT_MS = 15_000;
const DEVTOOLS_URL_PATTERN = /DevTools listening on (ws:\/\/\S+)/;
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
}

export class ChromeUnavailableError extends Error {
  readonly code = 'MTR-ENV-001' as const;

  constructor(message: string) {
    super(message);
    this.name = 'ChromeUnavailableError';
  }
}

function getErrnoCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

function buildChromeArgs(userDataDir: string): string[] {
  return [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
  ];
}

function waitForDevToolsUrl(child: ChildProcess, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let stderrBuffer = '';

    const cleanup = (): void => {
      clearTimeout(timer);
      child.stderr?.off('data', onData);
      child.off('exit', onExit);
      child.off('error', onError);
    };

    const fail = (error: Error): void => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };

    const onData = (chunk: Buffer | string): void => {
      stderrBuffer += typeof chunk === 'string' ? chunk : chunk.toString('utf8');
      const match = DEVTOOLS_URL_PATTERN.exec(stderrBuffer);
      if (match?.[1] && !settled) {
        settled = true;
        cleanup();
        resolve(match[1]);
      }
    };

    const onExit = (code: number | null, signal: NodeJS.Signals | null): void => {
      const detail = stderrBuffer.trim();
      const suffix = detail.length > 0 ? `: ${detail}` : '';
      fail(
        new Error(
          `Chrome exited before DevTools endpoint was ready (code=${code}, signal=${signal})${suffix}`,
        ),
      );
    };

    const onError = (error: Error): void => {
      fail(new Error(`Failed to launch Chrome process: ${error.message}`));
    };

    const timer = setTimeout(() => {
      fail(new Error(`Timed out waiting for Chrome DevTools endpoint after ${timeoutMs}ms`));
    }, timeoutMs);

    child.stderr?.on('data', onData);
    child.once('exit', onExit);
    child.once('error', onError);
  });
}

function isProcessRunning(child: ChildProcess): boolean {
  return child.exitCode === null && child.signalCode === null;
}

function tryKillProcess(child: ChildProcess, signal: NodeJS.Signals): boolean {
  if (!isProcessRunning(child)) return false;
  try {
    return child.kill(signal);
  } catch (error) {
    if (getErrnoCode(error) === 'ESRCH') return false;
    const message = error instanceof Error ? error.message : String(error);
    process.emitWarning(`Failed to send ${signal} to Chrome process: ${message}`);
    return false;
  }
}

function waitForChildExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
  if (!isProcessRunning(child)) return Promise.resolve(true);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.off('exit', onExit);
      resolve(false);
    }, timeoutMs);
    timer.unref();

    const onExit = (): void => {
      clearTimeout(timer);
      resolve(true);
    };

    child.once('exit', onExit);
  });
}

function removeTempDir(userDataDir: string): void {
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch (error) {
    if (getErrnoCode(error) === 'ENOENT') return;
    const message = error instanceof Error ? error.message : String(error);
    process.emitWarning(`Failed to remove temporary Chrome profile ${userDataDir}: ${message}`);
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
  let unsubscribe = (): void => {};
  let resolvePromise = (): void => {};

  const cleanup = (): void => {
    if (loadTimer !== undefined) {
      clearTimeout(loadTimer);
      loadTimer = undefined;
    }
    unsubscribe();
  };

  const promise = new Promise<void>((resolve, reject) => {
    resolvePromise = resolve;
    loadTimer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Timed out waiting for SVG load after ${timeoutMs}ms`));
    }, timeoutMs);

    unsubscribe = client.on('Page.loadEventFired', (_params, eventSessionId) => {
      if (eventSessionId !== undefined && eventSessionId !== targetSessionId) return;
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    });
  });

  const cancel = (): void => {
    if (settled) return;
    settled = true;
    cleanup();
    resolvePromise();
  };

  return { promise, cancel };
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

  const clearIdleTimer = (): void => {
    if (idleTimer !== undefined) {
      clearTimeout(idleTimer);
      idleTimer = undefined;
    }
  };

  const detachSignalListeners = (): void => {
    process.off('exit', onExit);
    process.off('SIGINT', onSigint);
    process.off('SIGTERM', onSigterm);
  };

  const cleanupSync = (): void => {
    closed = true;
    clearIdleTimer();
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

    try {
      const nav = await client.send<NavigateResponse>('Page.navigate', { url }, targetSessionId);
      if (nav.errorText) {
        waiter.cancel();
        throw new Error(`Page navigation failed: ${nav.errorText}`);
      }
      await waiter.promise;
    } finally {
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
      if (overrideViewport && !closed && primaryError === undefined) {
        await client.send('Emulation.clearDeviceMetricsOverride', undefined, targetSessionId);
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

  try {
    child = spawn(discovery.executablePath, buildChromeArgs(userDataDir), {
      stdio: ['ignore', 'ignore', 'pipe'],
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

    return createSessionHandle(client, sessionId, child, userDataDir, {
      idleTimeoutMs: options.idleTimeoutMs,
      commandTimeoutMs,
    });
  } catch (error) {
    await client?.close();
    if (child && isProcessRunning(child)) {
      tryKillProcess(child, 'SIGKILL');
      await waitForChildExit(child, 1000);
    }
    removeTempDir(userDataDir);
    throw error;
  }
}
