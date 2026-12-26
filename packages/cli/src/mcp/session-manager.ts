import { discoverChrome } from '@judexlabs/miter-renderer/chrome-discovery';
import { ChromeUnavailableError, createBrowserSession } from '@judexlabs/miter-renderer/session';
import type { BrowserSession } from '@judexlabs/miter-renderer/types';

export interface WarmSessionManager {
  run<T>(task: (session: BrowserSession) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export function createWarmSessionManager(
  options: { chromePath?: string } = {},
): WarmSessionManager {
  let activeSession: BrowserSession | undefined;
  let closing = false;
  let queue: Promise<void> = Promise.resolve();

  const discardSession = async (): Promise<void> => {
    const current = activeSession;
    activeSession = undefined;
    if (current) {
      await current.close();
    }
  };

  const ensureSession = async (): Promise<BrowserSession> => {
    if (closing) {
      throw new Error('MCP browser session manager is shutting down.');
    }
    if (activeSession) {
      return activeSession;
    }
    const discovery = discoverChrome(options.chromePath);
    if (!discovery.found) {
      throw new ChromeUnavailableError(discovery.message);
    }
    activeSession = await createBrowserSession({ chromePath: options.chromePath });
    return activeSession;
  };

  const run = async <T>(task: (session: BrowserSession) => Promise<T>): Promise<T> => {
    let release = (): void => {};
    const previous = queue;
    queue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;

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
      release();
    }
  };

  const close = async (): Promise<void> => {
    closing = true;
    await queue;
    await discardSession();
  };

  return { run, close };
}
