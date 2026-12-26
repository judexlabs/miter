import { formatRuleExplanation } from '../audit.js';

const EXPLAIN_USAGE = 'Usage: miter explain <rule-id>';

export function runExplain(argv: readonly string[]): number {
  const first = argv[0];
  if (first === '-h' || first === '--help') {
    process.stdout.write(`${EXPLAIN_USAGE}\n`);
    return 0;
  }
  if (!first || argv.length !== 1) {
    process.stderr.write(`${EXPLAIN_USAGE}\n`);
    return 2;
  }

  const output = formatRuleExplanation(first);
  if (!output) {
    process.stderr.write(`Unknown rule ID: ${first}\n`);
    return 2;
  }

  process.stdout.write(`${output}\n`);
  return 0;
}
