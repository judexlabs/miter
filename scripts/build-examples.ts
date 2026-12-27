import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { getCatalog } from '../packages/core/dist/catalog.js';
import { checkStatic } from '../packages/core/dist/engine.js';
import { parseSvg } from '../packages/core/dist/parser.js';
import type { MiterProfile } from '../packages/core/dist/types.js';
import { discoverChrome } from '../packages/renderer/dist/chrome-discovery.js';
import { checkRendered } from '../packages/renderer/dist/geometry.js';

interface LocalizedText {
  readonly en: string;
  readonly 'zh-cn': string;
}

interface ExampleMetaFile {
  readonly slug: string;
  readonly order: number;
  readonly profile: MiterProfile;
  readonly animated: boolean;
  readonly dualTheme: boolean;
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly craftNotes: LocalizedText;
  readonly highlightRules: readonly string[];
  readonly sourceFile?: string;
  readonly lightFile?: string;
  readonly darkFile?: string;
  readonly lucideIcons?: readonly string[];
}

export interface CompiledExample {
  readonly slug: string;
  readonly order: number;
  readonly profile: MiterProfile;
  readonly animated: boolean;
  readonly dualTheme: boolean;
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly craftNotes: LocalizedText;
  readonly highlightRules: readonly string[];
  readonly viewBox: string;
  readonly aspectRatio: number;
  readonly svg: string;
  readonly darkSvg?: string;
  readonly lucideIcons?: readonly string[];
  readonly metrics: {
    readonly errors: 0;
    readonly warnings: 0;
    readonly primitiveCount: number;
    readonly byteSize: number;
    readonly staticRulesChecked: number;
    readonly renderedRulesChecked: number;
    readonly chromeVerified: boolean;
    readonly sha256: string;
  };
}

export interface ExampleManifest {
  readonly schemaVersion: 1;
  readonly count: number;
  readonly examples: readonly CompiledExample[];
}

export interface BuildExamplesOptions {
  readonly repoRoot: string;
  readonly examplesDir: string;
  readonly outFile: string;
  readonly lucideManifestPath: string;
  readonly check: boolean;
  readonly requireChrome?: boolean;
}

