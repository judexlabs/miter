import fs from 'node:fs/promises';
import path from 'node:path';
import { loadMiterConfig } from '@judexlabs/miter-core/config';
import { parseSvg } from '@judexlabs/miter-core/parser';
import type { MiterProfile } from '@judexlabs/miter-core/types';
import { discoverChrome } from '@judexlabs/miter-renderer/chrome-discovery';
import { type InspectReport, inspectSvg } from '@judexlabs/miter-renderer/inspect';
import { ChromeUnavailableError } from '@judexlabs/miter-renderer/session';
import { parseProfileFlag, resolveDisplayPath } from '../targets.js';

const INSPECT_USAGE =
  'Usage: miter inspect <file> [--profile icon|illustration|diagram|standalone] [--json] [--render-png <out.png>] [--config miter.json]';

interface ParsedInspectArgs {
  file?: string;
  flagProfile?: MiterProfile;
  json: boolean;
  renderPngPath?: string;
  configPath?: string;
  help: boolean;
}

function readFlagValue(
  argv: readonly string[],
  index: number,
  flag: string,
): { value: string; nextIndex: number } {
  const token = argv[index] ?? '';
  const eqIndex = token.indexOf('=');
  if (eqIndex !== -1) {
    return { value: token.slice(eqIndex + 1), nextIndex: index };
  }
  const next = argv[index + 1];
  if (next === undefined) {
    throw new Error(`Missing value for ${flag}`);
  }
  return { value: next, nextIndex: index + 1 };
}

function parseInspectArgs(argv: readonly string[]): ParsedInspectArgs {
  const parsed: ParsedInspectArgs = { json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i] ?? '';
    if (token === '-h' || token === '--help') {
      parsed.help = true;
      continue;
    }
    if (token === '--json') {
      parsed.json = true;
      continue;
    }
    if (token === '--profile' || token.startsWith('--profile=')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--profile');
      i = nextIndex;
      const profile = parseProfileFlag(value);
      if (!profile) {
        throw new Error(
          `Invalid --profile value "${value}". Expected icon, illustration, diagram, or standalone.`,
        );
      }
      parsed.flagProfile = profile;
      continue;
    }
    if (token === '--render-png' || token.startsWith('--render-png=')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--render-png');
      i = nextIndex;
      parsed.renderPngPath = value;
      continue;
    }
    if (token === '--config' || token.startsWith('--config=')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--config');
      i = nextIndex;
      parsed.configPath = value;
      continue;
    }
    if (token.startsWith('-')) {
      throw new Error(`Unknown option: ${token}`);
    }
    if (parsed.file !== undefined) {
      throw new Error(`Unexpected extra argument: ${token}`);
    }
    parsed.file = token;
  }
  return parsed;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatInspectText(report: InspectReport, pngPath?: string): string {
  const vb = report.viewBox
    ? `[${round(report.viewBox.x)}, ${round(report.viewBox.y)}, ${round(report.viewBox.width)}, ${round(report.viewBox.height)}]`
    : 'none';
  const lines = [
    `File: ${report.file}`,
    `Profile: ${report.profile} (${report.profileSource})`,
    `viewBox: ${vb}`,
    `Resolved fonts: ${report.resolvedFonts.length > 0 ? report.resolvedFonts.join(', ') : '(none)'}`,
    `Defs IDs: ${report.defsIds.length > 0 ? report.defsIds.join(', ') : '(none)'}`,
    ...(pngPath ? [`PNG: ${pngPath}`] : []),
    '',
    `Elements (${report.elements.length}):`,
  ];

  for (const el of report.elements) {
    const role = el.role ? ` role=${el.role}` : '';
    const bbox = `[${round(el.bbox.x)}, ${round(el.bbox.y)}, ${round(el.bbox.width)}, ${round(el.bbox.height)}]`;
    const pad = el.padding
      ? ` pad=(t:${round(el.padding.top)} r:${round(el.padding.right)} b:${round(el.padding.bottom)} l:${round(el.padding.left)})`
      : '';
    lines.push(`  ${el.selector}${role} bbox=${bbox}${pad}`);
  }
  return lines.join('\n');
}

export async function runInspect(argv: readonly string[], cwd = process.cwd()): Promise<number> {
  let args: ParsedInspectArgs;
  try {
    args = parseInspectArgs(argv);
  } catch (error) {
    process.stderr.write(
      `${error instanceof Error ? error.message : String(error)}\n${INSPECT_USAGE}\n`,
    );
    return 2;
  }

  if (args.help) {
    process.stdout.write(`${INSPECT_USAGE}\n`);
    return 0;
  }

  if (!args.file) {
    process.stderr.write(`Missing required SVG file path.\n${INSPECT_USAGE}\n`);
    return 2;
  }

  let config;
  let source: string;
  const absFile = path.resolve(cwd, args.file);
  const displayFile = resolveDisplayPath(absFile, cwd);
  try {
    config = await loadMiterConfig(args.configPath, cwd);
    source = await fs.readFile(absFile, 'utf8');
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }

  const parsed = parseSvg(source, displayFile);
  if (!parsed.ok) {
    process.stderr.write(`${displayFile}: fatal [${parsed.fatal.code}] ${parsed.fatal.message}\n`);
    return 2;
  }

  const discovery = discoverChrome();
  if (!discovery.found) {
    process.stderr.write(`fatal [MTR-ENV-001] ${discovery.message}\n`);
    return 2;
  }

  let report: InspectReport;
  try {
    report = await inspectSvg(
      { file: displayFile, source },
      {
        flagProfile: args.flagProfile,
        config,
        renderPng: Boolean(args.renderPngPath),
      },
    );
  } catch (error) {
    if (error instanceof ChromeUnavailableError) {
      process.stderr.write(`fatal [MTR-ENV-001] ${error.message}\n`);
      return 2;
    }
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }

  let savedPngPath: string | undefined;
  if (args.renderPngPath && report.png) {
    savedPngPath = path.resolve(cwd, args.renderPngPath);
    try {
      await fs.mkdir(path.dirname(savedPngPath), { recursive: true });
      await fs.writeFile(savedPngPath, report.png);
    } catch (error) {
      process.stderr.write(
        `Failed to write PNG to ${savedPngPath}: ${error instanceof Error ? error.message : String(error)}\n`,
      );
      return 2;
    }
  }

  if (args.json) {
    const payload = {
      schemaVersion: 1,
      file: report.file,
      profile: report.profile,
      profileSource: report.profileSource,
      viewBox: report.viewBox,
      elements: report.elements,
      defsIds: report.defsIds,
      resolvedFonts: report.resolvedFonts,
      ...(savedPngPath ? { pngPath: savedPngPath } : {}),
    };
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  } else {
    process.stdout.write(`${formatInspectText(report, savedPngPath)}\n`);
  }
  return 0;
}
