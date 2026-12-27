import { animateSvg } from '@judexlabs/miter-motion';
import type { LucideIconEntry } from '../../types.js';

const RAW_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M21 12a9 9 0 1 1-6.22-8.56\" />\n</svg>";
const RECIPE = {"version":1,"id":"lucide/loader-circle","archetype":"ambient","description":"Ambient continuous spinner arc rotated on canvas center.","trigger":"ambient","durationMs":900,"ease":"linear","iterations":"infinite","tracks":[{"part":"spinner","target":{"kind":"index","index":0,"tag":"path"},"origin":{"x":12,"y":12,"space":"viewBox"},"transformBox":"view-box","keyframes":[{"at":0,"rotate":0},{"at":1,"rotate":360}]}]} as const;

export const loaderCircle: LucideIconEntry = {
  name: "loader-circle",
  aliases: [],
  svg: "<svg\n  class=\"lucide lucide-loader-circle\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n focusable=\"false\" aria-hidden=\"true\" data-motion=\"ambient\" data-miter-scope=\"m-bbdc7b\">\n<style data-miter-motion=\"\">\n  svg[data-miter-scope=\"m-bbdc7b\"] [data-miter-part=\"spinner\"] { transform-box: view-box; transform-origin: 12px 12px; }\n  @keyframes m-bbdc7b-spinner-0 {\n    0% { transform: rotate(0deg); }\n    100% { transform: rotate(360deg); }\n  }\n  svg[data-miter-scope=\"m-bbdc7b\"][data-motion=\"ambient\"] [data-miter-part=\"spinner\"] {\n    transform-box: view-box;\n    animation: m-bbdc7b-spinner-0 900ms linear 0ms infinite none;\n  }\n  @media (prefers-reduced-motion: reduce) {\n    svg[data-miter-scope=\"m-bbdc7b\"] [data-miter-part=\"spinner\"],\n    svg[data-miter-scope=\"m-bbdc7b\"][data-motion=\"ambient\"] [data-miter-part=\"spinner\"] {\n      animation: none; transition: none;\n    }\n  }\n</style>\n  <path d=\"M21 12a9 9 0 1 1-6.22-8.56\"  data-miter-part=\"spinner\"/>\n</svg>",
  recipe: RECIPE,
  nodes: [["path",{"d":"M21 12a9 9 0 1 1-6.22-8.56"}]],
  parts: {"spinner":{"index":0,"tag":"path","description":"Circular spinner arc"}},
  geometryHash: "cd2ca3687d1f27ac",
  animate(options) {
    return animateSvg(RAW_SVG, RECIPE, { normalizePrecision: true, ...options });
  },
};

export const icon: LucideIconEntry = loaderCircle;
