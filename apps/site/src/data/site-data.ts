import cliPackageJson from '../../../../packages/cli/package.json' with { type: 'json' };
import lucidePackageJson from '../../../../packages/lucide/package.json' with { type: 'json' };
import motionPackageJson from '../../../../packages/motion/package.json' with { type: 'json' };
import rawCatalog from '../../../../specs/dist/catalog.json' with { type: 'json' };

type MiterCategory = 'core' | 'motion' | 'diagram';
type MiterLayer = 'static' | 'rendered';
type MiterSeverity = 'error' | 'warn' | 'info';
type MiterProfile = 'icon' | 'illustration' | 'diagram' | 'standalone';

export interface MiterRule {
  readonly id: string;
  readonly slug: string;
  readonly category: MiterCategory;
  readonly layer: MiterLayer;
  readonly profiles: readonly MiterProfile[];
  readonly severity: MiterSeverity;
  readonly profileSeverities?: Readonly<Partial<Record<MiterProfile, MiterSeverity>>>;
  readonly autofixable: boolean;
  readonly status: string;
  readonly standards: readonly string[];
  readonly summary: string;
  readonly why: string;
  readonly implementAndFix: string;
  readonly doNot: string;
}

export interface MiterProfileMeta {
  readonly id: MiterProfile;
  readonly useCase: string;
  readonly colorPolicy: string;
  readonly nodeBudget: string;
  readonly renderedChecks: string;
}

export interface MiterMcpTool {
  readonly name: string;
  readonly description: string;
}

const PROFILE_ORDER: readonly MiterProfile[] = ['icon', 'illustration', 'diagram', 'standalone'];

const PROFILE_SHORT_LABELS: Readonly<Record<MiterProfile, string>> = {
  icon: 'icon',
  illustration: 'ill',
  diagram: 'diag',
  standalone: 'standalone',
};

function asCategory(value: string): MiterCategory {
  switch (value) {
    case 'core':
    case 'motion':
    case 'diagram':
      return value;
    default:
      throw new Error(`Unsupported rule category "${value}" in specs/dist/catalog.json.`);
  }
}

function asLayer(value: string): MiterLayer {
  switch (value) {
    case 'static':
    case 'rendered':
      return value;
    default:
      throw new Error(`Unsupported rule layer "${value}" in specs/dist/catalog.json.`);
  }
}

function asSeverity(value: string): MiterSeverity {
  switch (value) {
    case 'error':
    case 'warn':
    case 'info':
      return value;
    default:
      throw new Error(`Unsupported rule severity "${value}" in specs/dist/catalog.json.`);
  }
}

function asProfile(value: string): MiterProfile {
  switch (value) {
    case 'icon':
    case 'illustration':
    case 'diagram':
    case 'standalone':
      return value;
    default:
      throw new Error(`Unsupported rule profile "${value}" in specs/dist/catalog.json.`);
  }
}

function parseProfileSeverities(
  raw: Record<string, string> | undefined,
): Readonly<Partial<Record<MiterProfile, MiterSeverity>>> | undefined {
  if (!raw) {
    return undefined;
  }

  const parsed: Partial<Record<MiterProfile, MiterSeverity>> = {};
  for (const [profile, severity] of Object.entries(raw)) {
    parsed[asProfile(profile)] = asSeverity(severity);
  }
  return parsed;
}

function resolveCliVersion(): string {
  const version = cliPackageJson.version.trim();
  if (version.length === 0) {
    throw new Error('Missing version in packages/cli/package.json.');
  }
  return version;
}

const RULES: readonly MiterRule[] = rawCatalog.rules.map((entry) => {
  const profileSeverities = parseProfileSeverities(
    'profileSeverities' in entry
      ? (entry.profileSeverities as Record<string, string> | undefined)
      : undefined,
  );

  return {
    id: entry.id,
    slug: entry.slug,
    category: asCategory(entry.category),
    layer: asLayer(entry.layer),
    profiles: entry.profiles.map(asProfile),
    severity: asSeverity(entry.severity),
    ...(profileSeverities ? { profileSeverities } : {}),
    autofixable: entry.autofixable,
    status: entry.status,
    standards: entry.standards,
    summary: entry.summary,
    why: entry.why,
    implementAndFix: entry.implementAndFix,
    doNot: entry.doNot,
  };
});

