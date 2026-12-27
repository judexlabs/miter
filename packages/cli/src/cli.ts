#!/usr/bin/env node
import packageJson from '../package.json' with { type: 'json' };
import { runAnimate } from './commands/animate.js';
import { runCheck } from './commands/check.js';
import { runExplain } from './commands/explain.js';
import { runFix } from './commands/fix.js';
import { runInspect } from './commands/inspect.js';
import { runVerifyMotion } from './commands/verify-motion.js';
import { runMcpServer } from './mcp/server.js';

const USAGE = [
  `miter ${packageJson.version}`,
  '',
  'Usage:',
  '  miter check <paths...> [options]',
  '  miter fix <paths...> [options]',
  '  miter inspect <file> [options]',
  '  miter animate [file] [options]',
  '  miter verify-motion <file> [options]',
  '  miter explain <rule-id>',
  '  miter mcp',
].join('\n');

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);

  if (!command || command === '-h' || command === '--help') {
    process.stdout.write(`${USAGE}\n`);
    process.exitCode = 0;
    return;
  }

  if (command === '-v' || command === '--version') {
    process.stdout.write(`${packageJson.version}\n`);
    process.exitCode = 0;
    return;
  }

  switch (command) {
    case 'check':
      process.exitCode = await runCheck(rest);
      return;
    case 'fix':
      process.exitCode = await runFix(rest);
      return;
    case 'inspect':
      process.exitCode = await runInspect(rest);
      return;
    case 'animate':
      process.exitCode = await runAnimate(rest);
      return;
    case 'verify-motion':
      process.exitCode = await runVerifyMotion(rest);
      return;
    case 'explain':
      process.exitCode = runExplain(rest);
      return;
    case 'mcp':
      process.exitCode = await runMcpServer();
      return;
    default:
      process.stderr.write(`Unknown command: ${command}\n${USAGE}\n`);
      process.exitCode = 2;
  }
}

main().catch((error: unknown) => {
  process.stderr.write(
    `[miter] Fatal error: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exitCode = 2;
});
