import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { compileSpecs } from './build-specs.ts';

describe('build-specs', () => {
  it('compiles all 20 rules deterministically and satisfies agentskills line budget', async () => {
    const repoRoot = path.resolve(import.meta.dirname, '..');
    const result = await compileSpecs(repoRoot, { check: true });
    expect(result.ruleCount).toBe(20);
    expect(result.driftFiles).toEqual([]);

    const skillPath = path.join(repoRoot, 'plugins/miter/skills/svg-craft/SKILL.md');
    const skill = fs.readFileSync(skillPath, 'utf8');
    expect(skill.split('\n').length).toBeLessThanOrEqual(250);
    expect(skill).toMatch(/^---\nname: svg-craft\ndescription: /);
  });

  it('fails when an active rule is missing a fail fixture', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'miter-spec-'));
    try {
      fs.mkdirSync(path.join(tmp, 'specs/rules/core'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'specs/fixtures/core/demo'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'specs/rules/core/demo.md'),
        '---\nid: miter/core/demo\ncategory: core\nlayer: static\nprofiles: [icon]\nseverity: error\nautofixable: false\nstatus: active\nstandards: []\n---\n\n## Summary\nDemo.\n\n## Why\nWhy.\n\n## Implement & Fix\nFix.\n\n## Do NOT\nDo not.\n',
      );
      fs.writeFileSync(
        path.join(tmp, 'specs/fixtures/core/demo/pass.svg'),
        '<svg viewBox="0 0 24 24"/>',
      );
      await expect(compileSpecs(tmp)).rejects.toThrow(/fail/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('detects CRLF corruption as drift under check mode', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'miter-crlf-'));
    try {
      fs.mkdirSync(path.join(tmp, 'specs/rules/core'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'specs/fixtures/core/demo'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'specs/rules/core/demo.md'),
        '---\nid: miter/core/demo\ncategory: core\nlayer: static\nprofiles: [icon]\nseverity: error\nautofixable: false\nstatus: active\nstandards: []\n---\n\n## Summary\nDemo.\n\n## Why\nWhy.\n\n## Implement & Fix\nFix.\n\n## Do NOT\nDo not.\n',
      );
      fs.writeFileSync(
        path.join(tmp, 'specs/fixtures/core/demo/pass.svg'),
        '<svg viewBox="0 0 24 24"/>',
      );
      fs.writeFileSync(path.join(tmp, 'specs/fixtures/core/demo/fail.svg'), '<svg/>');

      await compileSpecs(tmp);
      const catalogPath = path.join(tmp, 'specs/dist/catalog.json');
      const lfBytes = fs.readFileSync(catalogPath, 'utf8');
      fs.writeFileSync(catalogPath, lfBytes.replace(/\n/g, '\r\n'), 'utf8');

      const checkResult = await compileSpecs(tmp, { check: true });
      expect(checkResult.driftFiles).toEqual(['specs/dist/catalog.json']);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
