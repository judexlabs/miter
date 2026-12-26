import fs from 'node:fs/promises';
import path from 'node:path';
import { loadMiterConfig } from '@judexlabs/miter-core/config';
import { parseSvg } from '@judexlabs/miter-core/parser';
import { discoverChrome } from '@judexlabs/miter-renderer/chrome-discovery';
import { type InspectReport, inspectSvg } from '@judexlabs/miter-renderer/inspect';
import { ChromeUnavailableError } from '@judexlabs/miter-renderer/session';
import { resolveDisplayPath } from '../targets.js';
import { type InspectCommandArgs, parseInspectArgs } from './args.js';

const INSPECT_USAGE =
  'Usage: miter inspect <file> [--profile icon|illustration|diagram|standalone] [--json] [--render-png <out.png>] [--config miter.json]';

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
  let args: InspectCommandArgs;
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
