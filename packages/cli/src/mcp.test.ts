import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { afterEach, describe, expect, it } from 'vite-plus/test';

const CLI_ENTRY = path.resolve(import.meta.dirname, '..', 'dist', 'cli.js');
const SYSTEM_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const HAS_SYSTEM_CHROME = fs.existsSync(SYSTEM_CHROME);
const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'miter-mcp-test-'));
  tempDirs.push(dir);
  return dir;
}

async function createClient(envOverrides: Record<string, string> = {}) {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) {
      env[key] = value;
    }
  }
  Object.assign(env, envOverrides);

  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [CLI_ENTRY, 'mcp'],
    env,
    stderr: 'pipe',
  });
  const client = new Client({ name: 'miter-test-client', version: '0.1.0' });
  await client.connect(transport);
  return { client, transport };
}

function getText(result: Record<string, unknown>): string {
  const content = (result.content ?? []) as Array<{ type: string; text?: string }>;
  return content
    .filter((block) => block.type === 'text')
    .map((block) => block.text ?? '')
    .join('\n');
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

describe('miter stdio MCP server (bundled dist/cli.js)', () => {
  it('exposes the 5 tools and supports check/fix/explain/list without Chrome', async () => {
    const dir = makeTempDir();
    const targetFile = path.join(dir, 'no-viewbox.svg');
    fs.writeFileSync(targetFile, MISSING_VIEWBOX_SVG, 'utf8');

    const { client } = await createClient({ MITER_CHROME_PATH: '/nonexistent/chrome' });
    try {
      const listed = await client.listTools();
      const names = listed.tools.map((tool) => tool.name).sort();
      expect(names).toEqual([
        'miter_animate',
        'miter_check',
        'miter_explain_rule',
        'miter_fix',
        'miter_inspect',
        'miter_list_rules',
        'miter_verify_motion',
      ]);

      const inlineCheck = await client.callTool({
        name: 'miter_check',
        arguments: { svg: CLEAN_ICON_SVG, mode: 'static' },
      });
      expect(inlineCheck.isError).not.toBe(true);
      const inlineData = inlineCheck.structuredContent as {
        summary: { errors: number };
      };
      expect(inlineData.summary.errors).toBe(0);

      const autoCheck = await client.callTool({
        name: 'miter_check',
        arguments: { svg: CLEAN_ICON_SVG, mode: 'auto' },
      });
      expect(autoCheck.isError).not.toBe(true);
      const autoData = autoCheck.structuredContent as {
        environment?: { chromeAvailable?: boolean; renderedSkippedReason?: string };
        verdicts: Array<{ skipped: Array<{ reason: string }> }>;
      };
      expect(autoData.environment?.renderedSkippedReason).toBe('CHROME_UNAVAILABLE');
      expect(autoData.verdicts[0]?.skipped.some((s) => s.reason === 'CHROME_UNAVAILABLE')).toBe(
        true,
      );

      const renderedFail = await client.callTool({
        name: 'miter_check',
        arguments: { svg: CLEAN_ICON_SVG, mode: 'rendered' },
      });
      expect(renderedFail.isError).toBe(true);
      expect(getText(renderedFail)).toContain('MTR-ENV-001');

      const parseFail = await client.callTool({
        name: 'miter_check',
        arguments: { svg: '<svg><rect></svg>', mode: 'static' },
      });
      expect(parseFail.isError).toBe(true);
      expect(getText(parseFail)).toContain('MTR-PARSE-001');

      const fixPreview = await client.callTool({
        name: 'miter_fix',
        arguments: { path: targetFile, mode: 'static' },
      });
      expect(fixPreview.isError).not.toBe(true);
      const previewData = fixPreview.structuredContent as {
        changed: boolean;
        wrote: boolean;
        svg: string;
      };
      expect(previewData.changed).toBe(true);
      expect(previewData.wrote).toBe(false);
      expect(previewData.svg).toContain('viewBox="0 0 24 24"');
      expect(fs.readFileSync(targetFile, 'utf8')).toBe(MISSING_VIEWBOX_SVG);

      const fixInline = await client.callTool({
        name: 'miter_fix',
        arguments: { svg: MISSING_VIEWBOX_SVG, mode: 'static' },
      });
      expect(fixInline.isError).not.toBe(true);
      const fixInlineData = fixInline.structuredContent as {
        changed: boolean;
        wrote: boolean;
        svg: string;
      };
      expect(fixInlineData.changed).toBe(true);
      expect(fixInlineData.wrote).toBe(false);
      expect(fixInlineData.svg).toContain('viewBox="0 0 24 24"');

      const fixWrite = await client.callTool({
        name: 'miter_fix',
        arguments: { path: targetFile, write: true, mode: 'static' },
      });
      expect(fixWrite.isError).not.toBe(true);
      const writeData = fixWrite.structuredContent as { changed: boolean; wrote: boolean };
      expect(writeData.changed).toBe(true);
      expect(writeData.wrote).toBe(true);
      expect(fs.readFileSync(targetFile, 'utf8')).toContain('viewBox="0 0 24 24"');

      const fixWriteWithoutPath = await client.callTool({
        name: 'miter_fix',
        arguments: { svg: MISSING_VIEWBOX_SVG, write: true, mode: 'static' },
      });
      expect(fixWriteWithoutPath.isError).toBe(true);

      const envBlockedFile = path.join(dir, 'env-blocked.svg');
      fs.writeFileSync(envBlockedFile, MISSING_VIEWBOX_SVG, 'utf8');
      const fixRenderedFail = await client.callTool({
        name: 'miter_fix',
        arguments: { path: envBlockedFile, write: true, mode: 'rendered' },
      });
      expect(fixRenderedFail.isError).toBe(true);
      expect(getText(fixRenderedFail)).toContain('MTR-ENV-001');
      const envBlockedData = fixRenderedFail.structuredContent as {
        changed: boolean;
        wrote: boolean;
      };
      expect(envBlockedData.changed).toBe(true);
      expect(envBlockedData.wrote).toBe(false);
      expect(fs.readFileSync(envBlockedFile, 'utf8')).toBe(MISSING_VIEWBOX_SVG);

      const inspectFail = await client.callTool({
        name: 'miter_inspect',
        arguments: { svg: CLEAN_ICON_SVG },
      });
      expect(inspectFail.isError).toBe(true);
      expect(getText(inspectFail)).toContain('MTR-ENV-001');

      const explained = await client.callTool({
        name: 'miter_explain_rule',
        arguments: { ruleId: 'miter/core/require-viewbox' },
      });
      expect(explained.isError).not.toBe(true);
      const explainedText = getText(explained);
      expect(explainedText).toContain('Why');
      expect(explainedText).toContain('Implement & Fix');
      expect(explainedText).toContain('Do NOT');

      const unknownRule = await client.callTool({
        name: 'miter_explain_rule',
        arguments: { ruleId: 'miter/core/nope' },
      });
      expect(unknownRule.isError).toBe(true);

      const renderedRules = await client.callTool({
        name: 'miter_list_rules',
        arguments: { layer: 'rendered', profile: 'diagram' },
      });
      expect(renderedRules.isError).not.toBe(true);
      const listData = renderedRules.structuredContent as {
        count: number;
        rules: Array<{ layer: string; id: string }>;
      };
      expect(listData.count).toBe(4);
      expect(listData.rules.every((r) => r.layer === 'rendered')).toBe(true);

      const animated = await client.callTool({
        name: 'miter_animate',
        arguments: { svg: CLEAN_ICON_SVG, preset: 'shake', trigger: 'hover' },
      });
      expect(animated.isError).not.toBe(true);
      const animData = animated.structuredContent as {
        svg: string;
        scopeId: string;
        diagnostics: unknown[];
      };
      expect(animData.scopeId).toMatch(/^m-[0-9a-f]{6}$/);
      expect(animData.diagnostics).toEqual([]);
      expect(animData.svg).toContain('prefers-reduced-motion');

      const verifyFail = await client.callTool({
        name: 'miter_verify_motion',
        arguments: { svg: animData.svg },
      });
      expect(verifyFail.isError).toBe(true);
      expect(getText(verifyFail)).toContain('MTR-ENV-001');
    } finally {
      await client.close();
    }
  });

  it.skipIf(!HAS_SYSTEM_CHROME)(
    'reuses a warm BrowserSession across inspect and rendered check calls',
    async () => {
      const { client } = await createClient({ MITER_CHROME_PATH: SYSTEM_CHROME });
      try {
        const diagramSvg = [
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" role="img">',
          '  <title>Warm Session</title>',
          '  <rect id="n1" x="16" y="16" width="120" height="48" fill="Canvas" stroke="CanvasText" />',
          '  <text x="76" y="45" text-anchor="middle" font-size="14" fill="CanvasText">OK</text>',
          '</svg>',
        ].join('\n');

        const inspect1 = await client.callTool({
          name: 'miter_inspect',
          arguments: { svg: diagramSvg, profile: 'diagram' },
        });
        expect(inspect1.isError).not.toBe(true);
        const data1 = inspect1.structuredContent as {
          elements: Array<{ id?: string }>;
          resolvedFonts: string[];
        };
        expect(data1.elements.some((el) => el.id === 'n1')).toBe(true);

        const checkRes = await client.callTool({
          name: 'miter_check',
          arguments: { svg: diagramSvg, profile: 'diagram', mode: 'rendered' },
        });
        expect(checkRes.isError).not.toBe(true);
        const checkData = checkRes.structuredContent as {
          summary: { errors: number };
          environment?: { chromeAvailable?: boolean };
        };
        expect(checkData.environment?.chromeAvailable).toBe(true);
        expect(checkData.summary.errors).toBe(0);

        const animRes = await client.callTool({
          name: 'miter_animate',
          arguments: { svg: CLEAN_ICON_SVG, preset: 'pop' },
        });
        expect(animRes.isError).not.toBe(true);
        const animData = animRes.structuredContent as { svg: string };

        const verifyRes = await client.callTool({
          name: 'miter_verify_motion',
          arguments: { svg: animData.svg, frames: 4, renderFilmstrip: true },
        });
        expect(verifyRes.isError).not.toBe(true);
        const verifyData = verifyRes.structuredContent as {
          ok: boolean;
          animationCount: number;
          diagnostics: unknown[];
        };
        expect(verifyData.ok).toBe(true);
        expect(verifyData.animationCount).toBe(1);
        expect(verifyData.diagnostics).toEqual([]);
        const blocks = (verifyRes.content ?? []) as Array<{
          type: string;
          mimeType?: string;
          data?: string;
        }>;
        const imageBlock = blocks.find((block) => block.type === 'image');
        expect(imageBlock?.mimeType).toBe('image/png');
        expect((imageBlock?.data ?? '').length).toBeGreaterThan(100);
      } finally {
        await client.close();
      }
    },
  );
});
