import type { ChildProcess } from 'node:child_process';
import fs from 'node:fs';

const DEVTOOLS_URL_PATTERN = /DevTools listening on (ws:\/\/\S+)/;

function getErrnoCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

export function buildChromeArgs(userDataDir: string): string[] {
  return [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--disable-breakpad',
    '--disable-component-update',
    '--disable-crash-reporter',
    '--disable-default-apps',
    '--disable-dev-shm-usage',
    '--disable-extensions',
    '--disable-sync',
    '--metrics-recording-only',
    '--mute-audio',
    '--no-pings',
    '--password-store=basic',
    '--use-mock-keychain',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
  ];
}

export function waitForDevToolsUrl(child: ChildProcess, timeoutMs: number): Promise<string> {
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
        child.stderr?.resume();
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

export function isProcessRunning(child: ChildProcess): boolean {
  return child.exitCode === null && child.signalCode === null;
}

export function tryKillProcess(child: ChildProcess, signal: NodeJS.Signals): boolean {
  if (!isProcessRunning(child)) return false;
  if (process.platform !== 'win32' && child.pid !== undefined) {
    try {
      process.kill(-child.pid, signal);
      return true;
    } catch (error) {
      if (getErrnoCode(error) !== 'ESRCH') {
        const message = error instanceof Error ? error.message : String(error);
        process.emitWarning(
          `Failed to send ${signal} to Chrome process group ${child.pid}: ${message}`,
        );
        return false;
      }
    }
  }
  try {
    return child.kill(signal);
  } catch (error) {
    if (getErrnoCode(error) === 'ESRCH') return false;
    const message = error instanceof Error ? error.message : String(error);
    process.emitWarning(`Failed to send ${signal} to Chrome process: ${message}`);
    return false;
  }
}

export function waitForChildExit(child: ChildProcess, timeoutMs: number): Promise<boolean> {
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

export function removeTempDir(userDataDir: string): void {
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch (error) {
    if (getErrnoCode(error) === 'ENOENT') return;
    const message = error instanceof Error ? error.message : String(error);
    process.emitWarning(`Failed to remove temporary Chrome profile ${userDataDir}: ${message}`);
  }
}
