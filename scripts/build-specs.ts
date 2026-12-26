import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type RuleCategory = 'core' | 'motion' | 'diagram';
type RuleLayer = 'static' | 'rendered';
type AssetProfile = 'icon' | 'illustration' | 'diagram' | 'standalone';
type RuleSeverity = 'error' | 'warn';
type RuleStatus = 'active' | 'draft' | 'deprecated';

interface CompiledRule {
  id: string;
  slug: string;
  category: RuleCategory;
  layer: RuleLayer;
  profiles: AssetProfile[];
  severity: RuleSeverity;
  profileSeverities?: Partial<Record<AssetProfile, RuleSeverity>>;
  autofixable: boolean;
  status: RuleStatus;
  standards: string[];
  summary: string;
  why: string;
  implementAndFix: string;
  doNot: string;
  examples?: string;
  fixtures: {
    pass: string[];
    fail: string[];
  };
}

export interface CompileSpecsOptions {
  check?: boolean;
}

export interface CompileSpecsResult {
  ruleCount: number;
  driftFiles: string[];
}

const VALID_CATEGORIES = new Set<RuleCategory>(['core', 'motion', 'diagram']);
const VALID_LAYERS = new Set<RuleLayer>(['static', 'rendered']);
const VALID_PROFILES = new Set<AssetProfile>(['icon', 'illustration', 'diagram', 'standalone']);
const VALID_SEVERITIES = new Set<RuleSeverity>(['error', 'warn']);
const VALID_STATUSES = new Set<RuleStatus>(['active', 'draft', 'deprecated']);
const REQUIRED_HEADINGS = ['Summary', 'Why', 'Implement & Fix', 'Do NOT'] as const;

function toLf(input: string): string {
  return input.replace(/\r\n/g, '\n');
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseInlineArray(raw: string): string[] {
  const inner = raw.slice(1, -1).trim();
  return inner === '' ? [] : inner.split(',').map((item) => unquote(item));
}

function parseInlineMap(raw: string): Record<string, string> {
  const inner = raw.slice(1, -1).trim();
  const map: Record<string, string> = {};
  if (inner === '') return map;
  for (const pair of inner.split(',')) {
    const colonIdx = pair.indexOf(':');
    if (colonIdx === -1) throw new Error(`Invalid inline YAML map entry: ${pair}`);
    map[unquote(pair.slice(0, colonIdx))] = unquote(pair.slice(colonIdx + 1));
  }
  return map;
}

type FrontmatterValue = string | boolean | string[] | Record<string, string>;

function parseFrontmatter(block: string, filePath: string): Record<string, FrontmatterValue> {
  const result: Record<string, FrontmatterValue> = {};
  const lines = block.split('\n');
  let activeListKey: string | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (line.trim() === '' || line.trimStart().startsWith('#')) {
      continue;
    }
    const listMatch = /^\s+-\s+(.*)$/.exec(line);
    if (listMatch) {
      if (!activeListKey) {
        throw new Error(`Unexpected list item in ${filePath}: ${line}`);
      }
      const existing = result[activeListKey];
      if (!Array.isArray(existing)) {
        throw new Error(`Invalid list continuation in ${filePath} for key ${activeListKey}`);
      }
      existing.push(unquote(listMatch[1] ?? ''));
      continue;
    }

    activeListKey = null;
    const kvMatch = /^([A-Za-z0-9_]+):\s*(.*)$/.exec(line);
    if (!kvMatch) {
      throw new Error(`Malformed frontmatter line in ${filePath}: ${line}`);
    }
    const key = kvMatch[1] ?? '';
    const rawVal = (kvMatch[2] ?? '').trim();

    if (rawVal === '') {
      result[key] = [];
      activeListKey = key;
    } else if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
      result[key] = parseInlineArray(rawVal);
    } else if (rawVal.startsWith('{') && rawVal.endsWith('}')) {
      result[key] = parseInlineMap(rawVal);
    } else if (rawVal === 'true') {
      result[key] = true;
    } else if (rawVal === 'false') {
      result[key] = false;
    } else {
      result[key] = unquote(rawVal);
    }
  }
  return result;
}

