# @judexlabs/miter-lucide

Curated, Miter-verified pure-SVG animated [Lucide](https://lucide.dev) icons powered by [`@judexlabs/miter-motion`](https://miter.judexlabs.com/docs/icon-motion).

Every icon recipe is verified against Miter's static `icon` profile (0 errors, 0 warnings) and multi-frame headless Chrome animation probes (`MTR-MOTION-001`, `MTR-MOTION-002`, `MTR-MOTION-003`).

## Usage

```ts
// Tree-shakeable single icon import
import { bell } from '@judexlabs/miter-lucide/bell';

// Or auto-match a raw Lucide SVG by geometry fingerprint
import { animateLucideSvg } from '@judexlabs/miter-lucide';

const result = animateLucideSvg(rawBellSvg, { trigger: 'hover' });
// result.match === 'curated', result.iconName === 'bell'
```

Raw compiled `.svg` assets are available at `@judexlabs/miter-lucide/svg/<name>.svg`, and the canonical catalog manifest is exported at `@judexlabs/miter-lucide/manifest.json`.

## License

MIT for Miter recipes, compiler, and runtime code; ISC / MIT for upstream Lucide / Feather icon geometry (`LICENSE`, `NOTICE`).
