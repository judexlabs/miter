import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vite-plus/test';

const CLI_ENTRY = path.resolve(import.meta.dirname, '..', 'dist', 'cli.js');
const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miter-cli-test-'));
  tempDirs.push(dir);
  return dir;
}

function runCli(
  args: readonly string[],
  options: { cwd?: string; env?: Record<string, string | undefined> } = {},
) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (options.env) {
    for (const [key, value] of Object.entries(options.env)) {
      if (value === undefined) {
        delete env[key];
      } else {
        env[key] = value;
      }
    }
  }
  return spawnSync(process.execPath, [CLI_ENTRY, ...args], {
    cwd: options.cwd,
    env,
    encoding: 'utf8',
    timeout: 30_000,
  });
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

const CLEAN_ICON_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">',
  '  <path d="M4 12h16" stroke="currentColor" stroke-width="2" />',
  '</svg>',
  '',
].join('\n');

const MISSING_VIEWBOX_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" aria-hidden="true" focusable="false">',
  '  <path d="M4 12h16" stroke="currentColor" stroke-width="2" />',
  '</svg>',
  '',
].join('\n');

const MALFORMED_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect></svg>';

const SYSTEM_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const HAS_SYSTEM_CHROME = fs.existsSync(SYSTEM_CHROME);

