import type { PrimitiveTag } from './types.js';

export interface ParsedAttr {
  readonly name: string;
  readonly value: string;
  readonly start: number;
  readonly end: number;
  readonly valueStart: number;
  readonly valueEnd: number;
}

export interface ScannedTag {
  readonly tag: string;
  readonly attrs: readonly ParsedAttr[];
  readonly attrMap: Readonly<Record<string, string>>;
  readonly openStart: number;
  readonly openEnd: number;
  readonly closeStart: number;
  readonly closeEnd: number;
  readonly selfClosing: boolean;
  readonly depth: number;
}

export interface ScannedStyleBlock {
  readonly start: number;
  readonly end: number;
  readonly isMiterMotion: boolean;
}

export interface ScannedSvg {
  readonly source: string;
  readonly root: ScannedTag;
  readonly primitives: readonly ScannedTag[];
  readonly directChildren: readonly ScannedTag[];
  readonly miterStyleBlocks: readonly ScannedStyleBlock[];
  readonly existingRootGroup: ScannedTag | null;
  readonly hasTitleElement: boolean;
}

export interface IconPrimitiveInfo {
  readonly index: number;
  readonly tag: PrimitiveTag;
  readonly attrs: Readonly<Record<string, string>>;
}

export interface StringEdit {
  readonly start: number;
  readonly end: number;
  readonly replacement: string;
}