function parseSections(body: string, filePath: string): Map<string, string> {
  const sections = new Map<string, string>();
  const headingOrder: string[] = [];
  let currentHeading: string | null = null;
  let buffer: string[] = [];

  for (const line of body.split('\n')) {
    const h2Match = /^##\s+(.+)$/.exec(line);
    if (h2Match) {
      if (currentHeading !== null) {
        sections.set(currentHeading, buffer.join('\n').trim());
      }
      currentHeading = (h2Match[1] ?? '').trim();
      headingOrder.push(currentHeading);
      buffer = [];
    } else if (currentHeading !== null) {
      buffer.push(line);
    } else if (line.trim() !== '') {
      throw new Error(`Unexpected text before first ## heading in ${filePath}`);
    }
  }
  if (currentHeading !== null) {
    sections.set(currentHeading, buffer.join('\n').trim());
  }

  for (let idx = 0; idx < REQUIRED_HEADINGS.length; idx += 1) {
    const expected = REQUIRED_HEADINGS[idx];
    if (!expected || headingOrder[idx] !== expected) {
      throw new Error(
        `Rule ${filePath} must define ordered H2 headings (${REQUIRED_HEADINGS.join(', ')}); got (${headingOrder.join(', ')})`,
      );
    }
    const content = sections.get(expected);
    if (!content) {
      throw new Error(`Rule ${filePath} has empty section "## ${expected}"`);
    }
  }
  for (const heading of headingOrder.slice(REQUIRED_HEADINGS.length)) {
    if (heading !== 'Examples') {
      throw new Error(`Unsupported extra H2 heading "## ${heading}" in ${filePath}`);
    }
  }
  return sections;
}

function collectFixtures(
  repoRoot: string,
  category: RuleCategory,
  slug: string,
  status: RuleStatus,
): { pass: string[]; fail: string[] } {
  const fixtureDir = path.join(repoRoot, 'specs', 'fixtures', category, slug);
  if (!fs.existsSync(fixtureDir)) {
    if (status === 'active') {
      throw new Error(
        `Active rule miter/${category}/${slug} is missing fixture directory (pass and fail fixtures required)`,
      );
    }
    return { pass: [], fail: [] };
  }

  const entries = fs
    .readdirSync(fixtureDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .toSorted();

  const pass = entries
    .filter((name) => name.startsWith('pass'))
    .map((name) => `specs/fixtures/${category}/${slug}/${name}`);
  const fail = entries
    .filter((name) => name.startsWith('fail'))
    .map((name) => `specs/fixtures/${category}/${slug}/${name}`);

  if (status === 'active') {
    if (pass.length === 0) {
      throw new Error(`Active rule miter/${category}/${slug} is missing a pass fixture`);
    }
    if (fail.length === 0) {
      throw new Error(`Active rule miter/${category}/${slug} is missing a fail fixture`);
    }
  }

  return { pass, fail };
}

function validateEnum<T extends string>(
  value: unknown,
  allowed: Set<T>,
  field: string,
  filePath: string,
): T {
  if (typeof value !== 'string' || !allowed.has(value as T)) {
    throw new Error(`Invalid "${field}" in ${filePath}: ${String(value)}`);
  }
  return value as T;
}

function parseRuleFile(
  repoRoot: string,
  filePath: string,
  expectedCategory: RuleCategory,
  slug: string,
): CompiledRule {
  const raw = toLf(fs.readFileSync(filePath, 'utf8'));
  const fmMatch = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!fmMatch) {
    throw new Error(`Missing YAML frontmatter in ${filePath}`);
  }
  const fm = parseFrontmatter(fmMatch[1] ?? '', filePath);
  const sections = parseSections(fmMatch[2] ?? '', filePath);

  const id = fm.id;
  if (typeof id !== 'string' || id !== `miter/${expectedCategory}/${slug}`) {
    throw new Error(`Invalid "id" in ${filePath}: expected miter/${expectedCategory}/${slug}`);
  }
  const category = validateEnum(fm.category, VALID_CATEGORIES, 'category', filePath);
  if (category !== expectedCategory) {
    throw new Error(`Category mismatch in ${filePath}: ${category} !== ${expectedCategory}`);
  }
  const layer = validateEnum(fm.layer, VALID_LAYERS, 'layer', filePath);
  const severity = validateEnum(fm.severity, VALID_SEVERITIES, 'severity', filePath);
  const status = validateEnum(fm.status, VALID_STATUSES, 'status', filePath);

  if (typeof fm.autofixable !== 'boolean') {
    throw new Error(`Invalid "autofixable" boolean in ${filePath}`);
  }
  if (!Array.isArray(fm.profiles) || fm.profiles.length === 0) {
    throw new Error(`Invalid non-empty "profiles" array in ${filePath}`);
  }
  const profiles = fm.profiles.map((p) => validateEnum(p, VALID_PROFILES, 'profiles', filePath));

  if (!Array.isArray(fm.standards)) {
    throw new Error(`Invalid "standards" array in ${filePath}`);
  }
  const standards = fm.standards.map((s) => String(s));

  let profileSeverities: Partial<Record<AssetProfile, RuleSeverity>> | undefined;
  if (fm.profileSeverities !== undefined) {
    if (typeof fm.profileSeverities !== 'object' || Array.isArray(fm.profileSeverities)) {
      throw new Error(`Invalid "profileSeverities" map in ${filePath}`);
    }
    profileSeverities = {};
    for (const [k, v] of Object.entries(fm.profileSeverities)) {
      const pKey = validateEnum(k, VALID_PROFILES, 'profileSeverities key', filePath);
      const sVal = validateEnum(v, VALID_SEVERITIES, 'profileSeverities value', filePath);
      profileSeverities[pKey] = sVal;
    }
  }

  const fixtures = collectFixtures(repoRoot, category, slug, status);

  const rule: CompiledRule = {
    id,
    slug,
    category,
    layer,
    profiles,
    severity,
    autofixable: fm.autofixable,
    status,
    standards,
    summary: sections.get('Summary') ?? '',
    why: sections.get('Why') ?? '',
    implementAndFix: sections.get('Implement & Fix') ?? '',
    doNot: sections.get('Do NOT') ?? '',
    fixtures,
    ...(profileSeverities ? { profileSeverities } : {}),
    ...(sections.get('Examples') ? { examples: sections.get('Examples') } : {}),
  };
  return rule;
}

