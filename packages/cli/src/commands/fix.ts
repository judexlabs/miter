import { loadMiterConfig } from '@judexlabs/miter-core/config';
import { fixSvg } from '@judexlabs/miter-core/fixer';
import type { MiterProfile, SvgInput } from '@judexlabs/miter-core/types';
import {
  type AuditMode,
  computeExitCode,
  formatReport,
  type OutputFormat,
  runAudit,
} from '../audit.js';
import { expandSvgTargets, parseProfileFlag, writeFileAtomically } from '../targets.js';

const FIX_USAGE =
  'Usage: miter fix <paths...> [--profile icon|illustration|diagram|standalone] [--dry-run] [--static-only|--rendered] [--strict-env] [--format compact|json|sarif] [--config miter.json] [--max-warnings <n>]';

interface ParsedFixArgs {
  targets: string[];
  flagProfile?: MiterProfile;
  dryRun: boolean;
  staticOnly: boolean;
  rendered: boolean;
  strictEnv: boolean;
  format: OutputFormat;
  configPath?: string;
  maxWarnings?: number;
  help: boolean;
}

function parseOutputFormat(value: string): OutputFormat | undefined {
  return value === 'compact' || value === 'json' || value === 'sarif' ? value : undefined;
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

function parseFixArgs(argv: readonly string[]): ParsedFixArgs {
  const parsed: ParsedFixArgs = {
    targets: [],
    dryRun: false,
    staticOnly: false,
    rendered: false,
    strictEnv: false,
    format: 'compact',
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i] ?? '';
    if (token === '-h' || token === '--help') {
      parsed.help = true;
      continue;
    }
    if (token === '--dry-run') {
      parsed.dryRun = true;
      continue;
    }
    if (token === '--static-only') {
      parsed.staticOnly = true;
      continue;
    }
    if (token === '--rendered') {
      parsed.rendered = true;
      continue;
    }
    if (token === '--strict-env') {
      parsed.strictEnv = true;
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
    if (token === '--format' || token.startsWith('--format=')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--format');
      i = nextIndex;
      const format = parseOutputFormat(value);
      if (!format) {
        throw new Error(`Invalid --format value "${value}". Expected compact, json, or sarif.`);
      }
      parsed.format = format;
      continue;
    }
    if (token === '--config' || token.startsWith('--config=')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--config');
      i = nextIndex;
      parsed.configPath = value;
      continue;
    }
    if (token === '--max-warnings' || token.startsWith('--max-warnings=')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--max-warnings');
      i = nextIndex;
      if (!/^\d+$/.test(value)) {
        throw new Error(
          `Invalid --max-warnings value "${value}". Expected a non-negative integer.`,
        );
      }
      parsed.maxWarnings = Number.parseInt(value, 10);
      continue;
    }
    if (token === '--') {
      parsed.targets.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith('-')) {
      throw new Error(`Unknown option: ${token}`);
    }
    parsed.targets.push(token);
  }

  return parsed;
}

export async function runFix(argv: readonly string[], cwd = process.cwd()): Promise<number> {
  let args: ParsedFixArgs;
  try {
    args = parseFixArgs(argv);
  } catch (error) {
    process.stderr.write(
      `${error instanceof Error ? error.message : String(error)}\n${FIX_USAGE}\n`,
    );
    return 2;
  }

  if (args.help) {
    process.stdout.write(`${FIX_USAGE}\n`);
    return 0;
  }

  if (args.targets.length === 0) {
    process.stderr.write(`Missing required SVG path(s).\n${FIX_USAGE}\n`);
    return 2;
  }

  if (args.staticOnly && args.rendered) {
    process.stderr.write('Cannot combine --static-only and --rendered.\n');
    return 2;
  }

  let config;
  let inputs;
  try {
    config = await loadMiterConfig(args.configPath, cwd);
    inputs = await expandSvgTargets(args.targets, config, cwd);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }

  const nextInputs: SvgInput[] = [];
  const summaryLines: string[] = [];

  for (const input of inputs) {
    const fixed = fixSvg(
      { file: input.file, source: input.source },
      { flagProfile: args.flagProfile, config },
    );

    if (!fixed.fatal && fixed.changed) {
      if (!args.dryRun) {
        try {
          await writeFileAtomically(input.absPath, fixed.source);
        } catch (error) {
          process.stderr.write(
            `Failed to write ${input.file}: ${error instanceof Error ? error.message : String(error)}\n`,
          );
          return 2;
        }
      }
      const verb = args.dryRun ? 'Would fix' : 'Fixed';
      summaryLines.push(`${verb} ${input.file} (applied: ${fixed.appliedRules.join(', ')})`);
    }
    nextInputs.push({ file: input.file, source: fixed.source });
  }

  const mode: AuditMode = args.staticOnly ? 'static' : args.rendered ? 'rendered' : 'auto';
  const report = await runAudit(nextInputs, {
    flagProfile: args.flagProfile,
    config,
    mode,
    strictEnv: args.strictEnv,
  });

  if (args.format === 'compact' && summaryLines.length > 0) {
    process.stdout.write(`${summaryLines.join('\n')}\n`);
  }
  process.stdout.write(`${formatReport(report, args.format)}\n`);
  return computeExitCode(report, args.maxWarnings);
}
