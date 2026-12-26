import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { discoverChrome } from './chrome-discovery.js';

function withTempExecutable(fn: (filePath: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miter-chrome-test-'));
  const filePath = path.join(dir, process.platform === 'win32' ? 'chrome.exe' : 'chrome');
  fs.writeFileSync(filePath, '#!/bin/sh\nexit 0\n', 'utf8');
  if (process.platform !== 'win32') {
    fs.chmodSync(filePath, 0o755);
  }
  try {
    fn(filePath);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function withEnv(name: string, value: string | undefined, fn: () => void): void {
  const prev = process.env[name];
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
  try {
    fn();
  } finally {
    if (prev === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = prev;
    }
  }
}

describe('discoverChrome', () => {
  it('returns MTR-ENV-001 when MITER_CHROME_PATH points to a missing binary', () => {
    withEnv('MITER_CHROME_PATH', '/nonexistent/miter-chrome-binary', () => {
      const result = discoverChrome();
      expect(result).toMatchObject({ found: false, code: 'MTR-ENV-001' });
      expect('message' in result && result.message.length > 0).toBe(true);
    });
  });

  it('returns MTR-ENV-001 when explicitPath points to a missing binary', () => {
    withTempExecutable((validPath) => {
      withEnv('MITER_CHROME_PATH', validPath, () => {
        const result = discoverChrome('/nonexistent/miter-explicit-chrome');
        expect(result).toMatchObject({ found: false, code: 'MTR-ENV-001' });
      });
    });
  });

  it('returns found result for a valid explicitPath before MITER_CHROME_PATH', () => {
    withTempExecutable((explicitFile) => {
      withEnv('MITER_CHROME_PATH', '/nonexistent/miter-env-chrome', () => {
        const result = discoverChrome(explicitFile);
        expect(result).toEqual({
          found: true,
          executablePath: explicitFile,
          source: 'explicit',
        });
      });
    });
  });

  it('returns found result when MITER_CHROME_PATH points to an executable file', () => {
    withTempExecutable((envFile) => {
      withEnv('MITER_CHROME_PATH', envFile, () => {
        const result = discoverChrome();
        expect(result).toEqual({
          found: true,
          executablePath: envFile,
          source: 'env',
        });
      });
    });
  });

  it.skipIf(process.platform === 'win32')('rejects a non-executable regular file on POSIX', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miter-chrome-nonexec-'));
    const filePath = path.join(dir, 'not-executable');
    fs.writeFileSync(filePath, 'not runnable', 'utf8');
    fs.chmodSync(filePath, 0o644);
    try {
      const result = discoverChrome(filePath);
      expect(result).toMatchObject({ found: false, code: 'MTR-ENV-001' });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