function renderMarkdownTable(headers: string[], rows: string[][]): string {
  const widths = headers.map((h, i) =>
    Math.max(h.length, 4, ...rows.map((r) => (r[i] ?? '').length)),
  );
  const pad = (val: string, idx: number): string => val.padEnd(widths[idx] ?? val.length, ' ');
  const headerLine = `| ${headers.map((h, i) => pad(h, i)).join(' | ')} |`;
  const sepLine = `| ${widths.map((w) => `:${'-'.repeat(w - 1)}`).join(' | ')} |`;
  const bodyLines = rows.map((r) => `| ${r.map((c, i) => pad(c, i)).join(' | ')} |`);
  return [headerLine, sepLine, ...bodyLines].join('\n');
}

function renderSkillMd(rules: CompiledRule[]): string {
  const tableRows = rules.map((rule) => {
    const sev = rule.profileSeverities
      ? Object.entries(rule.profileSeverities)
          .map(([p, s]) => `${p}:${s}`)
          .join(', ')
      : rule.severity;
    const fix = rule.autofixable ? 'yes' : 'no';
    return [`\`${rule.id}\``, rule.layer, rule.profiles.join(', '), sev, fix];
  });
  const table = renderMarkdownTable(
    ['Rule ID', 'Layer', 'Profiles', 'Severity', 'Autofix'],
    tableRows,
  );

  return [
    '---',
    'name: svg-craft',
    'description: Author accessible, theme-safe, compositor-friendly SVG icons, illustrations, diagrams, and Camo-safe standalone graphics verified against Miter specs.',
    '---',
    '',
    '# SVG Craft Guide (Compiled from Miter Specs)',
    '',
    '> Generated by `scripts/build-specs.ts`. Do not edit manually.',
    '',
    '## Choose Your Asset Profile First',
    '',
    'Declare `data-miter-profile="<profile>"` on `<svg>` when intent could be ambiguous:',
    '',
    '- **`icon`**: Inline UI icons (`<= 16` primitives, `currentColor` / `var(--*)`, no `#hex`, no `<filter>`, `aria-hidden="true" focusable="false"` or `role="img"` + `<title>`).',
    '- **`illustration`**: Inline layered scenes (`<= 300` primitives, CSS `var(--*)`, no `#hex`, `role="img"` + `<title>`, `prefers-reduced-motion`).',
    '- **`diagram`**: Technical flow/architecture charts (`<= 500` primitives, 8px layout grid, `vector-effect="non-scaling-stroke"`, no box collisions or clipped/crossing text).',
    '- **`standalone`**: Static README / GitHub Camo / `<img>` exports (`<= 500` primitives, explicit `#hex` allowed, **no** `var(--*)`, **no** `<foreignObject>`, **no** `<script>` or external `http(s)://`).',
    '',
    '## Authoring Discipline',
    '',
    '1. Always set a positive `viewBox="0 0 W H"` and round coordinates to `<= 2` decimals.',
    '2. Prefix `<defs>` IDs uniquely (`hero-clip`, `node-grad`)—never ship generic `clip0` or `paint0_linear`.',
    '3. Keep animations on `transform` and `opacity` with `transform-box: fill-box` and `@media (prefers-reduced-motion: reduce)`.',
    '4. For draw-on stroke reveals, set `pathLength="1"` and animate `stroke-dashoffset` (`1` -> `0`). Keep repeating dashed loops in user units.',
    '5. For diagrams, align node bounds and gaps to an 8px grid, give labels `>= 2` user-unit padding, and add `data-miter-role="edge|backdrop|bg|decor"` where intent is structural.',
    '',
    '## Rule Matrix (20 Active Rules)',
    '',
    table,
    '',
    '## Category References',
    '',
    '- [references/core.md](references/core.md) — ViewBox, precision, colors, `<defs>` IDs, node budgets, filters, a11y, security, Camo safety',
    '- [references/motion.md](references/motion.md) — `transform-box`, `pathLength="1"`, compositor-only properties, loop bounds, `prefers-reduced-motion`',
    '- [references/diagram.md](references/diagram.md) — Rendered `getBBox()` clipping, text overflow, node collisions, edge crossings, `non-scaling-stroke`',
    '',
  ].join('\n');
}

