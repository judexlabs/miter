import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { parseReleaseTag, verifyReleaseTag } from './verify-release-tag.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miter-release-tag-test-'));
  tempDirs.push(dir);
  return dir;
}

function writeJson(root: string, relPath: string, data: unknown): void {
  const fullPath = path.join(root, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function writeText(root: string, relPath: string, content: string): void {
  const fullPath = path.join(root, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}

function setupFixtureRepo(version = '0.1.0'): string {
  const root = makeTempDir();
  writeJson(root, 'packages/motion/package.json', {
    name: '@judexlabs/miter-motion',
    version,
  });
  writeJson(root, 'packages/lucide/package.json', {
    name: '@judexlabs/miter-lucide',
    version,
  });
  writeJson(root, 'packages/cli/package.json', {
    name: '@judexlabs/miter',
    version,
  });
  writeText(
    root,
    'CHANGELOG.md',
    `# Changelog\n\n## [${version}] - 2026-12-27\n\n- Root release notes entry.\n`,
  );
  writeJson(root, '.agents/plugins/marketplace.json', {
    name: 'miter',
    version,
    plugins: [{ name: 'miter', version, source: { source: 'local', path: './plugins/miter' } }],
  });
  writeJson(root, '.claude-plugin/marketplace.json', {
    name: 'miter',
    version,
    plugins: [{ name: 'miter', version, source: './plugins/miter' }],
  });
  for (const manifest of [
    'plugins/miter/.antigravity-plugin/plugin.json',
    'plugins/miter/.claude-plugin/plugin.json',
    'plugins/miter/.codex-plugin/plugin.json',
  ]) {
    writeJson(root, manifest, { name: 'miter', version });
  }
  return root;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('verify-release-tag', () => {
  it('verifies all 3 real tags against the repository root', () => {
    const readVersion = (relPath: string): string => {
      const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8')) as {
        version: string;
      };
      return pkg.version;
    };
    const motionVersion = readVersion('packages/motion/package.json');
    const lucideVersion = readVersion('packages/lucide/package.json');
    const cliVersion = readVersion('packages/cli/package.json');

    const motion = verifyReleaseTag({
      tag: `@judexlabs/miter-motion@${motionVersion}`,
      rootDir: REPO_ROOT,
    });
    expect(motion.packageName).toBe('@judexlabs/miter-motion');
    expect(motion.version).toBe(motionVersion);
    expect(motion.isPrerelease).toBe(false);
    expect(motion.distTag).toBe('latest');
    expect(motion.isLatestRelease).toBe(false);
    expect(motion.releaseNotes).toContain(`## [${motionVersion}]`);

    const lucide = verifyReleaseTag({
      tag: `@judexlabs/miter-lucide@${lucideVersion}`,
      rootDir: REPO_ROOT,
    });
    expect(lucide.packageName).toBe('@judexlabs/miter-lucide');
    expect(lucide.version).toBe(lucideVersion);
    expect(lucide.isPrerelease).toBe(false);
    expect(lucide.distTag).toBe('latest');
    expect(lucide.isLatestRelease).toBe(false);
    expect(lucide.releaseNotes).toContain(`## [${lucideVersion}]`);

    const cli = verifyReleaseTag({
      tag: `@judexlabs/miter@${cliVersion}`,
      rootDir: REPO_ROOT,
    });
    expect(cli.packageName).toBe('@judexlabs/miter');
    expect(cli.version).toBe(cliVersion);
    expect(cli.isPrerelease).toBe(false);
    expect(cli.distTag).toBe('latest');
    expect(cli.isLatestRelease).toBe(true);
    expect(cli.releaseNotes).toContain(`## [${cliVersion}]`);
  });

  it('parses prerelease tags and rejects invalid formats or unknown packages', () => {
    expect(parseReleaseTag('@judexlabs/miter@0.2.0-rc.1')).toEqual({
      packageName: '@judexlabs/miter',
      packageDir: 'packages/cli',
      version: '0.2.0-rc.1',
      isPrerelease: true,
      distTag: 'next',
      isLatestRelease: false,
    });
    expect(() => parseReleaseTag('miter@0.1.0')).toThrow(/Invalid release tag format/);
    expect(() => parseReleaseTag('@judexlabs/miter-unknown@0.1.0')).toThrow(/Unknown package/);
    expect(() => parseReleaseTag('@judexlabs/miter@v0.1.0')).toThrow(/Invalid SemVer/);
  });

  it('prefers package-local CHANGELOG.md over root CHANGELOG.md', () => {
    const root = setupFixtureRepo('0.1.0');
    writeText(
      root,
      'packages/motion/CHANGELOG.md',
      `# Changelog\n\n## [0.1.0] - 2026-12-27\n\n- Package-local motion notes.\n`,
    );

    const verified = verifyReleaseTag({ tag: '@judexlabs/miter-motion@0.1.0', rootDir: root });
    expect(verified.releaseNotes).toContain('Package-local motion notes.');
    expect(verified.releaseNotes).not.toContain('Root release notes entry.');
  });

  it('throws on package version mismatch, missing changelog section, or plugin manifest drift', () => {
    const root = setupFixtureRepo('0.1.0');
    writeJson(root, 'packages/lucide/package.json', {
      name: '@judexlabs/miter-lucide',
      version: '0.2.0',
    });
    expect(() => verifyReleaseTag({ tag: '@judexlabs/miter-lucide@0.1.0', rootDir: root })).toThrow(
      /Version mismatch/,
    );

    writeText(root, 'CHANGELOG.md', '# Changelog\n\n## [0.0.1]\n\n- Older entry.\n');
    expect(() => verifyReleaseTag({ tag: '@judexlabs/miter-motion@0.1.0', rootDir: root })).toThrow(
      /Missing "## \[0\.1\.0\]"/,
    );

    const driftRoot = setupFixtureRepo('0.1.0');
    writeJson(driftRoot, 'plugins/miter/.codex-plugin/plugin.json', {
      name: 'miter',
      version: '0.0.9',
    });
    expect(() => verifyReleaseTag({ tag: '@judexlabs/miter@0.1.0', rootDir: driftRoot })).toThrow(
      /Version mismatch in plugins\/miter\/\.codex-plugin\/plugin\.json/,
    );
  });
});
