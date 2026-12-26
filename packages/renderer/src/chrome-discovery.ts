import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ChromeDiscoveryResult } from './types.js';

const CHROME_ENV_VAR = 'MITER_CHROME_PATH';
const PLAYWRIGHT_DIR_PATTERN = /^(chromium|chromium_headless_shell)-(\d+)$/;

function isExecutableFile(filePath: string): boolean {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return false;
    fs.accessSync(filePath, process.platform === 'win32' ? fs.constants.F_OK : fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function validateExplicitCandidate(rawPath: string, label: string): ChromeDiscoveryResult {
  const candidate = rawPath.trim();
  if (candidate.length === 0) {
    return {
      found: false,
      code: 'MTR-ENV-001',
      message: `${label} is empty; provide a valid Chrome/Chromium executable path.`,
    };
  }
  if (!isExecutableFile(candidate)) {
    return {
      found: false,
      code: 'MTR-ENV-001',
      message: `${label} does not point to an executable file: ${candidate}`,
    };
  }
  return {
    found: true,
    executablePath: candidate,
    source: label === CHROME_ENV_VAR ? 'env' : 'explicit',
  };
}

function getSystemCandidates(platform: NodeJS.Platform, homeDir: string): string[] {
  if (platform === 'darwin') {
    return [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      path.join(homeDir, 'Applications', 'Google Chrome.app', 'Contents', 'MacOS', 'Google Chrome'),
      path.join(homeDir, 'Applications', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
    ];
  }
  if (platform === 'linux') {
    return [
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/snap/bin/chromium',
      '/opt/google/chrome/chrome',
    ];
  }
  if (platform === 'win32') {
    const roots = [
      process.env.LOCALAPPDATA,
      process.env.PROGRAMFILES,
      process.env['PROGRAMFILES(X86)'],
    ].filter((value): value is string => Boolean(value && value.length > 0));
    const candidates: string[] = [];
    for (const root of roots) {
      candidates.push(path.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'));
      candidates.push(path.join(root, 'Chromium', 'Application', 'chrome.exe'));
    }
    return candidates;
  }
  return [];
}

function getPlaywrightCacheRoots(platform: NodeJS.Platform, homeDir: string): string[] {
  const roots: string[] = [];
  const envRoot = process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (envRoot && envRoot.trim().length > 0 && envRoot.trim() !== '0') {
    roots.push(envRoot.trim());
  }
  if (platform === 'darwin') {
    roots.push(path.join(homeDir, 'Library', 'Caches', 'ms-playwright'));
  } else if (platform === 'linux') {
    const xdgCache = process.env.XDG_CACHE_HOME;
    if (xdgCache && xdgCache.trim().length > 0) {
      roots.push(path.join(xdgCache.trim(), 'ms-playwright'));
    }
    roots.push(path.join(homeDir, '.cache', 'ms-playwright'));
  } else if (platform === 'win32' && process.env.LOCALAPPDATA) {
    roots.push(path.join(process.env.LOCALAPPDATA, 'ms-playwright'));
  }
  return roots;
}

function getPlaywrightExecutableRelPaths(platform: NodeJS.Platform): string[] {
  if (platform === 'darwin') {
    return [
      path.join('chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
      path.join('chrome-mac-arm64', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
      path.join('chrome-mac-x64', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
      path.join(
        'chrome-mac',
        'Google Chrome for Testing.app',
        'Contents',
        'MacOS',
        'Google Chrome for Testing',
      ),
      path.join(
        'chrome-mac-arm64',
        'Google Chrome for Testing.app',
        'Contents',
        'MacOS',
        'Google Chrome for Testing',
      ),
      path.join(
        'chrome-mac-x64',
        'Google Chrome for Testing.app',
        'Contents',
        'MacOS',
        'Google Chrome for Testing',
      ),
      path.join('chrome-headless-shell-mac-arm64', 'chrome-headless-shell'),
      path.join('chrome-headless-shell-mac-x64', 'chrome-headless-shell'),
    ];
  }
  if (platform === 'linux') {
    return [
      path.join('chrome-linux', 'chrome'),
      path.join('chrome-linux64', 'chrome'),
      path.join('chrome-headless-shell-linux64', 'chrome-headless-shell'),
    ];
  }
  if (platform === 'win32') {
    return [
      path.join('chrome-win', 'chrome.exe'),
      path.join('chrome-win64', 'chrome.exe'),
      path.join('chrome-headless-shell-win64', 'chrome-headless-shell.exe'),
    ];
  }
  return [];
}

function scanPlaywrightCache(platform: NodeJS.Platform, homeDir: string): string | undefined {
  const relPaths = getPlaywrightExecutableRelPaths(platform);
  if (relPaths.length === 0) return undefined;

  for (const root of getPlaywrightCacheRoots(platform, homeDir)) {
    let entries: string[];
    try {
      entries = fs.readdirSync(root);
    } catch {
      continue;
    }

    const matched = entries
      .map((entry) => {
        const match = PLAYWRIGHT_DIR_PATTERN.exec(entry);
        if (!match) return undefined;
        return {
          entry,
          kindRank: match[1] === 'chromium' ? 0 : 1,
          revision: Number.parseInt(match[2] ?? '0', 10),
        };
      })
      .filter((item): item is { entry: string; kindRank: number; revision: number } =>
        Boolean(item),
      )
      .sort((a, b) => a.kindRank - b.kindRank || b.revision - a.revision);

    for (const item of matched) {
      for (const relPath of relPaths) {
        const candidate = path.join(root, item.entry, relPath);
        if (isExecutableFile(candidate)) {
          return candidate;
        }
      }
    }
  }

  return undefined;
}

export function discoverChrome(explicitPath?: string): ChromeDiscoveryResult {
  if (explicitPath !== undefined) {
    return validateExplicitCandidate(explicitPath, 'chromePath');
  }

  const envPath = process.env[CHROME_ENV_VAR];
  if (envPath !== undefined && envPath.trim().length > 0) {
    return validateExplicitCandidate(envPath, CHROME_ENV_VAR);
  }

  const platform = process.platform;
  const homeDir = os.homedir();

  for (const candidate of getSystemCandidates(platform, homeDir)) {
    if (isExecutableFile(candidate)) {
      return { found: true, executablePath: candidate, source: 'system' };
    }
  }

  const playwrightBinary = scanPlaywrightCache(platform, homeDir);
  if (playwrightBinary !== undefined) {
    return { found: true, executablePath: playwrightBinary, source: 'playwright-cache' };
  }

  return {
    found: false,
    code: 'MTR-ENV-001',
    message:
      'No Chrome/Chromium executable found. Pass chromePath or set MITER_CHROME_PATH to a valid browser binary.',
  };
}