const PROFILES: readonly MiterProfileMeta[] = [
  {
    id: 'icon',
    useCase: 'Inline UI icons',
    colorPolicy: 'currentColor / var(--*); #hex is error',
    nodeBudget: '<= 16',
    renderedChecks: 'viewbox-clipping',
  },
  {
    id: 'illustration',
    useCase: 'Inline layered scenes',
    colorPolicy: 'var(--*); #hex is error',
    nodeBudget: '<= 300',
    renderedChecks: 'viewbox-clipping, text-bbox-overflow',
  },
  {
    id: 'diagram',
    useCase: 'Architecture & flow charts',
    colorPolicy: 'CSS variables preferred; #hex is warn',
    nodeBudget: '<= 500',
    renderedChecks: 'viewbox-clipping, text-bbox-overflow, element-collision, edge-crosses-text',
  },
  {
    id: 'standalone',
    useCase: 'GitHub README / Camo / <img> SVGs',
    colorPolicy: 'Explicit #hex allowed; var(--*) & <foreignObject> forbidden',
    nodeBudget: '<= 500',
    renderedChecks: 'viewbox-clipping, text-bbox-overflow',
  },
] as const;

const CLI_SUBCOMMANDS = [
  'check',
  'fix',
  'inspect',
  'explain',
  'animate',
  'verify-motion',
  'mcp',
] as const;

const MCP_TOOLS: readonly MiterMcpTool[] = [
  {
    name: 'miter_check',
    description:
      'Audit an SVG file (path) or inline SVG string across static rules and optional Chrome rendered getBBox() geometry rules.',
  },
  {
    name: 'miter_fix',
    description:
      'Apply safe deterministic SVG autofixes and re-check. When path is provided, write defaults to false (preview only); set write: true to persist to disk.',
  },
  {
    name: 'miter_inspect',
    description:
      'Render an SVG file (path) or inline SVG string in local Chrome and return real getBBox() geometry in viewBox user units, container padding, defs IDs, and resolved font families.',
  },
  {
    name: 'miter_explain_rule',
    description:
      'Return the full rule metadata, Summary, Why, Implement & Fix, Do NOT, and Standards references for a Miter ruleId.',
  },
  {
    name: 'miter_list_rules',
    description: 'List Miter rules filtered optionally by profile, category, or layer.',
  },
  {
    name: 'miter_animate',
    description:
      'Compile a pure-SVG animation into an SVG file, inline SVG string, or user-installed icon pack entry using a universal preset or MotionRecipe v1, then verify static icon compliance.',
  },
  {
    name: 'miter_verify_motion',
    description:
      'Scrub an animated SVG across sampled Web Animations timestamps in local Chrome to detect missing animations, mid-motion viewBox clipping, and no-op keyframes, with optional filmstrip PNG capture.',
  },
] as const;

const AUTOFIX_RULE_IDS: readonly string[] = RULES.filter((rule) => rule.autofixable).map(
  (rule) => rule.id,
);

export function toAnchorId(ruleId: string): string {
  return ruleId.replace(/[^a-z0-9-]/gi, '').toLowerCase();
}

export function formatRuleSeverity(rule: MiterRule): string {
  if (!rule.profileSeverities) {
    return rule.severity;
  }

  const buckets = new Map<MiterSeverity, string[]>();
  for (const profile of PROFILE_ORDER) {
    const severity = rule.profileSeverities[profile];
    if (severity === undefined) {
      continue;
    }

    const existing = buckets.get(severity);
    const label = PROFILE_SHORT_LABELS[profile];
    if (existing) {
      existing.push(label);
    } else {
      buckets.set(severity, [label]);
    }
  }

  if (buckets.size === 0) {
    return rule.severity;
  }

  if (buckets.size === 1) {
    const onlySeverity = buckets.keys().next().value;
    return onlySeverity ?? rule.severity;
  }

  return [...buckets.entries()]
    .map(([severity, labels]) => `${labels.join('/')}: ${severity}`)
    .join(' · ');
}

export const MITER_SITE_DATA = {
  cliVersion: resolveCliVersion(),
  motionVersion: motionPackageJson.version.trim(),
  lucideVersion: lucidePackageJson.version.trim(),
  packageName: '@judexlabs/miter' as const,
  rules: RULES,
  profiles: PROFILES,
  cliSubcommands: CLI_SUBCOMMANDS,
  mcpTools: MCP_TOOLS,
  autofixRuleIds: AUTOFIX_RULE_IDS,
  changelogUrl: 'https://github.com/judexlabs/miter/blob/release/CHANGELOG.md',
  installDocUrl: 'https://github.com/judexlabs/miter/blob/release/INSTALL.md',
} as const;