const PRIMITIVE_TAGS = new Set([
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isProfile(value: unknown): value is MiterProfile {
  return (
    value === 'icon' || value === 'illustration' || value === 'diagram' || value === 'standalone'
  );
}

function parseLocalizedText(raw: unknown, label: string): LocalizedText {
  if (!isRecord(raw) || typeof raw['en'] !== 'string' || typeof raw['zh-cn'] !== 'string') {
    throw new Error(`${label}: expected { en: string, "zh-cn": string }.`);
  }
  return { en: raw['en'], 'zh-cn': raw['zh-cn'] };
}

function parseMetaFile(raw: unknown, filePath: string): ExampleMetaFile {
  if (!isRecord(raw)) {
    throw new Error(`${filePath}: expected JSON object.`);
  }
  const slug = raw['slug'];
  if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    throw new Error(`${filePath}: invalid slug "${String(slug)}".`);
  }
  const order = raw['order'];
  if (typeof order !== 'number' || !Number.isFinite(order)) {
    throw new Error(`${filePath}: expected numeric order.`);
  }
  if (!isProfile(raw['profile'])) {
    throw new Error(`${filePath}: invalid profile "${String(raw['profile'])}".`);
  }
  const animated = raw['animated'];
  const dualTheme = raw['dualTheme'];
  if (typeof animated !== 'boolean' || typeof dualTheme !== 'boolean') {
    throw new Error(`${filePath}: expected boolean animated and dualTheme.`);
  }
  const highlightRules = raw['highlightRules'];
  if (!Array.isArray(highlightRules) || !highlightRules.every((item) => typeof item === 'string')) {
    throw new Error(`${filePath}: highlightRules must be string[].`);
  }
  const lucideIconsRaw = raw['lucideIcons'];
  let lucideIcons: string[] | undefined;
  if (lucideIconsRaw !== undefined) {
    if (
      !Array.isArray(lucideIconsRaw) ||
      !lucideIconsRaw.every((item) => typeof item === 'string')
    ) {
      throw new Error(`${filePath}: lucideIcons must be string[].`);
    }
    lucideIcons = lucideIconsRaw;
  }

  return {
    slug,
    order,
    profile: raw['profile'],
    animated,
    dualTheme,
    title: parseLocalizedText(raw['title'], `${filePath}.title`),
    summary: parseLocalizedText(raw['summary'], `${filePath}.summary`),
    craftNotes: parseLocalizedText(raw['craftNotes'], `${filePath}.craftNotes`),
    highlightRules,
    sourceFile: typeof raw['sourceFile'] === 'string' ? raw['sourceFile'] : undefined,
    lightFile: typeof raw['lightFile'] === 'string' ? raw['lightFile'] : undefined,
    darkFile: typeof raw['darkFile'] === 'string' ? raw['darkFile'] : undefined,
    lucideIcons,
  };
}

function countPrimitives(
  source: string,
  file: string,
): {
  viewBox: string;
  aspectRatio: number;
  primitiveCount: number;
} {
  const parsed = parseSvg(source, file);
  if (!parsed.ok) {
    throw new Error(`${file}: failed to parse SVG (${parsed.fatal.code}: ${parsed.fatal.message})`);
  }
  const vbRaw = parsed.root.attribs['viewBox']?.trim() ?? '0 0 100 100';
  const parts = vbRaw.split(/[\s,]+/).map(Number);
  const w = parts[2] && parts[2] > 0 ? parts[2] : 100;
  const h = parts[3] && parts[3] > 0 ? parts[3] : 100;

  let primitiveCount = 0;
  const visit = (node: typeof parsed.root): void => {
    if (PRIMITIVE_TAGS.has(node.name)) {
      primitiveCount += 1;
    }
    for (const child of node.children) {
      if (child.type === 'tag') {
        visit(child);
      }
    }
  };
  visit(parsed.root);

  return {
    viewBox: vbRaw,
    aspectRatio: Math.round((w / h) * 1000) / 1000,
    primitiveCount,
  };
}

function formatDiagnostics(
  diagnostics: ReadonlyArray<{ ruleId: string; severity: string; file: string; summary: string }>,
): string {
  return diagnostics.map((d) => `${d.file}: ${d.ruleId} (${d.severity}) ${d.summary}`).join('; ');
}

function loadCommittedManifest(outFile: string): ExampleManifest | null {
  if (!fs.existsSync(outFile)) return null;
  try {
    return JSON.parse(fs.readFileSync(outFile, 'utf8')) as ExampleManifest;
  } catch {
    return null;
  }
}

export async function buildExamples(
  options: BuildExamplesOptions,
): Promise<{ count: number; chromeVerifiedCount: number }> {
  if (!fs.existsSync(options.examplesDir)) {
    throw new Error(`Missing examples directory: ${options.examplesDir}`);
  }

  const catalog = getCatalog();
  const staticCountForProfile = (profile: MiterProfile): number =>
    catalog.filter((r) => r.layer === 'static' && r.profiles.includes(profile)).length;
  const renderedCountForProfile = (profile: MiterProfile): number =>
    catalog.filter((r) => r.layer === 'rendered' && r.profiles.includes(profile)).length;

  const chromeFound = discoverChrome().found;
  if (options.requireChrome && !chromeFound) {
    throw new Error('Chrome/Chromium is required (--require-chrome) but was not discovered.');
  }

  const lucideMap = new Map<string, string>();
  if (fs.existsSync(options.lucideManifestPath)) {
    const lucideRaw = JSON.parse(fs.readFileSync(options.lucideManifestPath, 'utf8')) as {
      icons?: Array<{ name: string; svg: string }>;
    };
    for (const entry of lucideRaw.icons ?? []) {
      lucideMap.set(entry.name, entry.svg);
    }
  }

  const committed = options.check ? loadCommittedManifest(options.outFile) : null;
  const committedChromeMap = new Map<string, boolean>();
  for (const ex of committed?.examples ?? []) {
    committedChromeMap.set(ex.slug, ex.metrics.chromeVerified);
  }

  const subdirs = fs
    .readdirSync(options.examplesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'dist')
    .map((entry) => entry.name)
    .toSorted();

  const metas: Array<{ dir: string; meta: ExampleMetaFile }> = [];
  for (const subdir of subdirs) {
    const metaPath = path.join(options.examplesDir, subdir, 'meta.json');
    if (!fs.existsSync(metaPath)) continue;
    const raw = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as unknown;
    metas.push({
      dir: path.join(options.examplesDir, subdir),
      meta: parseMetaFile(raw, metaPath),
    });
  }
  metas.sort((a, b) => a.meta.order - b.meta.order || a.meta.slug.localeCompare(b.meta.slug));

  const shouldRunChrome = chromeFound && (!options.check || Boolean(options.requireChrome));
  const compiledExamples: CompiledExample[] = [];
  let chromeVerifiedCount = 0;

  for (const { dir, meta } of metas) {
    let svg = '';
    let darkSvg: string | undefined;
    const inputs: Array<{ file: string; source: string }> = [];

    if (meta.dualTheme && meta.lightFile && meta.darkFile) {
      const lightPath = path.resolve(dir, meta.lightFile);
      const darkPath = path.resolve(dir, meta.darkFile);
      svg = fs.readFileSync(lightPath, 'utf8').trim();
      darkSvg = fs.readFileSync(darkPath, 'utf8').trim();
      inputs.push(
        { file: `${meta.slug}/light.svg`, source: svg },
        { file: `${meta.slug}/dark.svg`, source: darkSvg },
      );
    } else if (meta.lucideIcons && meta.lucideIcons.length > 0) {
      const primaryName = meta.lucideIcons[0] ?? 'bell';
      const primarySvg = lucideMap.get(primaryName);
      if (!primarySvg) {
        throw new Error(`${meta.slug}: missing Lucide icon "${primaryName}" in manifest.`);
      }
      svg = primarySvg.trim();
      inputs.push({ file: `${meta.slug}/${primaryName}.svg`, source: svg });
      for (const iconName of meta.lucideIcons.slice(1)) {
        const extraSvg = lucideMap.get(iconName);
        if (!extraSvg) {
          throw new Error(`${meta.slug}: missing Lucide icon "${iconName}" in manifest.`);
        }
        inputs.push({ file: `${meta.slug}/${iconName}.svg`, source: extraSvg.trim() });
      }
    } else if (meta.sourceFile) {
      const sourcePath = path.resolve(dir, meta.sourceFile);
      svg = fs.readFileSync(sourcePath, 'utf8').trim();
      inputs.push({ file: `${meta.slug}/artwork.svg`, source: svg });
    } else {
      throw new Error(
        `${meta.slug}: meta.json must specify sourceFile, lightFile/darkFile, or lucideIcons.`,
      );
    }

    const staticReport = checkStatic(inputs, { flagProfile: meta.profile });
    const staticDiagnostics = staticReport.verdicts.flatMap((v) => v.diagnostics);
    if (staticReport.fatal.length > 0 || staticDiagnostics.length > 0) {
      const fatalMsg = staticReport.fatal
        .map((f) => `${f.file}: ${f.code} ${f.message}`)
        .join('; ');
      throw new Error(
        `${meta.slug}: static Miter check failed (must be 0 errors, 0 warnings): ${[fatalMsg, formatDiagnostics(staticDiagnostics)].filter(Boolean).join('; ')}`,
      );
    }

    let chromeVerified = false;
    if (shouldRunChrome) {
      const renderedReport = await checkRendered(inputs, { flagProfile: meta.profile });
      if (renderedReport.status === 'skipped') {
        if (options.requireChrome) {
          throw new Error(`${meta.slug}: Chrome rendered check was skipped.`);
        }
      } else {
        if (renderedReport.diagnostics.length > 0) {
          throw new Error(
            `${meta.slug}: rendered Chrome check failed (must be 0 errors, 0 warnings): ${formatDiagnostics(renderedReport.diagnostics)}`,
          );
        }
        chromeVerified = renderedReport.chromeProbed !== false;
      }
    } else if (options.check) {
      chromeVerified = committedChromeMap.get(meta.slug) ?? false;
    }

    if (chromeVerified) {
      chromeVerifiedCount += 1;
    }

    const { viewBox, aspectRatio, primitiveCount } = countPrimitives(svg, `${meta.slug}.svg`);
    const byteSize =
      Buffer.byteLength(svg, 'utf8') + (darkSvg ? Buffer.byteLength(darkSvg, 'utf8') : 0);
    const hashSeed = JSON.stringify({ meta, svg, darkSvg: darkSvg ?? null });

    compiledExamples.push({
      slug: meta.slug,
      order: meta.order,
      profile: meta.profile,
      animated: meta.animated,
      dualTheme: meta.dualTheme,
      title: meta.title,
      summary: meta.summary,
      craftNotes: meta.craftNotes,
      highlightRules: meta.highlightRules,
      viewBox,
      aspectRatio,
      svg,
      ...(darkSvg !== undefined ? { darkSvg } : {}),
      ...(meta.lucideIcons !== undefined ? { lucideIcons: meta.lucideIcons } : {}),
      metrics: {
        errors: 0,
        warnings: 0,
        primitiveCount,
        byteSize,
        staticRulesChecked: staticCountForProfile(meta.profile),
        renderedRulesChecked: renderedCountForProfile(meta.profile),
        chromeVerified,
        sha256: createHash('sha256').update(hashSeed, 'utf8').digest('hex').slice(0, 16),
      },
    });
  }

  const manifest: ExampleManifest = {
    schemaVersion: 1,
    count: compiledExamples.length,
    examples: compiledExamples,
  };
  const serialized = `${JSON.stringify(manifest, null, 2)}\n`;

  if (options.check) {
    if (!fs.existsSync(options.outFile)) {
      throw new Error(
        `Generated artifact drift: missing ${options.outFile}. Run "pnpm examples:build".`,
      );
    }
    const actual = fs.readFileSync(options.outFile, 'utf8');
    if (actual !== serialized) {
      throw new Error(
        `Generated artifact drift detected in ${options.outFile}. Run "pnpm examples:build".`,
      );
    }
    return { count: manifest.count, chromeVerifiedCount };
  }

  fs.mkdirSync(path.dirname(options.outFile), { recursive: true });
  fs.writeFileSync(options.outFile, serialized, 'utf8');
  return { count: manifest.count, chromeVerifiedCount };
}

async function main(): Promise<void> {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const check = process.argv.includes('--check');
  const requireChrome = process.argv.includes('--require-chrome');
  const result = await buildExamples({
    repoRoot,
    examplesDir: path.join(repoRoot, 'examples'),
    outFile: path.join(repoRoot, 'examples', 'dist', 'manifest.json'),
    lucideManifestPath: path.join(
      repoRoot,
      'packages',
      'lucide',
      'src',
      'generated',
      'manifest.json',
    ),
    check,
    requireChrome,
  });
  process.stdout.write(
    `[build-examples] ${check ? 'Verified' : 'Built'} ${result.count} curated example(s) (${result.chromeVerifiedCount} Chrome verified).\n`,
  );
}

const isEntrypoint =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntrypoint) {
  await main();
}
