export { animateIconNode, animateSvg } from './compiler.js';
export { compileEasingToCss, EASING_TOKENS } from './easing.js';
export { fingerprintIconNodes, fingerprintSvg, sha256Hex } from './fingerprint.js';
export { getPresetRecipe, PRESET_NAMES } from './presets.js';
export { parseIconPrimitives } from './svg-scanner.js';
export type {
  A11yOption,
  AnimateIconNodeOptions,
  AnimateSvgOptions,
  AnimateSvgResult,
  BoundPart,
  CompiledEasing,
  IconNodeTuple,
  IconPackEntry,
  IconPartMetadata,
  MotionArchetype,
  MotionEasing,
  MotionEasingToken,
  MotionKeyframe,
  MotionRecipe,
  MotionTarget,
  MotionTrack,
  MotionTrigger,
  PresetName,
  PrimitiveTag,
  RecipeValidationResult,
  TransformOrigin,
  TransformOriginKeyword,
} from './types.js';
export { validateRecipe } from './validate.js';
