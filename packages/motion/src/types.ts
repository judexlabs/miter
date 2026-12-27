export type PrimitiveTag = 'path' | 'rect' | 'circle' | 'ellipse' | 'line' | 'polyline' | 'polygon';

export type MotionArchetype =
  | 'swing'
  | 'draw'
  | 'nudge'
  | 'rotate'
  | 'pop'
  | 'semantic'
  | 'ambient';

export type MotionTrigger = 'hover' | 'active' | 'mount' | 'ambient';

export type MotionEasingToken =
  | 'snappy'
  | 'tactile'
  | 'smooth'
  | 'ease-out'
  | 'ease-in-out'
  | 'linear';

export type MotionEasing =
  | MotionEasingToken
  | {
      readonly type: 'cubic-bezier';
      readonly value: readonly [number, number, number, number];
    }
  | {
      readonly type: 'spring';
      readonly visualDuration: number;
      readonly bounce: number;
    }
  | {
      readonly type: 'spring-physics';
      readonly stiffness: number;
      readonly damping: number;
      readonly mass?: number;
    };

export type MotionTarget =
  | { readonly kind: 'root' }
  | { readonly kind: 'index'; readonly index: number; readonly tag?: PrimitiveTag }
  | { readonly kind: 'part'; readonly name: string }
  | { readonly kind: 'all'; readonly staggerMs?: number };

export type TransformOriginKeyword =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

export type TransformOrigin =
  | TransformOriginKeyword
  | { readonly x: number; readonly y: number }
  | { readonly x: number; readonly y: number; readonly space: 'viewBox' };

export interface MotionKeyframe {
  readonly at: number;
  readonly rotate?: number;
  readonly translateX?: number;
  readonly translateY?: number;
  readonly scale?: number;
  readonly scaleX?: number;
  readonly scaleY?: number;
  readonly skewX?: number;
  readonly skewY?: number;
  readonly opacity?: number;
  readonly draw?: number;
  readonly ease?: MotionEasing;
}

export interface MotionTrack {
  readonly part: string;
  readonly target: MotionTarget;
  readonly origin?: TransformOrigin;
  readonly transformBox?: 'fill-box' | 'view-box';
  readonly durationMs?: number;
  readonly delayMs?: number;
  readonly ease?: MotionEasing;
  readonly iterations?: number | 'infinite';
  readonly fillMode?: 'none' | 'forwards' | 'both';
  readonly keyframes: readonly MotionKeyframe[];
}

export interface MotionRecipe {
  readonly version: 1;
  readonly id: string;
  readonly archetype: MotionArchetype;
  readonly description?: string;
  readonly trigger?: MotionTrigger;
  readonly durationMs: number;
  readonly ease?: MotionEasing;
  readonly iterations?: number | 'infinite';
  readonly tracks: readonly MotionTrack[];
}

export type PresetName =
  | 'pop'
  | 'draw'
  | 'nudge-right'
  | 'nudge-left'
  | 'nudge-up'
  | 'nudge-down'
  | 'shake'
  | 'stagger'
  | 'spin'
  | 'pulse';

export type IconNodeTuple = readonly [
  tag: PrimitiveTag,
  attrs: Readonly<Record<string, string | number>>,
];

export type A11yOption =
  | { readonly mode: 'decorative' }
  | { readonly mode: 'informative'; readonly label: string }
  | { readonly mode: 'preserve' };

export interface AnimateSvgOptions {
  readonly trigger?: MotionTrigger;
  readonly parentTriggerSelector?: string | false;
  readonly a11y?: A11yOption;
  readonly normalizePrecision?: boolean;
  readonly scopeId?: string;
}

export interface AnimateIconNodeOptions extends AnimateSvgOptions {
  readonly viewBox?: string;
  readonly size?: number;
  readonly strokeWidth?: number;
  readonly className?: string;
}

export interface BoundPart {
  readonly part: string;
  readonly elementIndices: readonly number[];
}

export interface AnimateSvgResult {
  readonly svg: string;
  readonly scopeId: string;
  readonly recipe: MotionRecipe;
  readonly fingerprint: string;
  readonly boundParts: readonly BoundPart[];
}

export interface CompiledEasing {
  readonly timingFunction: string;
  readonly settlingDurationMs?: number;
}

export type RecipeValidationResult =
  | { readonly ok: true; readonly recipe: MotionRecipe }
  | { readonly ok: false; readonly errors: readonly string[] };

export interface IconPartMetadata {
  readonly index: number;
  readonly tag: PrimitiveTag;
  readonly description: string;
}

export interface IconPackEntry {
  readonly name: string;
  readonly aliases?: readonly string[];
  readonly svg: string;
  readonly recipe: MotionRecipe;
  readonly nodes: readonly IconNodeTuple[];
  readonly parts: Readonly<Record<string, IconPartMetadata>>;
  readonly geometryHash: string;
  readonly animate: (options?: AnimateSvgOptions) => AnimateSvgResult;
}
