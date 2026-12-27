import fs from 'node:fs/promises';
import path from 'node:path';
import { parseSvg } from '@judexlabs/miter-core/parser';
import type { SvgInput } from '@judexlabs/miter-core/types';
import type { MotionRecipe, MotionTrigger, PresetName } from '@judexlabs/miter-motion';
import { verifyMotionSvg } from '@judexlabs/miter-renderer/motion-verify';
import { ChromeUnavailableError } from '@judexlabs/miter-renderer/session';
import { executeAnimate } from '../commands/animate.js';
import { writeFileAtomically } from '../targets.js';
import type { WarmSessionManager } from './session-manager.js';

function errorResult(message: string) {
  return {
    isError: true as const,
    content: [{ type: 'text' as const, text: message }],
  };
}

export async function handleMiterAnimate(
  input: {
    path?: string;
    svg?: string;
    preset?: PresetName;
    recipe?: unknown;
    pack?: string;
    icon?: string;
    trigger?: MotionTrigger;
    write?: boolean;
  },
  resolveSource: (src: {
    path?: string;
    svg?: string;
  }) => Promise<
    { ok: true; svgInput: SvgInput; absPath?: string } | { ok: false; message: string }
  >,
) {
  if (input.write && input.path === undefined) {
    return errorResult('Cannot set write: true without supplying a file "path".');
  }
  if (Boolean(input.pack) !== Boolean(input.icon)) {
    return errorResult('Provide both "pack" and "icon" together.');
  }
  if (input.preset !== undefined && input.recipe !== undefined) {
    return errorResult('Provide either "preset" or "recipe", not both.');
  }

  let absPath: string | undefined;
  let svg: string | undefined;
  let file: string | undefined;
  if (!input.pack) {
    const resolved = await resolveSource({ path: input.path, svg: input.svg });
    if (!resolved.ok) return errorResult(resolved.message);
    absPath = resolved.absPath;
    svg = resolved.svgInput.source;
    file = resolved.svgInput.file;
  }

  try {
    const exec = await executeAnimate({
      svg,
      file,
      preset: input.preset,
      recipe: input.recipe as MotionRecipe | undefined,
      pack: input.pack,
      icon: input.icon,
      trigger: input.trigger,
    });
    let wrote = false;
    if (input.write && absPath && !exec.hasErrors) {
      await writeFileAtomically(absPath, exec.result.svg);
      wrote = true;
    }
    const summary = `Animated ${exec.file} (scope: ${exec.result.scopeId}, fingerprint: ${exec.result.fingerprint}, diagnostics: ${exec.diagnostics.length}, wrote: ${wrote}).`;
    return {
      ...(exec.hasErrors ? { isError: true } : {}),
      content: [{ type: 'text' as const, text: summary }],
      structuredContent: {
        file: exec.file,
        wrote,
        scopeId: exec.result.scopeId,
        fingerprint: exec.result.fingerprint,
        recipe: exec.result.recipe,
        boundParts: exec.result.boundParts,
        diagnostics: exec.diagnostics,
        svg: exec.result.svg,
      },
    };
  } catch (error) {
    return errorResult(error instanceof Error ? error.message : String(error));
  }
}

export async function handleMiterVerifyMotion(
  input: {
    path?: string;
    svg?: string;
    frames?: number;
    tolerance?: number;
    renderFilmstrip?: boolean;
    filmstripOut?: string;
  },
  resolveSource: (src: {
    path?: string;
    svg?: string;
  }) => Promise<
    { ok: true; svgInput: SvgInput; absPath?: string } | { ok: false; message: string }
  >,
  sessionManager: WarmSessionManager,
) {
  const resolved = await resolveSource({ path: input.path, svg: input.svg });
  if (!resolved.ok) return errorResult(resolved.message);

  const parsed = parseSvg(resolved.svgInput.source, resolved.svgInput.file);
  if (!parsed.ok) {
    return errorResult(`[${parsed.fatal.code}] ${parsed.fatal.message}`);
  }

  try {
    const report = await sessionManager.run((session) =>
      verifyMotionSvg(resolved.svgInput, {
        frames: input.frames,
        tolerance: input.tolerance,
        renderFilmstrip: Boolean(input.renderFilmstrip || input.filmstripOut),
        session,
      }),
    );

    let savedFilmstripPath: string | undefined;
    if (input.filmstripOut && report.filmstripPng) {
      savedFilmstripPath = path.resolve(process.cwd(), input.filmstripOut);
      await fs.mkdir(path.dirname(savedFilmstripPath), { recursive: true });
      await fs.writeFile(savedFilmstripPath, report.filmstripPng);
    }

    const structuredContent = {
      schemaVersion: 1,
      ok: report.ok,
      file: report.file,
      viewBox: report.viewBox,
      animationCount: report.animationCount,
      totalDurationMs: report.totalDurationMs,
      frames: report.frames,
      diagnostics: report.diagnostics,
      ...(savedFilmstripPath ? { filmstripPath: savedFilmstripPath } : {}),
    };

    const content: Array<
      { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }
    > = [{ type: 'text', text: JSON.stringify(structuredContent, null, 2) }];

    if (input.renderFilmstrip && report.filmstripPng) {
      content.push({
        type: 'image',
        data: report.filmstripPng.toString('base64'),
        mimeType: 'image/png',
      });
    }

    return {
      ...(!report.ok ? { isError: true } : {}),
      content,
      structuredContent,
    };
  } catch (error) {
    if (error instanceof ChromeUnavailableError) {
      return errorResult(`[MTR-ENV-001] ${error.message}`);
    }
    return errorResult(error instanceof Error ? error.message : String(error));
  }
}
