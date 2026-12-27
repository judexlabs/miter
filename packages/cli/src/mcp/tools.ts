import fs from 'node:fs/promises';
import path from 'node:path';
import { getCatalog } from '@judexlabs/miter-core/catalog';
import { loadMiterConfig } from '@judexlabs/miter-core/config';
import { fixSvg } from '@judexlabs/miter-core/fixer';
import { formatCompact, formatJson } from '@judexlabs/miter-core/formatters';
import { parseSvg } from '@judexlabs/miter-core/parser';
import type { MiterConfig, MiterProfile, SvgInput } from '@judexlabs/miter-core/types';
import { PRESET_NAMES, type PresetName } from '@judexlabs/miter-motion';
import { discoverChrome } from '@judexlabs/miter-renderer/chrome-discovery';
import { inspectSvg } from '@judexlabs/miter-renderer/inspect';
import { ChromeUnavailableError } from '@judexlabs/miter-renderer/session';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { type AuditMode, formatRuleExplanation, runAudit } from '../audit.js';
import { resolveDisplayPath, writeFileAtomically } from '../targets.js';
import type { WarmSessionManager } from './session-manager.js';
import { handleMiterAnimate, handleMiterVerifyMotion } from './motion-handlers.js';

const ProfileSchema = z.enum(['icon', 'illustration', 'diagram', 'standalone']);
const ModeSchema = z.enum(['auto', 'static', 'rendered']);
const TriggerSchema = z.enum(['hover', 'active', 'mount', 'ambient']);
const PresetSchema = z.enum(PRESET_NAMES as [PresetName, ...PresetName[]]);

function errorResult(message: string) {
  return {
    isError: true as const,
    content: [{ type: 'text' as const, text: message }],
  };
}

