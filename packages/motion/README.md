# @judexlabs/miter-motion

Zero-dependency, runtime-neutral (Browser, Edge, Node) declarative SVG motion protocol and pure-SVG animation compiler for [Miter](https://miter.judexlabs.com).

## Features

- **Canonical `MotionRecipe` v1 schema:** Compositor-safe transforms, opacity, and normalized `pathLength="1"` stroke draw keyframes with structured spring/easing curves.
- **Analytic spring-to-CSS solver:** Converts `{ type: 'spring', visualDuration, bounce }` (seconds) and `{ type: 'spring-physics', stiffness, damping, mass }` into compact CSS `linear(...)` timing functions.
- **10 universal presets:** `pop`, `draw`, `nudge-right`, `nudge-left`, `nudge-up`, `nudge-down`, `shake`, `stagger`, `spin`, `pulse`.
- **Deterministic geometry fingerprinting:** Pure-JS synchronous SHA-256 hash normalized to 2 decimal places so raw upstream icon SVGs match curated recipes identically.
- **Miter-compliant pure-SVG output:** Stamps `transform-box: fill-box`, `pathLength="1"`, `data-state="active"` triggers, accessible defaults, and verbatim `@media (prefers-reduced-motion: reduce)` rules.

## Usage

```ts
import { animateSvg } from '@judexlabs/miter-motion';

const result = animateSvg(rawSvg, 'pop', { trigger: 'hover' });
console.log(result.svg);
```

## License

MIT (`LICENSE`). Trademarks reserved (`NOTICE`).
