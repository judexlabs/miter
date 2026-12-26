import type { HarnessDocument, MountMode } from './types.js';

function wrapHtmlHarness(svgSource: string): string {
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="color-scheme" content="light dark">',
    '<title>Miter Render Harness</title>',
    '<style>html, body { margin: 0; color: CanvasText; background: Canvas; }</style>',
    '</head>',
    `<body>${svgSource}</body>`,
    '</html>',
  ].join('\n');
}

export function buildHarnessUrl(svgSource: string, mountMode: MountMode): string {
  if (mountMode === 'standalone') {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgSource)}`;
  }
  return `data:text/html;charset=utf-8,${encodeURIComponent(wrapHtmlHarness(svgSource))}`;
}

export function buildHarnessDocument(svgSource: string, mountMode: MountMode): HarnessDocument {
  return {
    mountMode,
    url: buildHarnessUrl(svgSource, mountMode),
  };
}
