import { loadMiterConfig } from '@judexlabs/miter-core/config';
import type { MiterProfile } from '@judexlabs/miter-core/types';
import {
  type AuditMode,
  computeExitCode,
  formatReport,
  type OutputFormat,
  runAudit,
} from '../audit.js';
import { expandSvgTargets, parseProfileFlag } from '../targets.js';

const CHECK_USAGE =
  'Usage: miter check <paths...> [--profile icon|illustration|diagram|standalone] [--static-only|--rendered] [--strict-env] [--format compact|json|sarif] [--config miter.json] [--max-warnings <n>]';

interface ParsedCheckArgs {
  targets: string[];
  flagProfile?: MiterProfile;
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

function parseCheckArgs(argv: readonly string[]): ParsedCheckArgs {
  const parsed: ParsedCheckArgs = {
    targets: [],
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

export async function runCheck(argv: readonly string[], cwd = process.cwd()): Promise<number> {
  let args: ParsedCheckArgs;
  try {
    args = parseCheckArgs(argv);
  } catch (error) {
    process.stderr.write(
      `${error instanceof Error ? error.message : String(error)}\n${CHECK_USAGE}\n`,
    );
    return 2;
  }

  if (args.help) {
    process.stdout.write(`${CHECK_USAGE}\n`);
    return 0;
  }

  if (args.targets.length === 0) {
    process.stderr.write(`Missing required SVG path(s).\n${CHECK_USAGE}\n`);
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

  const mode: AuditMode = args.staticOnly ? 'static' : args.rendered ? 'rendered' : 'auto';
  const report = await runAudit(inputs, {
    flagProfile: args.flagProfile,
    config,
    mode,
    strictEnv: args.strictEnv,
  });

  process.stdout.write(`${formatReport(report, args.format)}\n`);
  return computeExitCode(report, args.maxWarnings);
}
