import type {
  AnimateSvgOptions,
  AnimateSvgResult,
  IconNodeTuple,
  IconPackEntry,
  IconPartMetadata,
  MotionArchetype,
  MotionRecipe,
  PresetName,
} from '@judexlabs/miter-motion';

export interface LucideRecipeFile {
  readonly version: 1;
  readonly pack: 'lucide';
  readonly icon: string;
  readonly aliases?: readonly string[];
  readonly lucideVersion: string;
  readonly geometryHash: string;
  readonly parts: Readonly<Record<string, IconPartMetadata>>;
  readonly recipe: MotionRecipe;
}

export interface LucideIconMeta {
  readonly name: string;
  readonly aliases: readonly string[];
  readonly archetype: MotionArchetype;
  readonly description: string;
  readonly geometryHash: string;
}

export interface LucideManifestIcon extends LucideIconMeta {
  readonly svg: string;
  readonly nodes: readonly IconNodeTuple[];
  readonly parts: Readonly<Record<string, IconPartMetadata>>;
  readonly recipe: MotionRecipe;
}

export interface LucideManifest {
  readonly schemaVersion: 1;
  readonly pack: 'lucide';
  readonly lucideVersion: string;
  readonly count: number;
  readonly icons: readonly LucideManifestIcon[];
}

export interface AnimateLucideOptions extends AnimateSvgOptions {
  readonly fallbackPreset?: PresetName | false;
}

export interface AnimateLucideResult extends AnimateSvgResult {
  readonly match: 'curated' | 'fallback';
  readonly iconName: string | null;
}

export type LucideIconEntry = IconPackEntry;
