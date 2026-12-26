import type { RuleCategory } from './catalog.js';
import type { MiterProfile, ProfileSource, RuleLayer, Severity } from './types.js';

export interface DiagnosticLocation {
  line: number;
  column: number;
  selector?: string;
}

export interface Diagnostic {
  ruleId: string;
  category: RuleCategory;
  layer: RuleLayer;
  severity: Severity;
  autofixable: boolean;
  file: string;
  profile: MiterProfile;
  profileSource: ProfileSource;
  location: DiagnosticLocation;
  summary: string;
  evidence: Record<string, unknown>;
  why: string;
  fix: string;
  doNot: string;
}

export interface SkippedRule {
  ruleId: string;
  layer: RuleLayer;
  reason: 'CHROME_UNAVAILABLE' | 'STATIC_ONLY' | 'RULE_DISABLED' | 'PROFILE_EXCLUDED';
  message?: string;
}

export interface FileVerdict {
  file: string;
  profile: MiterProfile;
  profileSource: ProfileSource;
  diagnostics: Diagnostic[];
  skipped: SkippedRule[];
  fatal?: {
    code: 'MTR-PARSE-001' | 'MTR-ENV-001';
    message: string;
  };
}
