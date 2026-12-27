import type { LucideIconEntry, LucideIconMeta } from '../types.js';
import { icon as arrowRight } from './icons/arrow-right.js';
import { icon as arrowUpRight } from './icons/arrow-up-right.js';
import { icon as bell } from './icons/bell.js';
import { icon as checkCheck } from './icons/check-check.js';
import { icon as check } from './icons/check.js';
import { icon as chevronDown } from './icons/chevron-down.js';
import { icon as compass } from './icons/compass.js';
import { icon as copy } from './icons/copy.js';
import { icon as download } from './icons/download.js';
import { icon as externalLink } from './icons/external-link.js';
import { icon as eye } from './icons/eye.js';
import { icon as folderOpen } from './icons/folder-open.js';
import { icon as heart } from './icons/heart.js';
import { icon as loaderCircle } from './icons/loader-circle.js';
import { icon as lockOpen } from './icons/lock-open.js';
import { icon as lock } from './icons/lock.js';
import { icon as mail } from './icons/mail.js';
import { icon as penLine } from './icons/pen-line.js';
import { icon as plus } from './icons/plus.js';
import { icon as refreshCw } from './icons/refresh-cw.js';
import { icon as search } from './icons/search.js';
import { icon as send } from './icons/send.js';
import { icon as settings } from './icons/settings.js';
import { icon as slidersHorizontal } from './icons/sliders-horizontal.js';
import { icon as sparkles } from './icons/sparkles.js';
import { icon as star } from './icons/star.js';
import { icon as sun } from './icons/sun.js';
import { icon as thumbsUp } from './icons/thumbs-up.js';
import { icon as trash } from './icons/trash.js';
import { icon as upload } from './icons/upload.js';
import { icon as volume2 } from './icons/volume-2.js';
import { icon as x } from './icons/x.js';

export const LUCIDE_ICONS: Readonly<Record<string, LucideIconEntry>> = {
  "arrow-right": arrowRight,
  "arrow-up-right": arrowUpRight,
  "bell": bell,
  "check-check": checkCheck,
  "check": check,
  "chevron-down": chevronDown,
  "compass": compass,
  "copy": copy,
  "download": download,
  "external-link": externalLink,
  "eye": eye,
  "folder-open": folderOpen,
  "heart": heart,
  "loader-circle": loaderCircle,
  "lock-open": lockOpen,
  "lock": lock,
  "mail": mail,
  "pen-line": penLine,
  "plus": plus,
  "refresh-cw": refreshCw,
  "search": search,
  "send": send,
  "settings": settings,
  "sliders-horizontal": slidersHorizontal,
  "sparkles": sparkles,
  "star": star,
  "sun": sun,
  "thumbs-up": thumbsUp,
  "trash": trash,
  "upload": upload,
  "volume-2": volume2,
  "x": x,
};

export const LUCIDE_ALIASES: Readonly<Record<string, string>> = {
  "trash-2": "trash",
};

export const LUCIDE_FINGERPRINTS: Readonly<Record<string, string>> = {
  "c8a69d043e3833db": "arrow-right",
  "58b23e03895b14e5": "arrow-up-right",
  "7aa02721f073df29": "bell",
  "7fb745c2440c22d4": "check-check",
  "2291f2129261ba18": "check",
  "68f64a852310e468": "chevron-down",
  "0099880914206b2a": "compass",
  "a3a693867b629f02": "copy",
  "e4f2b6a0a8218c9c": "download",
  "15aa58a8d4f96efb": "external-link",
  "8f373ab00301131c": "eye",
  "f16dd60c5d5f9c97": "folder-open",
  "81614e9b9ca77277": "heart",
  "cd2ca3687d1f27ac": "loader-circle",
  "3b3df9d5490580a4": "lock-open",
  "af0b2b9bf61c52d6": "lock",
  "cc6056d5c4282559": "mail",
  "ce10c41eb672ec1f": "pen-line",
  "a896f1f1b2b99895": "plus",
  "0e4720728134f805": "refresh-cw",
  "3b68c532c76b2e70": "search",
  "85ed33269c4db7ad": "send",
  "7a081cadde876a5e": "settings",
  "e5869f6ac36ec76c": "sliders-horizontal",
  "760a3649c5903ec7": "sparkles",
  "47d1b2cf2a95044c": "star",
  "7a478d438e7a1704": "sun",
  "b5151f4e231b8eb7": "thumbs-up",
  "7369e213164c3a1f": "trash",
  "9bb96f9891b23475": "upload",
  "8c1f1e08c6682cde": "volume-2",
  "8330ce3c7b600c81": "x",
};

