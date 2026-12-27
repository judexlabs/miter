import { PRESET_NAMES } from '@judexlabs/miter-motion';
import type { MotionTrigger, PresetName } from '@judexlabs/miter-motion';

export interface AnimateCommandArgs {
  file?: string;
  preset?: PresetName;
  recipePath?: string;
  pack?: string;
  icon?: string;
  trigger?: MotionTrigger;
  outPath?: string;
  json: boolean;
  help: boolean;
}

export interface VerifyMotionCommandArgs {
  file?: string;
  frames?: number;
  tolerance?: number;
  filmstripPngPath?: string;
  json: boolean;
  help: boolean;
}

const VALID_TRIGGERS = new Set<MotionTrigger>(['hover', 'active', 'mount', 'ambient']);
const VALID_PRESETS = new Set<string>(PRESET_NAMES);

function matchesFlag(token: string, flag: string): boolean {
  return token === flag || token.startsWith(`${flag}=`);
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

export function parseAnimateArgs(argv: readonly string[]): AnimateCommandArgs {
  const parsed: AnimateCommandArgs = { json: false, help: false };
  const assignFile = (value: string): void => {
    if (parsed.file !== undefined) {
      throw new Error(`Unexpected extra argument: ${value}`);
    }
    parsed.file = value;
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i] ?? '';
    if (token === '--') {
      for (const positional of argv.slice(i + 1)) assignFile(positional);
      break;
    }
    if (token === '-h' || token === '--help') {
      parsed.help = true;
      continue;
    }
    if (token === '--json') {
      parsed.json = true;
      continue;
    }
    if (matchesFlag(token, '--preset')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--preset');
      i = nextIndex;
      if (!VALID_PRESETS.has(value)) {
        throw new Error(
          `Invalid --preset value "${value}". Expected one of: ${PRESET_NAMES.join(', ')}.`,
        );
      }
      parsed.preset = value as PresetName;
      continue;
    }
    if (matchesFlag(token, '--recipe')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--recipe');
      i = nextIndex;
      if (value.trim().length === 0) {
        throw new Error('Invalid --recipe value. Expected a file path.');
      }
      parsed.recipePath = value;
      continue;
    }
    if (matchesFlag(token, '--pack')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--pack');
      i = nextIndex;
      if (value.trim().length === 0) {
        throw new Error('Invalid --pack value. Expected a pack name.');
      }
      parsed.pack = value.trim();
      continue;
    }
    if (matchesFlag(token, '--icon')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--icon');
      i = nextIndex;
      if (value.trim().length === 0) {
        throw new Error('Invalid --icon value. Expected an icon name.');
      }
      parsed.icon = value.trim();
      continue;
    }
    if (matchesFlag(token, '--trigger')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--trigger');
      i = nextIndex;
      if (!VALID_TRIGGERS.has(value as MotionTrigger)) {
        throw new Error(
          `Invalid --trigger value "${value}". Expected hover, active, mount, or ambient.`,
        );
      }
      parsed.trigger = value as MotionTrigger;
      continue;
    }
    if (matchesFlag(token, '--out')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--out');
      i = nextIndex;
      if (value.trim().length === 0) {
        throw new Error('Invalid --out value. Expected a file path.');
      }
      parsed.outPath = value;
      continue;
    }
    if (token.startsWith('-')) {
      throw new Error(`Unknown option: ${token}`);
    }
    assignFile(token);
  }

  return parsed;
}

export function parseVerifyMotionArgs(argv: readonly string[]): VerifyMotionCommandArgs {
  const parsed: VerifyMotionCommandArgs = { json: false, help: false };
  const assignFile = (value: string): void => {
    if (parsed.file !== undefined) {
      throw new Error(`Unexpected extra argument: ${value}`);
    }
    parsed.file = value;
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i] ?? '';
    if (token === '--') {
      for (const positional of argv.slice(i + 1)) assignFile(positional);
      break;
    }
    if (token === '-h' || token === '--help') {
      parsed.help = true;
      continue;
    }
    if (token === '--json') {
      parsed.json = true;
      continue;
    }
    if (matchesFlag(token, '--frames')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--frames');
      i = nextIndex;
      if (!/^\d+$/.test(value) || Number.parseInt(value, 10) < 2) {
        throw new Error(`Invalid --frames value "${value}". Expected integer >= 2.`);
      }
      parsed.frames = Number.parseInt(value, 10);
      continue;
    }
    if (matchesFlag(token, '--tolerance')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--tolerance');
      i = nextIndex;
      const num = Number(value);
      if (!Number.isFinite(num) || num < 0) {
        throw new Error(`Invalid --tolerance value "${value}". Expected non-negative number.`);
      }
      parsed.tolerance = num;
      continue;
    }
    if (matchesFlag(token, '--filmstrip-png')) {
      const { value, nextIndex } = readFlagValue(argv, i, '--filmstrip-png');
      i = nextIndex;
      if (value.trim().length === 0) {
        throw new Error('Invalid --filmstrip-png value. Expected a non-empty file path.');
      }
      parsed.filmstripPngPath = value;
      continue;
    }
    if (token.startsWith('-')) {
      throw new Error(`Unknown option: ${token}`);
    }
    assignFile(token);
  }

  return parsed;
}
