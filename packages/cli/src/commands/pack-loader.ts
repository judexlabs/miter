import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AnimateSvgOptions, AnimateSvgResult, IconPackEntry } from '@judexlabs/miter-motion';

const SHORT_PACK_RE = /^[a-z0-9][a-z0-9-]*$/;
const SCOPED_PACK_RE = /^@[a-z0-9-]+\/[a-z0-9][a-z0-9-]*$/;
const ICON_NAME_RE = /^[a-z0-9][a-z0-9-]*$/;

interface GenericIconPackModule {
  getIcon?: (name: string) => IconPackEntry | undefined;
  animatePackSvg?: (svgOrName: string, options?: AnimateSvgOptions) => AnimateSvgResult | null;
}

export function normalizePackPackageName(pack: string): string {
  const trimmed = pack.trim();
  if (SHORT_PACK_RE.test(trimmed)) {
    return `@judexlabs/miter-${trimmed}`;
  }
  if (SCOPED_PACK_RE.test(trimmed)) {
    return trimmed;
  }
  throw new Error(
    `Invalid pack name "${pack}". Expected a short name like "icons" or scoped package like "@scope/miter-pack".`,
  );
}

function findPackageDir(pkgName: string, startDir: string): string | null {
  let current = path.resolve(startDir);
  while (true) {
    const candidate = path.join(current, 'node_modules', ...pkgName.split('/'));
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      return candidate;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return null;
    }
    current = parent;
  }
}

function resolveExportEntry(
  exportsField: unknown,
  subpath: string,
  mainFallback?: unknown,
): string | null {
  const pickCondition = (target: unknown): string | null => {
    if (typeof target === 'string') return target;
    if (target && typeof target === 'object' && !Array.isArray(target)) {
      const record = target as Record<string, unknown>;
      for (const cond of ['import', 'default', 'node', 'module']) {
        const val = record[cond];
        if (typeof val === 'string') return val;
      }
    }
    return null;
  };

  if (exportsField && typeof exportsField === 'object' && !Array.isArray(exportsField)) {
    const record = exportsField as Record<string, unknown>;
    if (subpath in record) {
      return pickCondition(record[subpath]);
    }
  }
  if (subpath === '.' && typeof mainFallback === 'string') {
    return mainFallback;
  }
  return null;
}

export async function loadPackIcon(
  pack: string,
  iconName: string,
  cwd = process.cwd(),
): Promise<IconPackEntry> {
  const pkgName = normalizePackPackageName(pack);
  if (!ICON_NAME_RE.test(iconName)) {
    throw new Error(`Invalid icon name "${iconName}". Expected lowercase kebab-case.`);
  }

  const pkgDir = findPackageDir(pkgName, cwd);
  if (!pkgDir) {
    throw new Error(
      `Icon pack "${pkgName}" is not installed. Install ${pkgName} in your workspace to use --pack ${pack}.`,
    );
  }

  const pkgJson = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')) as {
    exports?: unknown;
    main?: unknown;
  };

  let subpathReason = 'no matching subpath export';
  const subpathRel = resolveExportEntry(pkgJson.exports, `./${iconName}`);
  if (subpathRel) {
    try {
      const mod = (await import(pathToFileURL(path.resolve(pkgDir, subpathRel)).href)) as {
        icon?: IconPackEntry;
        default?: IconPackEntry;
      };
      const entry = mod.icon ?? mod.default;
      if (entry && typeof entry.svg === 'string' && typeof entry.animate === 'function') {
        return entry;
      }
      subpathReason = `subpath "./${iconName}" did not export an icon entry`;
    } catch (error) {
      subpathReason = error instanceof Error ? error.message : String(error);
    }
  }

  const rootRel = resolveExportEntry(pkgJson.exports, '.', pkgJson.main);
  if (!rootRel) {
    throw new Error(
      `Icon pack "${pkgName}" does not declare a root ESM export (${subpathReason}).`,
    );
  }

  const rootMod = (await import(
    pathToFileURL(path.resolve(pkgDir, rootRel)).href
  )) as GenericIconPackModule;
  const fromRoot = rootMod.getIcon?.(iconName);
  if (fromRoot) {
    return fromRoot;
  }
  throw new Error(`Icon "${iconName}" was not found in pack "${pkgName}" (${subpathReason}).`);
}
