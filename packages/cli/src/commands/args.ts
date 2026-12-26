import type { MiterProfile } from '@judexlabs/miter-core/types';
import type { OutputFormat } from '../audit.js';
import { parseProfileFlag } from '../targets.js';

export interface AuditCommandArgs {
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

export interface InspectCommandArgs {
  file?: string;
  flagProfile?: MiterProfile;
  json: boolean;
  renderPngPath?: string;
  configPath?: string;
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

function matchesFlag(token: string, flag: string): boolean {
  return token === flag || token.startsWith(`${flag}=`);
}

function parseCommonFlag(
  argv: readonly string[],
  index: number,
  state: { flagProfile?: MiterProfile; configPath?: string; help: boolean },
): { handled: boolean; nextIndex: number } {
  const token = argv[index] ?? '';
  if (token === '-h' || token === '--help') {
    state.help = true;
    return { handled: true, nextIndex: index };
  }
  if (matchesFlag(token, '--profile')) {
    const { value, nextIndex } = readFlagValue(argv, index, '--profile');
    const profile = parseProfileFlag(value);
    if (!profile) {
      throw new Error(
        `Invalid --profile value "${value}". Expected icon, illustration, diagram, or standalone.`,
      );
    }
    state.flagProfile = profile;
    return { handled: true, nextIndex };
  }
  if (matchesFlag(token, '--config')) {
    const { value, nextIndex } = readFlagValue(argv, index, '--config');
    if (value.trim().length === 0) {
      throw new Error('Invalid --config value. Expected a non-empty file path.');
    }
    state.configPath = value;
    return { handled: true, nextIndex };
  }
  return { handled: false, nextIndex: index };
}

export function parseAuditCommandArgs(
  argv: readonly string[],
  options: { allowDryRun?: boolean } = {},
): AuditCommandArgs {
  const parsed: AuditCommandArgs = {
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
    if (token === '--') {
      parsed.targets.push(...argv.slice(i + 1));
      break;
    }
    const common = parseCommonFlag(argv, i, parsed);
    if (common.handled) {
      i = common.nextIndex;
      continue;
    }
    if (options.allowDryRun && token === '--dry-run') {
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
    if (matchesFlag(token, '--format')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--format');
      i = nextIndex;
      const format = parseOutputFormat(value);
      if (!format) {
        throw new Error(`Invalid --format value "${value}". Expected compact, json, or sarif.`);
      }
      parsed.format = format;
      continue;
    }
    if (matchesFlag(token, '--max-warnings')) {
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
    if (token.startsWith('-')) {
      throw new Error(`Unknown option: ${token}`);
    }
    parsed.targets.push(token);
  }

  return parsed;
}

export function parseInspectArgs(argv: readonly string[]): InspectCommandArgs {
  const parsed: InspectCommandArgs = { json: false, help: false };
  const assignFile = (value: string): void => {
    if (parsed.file !== undefined) {
      throw new Error(`Unexpected extra argument: ${value}`);
    }
    parsed.file = value;
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i] ?? '';
    if (token === '--') {
      for (const positional of argv.slice(i + 1)) {
        assignFile(positional);
      }
      break;
    }
    const common = parseCommonFlag(argv, i, parsed);
    if (common.handled) {
      i = common.nextIndex;
      continue;
    }
    if (token === '--json') {
      parsed.json = true;
      continue;
    }
    if (matchesFlag(token, '--render-png')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--render-png');
      i = nextIndex;
      if (value.trim().length === 0) {
        throw new Error('Invalid --render-png value. Expected a non-empty file path.');
      }
      parsed.renderPngPath = value;
      continue;
    }
    if (token.startsWith('-')) {
      throw new Error(`Unknown option: ${token}`);
    }
    assignFile(token);
  }

  return parsed;
}
