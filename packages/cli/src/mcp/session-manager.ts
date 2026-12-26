import { discoverChrome } from '@judexlabs/miter-renderer/chrome-discovery';
import { ChromeUnavailableError, createBrowserSession } from '@judexlabs/miter-renderer/session';
import type { BrowserSession, ChromeDiscoveryResult } from '@judexlabs/miter-renderer/types';

const DEFAULT_IDLE_TIMEOUT_MS = 60_000;

export interface WarmSessionManagerOptions {
  chromePath?: string;
  idleTimeoutMs?: number;
  createSession?: (options?: { chromePath?: string }) => Promise<BrowserSession>;
  discover?: (explicitPath?: string) => ChromeDiscoveryResult;
}

export interface WarmSessionManager {
  run<T>(task: (session: BrowserSession) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export function createWarmSessionManager(
  options: WarmSessionManagerOptions = {},
): WarmSessionManager {
  const idleTimeoutMs = options.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS;
  const createSession = options.createSession ?? createBrowserSession;
  const discover = options.discover ?? discoverChrome;

  let activeSession: BrowserSession | undefined;
  let activeOps = 0;
  let closing = false;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let pendingDiscard: Promise<void> | undefined;
  let queue: Promise<void> = Promise.resolve();

  const clearIdleTimer = (): void => {
    if (idleTimer !== undefined) {
      clearTimeout(idleTimer);
      idleTimer = undefined;
    }
  };

  const discardSession = async (): Promise<void> => {
    clearIdleTimer();
    const existingDiscard = pendingDiscard;
    if (existingDiscard) {
      await existingDiscard;
    }
    const current = activeSession;
    if (!current) {
      return;
    }
    activeSession = undefined;
    const closingTask = current.close().finally(() => {
      if (pendingDiscard === closingTask) {
        pendingDiscard = undefined;
      }
    });
    pendingDiscard = closingTask;
    await closingTask;
  };

  const scheduleIdleTimer = (): void => {
    clearIdleTimer();
    if (closing || activeOps > 0 || !activeSession || idleTimeoutMs <= 0) {
      return;
    }
    idleTimer = setTimeout(() => {
      idleTimer = undefined;
      if (!closing && activeOps === 0 && activeSession) {
        void discardSession();
      }
    }, idleTimeoutMs);
    idleTimer.unref();
  };

  const ensureSession = async (): Promise<BrowserSession> => {
    if (pendingDiscard) {
      await pendingDiscard;
    }
    if (closing) {
      throw new Error('MCP browser session manager is shutting down.');
    }
    if (activeSession) {
      return activeSession;
    }
    const discovery = discover(options.chromePath);
    if (!discovery.found) {
      throw new ChromeUnavailableError(discovery.message);
    }
    activeSession = await createSession({ chromePath: options.chromePath });
    return activeSession;
  };

  const run = async <T>(task: (session: BrowserSession) => Promise<T>): Promise<T> => {
    let release = (): void => {};
    const previous = queue;
    queue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;

    activeOps += 1;
    clearIdleTimer();

    try {
      const session = await ensureSession();
      try {
        return await task(session);
      } catch (error) {
        if (!(error instanceof ChromeUnavailableError)) {
          await discardSession();
        }
        throw error;
      }
    } finally {
      activeOps -= 1;
      scheduleIdleTimer();
      release();
    }
  };

  const close = async (): Promise<void> => {
    closing = true;
    clearIdleTimer();
    await queue;
    await discardSession();
  };

  return { run, close };
}
