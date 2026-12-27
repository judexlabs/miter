import type { MotionArchetype } from '@judexlabs/miter-motion';
import rawManifest from '../../../../packages/lucide/src/generated/manifest.json' with { type: 'json' };

export interface SiteLucidePart {
  readonly index: number;
  readonly tag: string;
  readonly description: string;
}

export interface SiteLucideIcon {
  readonly name: string;
  readonly aliases: readonly string[];
  readonly archetype: MotionArchetype;
  readonly description: string;
  readonly geometryHash: string;
  readonly svg: string;
  readonly parts: Readonly<Record<string, SiteLucidePart>>;
  readonly recipe: Readonly<Record<string, unknown>>;
}

export interface SiteLucideManifest {
  readonly schemaVersion: number;
  readonly pack: string;
  readonly lucideVersion: string;
  readonly count: number;
  readonly icons: readonly SiteLucideIcon[];
}

function asArchetype(value: string): MotionArchetype {
  switch (value) {
    case 'swing':
    case 'draw':
    case 'nudge':
    case 'rotate':
    case 'pop':
    case 'semantic':
    case 'ambient':
      return value;
    default:
      throw new Error(`Unsupported icon archetype "${value}" in Lucide manifest.`);
  }
}

function normalizeParts(raw: Record<string, unknown>): Record<string, SiteLucidePart> {
  const result: Record<string, SiteLucidePart> = {};
  for (const [key, entry] of Object.entries(raw)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const record = entry as Record<string, unknown>;
    if (
      typeof record['index'] === 'number' &&
      typeof record['tag'] === 'string' &&
      typeof record['description'] === 'string'
    ) {
      result[key] = {
        index: record['index'],
        tag: record['tag'],
        description: record['description'],
      };
    }
  }
  return result;
}

export const LUCIDE_MANIFEST: SiteLucideManifest = {
  schemaVersion: rawManifest.schemaVersion,
  pack: rawManifest.pack,
  lucideVersion: rawManifest.lucideVersion,
  count: rawManifest.count,
  icons: rawManifest.icons.map((entry) => ({
    name: entry.name,
    aliases: entry.aliases,
    archetype: asArchetype(entry.archetype),
    description: entry.description,
    geometryHash: entry.geometryHash,
    svg: entry.svg,
    parts: normalizeParts(entry.parts),
    recipe: entry.recipe,
  })),
};
