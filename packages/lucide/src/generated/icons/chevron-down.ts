import { animateSvg } from '@judexlabs/miter-motion';
import type { LucideIconEntry } from '../../types.js';

const RAW_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"m6 9 6 6 6-6\" />\n</svg>";
const RECIPE = {"version":1,"id":"lucide/chevron-down","archetype":"nudge","description":"Crisp downward nudge with soft rebound.","trigger":"hover","durationMs":320,"ease":"tactile","tracks":[{"part":"chevron","target":{"kind":"index","index":0,"tag":"path"},"keyframes":[{"at":0,"translateY":0},{"at":0.45,"translateY":1.9},{"at":0.8,"translateY":-0.3},{"at":1,"translateY":0}]}]} as const;

export const chevronDown: LucideIconEntry = {
  name: "chevron-down",
  aliases: [],
  svg: "<svg\n  class=\"lucide lucide-chevron-down\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n focusable=\"false\" aria-hidden=\"true\" data-miter-scope=\"m-e51bdd\">\n<style data-miter-motion=\"\">\n  svg[data-miter-scope=\"m-e51bdd\"] [data-miter-part=\"chevron\"] { transform-box: fill-box; transform-origin: center; }\n  @keyframes m-e51bdd-chevron-0 {\n    0% { transform: translate(0px, 0px); }\n    45% { transform: translate(0px, 1.9px); }\n    80% { transform: translate(0px, -0.3px); }\n    100% { transform: translate(0px, 0px); }\n  }\n  svg[data-miter-scope=\"m-e51bdd\"]:hover [data-miter-part=\"chevron\"],\n  svg[data-miter-scope=\"m-e51bdd\"]:focus-visible [data-miter-part=\"chevron\"],\n  svg[data-miter-scope=\"m-e51bdd\"][data-state=\"active\"] [data-miter-part=\"chevron\"],\n  .miter-trigger:hover svg[data-miter-scope=\"m-e51bdd\"] [data-miter-part=\"chevron\"],\n  .miter-trigger:focus-visible svg[data-miter-scope=\"m-e51bdd\"] [data-miter-part=\"chevron\"],\n  .miter-trigger[data-state=\"active\"] svg[data-miter-scope=\"m-e51bdd\"] [data-miter-part=\"chevron\"] {\n    transform-box: fill-box;\n    animation: m-e51bdd-chevron-0 320ms linear(0, 0.065, 0.207, 0.371, 0.528, 0.663, 0.771, 0.852, 0.911, 0.951, 0.977, 0.993, 1.002, 1.006, 1.008, 1.007, 1.007, 1.005, 1.004, 1.003, 1) 0ms 1 both;\n  }\n  @media (prefers-reduced-motion: reduce) {\n    svg[data-miter-scope=\"m-e51bdd\"] [data-miter-part=\"chevron\"],\n    svg[data-miter-scope=\"m-e51bdd\"]:hover [data-miter-part=\"chevron\"],\n    svg[data-miter-scope=\"m-e51bdd\"]:focus-visible [data-miter-part=\"chevron\"],\n    svg[data-miter-scope=\"m-e51bdd\"][data-state=\"active\"] [data-miter-part=\"chevron\"],\n    .miter-trigger:hover svg[data-miter-scope=\"m-e51bdd\"] [data-miter-part=\"chevron\"],\n    .miter-trigger:focus-visible svg[data-miter-scope=\"m-e51bdd\"] [data-miter-part=\"chevron\"],\n    .miter-trigger[data-state=\"active\"] svg[data-miter-scope=\"m-e51bdd\"] [data-miter-part=\"chevron\"] {\n      animation: none; transition: none;\n    }\n  }\n</style>\n  <path d=\"m6 9 6 6 6-6\"  data-miter-part=\"chevron\"/>\n</svg>",
  recipe: RECIPE,
  nodes: [["path",{"d":"m6 9 6 6 6-6"}]],
  parts: {"chevron":{"index":0,"tag":"path","description":"Downward chevron"}},
  geometryHash: "68f64a852310e468",
  animate(options) {
    return animateSvg(RAW_SVG, RECIPE, { normalizePrecision: true, ...options });
  },
};

export const icon: LucideIconEntry = chevronDown;
