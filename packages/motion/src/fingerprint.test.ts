import { describe, expect, it } from 'vite-plus/test';
import { fingerprintIconNodes, fingerprintSvg } from './fingerprint.js';
import { normalizeGeometricValue } from './svg-scanner.js';
import type { IconNodeTuple } from './types.js';

const BELL_RAW_3DEC = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bell">
  <path d="M10.268 21a2 2 0 0 0 3.464 0" />
  <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
</svg>`;

const BELL_NORMALIZED_2DEC = `<svg viewBox="0 0 24 24" width="16" height="16" class="w-4 h-4" fill="none" stroke="currentColor">
  <path d="M10.27 21a2 2 0 0 0 3.46 0" />
  <path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 0.74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33" />
</svg>`;

const BELL_NODES: readonly IconNodeTuple[] = [
  ['path', { d: 'M10.268 21a2 2 0 0 0 3.464 0' }],
  [
    'path',
    {
      d: 'M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326',
    },
  ],
];

const CHECK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6 9 17l-5-5"/></svg>`;

describe('fingerprintSvg & fingerprintIconNodes', () => {
  it('returns a deterministic 16-char lowercase hex hash', () => {
    const hash = fingerprintSvg(BELL_RAW_3DEC);
    expect(hash).toMatch(/^[0-9a-f]{16}$/);
    expect(fingerprintSvg(BELL_RAW_3DEC)).toBe(hash);
  });

  it('produces identical hashes for 3-decimal raw Lucide SVGs, 2-decimal normalized SVGs, and IconNode tuples', () => {
    const rawHash = fingerprintSvg(BELL_RAW_3DEC);
    const normHash = fingerprintSvg(BELL_NORMALIZED_2DEC);
    const nodeHash = fingerprintIconNodes(BELL_NODES);
    expect(normHash).toBe(rawHash);
    expect(nodeHash).toBe(rawHash);
  });

  it('distinguishes icons with different geometry', () => {
    expect(fingerprintSvg(CHECK_SVG)).not.toBe(fingerprintSvg(BELL_RAW_3DEC));
  });

  it('preserves separating whitespace between adjacent decimal tokens in SVG path data', () => {
    expect(normalizeGeometricValue('a1.4 1.4 0 0 1 .997.413l3.383')).toBe(
      'a1.4 1.4 0 0 1 1 0.41l3.38',
    );
    expect(normalizeGeometricValue('a.71.71 0 0 0 0')).toBe('a0.71 0.71 0 0 0 0');
    expect(normalizeGeometricValue('c0-1.1.9-2 2-2')).toBe('c0-1.1 0.9-2 2-2');
    expect(normalizeGeometricValue('m6 14 1.5-2.9')).toBe('m6 14 1.5-2.9');
  });
});
