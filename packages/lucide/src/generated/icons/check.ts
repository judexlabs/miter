import { animateSvg } from '@judexlabs/miter-motion';
import type { LucideIconEntry } from '../../types.js';

const RAW_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M20 6 9 17l-5-5\" />\n</svg>";
const RECIPE = {"version":1,"id":"lucide/check","archetype":"draw","description":"Normalized pathLength=\"1\" checkmark stroke draw reveal.","trigger":"hover","durationMs":360,"ease":"smooth","tracks":[{"part":"stroke","target":{"kind":"index","index":0,"tag":"path"},"keyframes":[{"at":0,"opacity":0.4,"draw":0},{"at":0.15,"opacity":1,"draw":0.08},{"at":1,"opacity":1,"draw":1}]}]} as const;

export const check: LucideIconEntry = {
  name: "check",
  aliases: [],
  svg: "<svg\n  class=\"lucide lucide-check\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n focusable=\"false\" aria-hidden=\"true\" data-miter-scope=\"m-8ea81e\">\n<style data-miter-motion=\"\">\n  svg[data-miter-scope=\"m-8ea81e\"] [data-miter-part=\"stroke\"] { stroke-dasharray: 1; stroke-dashoffset: 0; }\n  @keyframes m-8ea81e-stroke-0 {\n    0% { opacity: 0.4; stroke-dashoffset: 1; }\n    15% { opacity: 1; stroke-dashoffset: 0.92; }\n    100% { opacity: 1; stroke-dashoffset: 0; }\n  }\n  svg[data-miter-scope=\"m-8ea81e\"]:hover [data-miter-part=\"stroke\"],\n  svg[data-miter-scope=\"m-8ea81e\"]:focus-visible [data-miter-part=\"stroke\"],\n  svg[data-miter-scope=\"m-8ea81e\"][data-state=\"active\"] [data-miter-part=\"stroke\"],\n  .miter-trigger:hover svg[data-miter-scope=\"m-8ea81e\"] [data-miter-part=\"stroke\"],\n  .miter-trigger:focus-visible svg[data-miter-scope=\"m-8ea81e\"] [data-miter-part=\"stroke\"],\n  .miter-trigger[data-state=\"active\"] svg[data-miter-scope=\"m-8ea81e\"] [data-miter-part=\"stroke\"] {\n    animation: m-8ea81e-stroke-0 360ms cubic-bezier(0.16, 1, 0.3, 1) 0ms 1 both;\n  }\n  @media (prefers-reduced-motion: reduce) {\n    svg[data-miter-scope=\"m-8ea81e\"] [data-miter-part=\"stroke\"],\n    svg[data-miter-scope=\"m-8ea81e\"]:hover [data-miter-part=\"stroke\"],\n    svg[data-miter-scope=\"m-8ea81e\"]:focus-visible [data-miter-part=\"stroke\"],\n    svg[data-miter-scope=\"m-8ea81e\"][data-state=\"active\"] [data-miter-part=\"stroke\"],\n    .miter-trigger:hover svg[data-miter-scope=\"m-8ea81e\"] [data-miter-part=\"stroke\"],\n    .miter-trigger:focus-visible svg[data-miter-scope=\"m-8ea81e\"] [data-miter-part=\"stroke\"],\n    .miter-trigger[data-state=\"active\"] svg[data-miter-scope=\"m-8ea81e\"] [data-miter-part=\"stroke\"] {\n      animation: none; transition: none; stroke-dashoffset: 0;\n    }\n  }\n</style>\n  <path d=\"M20 6 9 17l-5-5\"  pathLength=\"1\" data-miter-part=\"stroke\"/>\n</svg>",
  recipe: RECIPE,
  nodes: [["path",{"d":"M20 6 9 17l-5-5"}]],
  parts: {"stroke":{"index":0,"tag":"path","description":"Checkmark stroke"}},
  geometryHash: "2291f2129261ba18",
  animate(options) {
    return animateSvg(RAW_SVG, RECIPE, { normalizePrecision: true, ...options });
  },
};

export const icon: LucideIconEntry = check;
