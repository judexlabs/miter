import type { MiterProfile } from '@judexlabs/miter-core/types';
import type { Locale } from '@/i18n/locales';
import { toDocsPath } from '@/i18n/urls';

export type FaultKind =
  | 'remove-viewbox'
  | 'hardcode-hex'
  | 'overflow-text'
  | 'strip-reduced-motion';

export interface SandboxDocOptions {
  readonly svg: string;
  readonly mountMode: 'web' | 'standalone';
  readonly theme: 'light' | 'dark';
  readonly reducedMotion: boolean;
  readonly replayNonce: number;
  readonly fitMode?: boolean;
  readonly profile?: MiterProfile;
  readonly zoomPercent?: number;
}

const LIGHT_OKLCH_TOKENS = `
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.965 0 0);
  --secondary-foreground: oklch(0.205 0 0);
  --muted: oklch(0.965 0 0);
  --muted-foreground: oklch(0.52 0 0);
  --accent: oklch(0.955 0 0);
  --accent-foreground: oklch(0.145 0 0);
  --destructive: oklch(0.53 0.195 25);
  --border: oklch(0.91 0 0);
  --input: oklch(0.875 0 0);
  --ring: oklch(0.62 0 0);
  --success: oklch(0.54 0.145 152);
  --warning: oklch(0.66 0.155 75);
  --surface: var(--card);
`;

const DARK_OKLCH_TOKENS = `
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.965 0 0);
  --card: oklch(0.185 0 0);
  --card-foreground: oklch(0.965 0 0);
  --popover: oklch(0.205 0 0);
  --popover-foreground: oklch(0.965 0 0);
  --primary: oklch(0.94 0 0);
  --primary-foreground: oklch(0.16 0 0);
  --secondary: oklch(0.245 0 0);
  --secondary-foreground: oklch(0.965 0 0);
  --muted: oklch(0.245 0 0);
  --muted-foreground: oklch(0.68 0 0);
  --accent: oklch(0.27 0 0);
  --accent-foreground: oklch(0.985 0 0);
  --destructive: oklch(0.66 0.19 25);
  --border: oklch(1 0 0 / 11%);
  --input: oklch(1 0 0 / 16%);
  --ring: oklch(0.58 0 0);
  --success: oklch(0.7 0.145 152);
  --warning: oklch(0.78 0.15 78);
  --surface: var(--card);
`;

export function buildSandboxSrcDoc(options: SandboxDocOptions): string {
  const isDark = options.theme === 'dark';
  const colorScheme = isDark ? 'dark' : 'light';
  const themeTokens =
    options.mountMode === 'web'
      ? `:root { color-scheme: ${colorScheme}; ${isDark ? DARK_OKLCH_TOKENS : LIGHT_OKLCH_TOKENS} }`
      : `:root { color-scheme: ${colorScheme}; }`;
  const canvasStyle =
    options.mountMode === 'web'
      ? 'color: var(--foreground); background: transparent;'
      : isDark
        ? 'color: #f4f5f7; background: transparent;'
        : 'color: #14151a; background: transparent;';
  const reducedMotionCss = options.reducedMotion
    ? '*, *::before, *::after { animation: none !important; transition: none !important; }'
    : '';
  const rootClasses = options.reducedMotion
    ? 'miter-trigger miter-reduced-motion'
    : 'miter-trigger';
  const fitMode = options.fitMode !== false;
  const isSmallIcon = options.profile === 'icon';
  const zoomScale =
    typeof options.zoomPercent === 'number' && options.zoomPercent > 0
      ? options.zoomPercent / 100
      : 1;
  const svgSizingCss = fitMode
    ? isSmallIcon
      ? 'display: block; width: 128px; height: 128px; max-width: 100%; max-height: 100%;'
      : 'display: block; max-width: 100%; max-height: 100%; width: auto; height: auto;'
    : `display: block; ${isSmallIcon ? `width: ${Math.round(96 * zoomScale)}px; height: ${Math.round(96 * zoomScale)}px;` : `transform: scale(${zoomScale}); transform-origin: center;`}`;

  // WHY: Omit allow-scripts on the sandboxed iframe; never include script execution tags.
  return `<!doctype html>
<html lang="en" class="${isDark ? 'dark' : ''}" data-theme="${colorScheme}">
<head>
<meta charset="utf-8">
<style>
${themeTokens}
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  ${canvasStyle}
}
body {
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.miter-stage-root {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.miter-stage-root > svg {
  ${svgSizingCss}
}
${reducedMotionCss}
</style>
</head>
<body>
<div class="${rootClasses} miter-stage-root" data-state="active" data-replay="${options.replayNonce}">${options.svg}</div>
</body>
</html>`;
}

export function injectSampleFault(source: string, fault: FaultKind): string {
  switch (fault) {
    case 'remove-viewbox':
      return source.replace(/\s+viewBox\s*=\s*["'][^"']*["']/i, '');
    case 'hardcode-hex':
      if (/\bfill\s*=\s*["']var\(--[^)]+\)["']/i.test(source)) {
        return source.replace(/\bfill\s*=\s*["']var\(--[^)]+\)["']/i, 'fill="#ff3b30"');
      }
      return source.replace(/<svg\b/i, '<svg fill="#ff3b30"');
    case 'overflow-text':
      if (/<text\b[^>]*>[^<]+<\/text>/i.test(source)) {
        return source.replace(
          /(<text\b[^>]*>)[^<]+(<\/text>)/i,
          '$1Extremely Long Unbounded Label Overflowing Container Bounds$2',
        );
      }
      return source.replace(
        /<\/svg>\s*$/i,
        '  <rect x="40" y="40" width="56" height="32" fill="var(--card)" stroke="var(--foreground)" />\n  <text x="68" y="60" font-size="14" text-anchor="middle" fill="var(--foreground)">Overflowing Container Label</text>\n</svg>',
      );
    case 'strip-reduced-motion':
      if (/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i.test(source)) {
        return source.replace(
          /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/gi,
          '@media (min-width: 99999px)',
        );
      }
      return source.replace(
        /<\/svg>\s*$/i,
        '  <style>.miter-fault-spin { animation: miter-fault-k 1s linear infinite; } @keyframes miter-fault-k { from { opacity: 0.4; } to { opacity: 1; } }</style>\n  <circle class="miter-fault-spin" cx="12" cy="12" r="4" fill="var(--foreground)" />\n</svg>',
      );
  }
}

export function getRuleDocHref(ruleId: string, locale: Locale): string {
  const parts = ruleId.split('/');
  if (parts.length !== 3 || parts[0] !== 'miter') {
    return toDocsPath('rules', locale);
  }
  const category = parts[1] ?? '';
  const slug = parts[2] ?? '';
  const anchor = ruleId.replaceAll('/', '').toLowerCase();
  return `${toDocsPath(`rules/${category}`, locale)}#${anchor || slug}`;
}