export const LUCIDE_META: readonly LucideIconMeta[] = [
  { name: "arrow-right", aliases: [], archetype: "nudge", description: "Elastic shaft-and-head directional nudge to the right.", geometryHash: "c8a69d043e3833db" },
  { name: "arrow-up-right", aliases: [], archetype: "nudge", description: "Diagonal up-right nudge with staggered head follow-through.", geometryHash: "58b23e03895b14e5" },
  { name: "bell", aliases: [], archetype: "swing", description: "Anchored bell dome swing with delayed clapper follow-through.", geometryHash: "7aa02721f073df29" },
  { name: "check-check", aliases: [], archetype: "draw", description: "Staggered double-checkmark stroke draw reveal.", geometryHash: "7fb745c2440c22d4" },
  { name: "check", aliases: [], archetype: "draw", description: "Normalized pathLength=\"1\" checkmark stroke draw reveal.", geometryHash: "2291f2129261ba18" },
  { name: "chevron-down", aliases: [], archetype: "nudge", description: "Crisp downward nudge with soft rebound.", geometryHash: "68f64a852310e468" },
  { name: "compass", aliases: [], archetype: "rotate", description: "Compass needle seeks north with damped oscillation inside the bezel.", geometryHash: "0099880914206b2a" },
  { name: "copy", aliases: [], archetype: "pop", description: "Front and back sheets gently fan apart to signal duplication.", geometryHash: "a3a693867b629f02" },
  { name: "download", aliases: [], archetype: "nudge", description: "Arrow dips downward toward the tray with a subtle catch settle.", geometryHash: "e4f2b6a0a8218c9c" },
  { name: "external-link", aliases: [], archetype: "nudge", description: "Arrow nudges out of the frame while the container subtly anchors.", geometryHash: "15aa58a8d4f96efb" },
  { name: "eye", aliases: [], archetype: "semantic", description: "Smooth single eye blink compressing both lid and pupil.", geometryHash: "8f373ab00301131c" },
  { name: "folder-open", aliases: [], archetype: "swing", description: "Subtle hinge lean and lift around the folder base.", geometryHash: "f16dd60c5d5f9c97" },
  { name: "heart", aliases: [], archetype: "pop", description: "Subtle tactile double-beat heart pulse.", geometryHash: "81614e9b9ca77277" },
  { name: "loader-circle", aliases: [], archetype: "ambient", description: "Ambient continuous spinner arc rotated on canvas center.", geometryHash: "cd2ca3687d1f27ac" },
  { name: "lock-open", aliases: [], archetype: "swing", description: "Unlocked shackle springs upward with a slight pivot tilt.", geometryHash: "3b3df9d5490580a4" },
  { name: "lock", aliases: [], archetype: "swing", description: "Shackle tugs up and clicks firmly into the lock body.", geometryHash: "af0b2b9bf61c52d6" },
  { name: "mail", aliases: [], archetype: "semantic", description: "Envelope flap compresses upward as the body gently settles.", geometryHash: "cc6056d5c4282559" },
  { name: "pen-line", aliases: [], archetype: "draw", description: "Pen nib gestures while the baseline stroke draws in.", geometryHash: "ce10c41eb672ec1f" },
  { name: "plus", aliases: [], archetype: "draw", description: "Staggered horizontal-then-vertical plus draw reveal.", geometryHash: "a896f1f1b2b99895" },
  { name: "refresh-cw", aliases: [], archetype: "rotate", description: "Precision 180-degree clockwise refresh spin around canvas center.", geometryHash: "0e4720728134f805" },
  { name: "search", aliases: [], archetype: "semantic", description: "Subtle scanning sweep of the magnifying glass.", geometryHash: "3b68c532c76b2e70" },
  { name: "send", aliases: [], archetype: "nudge", description: "Subtle up-right launch glide on the paper plane.", geometryHash: "85ed33269c4db7ad" },
  { name: "settings", aliases: [], archetype: "rotate", description: "Canvas-centered quarter-turn gear rotation.", geometryHash: "7a081cadde876a5e" },
  { name: "sliders-horizontal", aliases: [], archetype: "semantic", description: "Slider knobs glide subtly along their tracks in staggered rhythm.", geometryHash: "e5869f6ac36ec76c" },
  { name: "sparkles", aliases: [], archetype: "pop", description: "Main sparkle pops while satellite glints twinkle in stagger.", geometryHash: "760a3649c5903ec7" },
  { name: "star", aliases: [], archetype: "pop", description: "Tactile pop paired with a tiny playful tilt.", geometryHash: "47d1b2cf2a95044c" },
  { name: "sun", aliases: [], archetype: "rotate", description: "Sun rays rotate 45 degrees around center while the core gently breathes.", geometryHash: "7a478d438e7a1704" },
  { name: "thumbs-up", aliases: [], archetype: "pop", description: "Energetic upward wrist tilt and settle.", geometryHash: "b5151f4e231b8eb7" },
  { name: "trash", aliases: ["trash-2"], archetype: "swing", description: "Lid lifts and hinges open while the bin body stays grounded.", geometryHash: "7369e213164c3a1f" },
  { name: "upload", aliases: [], archetype: "nudge", description: "Arrow lifts cleanly away from the grounded tray.", geometryHash: "9bb96f9891b23475" },
  { name: "volume-2", aliases: [], archetype: "semantic", description: "Speaker cone pulses while sound waves ripple outward in stagger.", geometryHash: "8c1f1e08c6682cde" },
  { name: "x", aliases: [], archetype: "draw", description: "Staggered cross-stroke draw reveal.", geometryHash: "8330ce3c7b600c81" },
];
