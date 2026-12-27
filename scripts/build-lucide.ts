import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkStatic } from '../packages/core/dist/engine.js';
import {
  animateSvg,
  fingerprintSvg,
  type IconNodeTuple,
  type IconPartMetadata,
  type MotionRecipe,
  parseIconPrimitives,
  validateRecipe,
} from '../packages/motion/dist/index.js';

interface RecipeFile {
  readonly version: 1;
  readonly pack: 'lucide';
  readonly icon: string;
  readonly aliases?: readonly string[];
  readonly lucideVersion: string;
  readonly geometryHash: string;
  readonly parts: Readonly<Record<string, IconPartMetadata>>;
  readonly recipe: MotionRecipe;
}

interface BuildLucideOptions {
  readonly recipesDir: string;
  readonly upstreamIconsDir: string;
  readonly lucideVersion: string;
  readonly generatedDir: string;
  readonly svgOutDir: string;
  readonly packageJsonPath: string;
  readonly check: boolean;
}

function toCamelCase(name: string): string {
  return name.replace(/-([a-z0-9])/g, (_, ch: string) => ch.toUpperCase());
}

function stripLeadingComments(svg: string): string {
  return svg.replace(/^(?:\s*<!--[\s\S]*?-->\s*)+/, '').trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseRecipeFile(raw: unknown, filePath: string): RecipeFile {
  if (!isRecord(raw)) {
    throw new Error(`${filePath}: expected JSON object.`);
  }
  if (raw['version'] !== 1 || raw['pack'] !== 'lucide') {
    throw new Error(`${filePath}: expected version: 1 and pack: "lucide".`);
  }
  const icon = raw['icon'];
  if (typeof icon !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(icon)) {
    throw new Error(`${filePath}: invalid icon name "${String(icon)}".`);
  }
  const lucideVersion = raw['lucideVersion'];
  if (typeof lucideVersion !== 'string' || lucideVersion.trim().length === 0) {
    throw new Error(`${filePath}: missing lucideVersion.`);
  }
  const geometryHash = raw['geometryHash'];
  if (typeof geometryHash !== 'string' || !/^[0-9a-f]{16}$/.test(geometryHash)) {
    throw new Error(`${filePath}: invalid geometryHash "${String(geometryHash)}".`);
  }
  const parts = raw['parts'];
  if (!isRecord(parts)) {
    throw new Error(`${filePath}: expected parts metadata object.`);
  }
  const aliasesRaw = raw['aliases'];
  const aliases: string[] = [];
  if (aliasesRaw !== undefined) {
    if (!Array.isArray(aliasesRaw) || !aliasesRaw.every((item) => typeof item === 'string')) {
      throw new Error(`${filePath}: aliases must be an array of strings.`);
    }
    aliases.push(...aliasesRaw);
  }
  const validated = validateRecipe(raw['recipe']);
  if (!validated.ok) {
    throw new Error(`${filePath}: invalid recipe: ${validated.errors.join(' ')}`);
  }
  return {
    version: 1,
    pack: 'lucide',
    icon,
    ...(aliases.length > 0 ? { aliases } : {}),
    lucideVersion,
    geometryHash,
    parts: parts as Readonly<Record<string, IconPartMetadata>>,
    recipe: validated.recipe,
  };
}

function buildBaseSvgFromNodes(nodes: readonly IconNodeTuple[]): string {
  const body = nodes
    .map(([tag, attrs]) => {
      const rendered = Object.entries(attrs)
        .map(([k, v]) => `${k}="${String(v)}"`)
        .join(' ');
      return `  <${tag} ${rendered} />`;
    })
    .join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">\n${body}\n</svg>`;
}

function renderIconModule(entry: {
  name: string;
  aliases: readonly string[];
  svg: string;
  nodes: readonly IconNodeTuple[];
  parts: Readonly<Record<string, IconPartMetadata>>;
  recipe: MotionRecipe;
  geometryHash: string;
}): string {
  const ident = toCamelCase(entry.name);
  const rawSvg = buildBaseSvgFromNodes(entry.nodes);
  return [
    `import { animateSvg } from '@judexlabs/miter-motion';`,
    `import type { LucideIconEntry } from '../../types.js';`,
    ``,
    `const RAW_SVG = ${JSON.stringify(rawSvg)};`,
    `const RECIPE = ${JSON.stringify(entry.recipe)} as const;`,
    ``,
    `export const ${ident}: LucideIconEntry = {`,
    `  name: ${JSON.stringify(entry.name)},`,
    `  aliases: ${JSON.stringify(entry.aliases)},`,
    `  svg: ${JSON.stringify(entry.svg)},`,
    `  recipe: RECIPE,`,
    `  nodes: ${JSON.stringify(entry.nodes)},`,
    `  parts: ${JSON.stringify(entry.parts)},`,
    `  geometryHash: ${JSON.stringify(entry.geometryHash)},`,
    `  animate(options) {`,
    `    return animateSvg(RAW_SVG, RECIPE, { normalizePrecision: true, ...options });`,
    `  },`,
    `};`,
    ``,
    `export const icon: LucideIconEntry = ${ident};`,
    ``,
  ].join('\n');
}

function renderRegistryModule(
  entries: ReadonlyArray<{
    name: string;
    aliases: readonly string[];
    geometryHash: string;
    archetype: string;
    description: string;
  }>,
): string {
  const imports = entries
    .map(
      (entry) => `import { icon as ${toCamelCase(entry.name)} } from './icons/${entry.name}.js';`,
    )
    .join('\n');
  const iconMapEntries = entries
    .map((entry) => `  ${JSON.stringify(entry.name)}: ${toCamelCase(entry.name)},`)
    .join('\n');
  const aliasEntries: string[] = [];
  for (const entry of entries) {
    for (const alias of entry.aliases) {
      aliasEntries.push(`  ${JSON.stringify(alias)}: ${JSON.stringify(entry.name)},`);
    }
  }
  const fingerprintEntries = entries
    .map((entry) => `  ${JSON.stringify(entry.geometryHash)}: ${JSON.stringify(entry.name)},`)
    .join('\n');
  const metaEntries = entries
    .map(
      (entry) =>
        `  { name: ${JSON.stringify(entry.name)}, aliases: ${JSON.stringify(entry.aliases)}, archetype: ${JSON.stringify(entry.archetype)}, description: ${JSON.stringify(entry.description)}, geometryHash: ${JSON.stringify(entry.geometryHash)} },`,
    )
    .join('\n');

  return [
    `import type { LucideIconEntry, LucideIconMeta } from '../types.js';`,
    imports,
    ``,
    `export const LUCIDE_ICONS: Readonly<Record<string, LucideIconEntry>> = {`,
    iconMapEntries,
    `};`,
    ``,
    `export const LUCIDE_ALIASES: Readonly<Record<string, string>> = {`,
    ...(aliasEntries.length > 0 ? aliasEntries : []),
    `};`,
    ``,
    `export const LUCIDE_FINGERPRINTS: Readonly<Record<string, string>> = {`,
    fingerprintEntries,
    `};`,
    ``,
    `export const LUCIDE_META: readonly LucideIconMeta[] = [`,
    metaEntries,
    `];`,
    ``,
  ].join('\n');
}

function buildSortedExports(
  entries: ReadonlyArray<{ name: string; aliases: readonly string[] }>,
): Record<string, unknown> {
  const map = new Map<string, unknown>();
  map.set('.', { types: './dist/index.d.ts', import: './dist/index.js' });
  map.set('./manifest.json', './dist/manifest.json');
  map.set('./package.json', './package.json');

  for (const entry of entries) {
    const target = {
      types: `./dist/generated/icons/${entry.name}.d.ts`,
      import: `./dist/generated/icons/${entry.name}.js`,
    };
    map.set(`./${entry.name}`, target);
    for (const alias of entry.aliases) {
      map.set(`./${alias}`, target);
    }
    map.set(`./svg/${entry.name}.svg`, `./svg/${entry.name}.svg`);
  }

  const sorted: Record<string, unknown> = {};
  for (const key of [...map.keys()].toSorted()) {
    sorted[key] = map.get(key);
  }
  return sorted;
}

function assertFileMatches(filePath: string, expected: string): void {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Generated artifact drift: missing ${filePath}`);
  }
  const actual = fs.readFileSync(filePath, 'utf8');
  if (actual !== expected) {
    throw new Error(`Generated artifact drift detected in ${filePath}. Run "pnpm icons:build".`);
  }
}

export function buildLucidePack(options: BuildLucideOptions): { count: number } {
  if (!fs.existsSync(options.recipesDir)) {
    throw new Error(`Missing recipes directory: ${options.recipesDir}`);
  }

  const recipeFiles = fs
    .readdirSync(options.recipesDir)
    .filter((file) => file.endsWith('.json'))
    .toSorted();

  const expectedOutputs = new Map<string, string>();
  const compiledEntries: Array<{
    name: string;
    aliases: readonly string[];
    archetype: string;
    description: string;
    geometryHash: string;
    svg: string;
    nodes: readonly IconNodeTuple[];
    parts: Readonly<Record<string, IconPartMetadata>>;
    recipe: MotionRecipe;
  }> = [];

  for (const fileName of recipeFiles) {
    const filePath = path.join(options.recipesDir, fileName);
    const parsedJson = JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown;
    const recipeFile = parseRecipeFile(parsedJson, fileName);

    const upstreamPath = path.join(options.upstreamIconsDir, `${recipeFile.icon}.svg`);
    if (!fs.existsSync(upstreamPath)) {
      throw new Error(`${fileName}: missing upstream Lucide SVG at ${upstreamPath}.`);
    }

    const upstreamRaw = stripLeadingComments(fs.readFileSync(upstreamPath, 'utf8'));
    const actualHash = fingerprintSvg(upstreamRaw);
    if (actualHash !== recipeFile.geometryHash) {
      throw new Error(
        `${fileName}: geometryHash mismatch for "${recipeFile.icon}" (recipe: ${recipeFile.geometryHash}, upstream: ${actualHash}).`,
      );
    }

    const rawPrimitives = parseIconPrimitives(upstreamRaw);
    for (const [partName, meta] of Object.entries(recipeFile.parts)) {
      const target = rawPrimitives[meta.index];
      if (!target) {
        throw new Error(
          `${fileName}: part "${partName}" index ${meta.index} out of range (count=${rawPrimitives.length}).`,
        );
      }
      if (target.tag !== meta.tag) {
        throw new Error(
          `${fileName}: part "${partName}" expects <${meta.tag}> at index ${meta.index}, found <${target.tag}>.`,
        );
      }
    }

    const compiled = animateSvg(upstreamRaw, recipeFile.recipe, { normalizePrecision: true });
    const audit = checkStatic([{ file: `${recipeFile.icon}.svg`, source: compiled.svg }], {
      flagProfile: 'icon',
    });
    const diagnostics = audit.verdicts.flatMap((verdict) => verdict.diagnostics);
    if (audit.fatal.length > 0 || diagnostics.length > 0) {
      const summary = [
        ...audit.fatal.map((f) => `${f.code}: ${f.message}`),
        ...diagnostics.map((d) => `${d.ruleId} (${d.severity}): ${d.summary}`),
      ].join('; ');
      throw new Error(`${fileName}: compiled SVG failed Miter icon gate: ${summary}`);
    }

    const normalizedPrimitives = parseIconPrimitives(compiled.svg);
    const nodes: IconNodeTuple[] = normalizedPrimitives.map((el) => {
      const cleanAttrs: Record<string, string | number> = {};
      for (const [key, value] of Object.entries(el.attrs)) {
        if (key === 'data-miter-part' || key === 'pathLength') continue;
        cleanAttrs[key] = value;
      }
      return [el.tag, cleanAttrs] as const;
    });

    const entry = {
      name: recipeFile.icon,
      aliases: recipeFile.aliases ?? [],
      archetype: recipeFile.recipe.archetype,
      description: recipeFile.recipe.description ?? '',
      geometryHash: actualHash,
      svg: compiled.svg,
      nodes,
      parts: recipeFile.parts,
      recipe: compiled.recipe,
    };
    compiledEntries.push(entry);

    expectedOutputs.set(
      path.join(options.generatedDir, 'icons', `${entry.name}.ts`),
      renderIconModule(entry),
    );
    expectedOutputs.set(path.join(options.svgOutDir, `${entry.name}.svg`), `${entry.svg}\n`);
  }

  const registrySource = renderRegistryModule(compiledEntries);
  expectedOutputs.set(path.join(options.generatedDir, 'registry.ts'), registrySource);

  const manifest = {
    schemaVersion: 1,
    pack: 'lucide',
    lucideVersion: options.lucideVersion,
    count: compiledEntries.length,
    icons: compiledEntries,
  };
  expectedOutputs.set(
    path.join(options.generatedDir, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );

  const pkg = JSON.parse(fs.readFileSync(options.packageJsonPath, 'utf8')) as Record<
    string,
    unknown
  >;
  const nextPkg = {
    ...pkg,
    exports: buildSortedExports(compiledEntries),
  };
  const nextPkgContent = `${JSON.stringify(nextPkg, null, 2)}\n`;
  expectedOutputs.set(options.packageJsonPath, nextPkgContent);

  if (options.check) {
    for (const [filePath, expected] of expectedOutputs) {
      assertFileMatches(filePath, expected);
    }
    const generatedIconsDir = path.join(options.generatedDir, 'icons');
    if (fs.existsSync(generatedIconsDir)) {
      const expectedIconFiles = new Set(compiledEntries.map((entry) => `${entry.name}.ts`));
      for (const file of fs.readdirSync(generatedIconsDir)) {
        if (file.endsWith('.ts') && !expectedIconFiles.has(file)) {
          throw new Error(
            `Generated artifact drift: stale file ${path.join(generatedIconsDir, file)}`,
          );
        }
      }
    }
    if (fs.existsSync(options.svgOutDir)) {
      const expectedSvgFiles = new Set(compiledEntries.map((entry) => `${entry.name}.svg`));
      for (const file of fs.readdirSync(options.svgOutDir)) {
        if (file.endsWith('.svg') && !expectedSvgFiles.has(file)) {
          throw new Error(
            `Generated artifact drift: stale file ${path.join(options.svgOutDir, file)}`,
          );
        }
      }
    }
    return { count: compiledEntries.length };
  }

  fs.rmSync(options.generatedDir, { recursive: true, force: true });
  fs.rmSync(options.svgOutDir, { recursive: true, force: true });

  for (const [filePath, content] of expectedOutputs) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content, 'utf8');
  }

  return { count: compiledEntries.length };
}

function main(): void {
  const repoRoot = path.resolve(import.meta.dirname, '..');
  const lucideRoot = path.join(repoRoot, 'packages', 'lucide');
  const lucideStaticPkgPath = path.join(
    lucideRoot,
    'node_modules',
    'lucide-static',
    'package.json',
  );
  const lucideStaticPkg = JSON.parse(fs.readFileSync(lucideStaticPkgPath, 'utf8')) as {
    version: string;
  };
  const check = process.argv.includes('--check');
  const result = buildLucidePack({
    recipesDir: path.join(lucideRoot, 'recipes'),
    upstreamIconsDir: path.join(lucideRoot, 'node_modules', 'lucide-static', 'icons'),
    lucideVersion: lucideStaticPkg.version,
    generatedDir: path.join(lucideRoot, 'src', 'generated'),
    svgOutDir: path.join(lucideRoot, 'svg'),
    packageJsonPath: path.join(lucideRoot, 'package.json'),
    check,
  });
  process.stdout.write(
    `[build-lucide] ${check ? 'Verified' : 'Built'} ${result.count} curated Lucide icon(s) (lucide-static@${lucideStaticPkg.version}).\n`,
  );
}

const isEntrypoint =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntrypoint) {
  main();
}
