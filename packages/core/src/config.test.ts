import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { loadMiterConfig, parseMiterConfig } from './config.js';

describe('loadMiterConfig', () => {
  it('returns default empty config when optional miter.json is absent in cwd', async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'miter-cfg-empty-'));
    try {
      const cfg = await loadMiterConfig(undefined, tempDir);
      expect(cfg).toEqual({ profiles: {}, rules: {}, ignore: [] });
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it('loads and validates valid miter.json with profiles, rules, and ignore', async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'miter-cfg-valid-'));
    try {
      const configPath = path.join(tempDir, 'miter.json');
      await fs.writeFile(
        configPath,
        JSON.stringify({
          profiles: {
            'assets/icons/**/*.svg': 'icon',
            'profile/**/*.svg': 'standalone',
          },
          rules: {
            'miter/core/coordinate-precision': { severity: 'warn', decimals: 2 },
            'miter/core/node-budget': { maxNodes: 24 },
            'miter/diagram/non-scaling-stroke': 'off',
          },
          ignore: ['dist/**', 'node_modules/**'],
        }),
      );

      const cfg = await loadMiterConfig(configPath);
      expect(cfg.profiles).toEqual({
        'assets/icons/**/*.svg': 'icon',
        'profile/**/*.svg': 'standalone',
      });
      expect(cfg.ignore).toEqual(['dist/**', 'node_modules/**']);
      expect(cfg.rules['miter/diagram/non-scaling-stroke']).toBe('off');
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it('rejects missing explicit configPath, unknown profiles, and invalid globs cleanly', async () => {
    await expect(loadMiterConfig('/nonexistent/path/miter.json')).rejects.toThrow();

    expect(() =>
      parseMiterConfig({
        profiles: { 'icons/**/*.svg': 'unknown-profile' },
      }),
    ).toThrow();

    expect(() =>
      parseMiterConfig({
        profiles: { '[unclosed': 'icon' },
      }),
    ).toThrow();

    expect(() =>
      parseMiterConfig({
        ignore: [''],
      }),
    ).toThrow();

    expect(() =>
      parseMiterConfig({
        ignore: ['{bad,glob'],
      }),
    ).toThrow();

    expect(() =>
      parseMiterConfig({
        unknownKey: true,
      }),
    ).toThrow();
  });
});
