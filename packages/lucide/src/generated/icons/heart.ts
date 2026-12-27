import { animateSvg } from '@judexlabs/miter-motion';
import type { LucideIconEntry } from '../../types.js';

const RAW_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M2 9.5a5.5 5.5 0 0 1 9.59-3.68 0.56 0.56 0 0 0 0.82 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.49 5.31a2 2 0 0 1-3 0.02L5 15c-1.5-1.5-3-3.2-3-5.5\" />\n</svg>";
const RECIPE = {"version":1,"id":"lucide/heart","archetype":"pop","description":"Subtle tactile double-beat heart pulse.","trigger":"hover","durationMs":480,"ease":"tactile","tracks":[{"part":"heart","target":{"kind":"index","index":0,"tag":"path"},"origin":"center","keyframes":[{"at":0,"scale":1},{"at":0.25,"scale":1.1},{"at":0.5,"scale":0.96},{"at":0.72,"scale":1.06},{"at":1,"scale":1}]}]} as const;

export const heart: LucideIconEntry = {
  name: "heart",
  aliases: [],
  svg: "<svg\n  class=\"lucide lucide-heart\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n focusable=\"false\" aria-hidden=\"true\" data-miter-scope=\"m-692d20\">\n<style data-miter-motion=\"\">\n  svg[data-miter-scope=\"m-692d20\"] [data-miter-part=\"heart\"] { transform-box: fill-box; transform-origin: center; }\n  @keyframes m-692d20-heart-0 {\n    0% { transform: scale(1); }\n    25% { transform: scale(1.1); }\n    50% { transform: scale(0.96); }\n    72% { transform: scale(1.06); }\n    100% { transform: scale(1); }\n  }\n  svg[data-miter-scope=\"m-692d20\"]:hover [data-miter-part=\"heart\"],\n  svg[data-miter-scope=\"m-692d20\"]:focus-visible [data-miter-part=\"heart\"],\n  svg[data-miter-scope=\"m-692d20\"][data-state=\"active\"] [data-miter-part=\"heart\"],\n  .miter-trigger:hover svg[data-miter-scope=\"m-692d20\"] [data-miter-part=\"heart\"],\n  .miter-trigger:focus-visible svg[data-miter-scope=\"m-692d20\"] [data-miter-part=\"heart\"],\n  .miter-trigger[data-state=\"active\"] svg[data-miter-scope=\"m-692d20\"] [data-miter-part=\"heart\"] {\n    transform-box: fill-box;\n    animation: m-692d20-heart-0 480ms linear(0, 0.065, 0.207, 0.371, 0.528, 0.663, 0.771, 0.852, 0.911, 0.951, 0.977, 0.993, 1.002, 1.006, 1.008, 1.007, 1.007, 1.005, 1.004, 1.003, 1) 0ms 1 both;\n  }\n  @media (prefers-reduced-motion: reduce) {\n    svg[data-miter-scope=\"m-692d20\"] [data-miter-part=\"heart\"],\n    svg[data-miter-scope=\"m-692d20\"]:hover [data-miter-part=\"heart\"],\n    svg[data-miter-scope=\"m-692d20\"]:focus-visible [data-miter-part=\"heart\"],\n    svg[data-miter-scope=\"m-692d20\"][data-state=\"active\"] [data-miter-part=\"heart\"],\n    .miter-trigger:hover svg[data-miter-scope=\"m-692d20\"] [data-miter-part=\"heart\"],\n    .miter-trigger:focus-visible svg[data-miter-scope=\"m-692d20\"] [data-miter-part=\"heart\"],\n    .miter-trigger[data-state=\"active\"] svg[data-miter-scope=\"m-692d20\"] [data-miter-part=\"heart\"] {\n      animation: none; transition: none;\n    }\n  }\n</style>\n  <path d=\"M2 9.5a5.5 5.5 0 0 1 9.59-3.68 0.56 0.56 0 0 0 0.82 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.49 5.31a2 2 0 0 1-3 0.02L5 15c-1.5-1.5-3-3.2-3-5.5\"  data-miter-part=\"heart\"/>\n</svg>",
  recipe: RECIPE,
  nodes: [["path",{"d":"M2 9.5a5.5 5.5 0 0 1 9.59-3.68 0.56 0.56 0 0 0 0.82 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.49 5.31a2 2 0 0 1-3 0.02L5 15c-1.5-1.5-3-3.2-3-5.5"}]],
  parts: {"heart":{"index":0,"tag":"path","description":"Heart outline"}},
  geometryHash: "81614e9b9ca77277",
  animate(options) {
    return animateSvg(RAW_SVG, RECIPE, { normalizePrecision: true, ...options });
  },
};

export const icon: LucideIconEntry = heart;