function renderCategoryReference(category: RuleCategory, rules: CompiledRule[]): string {
  const titleMap: Record<RuleCategory, string> = {
    core: 'Core SVG Rules (Static)',
    motion: 'Motion & Reduced-Motion Rules (Static)',
    diagram: 'Diagram & Rendered Geometry Rules',
  };
  const parts: string[] = [
    `# Miter ${titleMap[category]}`,
    '',
    '> Generated by `scripts/build-specs.ts`. Do not edit manually.',
    '',
  ];
  for (const rule of rules.filter((r) => r.category === category)) {
    const sev = rule.profileSeverities
      ? Object.entries(rule.profileSeverities)
          .map(([p, s]) => `${p}: ${s}`)
          .join(', ')
      : rule.severity;
    const stdLine =
      rule.standards.length > 0 ? `- **Standards:** ${rule.standards.join(', ')}\n` : '';
    parts.push(
      `## \`${rule.id}\`\n`,
      `- **Layer:** \`${rule.layer}\` | **Profiles:** \`${rule.profiles.join(', ')}\` | **Severity:** \`${sev}\` | **Autofixable:** \`${String(rule.autofixable)}\``,
      `${stdLine}\n### Summary\n\n${rule.summary}\n`,
      `### Why\n\n${rule.why}\n`,
      `### Implement & Fix\n\n${rule.implementAndFix}\n`,
      `### Do NOT\n\n${rule.doNot}\n`,
    );
  }
  return parts.join('\n');
}

function loadAllRules(repoRoot: string): CompiledRule[] {
  const rulesRoot = path.join(repoRoot, 'specs', 'rules');
  if (!fs.existsSync(rulesRoot)) {
    throw new Error(`Missing rules directory: ${rulesRoot}`);
  }
  const rules: CompiledRule[] = [];
  for (const category of ['core', 'motion', 'diagram'] as const) {
    const catDir = path.join(rulesRoot, category);
    if (!fs.existsSync(catDir)) {
      continue;
    }
    const files = fs
      .readdirSync(catDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
      .map((entry) => entry.name)
      .toSorted();

    for (const file of files) {
      const slug = file.slice(0, -3);
      rules.push(parseRuleFile(repoRoot, path.join(catDir, file), category, slug));
    }
  }
  return rules.toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export async function compileSpecs(
  repoRoot: string,
  options: CompileSpecsOptions = {},
): Promise<CompileSpecsResult> {
  const rules = loadAllRules(repoRoot);
  const catalogJson = `${JSON.stringify({ schemaVersion: 1, ruleCount: rules.length, rules }, null, 2)}\n`;

  const outputs: Array<{ relPath: string; content: string }> = [
    { relPath: 'specs/dist/catalog.json', content: catalogJson },
    { relPath: 'plugins/miter/skills/svg-craft/SKILL.md', content: renderSkillMd(rules) },
    ...(['core', 'motion', 'diagram'] as const).map((cat) => ({
      relPath: `plugins/miter/skills/svg-craft/references/${cat}.md`,
      content: renderCategoryReference(cat, rules),
    })),
  ];

  const driftFiles: string[] = [];
  for (const { relPath, content } of outputs) {
    const absPath = path.join(repoRoot, relPath);
    const existing = fs.existsSync(absPath) ? fs.readFileSync(absPath) : null;
    const expected = Buffer.from(content, 'utf8');
    if (!existing || !existing.equals(expected)) {
      driftFiles.push(relPath);
      if (!options.check) {
        fs.mkdirSync(path.dirname(absPath), { recursive: true });
        fs.writeFileSync(absPath, expected);
      }
    }
  }

  return { ruleCount: rules.length, driftFiles };
}

async function runCli(): Promise<void> {
  const check = process.argv.includes('--check');
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const result = await compileSpecs(repoRoot, { check });
  if (check && result.driftFiles.length > 0) {
    process.stderr.write(
      `Spec build drift detected in ${String(result.driftFiles.length)} file(s):\n${result.driftFiles.map((f) => `  - ${f}`).join('\n')}\nRun: node scripts/build-specs.ts\n`,
    );
    process.exitCode = 1;
    return;
  }
  process.stdout.write(
    `Compiled ${String(result.ruleCount)} rules (${check ? 'check: 0 drift' : `updated ${String(result.driftFiles.length)} file(s)`}).\n`,
  );
}

const entryArg = process.argv[1];
if (entryArg && path.resolve(entryArg) === fileURLToPath(import.meta.url)) {
  runCli().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
  });
}
