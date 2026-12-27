import fs from 'node:fs/promises';
import path from 'node:path';
import { checkStatic } from '@judexlabs/miter-core/engine';
import type { Diagnostic } from '@judexlabs/miter-core/diagnostics';
import {
  animateSvg,
  type AnimateSvgResult,
  type MotionRecipe,
  type MotionTrigger,
  type PresetName,
  validateRecipe,
} from '@judexlabs/miter-motion';
import { resolveDisplayPath, writeFileAtomically } from '../targets.js';
import { type AnimateCommandArgs, parseAnimateArgs } from './motion-args.js';
import { loadPackIcon } from './pack-loader.js';

const ANIMATE_USAGE =
  'Usage: miter animate [file] [--preset <name>] [--recipe <path>] [--pack <pkg> --icon <name>] [--trigger hover|active|mount|ambient] [--out <path>] [--json]';

export interface AnimateExecutionResult {
  readonly file: string;
  readonly result: AnimateSvgResult;
  readonly diagnostics: readonly Diagnostic[];
  readonly hasErrors: boolean;
}

export async function executeAnimate(options: {
  svg?: string;
  file?: string;
  preset?: PresetName;
  recipe?: MotionRecipe;
  recipePath?: string;
  pack?: string;
  icon?: string;
  trigger?: MotionTrigger;
  cwd?: string;
}): Promise<AnimateExecutionResult> {
  const cwd = options.cwd ?? process.cwd();

  if (options.pack && options.icon) {
    const entry = await loadPackIcon(options.pack, options.icon, cwd);
    const result = entry.animate(options.trigger ? { trigger: options.trigger } : undefined);
    const report = checkStatic([{ file: `${entry.name}.svg`, source: result.svg }], {
      flagProfile: 'icon',
    });
    const diagnostics = report.verdicts.flatMap((verdict) => verdict.diagnostics);
    return {
      file: `${options.pack}/${entry.name}.svg`,
      result,
      diagnostics,
      hasErrors: report.fatal.length > 0 || report.summary.errors > 0,
    };
  }

  let source: string;
  let displayFile = 'inline.svg';
  if (options.svg !== undefined) {
    source = options.svg;
  } else if (options.file !== undefined) {
    const absFile = path.resolve(cwd, options.file);
    displayFile = resolveDisplayPath(absFile, cwd);
    source = await fs.readFile(absFile, 'utf8');
  } else {
    throw new Error('Provide an input SVG file, inline SVG, or --pack with --icon.');
  }

  let recipeOrPreset: PresetName | MotionRecipe | undefined = options.preset;
  if (options.recipe !== undefined) {
    const validated = validateRecipe(options.recipe);
    if (!validated.ok) {
      throw new Error(`Invalid MotionRecipe: ${validated.errors.join(' ')}`);
    }
    recipeOrPreset = validated.recipe;
  } else if (options.recipePath !== undefined) {
    const rawRecipe = await fs.readFile(path.resolve(cwd, options.recipePath), 'utf8');
    const parsedJson = JSON.parse(rawRecipe) as unknown;
    const candidate =
      typeof parsedJson === 'object' && parsedJson !== null && 'recipe' in parsedJson
        ? (parsedJson as { recipe: unknown }).recipe
        : parsedJson;
    const validated = validateRecipe(candidate);
    if (!validated.ok) {
      throw new Error(
        `Invalid MotionRecipe in "${options.recipePath}": ${validated.errors.join(' ')}`,
      );
    }
    recipeOrPreset = validated.recipe;
  }

  const result = animateSvg(
    source,
    recipeOrPreset,
    options.trigger ? { trigger: options.trigger } : undefined,
  );
  const report = checkStatic([{ file: displayFile, source: result.svg }], {
    flagProfile: 'icon',
  });
  const diagnostics = report.verdicts.flatMap((verdict) => verdict.diagnostics);

  return {
    file: displayFile,
    result,
    diagnostics,
    hasErrors: report.fatal.length > 0 || report.summary.errors > 0,
  };
}

export async function runAnimate(argv: readonly string[], cwd = process.cwd()): Promise<number> {
  let args: AnimateCommandArgs;
  try {
    args = parseAnimateArgs(argv);
  } catch (error) {
    process.stderr.write(
      `${error instanceof Error ? error.message : String(error)}\n${ANIMATE_USAGE}\n`,
    );
    return 2;
  }

  if (args.help) {
    process.stdout.write(`${ANIMATE_USAGE}\n`);
    return 0;
  }

  if (Boolean(args.pack) !== Boolean(args.icon)) {
    process.stderr.write(`--pack and --icon must be supplied together.\n${ANIMATE_USAGE}\n`);
    return 2;
  }

  if (!args.file && !args.pack) {
    process.stderr.write(`Missing required SVG file path or --pack/--icon.\n${ANIMATE_USAGE}\n`);
    return 2;
  }

  if (args.preset && args.recipePath) {
    process.stderr.write(`Provide either --preset or --recipe, not both.\n${ANIMATE_USAGE}\n`);
    return 2;
  }

  let execResult: AnimateExecutionResult;
  try {
    execResult = await executeAnimate({
      file: args.file,
      preset: args.preset,
      recipePath: args.recipePath,
      pack: args.pack,
      icon: args.icon,
      trigger: args.trigger,
      cwd,
    });
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }

  let outPath: string | undefined;
  if (args.outPath) {
    outPath = path.resolve(cwd, args.outPath);
    try {
      await writeFileAtomically(outPath, execResult.result.svg);
    } catch (error) {
      process.stderr.write(
        `Failed to write "${outPath}": ${error instanceof Error ? error.message : String(error)}\n`,
      );
      return 2;
    }
  }

  if (args.json) {
    process.stdout.write(
      `${JSON.stringify(
        {
          schemaVersion: 1,
          file: execResult.file,
          scopeId: execResult.result.scopeId,
          fingerprint: execResult.result.fingerprint,
          recipe: execResult.result.recipe,
          boundParts: execResult.result.boundParts,
          diagnostics: execResult.diagnostics,
          svg: execResult.result.svg,
          ...(outPath ? { outPath } : {}),
        },
        null,
        2,
      )}\n`,
    );
  } else if (outPath) {
    process.stdout.write(
      `Animated ${execResult.file} -> ${outPath} (scope: ${execResult.result.scopeId}, diagnostics: ${execResult.diagnostics.length})\n`,
    );
  } else {
    process.stdout.write(`${execResult.result.svg}\n`);
  }

  return execResult.hasErrors ? 1 : 0;
}
