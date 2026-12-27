import type { MiterProfile } from '@judexlabs/miter-core/types';
import rawManifest from '../../../../examples/dist/manifest.json' with { type: 'json' };

interface LocalizedExampleCopy {
  readonly en: string;
  readonly 'zh-cn': string;
}

interface SiteExampleMetrics {
  readonly errors: number;
  readonly warnings: number;
  readonly primitiveCount: number;
  readonly byteSize: number;
  readonly staticRulesChecked: number;
  readonly renderedRulesChecked: number;
  readonly chromeVerified: boolean;
  readonly sha256: string;
}

export interface SiteExample {
  readonly slug: string;
  readonly order: number;
  readonly profile: MiterProfile;
  readonly animated: boolean;
  readonly dualTheme: boolean;
  readonly title: LocalizedExampleCopy;
  readonly summary: LocalizedExampleCopy;
  readonly craftNotes: LocalizedExampleCopy;
  readonly highlightRules: readonly string[];
  readonly viewBox: string;
  readonly aspectRatio: number;
  readonly svg: string;
  readonly darkSvg?: string;
  readonly lucideIcons?: readonly string[];
  readonly metrics: SiteExampleMetrics;
}

interface SiteExamplesManifest {
  readonly schemaVersion: number;
  readonly count: number;
  readonly examples: readonly SiteExample[];
}

export interface BrokenPlaygroundSample {
  readonly slug: string;
  readonly profile: MiterProfile;
  readonly title: LocalizedExampleCopy;
  readonly description: LocalizedExampleCopy;
  readonly svg: string;
}

function asProfile(value: string): MiterProfile {
  switch (value) {
    case 'icon':
    case 'illustration':
    case 'diagram':
    case 'standalone':
      return value;
    default:
      throw new Error(`Unsupported example profile "${value}" in examples manifest.`);
  }
}

export const EXAMPLES_MANIFEST: SiteExamplesManifest = {
  schemaVersion: rawManifest.schemaVersion,
  count: rawManifest.count,
  examples: rawManifest.examples.map((entry) => ({
    slug: entry.slug,
    order: entry.order,
    profile: asProfile(entry.profile),
    animated: entry.animated,
    dualTheme: entry.dualTheme,
    title: entry.title,
    summary: entry.summary,
    craftNotes: entry.craftNotes,
    highlightRules: entry.highlightRules,
    viewBox: entry.viewBox,
    aspectRatio: entry.aspectRatio,
    svg: entry.svg,
    ...('darkSvg' in entry && typeof entry.darkSvg === 'string' ? { darkSvg: entry.darkSvg } : {}),
    ...('lucideIcons' in entry && Array.isArray(entry.lucideIcons)
      ? { lucideIcons: entry.lucideIcons }
      : {}),
    metrics: entry.metrics,
  })),
};

export const BROKEN_PLAYGROUND_SAMPLES: readonly BrokenPlaygroundSample[] = [
  {
    slug: 'broken-diagram',
    profile: 'diagram',
    title: {
      en: 'Flawed Diagram: Overflow & Crossing',
      'zh-cn': '缺陷架构图：文字溢框与连线穿字',
    },
    description: {
      en: 'Missing non-scaling-stroke, high decimal precision, overflowing label, and an edge crossing text.',
      'zh-cn': '缺少 non-scaling-stroke、浮点精度冗余、标签文字溢框且连线直接穿过文字。',
    },
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360.12345 140.98765" width="360" height="140" data-miter-profile="diagram" role="img">
  <title>Broken Pipeline</title>
  <rect x="24.1234" y="36.5678" width="96" height="56" rx="8" fill="var(--card)" stroke="var(--foreground)" stroke-width="2" />
  <text x="72" y="69" text-anchor="middle" fill="var(--foreground)" font-family="sans-serif" font-size="13">Authentication Gateway Service</text>
  <rect x="220" y="36" width="112" height="56" rx="8" fill="var(--card)" stroke="var(--foreground)" stroke-width="2" />
  <text x="276" y="69" text-anchor="middle" fill="var(--foreground)" font-family="sans-serif" font-size="13">Worker Pool</text>
  <line x1="120" y1="64" x2="220" y2="64" stroke="var(--muted-foreground)" stroke-width="2" />
  <text x="170" y="68" text-anchor="middle" fill="var(--foreground)" font-family="monospace" font-size="11">HTTPS RPC</text>
</svg>`,
  },
  {
    slug: 'broken-icon',
    profile: 'icon',
    title: {
      en: 'Flawed Icon: Missing viewBox & Motion Guard',
      'zh-cn': '缺陷图标：缺失 viewBox 与动效降级',
    },
    description: {
      en: 'Hardcoded #hex stroke, missing viewBox, missing transform-box: fill-box, and no reduced-motion guard.',
      'zh-cn':
        '硬编码 #hex 描边、缺少 viewBox、缺少 transform-box: fill-box 与 reduced-motion 降级。',
    },
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke="#ff3b30" stroke-width="2" data-miter-profile="icon">
  <style>
    .bell-swing {
      animation: swing 0.5s ease-in-out;
    }
    @keyframes swing {
      0%, 100% { transform: rotate(0deg); }
      50% { transform: rotate(12deg); }
    }
  </style>
  <path class="bell-swing" d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
</svg>`,
  },
];

export function getExampleBySlug(slug: string): SiteExample | undefined {
  return EXAMPLES_MANIFEST.examples.find((entry) => entry.slug === slug);
}
