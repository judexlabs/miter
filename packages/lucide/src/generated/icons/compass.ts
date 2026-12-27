import { animateSvg } from '@judexlabs/miter-motion';
import type { LucideIconEntry } from '../../types.js';

const RAW_SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <circle cx=\"12\" cy=\"12\" r=\"10\" />\n  <path d=\"m16.24 7.76-1.8 5.41a2 2 0 0 1-1.26 1.26L7.76 16.24l1.8-5.41a2 2 0 0 1 1.26-1.26z\" />\n</svg>";
const RECIPE = {"version":1,"id":"lucide/compass","archetype":"rotate","description":"Compass needle seeks north with damped oscillation inside the bezel.","trigger":"hover","durationMs":520,"ease":"smooth","tracks":[{"part":"needle","target":{"kind":"index","index":1,"tag":"path"},"origin":"center","keyframes":[{"at":0,"rotate":0},{"at":0.3,"rotate":28},{"at":0.65,"rotate":-14},{"at":0.85,"rotate":5},{"at":1,"rotate":0}]}]} as const;

export const compass: LucideIconEntry = {
  name: "compass",
  aliases: [],
  svg: "<svg\n  class=\"lucide lucide-compass\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n focusable=\"false\" aria-hidden=\"true\" data-miter-scope=\"m-520e2c\">\n<style data-miter-motion=\"\">\n  svg[data-miter-scope=\"m-520e2c\"] [data-miter-part=\"needle\"] { transform-box: fill-box; transform-origin: center; }\n  @keyframes m-520e2c-needle-0 {\n    0% { transform: rotate(0deg); }\n    30% { transform: rotate(28deg); }\n    65% { transform: rotate(-14deg); }\n    85% { transform: rotate(5deg); }\n    100% { transform: rotate(0deg); }\n  }\n  svg[data-miter-scope=\"m-520e2c\"]:hover [data-miter-part=\"needle\"],\n  svg[data-miter-scope=\"m-520e2c\"]:focus-visible [data-miter-part=\"needle\"],\n  svg[data-miter-scope=\"m-520e2c\"][data-state=\"active\"] [data-miter-part=\"needle\"],\n  .miter-trigger:hover svg[data-miter-scope=\"m-520e2c\"] [data-miter-part=\"needle\"],\n  .miter-trigger:focus-visible svg[data-miter-scope=\"m-520e2c\"] [data-miter-part=\"needle\"],\n  .miter-trigger[data-state=\"active\"] svg[data-miter-scope=\"m-520e2c\"] [data-miter-part=\"needle\"] {\n    transform-box: fill-box;\n    animation: m-520e2c-needle-0 520ms cubic-bezier(0.16, 1, 0.3, 1) 0ms 1 both;\n  }\n  @media (prefers-reduced-motion: reduce) {\n    svg[data-miter-scope=\"m-520e2c\"] [data-miter-part=\"needle\"],\n    svg[data-miter-scope=\"m-520e2c\"]:hover [data-miter-part=\"needle\"],\n    svg[data-miter-scope=\"m-520e2c\"]:focus-visible [data-miter-part=\"needle\"],\n    svg[data-miter-scope=\"m-520e2c\"][data-state=\"active\"] [data-miter-part=\"needle\"],\n    .miter-trigger:hover svg[data-miter-scope=\"m-520e2c\"] [data-miter-part=\"needle\"],\n    .miter-trigger:focus-visible svg[data-miter-scope=\"m-520e2c\"] [data-miter-part=\"needle\"],\n    .miter-trigger[data-state=\"active\"] svg[data-miter-scope=\"m-520e2c\"] [data-miter-part=\"needle\"] {\n      animation: none; transition: none;\n    }\n  }\n</style>\n  <circle cx=\"12\" cy=\"12\" r=\"10\" />\n  <path d=\"m16.24 7.76-1.8 5.41a2 2 0 0 1-1.26 1.26L7.76 16.24l1.8-5.41a2 2 0 0 1 1.26-1.26z\"  data-miter-part=\"needle\"/>\n</svg>",
  recipe: RECIPE,
  nodes: [["circle",{"cx":"12","cy":"12","r":"10"}],["path",{"d":"m16.24 7.76-1.8 5.41a2 2 0 0 1-1.26 1.26L7.76 16.24l1.8-5.41a2 2 0 0 1 1.26-1.26z"}]],
  parts: {"ring":{"index":0,"tag":"circle","description":"Outer compass bezel"},"needle":{"index":1,"tag":"path","description":"Compass pointer needle"}},
  geometryHash: "0099880914206b2a",
  animate(options) {
    return animateSvg(RAW_SVG, RECIPE, { normalizePrecision: true, ...options });
  },
};

export const icon: LucideIconEntry = compass;
