import fs from 'node:fs/promises';
import path from 'node:path';
import { parseSvg } from '@judexlabs/miter-core/parser';
import { discoverChrome } from '@judexlabs/miter-renderer/chrome-discovery';
import { type MotionVerifyReport, verifyMotionSvg } from '@judexlabs/miter-renderer/motion-verify';
import { ChromeUnavailableError } from '@judexlabs/miter-renderer/session';
import { resolveDisplayPath } from '../targets.js';
import { parseVerifyMotionArgs, type VerifyMotionCommandArgs } from './motion-args.js';

const VERIFY_MOTION_USAGE =
  'Usage: miter verify-motion <file> [--frames <n>] [--tolerance <n>] [--filmstrip-png <out.png>] [--json]';

function formatVerifyText(report: MotionVerifyReport, filmstripPath?: string): string {
  const lines = [
    `File: ${report.file}`,
    `Status: ${report.ok ? 'PASS' : 'FAIL'}`,
    `Animations: ${report.animationCount}`,
    `Duration: ${report.totalDurationMs}ms`,
    `Frames: ${report.frames.length}`,
    ...(filmstripPath ? [`Filmstrip PNG: ${filmstripPath}`] : []),
  ];
  for (const diag of report.diagnostics) {
    lines.push(`  [${diag.code}] ${diag.message}`);
  }
  return lines.join('\n');
}

export async function runVerifyMotion(
  argv: readonly string[],
  cwd = process.cwd(),
): Promise<number> {
  let args: VerifyMotionCommandArgs;
  try {
    args = parseVerifyMotionArgs(argv);
  } catch (error) {
    process.stderr.write(
      `${error instanceof Error ? error.message : String(error)}\n${VERIFY_MOTION_USAGE}\n`,
    );
    return 2;
  }

  if (args.help) {
    process.stdout.write(`${VERIFY_MOTION_USAGE}\n`);
    return 0;
  }

  if (!args.file) {
    process.stderr.write(`Missing required SVG file path.\n${VERIFY_MOTION_USAGE}\n`);
    return 2;
  }

  const absFile = path.resolve(cwd, args.file);
  const displayFile = resolveDisplayPath(absFile, cwd);
  let source: string;
  try {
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

  let report: MotionVerifyReport;
  try {
    report = await verifyMotionSvg(
      { file: displayFile, source },
      {
        frames: args.frames,
        tolerance: args.tolerance,
        renderFilmstrip: Boolean(args.filmstripPngPath),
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

  let savedFilmstripPath: string | undefined;
  if (args.filmstripPngPath && report.filmstripPng) {
    savedFilmstripPath = path.resolve(cwd, args.filmstripPngPath);
    try {
      await fs.mkdir(path.dirname(savedFilmstripPath), { recursive: true });
      await fs.writeFile(savedFilmstripPath, report.filmstripPng);
    } catch (error) {
      process.stderr.write(
        `Failed to write filmstrip PNG to ${savedFilmstripPath}: ${error instanceof Error ? error.message : String(error)}\n`,
      );
      return 2;
    }
  }

  if (args.json) {
    process.stdout.write(
      `${JSON.stringify(
        {
          schemaVersion: 1,
          ok: report.ok,
          file: report.file,
          viewBox: report.viewBox,
          animationCount: report.animationCount,
          totalDurationMs: report.totalDurationMs,
          frames: report.frames,
          diagnostics: report.diagnostics,
          ...(savedFilmstripPath ? { filmstripPath: savedFilmstripPath } : {}),
        },
        null,
        2,
      )}\n`,
    );
  } else {
    process.stdout.write(`${formatVerifyText(report, savedFilmstripPath)}\n`);
  }

  return report.ok ? 0 : 1;
}
