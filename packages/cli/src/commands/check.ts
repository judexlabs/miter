import { loadMiterConfig } from '@judexlabs/miter-core/config';
import { type AuditMode, computeExitCode, formatReport, runAudit } from '../audit.js';
import { expandSvgTargets } from '../targets.js';
import { type AuditCommandArgs, parseAuditCommandArgs } from './args.js';

const CHECK_USAGE =
  'Usage: miter check <paths...> [--profile icon|illustration|diagram|standalone] [--static-only|--rendered] [--strict-env] [--format compact|json|sarif] [--config miter.json] [--max-warnings <n>]';

export async function runCheck(argv: readonly string[], cwd = process.cwd()): Promise<number> {
  let args: AuditCommandArgs;
  try {
    args = parseAuditCommandArgs(argv);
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