async function resolveSvgSource(
  input: { path?: string; svg?: string },
  cwd = process.cwd(),
): Promise<{ ok: true; svgInput: SvgInput; absPath?: string } | { ok: false; message: string }> {
  const hasPath = input.path !== undefined;
  const hasSvg = input.svg !== undefined;
  if (hasPath === hasSvg) {
    return {
      ok: false,
      message: 'Provide exactly one of "path" or inline "svg".',
    };
  }
  if (hasSvg && input.svg !== undefined) {
    return { ok: true, svgInput: { file: 'inline.svg', source: input.svg } };
  }
  const absPath = path.resolve(cwd, input.path ?? '');
  try {
    const source = await fs.readFile(absPath, 'utf8');
    return {
      ok: true,
      absPath,
      svgInput: { file: resolveDisplayPath(absPath, cwd), source },
    };
  } catch (error) {
    return {
      ok: false,
      message: `Failed to read SVG file "${input.path}": ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

async function loadOptionalConfig(
  configPath?: string,
): Promise<{ ok: true; config: MiterConfig } | { ok: false; message: string }> {
  try {
    const config = await loadMiterConfig(configPath);
    return { ok: true, config };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

async function runAuditWithWarmSession(
  svgInput: SvgInput,
  options: {
    flagProfile?: MiterProfile;
    config: MiterConfig;
    mode: AuditMode;
    sessionManager: WarmSessionManager;
  },
) {
  if (options.mode === 'static') {
    return runAudit([svgInput], {
      flagProfile: options.flagProfile,
      config: options.config,
      mode: 'static',
    });
  }

  const parsed = parseSvg(svgInput.source, svgInput.file);
  if (!parsed.ok) {
    return runAudit([svgInput], {
      flagProfile: options.flagProfile,
      config: options.config,
      mode: 'static',
    });
  }

  const discovery = discoverChrome();
  if (!discovery.found) {
    return runAudit([svgInput], {
      flagProfile: options.flagProfile,
      config: options.config,
      mode: options.mode,
      strictEnv: options.mode === 'rendered',
    });
  }

  try {
    return await options.sessionManager.run((session) =>
      runAudit([svgInput], {
        flagProfile: options.flagProfile,
        config: options.config,
        mode: options.mode,
        strictEnv: options.mode === 'rendered',
        session,
      }),
    );
  } catch (error) {
    if (error instanceof ChromeUnavailableError) {
      return runAudit([svgInput], {
        flagProfile: options.flagProfile,
        config: options.config,
        mode: options.mode,
        strictEnv: options.mode === 'rendered',
      });
    }
    throw error;
  }
}

export function registerMiterTools(server: McpServer, sessionManager: WarmSessionManager): void {
  server.registerTool(
    'miter_check',
    {
      description:
        'Audit an SVG file (path) or inline SVG string across static rules and optional Chrome rendered getBBox() geometry rules.',
      inputSchema: {
        path: z.string().min(1).optional(),
        svg: z.string().optional(),
        profile: ProfileSchema.optional(),
        mode: ModeSchema.default('auto'),
        configPath: z.string().min(1).optional(),
      },
    },
    async ({ path: filePath, svg, profile, mode, configPath }) => {
      const resolved = await resolveSvgSource({ path: filePath, svg });
      if (!resolved.ok) return errorResult(resolved.message);
      const cfg = await loadOptionalConfig(configPath);
      if (!cfg.ok) return errorResult(cfg.message);

      try {
        const report = await runAuditWithWarmSession(resolved.svgInput, {
          flagProfile: profile,
          config: cfg.config,
          mode,
          sessionManager,
        });
        const structuredContent = JSON.parse(formatJson(report)) as Record<string, unknown>;
        return {
          ...(report.fatal.length > 0 ? { isError: true } : {}),
          content: [{ type: 'text', text: formatCompact(report) }],
          structuredContent,
        };
      } catch (error) {
        return errorResult(error instanceof Error ? error.message : String(error));
      }
    },
  );

  server.registerTool(
    'miter_fix',
    {
      description:
        'Apply safe deterministic SVG autofixes and re-check. When path is provided, write defaults to false (preview only); set write: true to persist to disk.',
      inputSchema: {
        path: z.string().min(1).optional(),
        svg: z.string().optional(),
        profile: ProfileSchema.optional(),
        write: z.boolean().default(false),
        mode: ModeSchema.default('auto'),
        configPath: z.string().min(1).optional(),
      },
    },
    async ({ path: filePath, svg, profile, write, mode, configPath }) => {
      if (write && filePath === undefined) {
        return errorResult('Cannot set write: true without supplying a file "path".');
      }
      const resolved = await resolveSvgSource({ path: filePath, svg });
      if (!resolved.ok) return errorResult(resolved.message);
      const cfg = await loadOptionalConfig(configPath);
      if (!cfg.ok) return errorResult(cfg.message);

      const fixed = fixSvg(resolved.svgInput, {
        flagProfile: profile,
        config: cfg.config,
      });

      try {
        const report = await runAuditWithWarmSession(
          { file: resolved.svgInput.file, source: fixed.source },
          {
            flagProfile: profile,
            config: cfg.config,
            mode,
            sessionManager,
          },
        );
        const envBlocked = report.fatal.some((item) => item.code === 'MTR-ENV-001');

        let wrote = false;
        if (write && resolved.absPath && fixed.changed && !fixed.fatal && !envBlocked) {
          try {
            await writeFileAtomically(resolved.absPath, fixed.source);
            wrote = true;
          } catch (error) {
            return errorResult(
              `Failed to write "${filePath}": ${error instanceof Error ? error.message : String(error)}`,
            );
          }
        }

        const parsedReport = JSON.parse(formatJson(report)) as Record<string, unknown>;
        const actionSummary = !fixed.changed
          ? `No safe autofixes changed ${resolved.svgInput.file}.`
          : wrote
            ? `Wrote safe fixes for ${resolved.svgInput.file} (applied: ${fixed.appliedRules.join(', ')}).`
            : envBlocked && write
              ? `Skipped writing safe fixes for ${resolved.svgInput.file} because rendered checks were unavailable (applied in preview: ${fixed.appliedRules.join(', ')}).`
              : `Previewed safe fixes for ${resolved.svgInput.file} (applied: ${fixed.appliedRules.join(', ')}).`;
        const summary = [actionSummary, formatCompact(report)].join('\n');

        return {
          ...(report.fatal.length > 0 ? { isError: true } : {}),
          content: [{ type: 'text', text: summary }],
          structuredContent: {
            file: resolved.svgInput.file,
            changed: fixed.changed,
            wrote,
            appliedRules: fixed.appliedRules,
            svg: fixed.source,
            report: parsedReport,
          },
        };
      } catch (error) {
        return errorResult(error instanceof Error ? error.message : String(error));
      }
    },
  );

  server.registerTool(
    'miter_inspect',
    {
      description:
        'Render an SVG file (path) or inline SVG string in local Chrome and return real getBBox() geometry in viewBox user units, container padding, defs IDs, and resolved font families.',
      inputSchema: {
        path: z.string().min(1).optional(),
        svg: z.string().optional(),
        profile: ProfileSchema.optional(),
        configPath: z.string().min(1).optional(),
      },
    },
    async ({ path: filePath, svg, profile, configPath }) => {
      const resolved = await resolveSvgSource({ path: filePath, svg });
      if (!resolved.ok) return errorResult(resolved.message);
      const cfg = await loadOptionalConfig(configPath);
      if (!cfg.ok) return errorResult(cfg.message);

      const parsed = parseSvg(resolved.svgInput.source, resolved.svgInput.file);
      if (!parsed.ok) {
        return errorResult(`[${parsed.fatal.code}] ${parsed.fatal.message}`);
      }

      try {
        const inspectReport = await sessionManager.run((session) =>
          inspectSvg(resolved.svgInput, {
            flagProfile: profile,
            config: cfg.config,
            session,
          }),
        );
        const structuredContent = {
          schemaVersion: 1,
          file: inspectReport.file,
          profile: inspectReport.profile,
          profileSource: inspectReport.profileSource,
          viewBox: inspectReport.viewBox,
          elements: inspectReport.elements,
          defsIds: inspectReport.defsIds,
          resolvedFonts: inspectReport.resolvedFonts,
        };
        return {
          content: [{ type: 'text', text: JSON.stringify(structuredContent, null, 2) }],
          structuredContent,
        };
      } catch (error) {
        if (error instanceof ChromeUnavailableError) {
          return errorResult(`[MTR-ENV-001] ${error.message}`);
        }
        return errorResult(error instanceof Error ? error.message : String(error));
      }
    },
  );

  server.registerTool(
    'miter_explain_rule',
    {
      description:
        'Return the full rule metadata, Summary, Why, Implement & Fix, Do NOT, and Standards references for a Miter ruleId.',
      inputSchema: {
        ruleId: z.string().min(1),
      },
    },
    async ({ ruleId }) => {
      const text = formatRuleExplanation(ruleId);
      const rule = getCatalog().find((entry) => entry.id === ruleId);
      if (!text || !rule) {
        return errorResult(`Unknown rule ID: ${ruleId}`);
      }
      return {
        content: [{ type: 'text', text }],
        structuredContent: { ...rule },
      };
    },
  );

  server.registerTool(
    'miter_list_rules',
    {
      description: 'List Miter rules filtered optionally by profile, category, or layer.',
      inputSchema: {
        profile: ProfileSchema.optional(),
        category: z.enum(['core', 'motion', 'diagram']).optional(),
        layer: z.enum(['static', 'rendered']).optional(),
      },
    },
    async ({ profile, category, layer }) => {
      const rules = getCatalog().filter((rule) => {
        if (profile && !rule.profiles.includes(profile)) return false;
        if (category && rule.category !== category) return false;
        if (layer && rule.layer !== layer) return false;
        return true;
      });
      const text = rules
        .map((rule) => `${rule.id} [${rule.layer}/${rule.severity}] - ${rule.summary}`)
        .join('\n');
      return {
        content: [{ type: 'text', text: text || '(no matching rules)' }],
        structuredContent: {
          count: rules.length,
          rules: rules.map((rule) => ({
            id: rule.id,
            category: rule.category,
            layer: rule.layer,
            severity: rule.severity,
            profiles: rule.profiles,
            autofixable: rule.autofixable,
            summary: rule.summary,
          })),
        },
      };
    },
  );

  server.registerTool(
    'miter_animate',
    {
      description:
        'Compile a pure-SVG animation into an SVG file, inline SVG string, or user-installed icon pack entry using a universal preset or MotionRecipe v1, then verify static icon compliance.',
      inputSchema: {
        path: z.string().min(1).optional(),
        svg: z.string().optional(),
        preset: PresetSchema.optional(),
        recipe: z.record(z.string(), z.unknown()).optional(),
        pack: z.string().min(1).optional(),
        icon: z.string().min(1).optional(),
        trigger: TriggerSchema.optional(),
        write: z.boolean().default(false),
      },
    },
    async (args) => handleMiterAnimate(args, resolveSvgSource),
  );

  server.registerTool(
    'miter_verify_motion',
    {
      description:
        'Scrub an animated SVG across sampled Web Animations timestamps in local Chrome to detect missing animations, mid-motion viewBox clipping, and no-op keyframes, with optional filmstrip PNG capture.',
      inputSchema: {
        path: z.string().min(1).optional(),
        svg: z.string().optional(),
        frames: z.number().int().min(2).max(12).optional(),
        tolerance: z.number().min(0).optional(),
        renderFilmstrip: z.boolean().optional(),
        filmstripOut: z.string().min(1).optional(),
      },
    },
    async (args) => handleMiterVerifyMotion(args, resolveSvgSource, sessionManager),
  );
}
