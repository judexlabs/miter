import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import type { MiterConfig } from './types.js';

function isValidGlob(pattern: string): boolean {
  if (pattern.length === 0 || pattern.trim() !== pattern || pattern.includes('\0')) {
    return false;
  }
  let bracketDepth = 0;
  let braceDepth = 0;
  let escaped = false;
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '[') {
      bracketDepth += 1;
    } else if (ch === ']') {
      if (bracketDepth === 0) return false;
      bracketDepth -= 1;
    } else if (ch === '{') {
      braceDepth += 1;
    } else if (ch === '}') {
      if (braceDepth === 0) return false;
      braceDepth -= 1;
    }
  }
  return !escaped && bracketDepth === 0 && braceDepth === 0;
}

const GlobStringSchema = z.string().refine(isValidGlob, {
  message: 'Invalid glob pattern',
});

const ProfileSchema = z.enum(['icon', 'illustration', 'diagram', 'standalone']);

const RuleOverrideSchema = z.union([
  z.enum(['off', 'warn', 'error']),
  z.strictObject({
    severity: z.enum(['off', 'warn', 'error']).optional(),
    decimals: z.number().int().min(0).max(10).optional(),
    maxNodes: z.number().int().min(1).optional(),
  }),
]);

export const MiterConfigSchema = z.strictObject({
  profiles: z.record(GlobStringSchema, ProfileSchema).default({}),
  rules: z.record(z.string().min(1), RuleOverrideSchema).default({}),
  ignore: z.array(GlobStringSchema).default([]),
});

export function parseMiterConfig(raw: unknown): MiterConfig {
  return MiterConfigSchema.parse(raw);
}

export async function loadMiterConfig(
  configPath?: string,
  cwd = process.cwd(),
): Promise<MiterConfig> {
  const resolvedPath = configPath ? path.resolve(cwd, configPath) : path.join(cwd, 'miter.json');

  let rawText: string;
  try {
    rawText = await fs.readFile(resolvedPath, 'utf8');
  } catch (error) {
    if (!configPath && error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return { profiles: {}, rules: {}, ignore: [] };
    }
    throw new Error(
      `Failed to read Miter config at ${resolvedPath}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (error) {
    throw new Error(
      `Invalid JSON in Miter config at ${resolvedPath}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }

  return parseMiterConfig(parsedJson);
}
