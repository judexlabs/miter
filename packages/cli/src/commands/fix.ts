import { loadMiterConfig } from '@judexlabs/miter-core/config';
import { fixSvg } from '@judexlabs/miter-core/fixer';
import type { SvgInput } from '@judexlabs/miter-core/types';
import { type AuditMode, computeExitCode, formatReport, runAudit } from '../audit.js';
import { expandSvgTargets, writeFileAtomically } from '../targets.js';
import { type AuditCommandArgs, parseAuditCommandArgs } from './args.js';

const FIX_USAGE =
  'Usage: miter fix <paths...> [--profile icon|illustration|diagram|standalone] [--dry-run] [--static-only|--rendered] [--strict-env] [--format compact|json|sarif] [--config miter.json] [--max-warnings <n>]';

export async function runFix(argv: readonly string[], cwd = process.cwd()): Promise<number> {
  let args: AuditCommandArgs;
  try {
    args = parseAuditCommandArgs(argv, { allowDryRun: true });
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
  const fixedEntries: Array<{
    input: (typeof inputs)[number];
    fixed: ReturnType<typeof fixSvg>;
  }> = [];

  for (const input of inputs) {
    const fixed = fixSvg(
      { file: input.file, source: input.source },
      { flagProfile: args.flagProfile, config },
    );
    fixedEntries.push({ input, fixed });
    nextInputs.push({ file: input.file, source: fixed.source });
  }

  const mode: AuditMode = args.staticOnly ? 'static' : args.rendered ? 'rendered' : 'auto';
  const report = await runAudit(nextInputs, {
    flagProfile: args.flagProfile,
    config,
    mode,
    strictEnv: args.strictEnv,
  });

  const envBlocked = report.fatal.some((item) => item.code === 'MTR-ENV-001');
  const summaryLines: string[] = [];

  if (!envBlocked) {
    for (const { input, fixed } of fixedEntries) {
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
    }
  }

  if (args.format === 'compact' && summaryLines.length > 0) {
    process.stdout.write(`${summaryLines.join('\n')}\n`);
  }
  process.stdout.write(`${formatReport(report, args.format)}\n`);
  return computeExitCode(report, args.maxWarnings);
}
