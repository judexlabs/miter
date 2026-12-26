import { z } from 'zod';
import rawCatalog from '../../../specs/dist/catalog.json' with { type: 'json' };
import type { MiterProfile, RuleLayer } from './types.js';

export type RuleCategory = 'core' | 'motion' | 'diagram';

export type RuleSeverity = 'error' | 'warn';

export interface CatalogRule {
  id: string;
  slug: string;
  category: RuleCategory;
  layer: RuleLayer;
  profiles: MiterProfile[];
  severity: RuleSeverity;
  profileSeverities?: Partial<Record<MiterProfile, RuleSeverity>>;
  autofixable: boolean;
  status: 'active' | 'draft' | 'deprecated';
  standards: string[];
  summary: string;
  why: string;
  implementAndFix: string;
  doNot: string;
  examples?: string;
  fixtures: {
    pass: string[];
    fail: string[];
  };
}

const ProfileSchema = z.enum(['icon', 'illustration', 'diagram', 'standalone']);
const SeveritySchema = z.enum(['error', 'warn']);

const CatalogRuleSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  category: z.enum(['core', 'motion', 'diagram']),
  layer: z.enum(['static', 'rendered']),
  profiles: z.array(ProfileSchema),
  severity: SeveritySchema,
  profileSeverities: z
    .object({
      icon: SeveritySchema.optional(),
      illustration: SeveritySchema.optional(),
      diagram: SeveritySchema.optional(),
      standalone: SeveritySchema.optional(),
    })
    .optional(),
  autofixable: z.boolean(),
  status: z.enum(['active', 'draft', 'deprecated']),
  standards: z.array(z.string()),
  summary: z.string().min(1),
  why: z.string().min(1),
  implementAndFix: z.string().min(1),
  doNot: z.string().min(1),
  examples: z.string().optional(),
  fixtures: z.object({
    pass: z.array(z.string()),
    fail: z.array(z.string()),
  }),
});

const CatalogSchema = z.object({
  schemaVersion: z.literal(1),
  ruleCount: z.number().int().nonnegative(),
  rules: z.array(CatalogRuleSchema),
});

const parsedCatalog = CatalogSchema.parse(rawCatalog);
const catalogRules: readonly CatalogRule[] = Object.freeze(parsedCatalog.rules);
const rulesById = new Map<string, CatalogRule>(catalogRules.map((rule) => [rule.id, rule]));

export function getCatalog(): readonly CatalogRule[] {
  return catalogRules;
}

export function getCatalogRule(id: string): CatalogRule | undefined {
  return rulesById.get(id);
}
