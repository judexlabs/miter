import { MITER_SITE_DATA, type MiterRule } from './site-data.ts';

export interface MiterInstallTab {
  readonly id: 'antigravity' | 'claude-code' | 'codex' | 'npx' | 'local';
  readonly label: string;
  readonly commandLabel: string;
  readonly command: string;
  readonly secondaryLabel?: string;
  readonly secondaryCommand?: string;
  readonly note: string;
}

export const MITER_INSTALL_TABS: readonly MiterInstallTab[] = [
  {
    id: 'antigravity',
    label: 'Antigravity',
    commandLabel: 'Install plugin',
    command: 'agy plugin install https://github.com/judexlabs/miter/tree/release/plugins/miter',
    note: 'Requires Node.js >=24.0.0. Local Chrome/Chromium is optional for static checks and required for miter_inspect and rendered geometry audits.',
  },
  {
    id: 'claude-code',
    label: 'Claude Code',
    commandLabel: 'Run in Claude Code',
    command: `/plugin marketplace add judexlabs/miter
/plugin install miter@miter`,
    note: 'Installs both the svg-craft authoring skill and the miter verification skill with the stdio MCP server configuration.',
  },
  {
    id: 'codex',
    label: 'Codex',
    commandLabel: 'Install plugin',
    command: `codex plugin marketplace add judexlabs/miter
codex plugin add miter@miter`,
    note: 'Adds the Miter marketplace and enables both skills and the 5-tool stdio MCP server.',
  },
  {
    id: 'npx',
    label: 'npx / Other',
    commandLabel: 'Register MCP server (mcpServers)',
    command: `{
  "mcpServers": {
    "miter": {
      "command": "npx",
      "args": ["-y", "@judexlabs/miter", "mcp"]
    }
  }
}`,
    secondaryLabel: 'Install skills (Cursor, Windsurf, OpenCode, Gemini CLI)',
    secondaryCommand:
      'npx -y skills add https://github.com/judexlabs/miter/tree/release/plugins/miter --skill svg-craft --skill miter',
    note: 'If your skills CLI does not support tree/ subpaths, run: npx -y skills add judexlabs/miter --full-depth --skill svg-craft --skill miter. Pre-npm release? Use the Local tab.',
  },
  {
    id: 'local',
    label: 'Local',
    commandLabel: 'Build workspace clone',
    command: `pnpm install
pnpm build`,
    secondaryLabel: 'Point mcpServers to built CLI entrypoint',
    secondaryCommand: `{
  "mcpServers": {
    "miter": {
      "command": "node",
      "args": ["<repo-root>/packages/cli/dist/cli.js", "mcp"]
    }
  }
}`,
    note: 'Use this pre-release or contributor fallback whenever @judexlabs/miter is not yet published on npm or when testing local edits.',
  },
] as const;

export const MITER_PROFILES_TABLE = [
  {
    profile: 'icon',
    useCase: 'Inline UI icons',
    colorPolicy: 'currentColor / var(--*); #hex is error',
    nodeBudget: '<= 16',
    renderedChecks: 'viewbox-clipping',
  },
  {
    profile: 'illustration',
    useCase: 'Inline layered scenes',
    colorPolicy: 'var(--*); #hex is error',
    nodeBudget: '<= 300',
    renderedChecks: 'viewbox-clipping, text-bbox-overflow',
  },
  {
    profile: 'diagram',
    useCase: 'Architecture & flow charts',
    colorPolicy: 'CSS variables preferred; #hex is warn',
    nodeBudget: '<= 500',
    renderedChecks:
      'All 4 (viewbox-clipping, text-bbox-overflow, element-collision, edge-crosses-text)',
  },
  {
    profile: 'standalone',
    useCase: 'GitHub README / Camo / <img> SVGs',
    colorPolicy: 'Explicit #hex allowed; var(--*) & <foreignObject> forbidden',
    nodeBudget: '<= 500',
    renderedChecks: 'viewbox-clipping, text-bbox-overflow',
  },
] as const;

export const MITER_PILLARS = [
  {
    id: 'dual-layer',
    badge: '16 static · 4 rendered',
    title: 'Dual-Layer Verification',
    body: 'Combines millisecond static AST, CSS, and path checks with real local Chrome/Chromium getBBox(), getScreenCTM(), and getPointAtLength() probes over Node 24+ built-in WebSocket CDP.',
  },
  {
    id: 'profiles',
    badge: '4 scenario profiles',
    title: 'Context-Aware Profiles',
    body: 'Separates icon, illustration, diagram, and GitHub Camo-safe standalone rules so inline web rules never false-positive on static README SVGs.',
  },
  {
    id: 'safe-fix',
    badge: '6 deterministic fixes',
    title: 'Safe Deterministic --fix',
    body: 'Repairs missing viewBox, coordinate precision, <defs> ID collisions, transform-box: fill-box, scoped CSS prefers-reduced-motion, and non-scaling-stroke without inventing semantic copy.',
  },
  {
    id: 'spec-mcp',
    badge: '5 MCP tools · 2 skills',
    title: 'Spec-Compiled Craft & MCP Loop',
    body: 'Compiles rule specs deterministically into specs/dist/catalog.json and the svg-craft skill, paired with the miter verification skill and 5 stdio MCP tools.',
  },
] as const;

function formatExplainSample(rule: MiterRule): string {
  const standards =
    rule.standards.length > 0 ? rule.standards.map((s) => `- ${s}`).join('\n') : '- None';

  return [
    `# ${rule.id}`,
    '',
    `- Category: ${rule.category}`,
    `- Layer: ${rule.layer}`,
    `- Default severity: ${rule.severity}`,
    `- Active profiles: ${rule.profiles.join(', ')}`,
    `- Autofixable: ${rule.autofixable ? 'yes' : 'no'}`,
    `- Status: ${rule.status}`,
    '',
    '## Summary',
    rule.summary,
    '',
    '## Why',
    rule.why,
    '',
    '## Implement & Fix',
    rule.implementAndFix,
    '',
    '## Do NOT',
    rule.doNot,
    '',
    '## Standards',
    standards,
  ].join('\n');
}

const textOverflowRule = MITER_SITE_DATA.rules.find(
  (entry) => entry.id === 'miter/diagram/text-bbox-overflow',
);

if (!textOverflowRule) {
  throw new Error('Missing miter/diagram/text-bbox-overflow in specs/dist/catalog.json.');
}

export const MITER_VERDICT_SAMPLE = [
  'assets/diagrams/pipeline.svg:14:5 error miter/motion/require-transform-box (path.spinner) Missing transform-box declaration on animated SVG element.',
  'assets/diagrams/pipeline.svg:28:3 error miter/diagram/text-bbox-overflow (text#worker-label) Rendered <text> overflows host container <rect#worker-box> by 6.4 user units.',
  '1 file(s), 2 error(s), 0 warning(s), 0 info(s)',
  '',
  '---',
  '$ miter explain miter/diagram/text-bbox-overflow',
  '',
  formatExplainSample(textOverflowRule),
].join('\n');

export const MITER_EXIT_CODES = [
  { code: '0', label: 'PASS', tone: 'pass', meaning: 'No blocking errors found.' },
  {
    code: '1',
    label: 'FAIL',
    tone: 'warn',
    meaning: 'Rule errors reported or --max-warnings threshold exceeded.',
  },
  {
    code: '2',
    label: 'FATAL',
    tone: 'accent',
    meaning:
      'Parse failure (MTR-PARSE-001), invalid arguments, or fail-closed Chrome error (MTR-ENV-001).',
  },
] as const;
