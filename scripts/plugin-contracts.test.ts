import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');

function readJson(relPath: string): Record<string, unknown> {
  const fullPath = path.join(REPO_ROOT, relPath);
  const raw = fs.readFileSync(fullPath, 'utf8');
  return JSON.parse(raw) as Record<string, unknown>;
}

function parseFrontmatter(markdown: string): { name?: string; description?: string } | null {
  const normalized = markdown.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return null;
  }
  const endIdx = normalized.indexOf('\n---\n', 4);
  if (endIdx === -1) {
    return null;
  }
  const block = normalized.slice(4, endIdx);
  const lines = block.split('\n');
  const result: Record<string, string> = {};
  let currentKey: string | undefined;

  for (const line of lines) {
    const keyMatch = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (keyMatch?.[1]) {
      const key = keyMatch[1];
      currentKey = key;
      const value = keyMatch[2]?.trim() ?? '';
      if (value && value !== '>-' && value !== '|') {
        result[key] = value.replace(/^['"]|['"]$/g, '');
      } else {
        result[key] = '';
      }
      continue;
    }
    if (currentKey && /^\s+/.test(line)) {
      const piece = line.trim();
      result[currentKey] = result[currentKey] ? `${result[currentKey]} ${piece}` : piece;
    }
  }

  return result;
}

function collectFilesRecursively(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }
  const results: string[] = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursively(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

describe('plugin and documentation contracts', () => {
  it('parses all plugin manifests and MCP configs with version matching packages/cli/package.json', () => {
    const cliPkg = readJson('packages/cli/package.json');
    const version = cliPkg.version;
    expect(typeof version).toBe('string');

    const claudeManifest = readJson('plugins/miter/.claude-plugin/plugin.json');
    const codexManifest = readJson('plugins/miter/.codex-plugin/plugin.json');
    const antigravityManifest = readJson('plugins/miter/.antigravity-plugin/plugin.json');

    for (const manifest of [claudeManifest, codexManifest, antigravityManifest]) {
      expect(manifest.name).toBe('miter');
      expect(manifest.version).toBe(version);
      expect(manifest.license).toBe('MIT');
      expect(typeof manifest.description).toBe('string');
      expect(String(manifest.description).length).toBeGreaterThan(10);
    }

    expect(codexManifest.skills).toBe('./skills/');
    expect(codexManifest.mcpServers).toBe('./.mcp.json');
    expect(antigravityManifest.displayName).toBe('Miter');

    const claudeMarketplace = readJson('.claude-plugin/marketplace.json');
    expect(claudeMarketplace.version).toBe(version);
    const claudePlugins = claudeMarketplace.plugins as Array<Record<string, unknown>>;
    expect(claudePlugins[0]?.version).toBe(version);
    expect(claudePlugins[0]?.source).toBe('./plugins/miter');

    const codexMarketplace = readJson('.agents/plugins/marketplace.json');
    expect(codexMarketplace.version).toBe(version);
    const codexPlugins = codexMarketplace.plugins as Array<Record<string, unknown>>;
    expect(codexPlugins[0]?.version).toBe(version);

    for (const mcpPath of ['plugins/miter/.mcp.json', 'plugins/miter/mcp_config.json']) {
      const mcpConfig = readJson(mcpPath);
      const servers = mcpConfig.mcpServers as Record<string, Record<string, unknown>> | undefined;
      expect(servers).toBeDefined();
      expect(servers?.miter?.command).toBe('npx');
      expect(servers?.miter?.args).toEqual(['-y', '@judexlabs/miter', 'mcp']);
    }
  });

  it('keeps plugins/miter/rules/AGENTS.md concise (<= 12 lines)', () => {
    const rulesPath = path.join(REPO_ROOT, 'plugins/miter/rules/AGENTS.md');
    const content = fs.readFileSync(rulesPath, 'utf8').trimEnd();
    const lines = content.split('\n');
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.length).toBeLessThanOrEqual(12);
  });

  it('ensures svg-craft, miter, and icon-motion skills satisfy agentskills.io frontmatter and <= 250 lines', () => {
    const skills = [
      { name: 'svg-craft', relPath: 'plugins/miter/skills/svg-craft/SKILL.md' },
      { name: 'miter', relPath: 'plugins/miter/skills/miter/SKILL.md' },
      { name: 'icon-motion', relPath: 'plugins/miter/skills/icon-motion/SKILL.md' },
    ];

    for (const skill of skills) {
      const content = fs.readFileSync(path.join(REPO_ROOT, skill.relPath), 'utf8');
      const lines = content.split('\n');
      expect(lines.length).toBeLessThanOrEqual(250);

      const fm = parseFrontmatter(content);
      expect(fm).not.toBeNull();
      expect(fm?.name).toBe(skill.name);
      expect(typeof fm?.description).toBe('string');
      expect((fm?.description ?? '').length).toBeGreaterThan(20);
    }
  });

  it('ships required root docs, package README, license files, and CI workflow', () => {
    const requiredFiles = [
      'README.md',
      'INSTALL.md',
      'CHANGELOG.md',
      'LICENSE',
      'LICENSE-DOCS',
      'NOTICE',
      'packages/cli/README.md',
      'packages/cli/LICENSE',
      'packages/cli/LICENSE-DOCS',
      'packages/cli/NOTICE',
      '.github/workflows/ci.yml',
      '.github/workflows/release.yml',
    ];
    for (const relPath of requiredFiles) {
      const fullPath = path.join(REPO_ROOT, relPath);
      expect(fs.existsSync(fullPath), `Missing required file: ${relPath}`).toBe(true);
      expect(fs.readFileSync(fullPath, 'utf8').trim().length).toBeGreaterThan(0);
    }

    for (const fileName of ['LICENSE', 'LICENSE-DOCS', 'NOTICE']) {
      const rootBuf = fs.readFileSync(path.join(REPO_ROOT, fileName));
      const pkgBuf = fs.readFileSync(path.join(REPO_ROOT, 'packages/cli', fileName));
      expect(
        pkgBuf.equals(rootBuf),
        `packages/cli/${fileName} must match root ${fileName} byte-for-byte`,
      ).toBe(true);
    }

    const ciWorkflow = fs.readFileSync(path.join(REPO_ROOT, '.github/workflows/ci.yml'), 'utf8');
    expect(ciWorkflow).toContain('node scripts/build-specs.ts --check');
    expect(ciWorkflow).toContain('pnpm build');
    expect(ciWorkflow).toContain('pnpm lint');
    expect(ciWorkflow).toContain('pnpm test');
    expect(ciWorkflow).toContain("node-version: '24'");

    const releaseWorkflow = fs.readFileSync(
      path.join(REPO_ROOT, '.github/workflows/release.yml'),
      'utf8',
    );
    expect(releaseWorkflow).toContain('verify-release-tag.ts');
    expect(releaseWorkflow).toContain('id-token: write');
    expect(releaseWorkflow).toContain('npm publish');
  });

  it('contains zero local home paths, file:../ overrides, or private references across plugins, specs, package sources, AGENTS.md, and root docs', () => {
    const docAndManifestFiles = [
      'README.md',
      'INSTALL.md',
      'CHANGELOG.md',
      'NOTICE',
      'package.json',
      'packages/core/package.json',
      'packages/renderer/package.json',
      'packages/motion/package.json',
      'packages/motion/README.md',
      'packages/lucide/package.json',
      'packages/lucide/README.md',
      'packages/cli/package.json',
      'packages/cli/README.md',
      '.github/workflows/ci.yml',
      '.github/workflows/release.yml',
      '.claude-plugin/marketplace.json',
      '.agents/plugins/marketplace.json',
    ]
      .map((rel) => path.join(REPO_ROOT, rel))
      .filter((abs) => fs.existsSync(abs));

    const packageSrcDirs = fs
      .readdirSync(path.join(REPO_ROOT, 'packages'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(REPO_ROOT, 'packages', entry.name, 'src'));

    const scanTargets = [
      ...collectFilesRecursively(path.join(REPO_ROOT, 'plugins')),
      ...collectFilesRecursively(path.join(REPO_ROOT, 'specs')),
      ...packageSrcDirs.flatMap((dir) => collectFilesRecursively(dir)),
      ...docAndManifestFiles,
    ];

    const privateAndHomePatterns = [
      /\/(?:Users|home)\/[A-Za-z0-9._-]+/,
      /[A-Za-z]:\\Users\\/,
      /\.github-private/,
      /inquest-private/,
      /judexlabs\/curia/,
      /curia\.judexlabs\.com/,
      /id\.judexlabs\.com/,
    ];

    const forbiddenPatterns = [
      /file:\.\.\//,
      ...privateAndHomePatterns,
      /docs\/superpowers/,
      /\.superpowers/,
    ];

    for (const filePath of scanTargets) {
      const content = fs.readFileSync(filePath, 'utf8');
      const rel = path.relative(REPO_ROOT, filePath);
      for (const pattern of forbiddenPatterns) {
        expect(content, `Forbidden pattern ${pattern} found in ${rel}`).not.toMatch(pattern);
      }
    }

    const agentsContent = fs.readFileSync(path.join(REPO_ROOT, 'AGENTS.md'), 'utf8');
    for (const pattern of privateAndHomePatterns) {
      expect(agentsContent, `Forbidden pattern ${pattern} found in AGENTS.md`).not.toMatch(pattern);
    }
  });
});
