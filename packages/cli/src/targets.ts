import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { MiterConfig, MiterProfile, SvgInput } from '@judexlabs/miter-core/types';

const VALID_PROFILES = new Set<string>(['icon', 'illustration', 'diagram', 'standalone']);

export function parseProfileFlag(value: string): MiterProfile | undefined {
  return VALID_PROFILES.has(value) ? (value as MiterProfile) : undefined;
}

function normalizePosix(filePath: string): string {
  return filePath.replaceAll('\\', '/').replace(/^\.\//, '');
}

function isIgnored(relPath: string, patterns: readonly string[], isDir: boolean): boolean {
  const normalized = normalizePosix(relPath);
  if (normalized === '' || normalized === '.') {
    return false;
  }
  for (const rawPattern of patterns) {
    const pattern = normalizePosix(rawPattern);
    if (path.posix.matchesGlob(normalized, pattern)) {
      return true;
    }
    if (isDir) {
      const dirRoot = pattern.replace(/\/\*\*$/, '');
      if (dirRoot !== pattern && path.posix.matchesGlob(normalized, dirRoot)) {
        return true;
      }
      if (path.posix.matchesGlob(`${normalized}/__miter__`, pattern)) {
        return true;
      }
    }
  }
  return false;
}

export function resolveDisplayPath(absPath: string, cwd = process.cwd()): string {
  const rel = path.relative(cwd, absPath);
  if (rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel)) {
    return normalizePosix(rel);
  }
  return absPath;
}

async function collectSvgFilesFromDir(
  dirPath: string,
  ignorePatterns: readonly string[],
  cwd: string,
  out: string[],
): Promise<void> {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    const rel = resolveDisplayPath(fullPath, cwd);
    if (entry.isDirectory()) {
      if (isIgnored(rel, ignorePatterns, true)) {
        continue;
      }
      await collectSvgFilesFromDir(fullPath, ignorePatterns, cwd, out);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.svg')) {
      if (!isIgnored(rel, ignorePatterns, false)) {
        out.push(fullPath);
      }
    }
  }
}

export async function expandSvgTargets(
  targets: readonly string[],
  config: MiterConfig,
  cwd = process.cwd(),
): Promise<Array<SvgInput & { absPath: string }>> {
  const resolvedFiles: string[] = [];
  const seen = new Set<string>();

  for (const target of targets) {
    const absTarget = path.resolve(cwd, target);
    const stat = await fs.stat(absTarget);
    if (stat.isDirectory()) {
      const found: string[] = [];
      await collectSvgFilesFromDir(absTarget, config.ignore, cwd, found);
      for (const file of found) {
        if (!seen.has(file)) {
          seen.add(file);
          resolvedFiles.push(file);
        }
      }
    } else if (stat.isFile()) {
      if (!seen.has(absTarget)) {
        seen.add(absTarget);
        resolvedFiles.push(absTarget);
      }
    } else {
      throw new Error(`Target is neither a file nor a directory: ${target}`);
    }
  }

  if (resolvedFiles.length === 0) {
    throw new Error('No SVG files found for the given target(s).');
  }

  const inputs: Array<SvgInput & { absPath: string }> = [];
  for (const absPath of resolvedFiles) {
    const source = await fs.readFile(absPath, 'utf8');
    inputs.push({ file: resolveDisplayPath(absPath, cwd), absPath, source });
  }
  return inputs;
}

export async function writeFileAtomically(filePath: string, content: string): Promise<void> {
  const dir = path.dirname(filePath);
  const base = path.basename(filePath);
  const tempPath = path.join(dir, `.${base}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`);
  try {
    await fs.writeFile(tempPath, content, 'utf8');
    await fs.rename(tempPath, filePath);
  } catch (error) {
    await fs.rm(tempPath, { force: true });
    throw error;
  }
}