describe('miter CLI (bundled dist/cli.js)', () => {
  it('bundles @judexlabs/miter-core and @judexlabs/miter-renderer inline', () => {
    expect(fs.existsSync(CLI_ENTRY)).toBe(true);
    const bundle = fs.readFileSync(CLI_ENTRY, 'utf8');
    expect(bundle.startsWith('#!/usr/bin/env node')).toBe(true);
    expect(bundle).not.toMatch(/from\s+["']@judexlabs\/miter-(core|renderer)/);
  });

  it('exits 2 and emits MTR-PARSE-001 for malformed SVG', () => {
    const dir = makeTempDir();
    const file = path.join(dir, 'broken.svg');
    fs.writeFileSync(file, MALFORMED_SVG, 'utf8');

    const compact = runCli(['check', file, '--static-only']);
    expect(compact.status).toBe(2);
    expect(`${compact.stdout}${compact.stderr}`).toContain('MTR-PARSE-001');

    const jsonRes = runCli(['check', file, '--static-only', '--format', 'json']);
    expect(jsonRes.status).toBe(2);
    const payload = JSON.parse(jsonRes.stdout) as {
      fatal: Array<{ code: string; file: string }>;
    };
    expect(payload.fatal.some((item) => item.code === 'MTR-PARSE-001')).toBe(true);
  });

  it('exits 2 and emits MTR-ENV-001 for --rendered and --strict-env when Chrome is unavailable', () => {
    const dir = makeTempDir();
    const file = path.join(dir, 'clean.svg');
    fs.writeFileSync(file, CLEAN_ICON_SVG, 'utf8');

    const renderedRes = runCli(['check', file, '--rendered', '--format', 'json'], {
      env: { MITER_CHROME_PATH: '/nonexistent/chrome' },
    });
    expect(renderedRes.status).toBe(2);
    const renderedPayload = JSON.parse(renderedRes.stdout) as {
      fatal: Array<{ code: string }>;
    };
    expect(renderedPayload.fatal.some((item) => item.code === 'MTR-ENV-001')).toBe(true);

    const strictRes = runCli(['check', file, '--strict-env'], {
      env: { MITER_CHROME_PATH: '/nonexistent/chrome' },
    });
    expect(strictRes.status).toBe(2);
    expect(`${strictRes.stdout}${strictRes.stderr}`).toContain('MTR-ENV-001');
  });

  it('surfaces MTR-PARSE-001 before MTR-ENV-001 for malformed SVG under --rendered when Chrome is unavailable', () => {
    const dir = makeTempDir();
    const file = path.join(dir, 'broken.svg');
    fs.writeFileSync(file, MALFORMED_SVG, 'utf8');

    const res = runCli(['check', file, '--rendered', '--format', 'json'], {
      env: { MITER_CHROME_PATH: '/nonexistent/chrome' },
    });
    expect(res.status).toBe(2);
    const payload = JSON.parse(res.stdout) as {
      fatal: Array<{ code: string }>;
    };
    expect(payload.fatal.some((item) => item.code === 'MTR-PARSE-001')).toBe(true);
    expect(payload.fatal.some((item) => item.code === 'MTR-ENV-001')).toBe(false);
  });

  it('does not write fixed SVG files when Chrome is unavailable under --rendered or --strict-env', () => {
    const dir = makeTempDir();
    const file = path.join(dir, 'no-viewbox.svg');
    fs.writeFileSync(file, MISSING_VIEWBOX_SVG, 'utf8');

    const renderedRes = runCli(['fix', file, '--rendered', '--format', 'json'], {
      env: { MITER_CHROME_PATH: '/nonexistent/chrome' },
    });
    expect(renderedRes.status).toBe(2);
    const renderedPayload = JSON.parse(renderedRes.stdout) as {
      fatal: Array<{ code: string }>;
    };
    expect(renderedPayload.fatal.some((item) => item.code === 'MTR-ENV-001')).toBe(true);
    expect(fs.readFileSync(file, 'utf8')).toBe(MISSING_VIEWBOX_SVG);

    const strictRes = runCli(['fix', file, '--strict-env'], {
      env: { MITER_CHROME_PATH: '/nonexistent/chrome' },
    });
    expect(strictRes.status).toBe(2);
    expect(`${strictRes.stdout}${strictRes.stderr}`).toContain('MTR-ENV-001');
    expect(fs.readFileSync(file, 'utf8')).toBe(MISSING_VIEWBOX_SVG);
  });

  it('rejects empty or whitespace-only --config and --render-png values with exit 2', () => {
    const dir = makeTempDir();
    const file = path.join(dir, 'clean.svg');
    fs.writeFileSync(file, CLEAN_ICON_SVG, 'utf8');

    for (const badArgs of [
      ['check', file, '--static-only', '--config='],
      ['check', file, '--static-only', '--config', '   '],
      ['fix', file, '--dry-run', '--static-only', '--config='],
      ['inspect', file, '--render-png='],
      ['inspect', file, '--render-png', '   '],
      ['inspect', file, '--config='],
    ]) {
      const res = runCli(badArgs, { env: { MITER_CHROME_PATH: '/nonexistent/chrome' } });
      expect(res.status, `expected exit 2 for ${badArgs.join(' ')}`).toBe(2);
      expect(res.stderr).toMatch(/Invalid --(?:config|render-png) value/);
    }
  });

  it('marks rendered rules skipped (CHROME_UNAVAILABLE) in default --auto mode without exiting 2', () => {
    const dir = makeTempDir();
    const file = path.join(dir, 'clean.svg');
    fs.writeFileSync(file, CLEAN_ICON_SVG, 'utf8');

    const res = runCli(['check', file, '--format', 'json'], {
      env: { MITER_CHROME_PATH: '/nonexistent/chrome' },
    });
    expect(res.status).toBe(0);
    const payload = JSON.parse(res.stdout) as {
      environment?: { chromeAvailable?: boolean; renderedSkippedReason?: string };
      verdicts: Array<{
        skipped: Array<{ ruleId: string; layer: string; reason: string }>;
      }>;
    };
    expect(payload.environment?.chromeAvailable).toBe(false);
    expect(payload.environment?.renderedSkippedReason).toBe('CHROME_UNAVAILABLE');
    expect(
      payload.verdicts[0]?.skipped.some(
        (rule) =>
          rule.ruleId === 'miter/diagram/viewbox-clipping' && rule.reason === 'CHROME_UNAVAILABLE',
      ),
    ).toBe(true);
  });

  it('does not report chromeAvailable: true when all rendered rules are disabled', () => {
    const dir = makeTempDir();
    const file = path.join(dir, 'clean.svg');
    fs.writeFileSync(file, CLEAN_ICON_SVG, 'utf8');
    fs.writeFileSync(
      path.join(dir, 'miter.json'),
      JSON.stringify({
        rules: {
          'miter/diagram/viewbox-clipping': 'off',
          'miter/diagram/text-bbox-overflow': 'off',
          'miter/diagram/element-collision': 'off',
          'miter/diagram/edge-crosses-text': 'off',
        },
      }),
      'utf8',
    );

    const res = runCli(['check', file, '--format', 'json'], {
      cwd: dir,
      env: { MITER_CHROME_PATH: '/nonexistent/chrome' },
    });
    expect(res.status).toBe(0);
    const payload = JSON.parse(res.stdout) as {
      environment?: { chromeAvailable?: boolean };
      verdicts: Array<{ skipped: Array<{ ruleId: string; reason: string }> }>;
    };
    expect(payload.environment?.chromeAvailable).not.toBe(true);
    expect(
      payload.verdicts[0]?.skipped.some(
        (rule) =>
          rule.ruleId === 'miter/diagram/viewbox-clipping' && rule.reason === 'RULE_DISABLED',
      ),
    ).toBe(true);
  });

  it('supports -- separator for dash-prefixed filenames in check', () => {
    const dir = makeTempDir();
    const file = path.join(dir, '-leading-dash.svg');
    fs.writeFileSync(file, CLEAN_ICON_SVG, 'utf8');

    const res = runCli(['check', '--static-only', '--', '-leading-dash.svg'], { cwd: dir });
    expect(res.status).toBe(0);
  });

  it('marks rendered rules skipped (STATIC_ONLY) and respects conflicting flags', () => {
    const dir = makeTempDir();
    const file = path.join(dir, 'clean.svg');
    fs.writeFileSync(file, CLEAN_ICON_SVG, 'utf8');

    const staticRes = runCli(['check', file, '--static-only', '--format', 'json'], {
      env: { MITER_CHROME_PATH: '/nonexistent/chrome' },
    });
    expect(staticRes.status).toBe(0);
    const payload = JSON.parse(staticRes.stdout) as {
      verdicts: Array<{ skipped: Array<{ ruleId: string; reason: string }> }>;
    };
    expect(
      payload.verdicts[0]?.skipped.some(
        (rule) => rule.ruleId === 'miter/diagram/viewbox-clipping' && rule.reason === 'STATIC_ONLY',
      ),
    ).toBe(true);

    const conflictRes = runCli(['check', file, '--static-only', '--rendered']);
    expect(conflictRes.status).toBe(2);
  });

  it('expands directories recursively respecting miter.json ignore globs and emits SARIF', () => {
    const dir = makeTempDir();
    fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'ignored'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'assets', 'ok.svg'), CLEAN_ICON_SVG, 'utf8');
    fs.writeFileSync(path.join(dir, 'ignored', 'bad.svg'), MALFORMED_SVG, 'utf8');
    fs.writeFileSync(
      path.join(dir, 'miter.json'),
      JSON.stringify({ ignore: ['ignored/**'] }),
      'utf8',
    );

    const res = runCli(['check', '.', '--static-only', '--format', 'sarif'], { cwd: dir });
    expect(res.status).toBe(0);
    const sarif = JSON.parse(res.stdout) as {
      version: string;
      runs: Array<{ tool: { driver: { rules: unknown[] } }; results: unknown[] }>;
    };
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs[0]?.tool.driver.rules.length).toBeGreaterThanOrEqual(20);
    expect(sarif.runs[0]?.results).toHaveLength(0);
  });

  it('enforces --max-warnings threshold', () => {
    const dir = makeTempDir();
    const file = path.join(dir, 'warn.svg');
    fs.writeFileSync(
      file,
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 12h16" stroke="currentColor" /></svg>\n',
      'utf8',
    );

    const pass = runCli(['check', file, '--static-only', '--max-warnings', '5']);
    expect(pass.status).toBe(0);

    const fail = runCli(['check', file, '--static-only', '--max-warnings', '0']);
    expect(fail.status).toBe(1);
  });

  it('keeps disk unchanged on fix --dry-run and writes safely on fix', () => {
    const dir = makeTempDir();
    const file = path.join(dir, 'no-viewbox.svg');
    fs.writeFileSync(file, MISSING_VIEWBOX_SVG, 'utf8');

    const dryRun = runCli(['fix', file, '--dry-run', '--static-only', '--format', 'json']);
    expect(dryRun.status).toBe(0);
    expect(fs.readFileSync(file, 'utf8')).toBe(MISSING_VIEWBOX_SVG);

    const applied = runCli(['fix', file, '--static-only', '--format', 'json']);
    expect(applied.status).toBe(0);
    const updated = fs.readFileSync(file, 'utf8');
    expect(updated).toContain('viewBox="0 0 24 24"');
  });

  it('prints Summary, Why, Implement & Fix, Do NOT, and Standards for explain', () => {
    const res = runCli(['explain', 'miter/core/require-viewbox']);
    expect(res.status).toBe(0);
    expect(res.stdout).toContain('Summary');
    expect(res.stdout).toContain('Why');
    expect(res.stdout).toContain('Implement & Fix');
    expect(res.stdout).toContain('Do NOT');
    expect(res.stdout).toContain('Standards');

    const unknown = runCli(['explain', 'miter/core/does-not-exist']);
    expect(unknown.status).toBe(2);
  });

  it('fails inspect with MTR-ENV-001 when Chrome is unavailable', () => {
    const dir = makeTempDir();
    const file = path.join(dir, 'clean.svg');
    fs.writeFileSync(file, CLEAN_ICON_SVG, 'utf8');

    const res = runCli(['inspect', file, '--json'], {
      env: { MITER_CHROME_PATH: '/nonexistent/chrome' },
    });
    expect(res.status).toBe(2);
    expect(`${res.stdout}${res.stderr}`).toContain('MTR-ENV-001');
  });

  it.skipIf(!HAS_SYSTEM_CHROME)(
    'inspects geometry and renders PNG when local Chrome is available',
    () => {
      const dir = makeTempDir();
      const file = path.join(dir, 'diagram.svg');
      const pngPath = path.join(dir, 'out.png');
      fs.writeFileSync(
        file,
        [
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" role="img">',
          '  <title>Sample</title>',
          '  <rect id="box" x="16" y="16" width="120" height="48" fill="Canvas" stroke="CanvasText" />',
          '  <text x="76" y="45" text-anchor="middle" font-size="14" fill="CanvasText">Hello</text>',
          '</svg>',
        ].join('\n'),
        'utf8',
      );

      const res = runCli(
        ['inspect', file, '--profile', 'diagram', '--json', '--render-png', pngPath],
        {
          env: { MITER_CHROME_PATH: SYSTEM_CHROME },
        },
      );
      expect(res.status).toBe(0);
      const data = JSON.parse(res.stdout) as {
        profile: string;
        viewBox: { width: number; height: number } | null;
        elements: Array<{ tag: string; id?: string }>;
        resolvedFonts: string[];
        pngPath?: string;
      };
      expect(data.profile).toBe('diagram');
      expect(data.viewBox?.width).toBe(200);
      expect(data.elements.some((el) => el.id === 'box')).toBe(true);
      expect(data.pngPath).toBe(pngPath);
      const png = fs.readFileSync(pngPath);
      expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    },
  );

  it('bundles @judexlabs/miter-motion inline with zero @judexlabs/miter-lucide coupling', () => {
    const bundle = fs.readFileSync(CLI_ENTRY, 'utf8');
    expect(bundle).not.toMatch(/from\s+["']@judexlabs\/miter-motion/);
    expect(bundle).not.toContain('@judexlabs/miter-lucide');
  });

  it('animates an SVG with --preset, --recipe, and --out and reports missing --pack clearly', () => {
    const dir = makeTempDir();
    const input = path.join(dir, 'icon.svg');
    const out = path.join(dir, 'icon-animated.svg');
    fs.writeFileSync(input, CLEAN_ICON_SVG, 'utf8');

    const presetRes = runCli(['animate', input, '--preset', 'shake', '--out', out, '--json']);
    expect(presetRes.status).toBe(0);
    const presetPayload = JSON.parse(presetRes.stdout) as {
      scopeId: string;
      fingerprint: string;
      diagnostics: unknown[];
      outPath: string;
    };
    expect(presetPayload.scopeId).toMatch(/^m-[0-9a-f]{6}$/);
    expect(presetPayload.fingerprint).toMatch(/^[0-9a-f]{16}$/);
    expect(presetPayload.diagnostics).toEqual([]);
    expect(presetPayload.outPath).toBe(out);
    expect(fs.readFileSync(out, 'utf8')).toContain('prefers-reduced-motion');

    const recipePath = path.join(dir, 'custom.json');
    fs.writeFileSync(
      recipePath,
      JSON.stringify({
        version: 1,
        id: 'test/custom',
        archetype: 'pop',
        durationMs: 280,
        tracks: [
          {
            part: 'root',
            target: { kind: 'root' },
            keyframes: [
              { at: 0, scale: 1 },
              { at: 0.5, scale: 1.06 },
              { at: 1, scale: 1 },
            ],
          },
        ],
      }),
      'utf8',
    );
    const recipeRes = runCli(['animate', input, '--recipe', recipePath, '--json']);
    expect(recipeRes.status).toBe(0);

    const missingPack = runCli(['animate', '--pack', 'nonexistent-pack', '--icon', 'bell'], {
      cwd: dir,
    });
    expect(missingPack.status).toBe(2);
    expect(`${missingPack.stdout}${missingPack.stderr}`).toContain(
      '@judexlabs/miter-nonexistent-pack',
    );
  });

  it('fails verify-motion with MTR-ENV-001 when Chrome is unavailable', () => {
    const dir = makeTempDir();
    const file = path.join(dir, 'clean.svg');
    fs.writeFileSync(file, CLEAN_ICON_SVG, 'utf8');

    const res = runCli(['verify-motion', file, '--json'], {
      env: { MITER_CHROME_PATH: '/nonexistent/chrome' },
    });
    expect(res.status).toBe(2);
    expect(`${res.stdout}${res.stderr}`).toContain('MTR-ENV-001');
  });

  it.skipIf(!HAS_SYSTEM_CHROME)(
    'verifies animated SVG frames and writes filmstrip PNG via verify-motion',
    () => {
      const dir = makeTempDir();
      const input = path.join(dir, 'icon.svg');
      const animated = path.join(dir, 'animated.svg');
      const filmstrip = path.join(dir, 'filmstrip.png');
      fs.writeFileSync(input, CLEAN_ICON_SVG, 'utf8');

      const animRes = runCli(['animate', input, '--preset', 'pop', '--out', animated]);
      expect(animRes.status).toBe(0);

      const verifyRes = runCli(
        ['verify-motion', animated, '--frames', '5', '--filmstrip-png', filmstrip, '--json'],
        { env: { MITER_CHROME_PATH: SYSTEM_CHROME } },
      );
      expect(verifyRes.status).toBe(0);
      const report = JSON.parse(verifyRes.stdout) as {
        ok: boolean;
        animationCount: number;
        diagnostics: unknown[];
        filmstripPath?: string;
      };
      expect(report.ok).toBe(true);
      expect(report.animationCount).toBe(1);
      expect(report.diagnostics).toEqual([]);
      expect(report.filmstripPath).toBe(filmstrip);
      expect(fs.readFileSync(filmstrip).subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    },
  );
});
