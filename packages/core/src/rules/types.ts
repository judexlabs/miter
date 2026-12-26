import type { Diagnostic } from '../diagnostics.js';
import type { ParsedSvg } from '../parser.js';
import type { MiterConfig, MiterProfile, ProfileSource } from '../types.js';

export interface StaticRuleContext {
  parsed: ParsedSvg;
  profile: MiterProfile;
  profileSource: ProfileSource;
  config: MiterConfig;
}

export interface StaticRule {
  id: string;
  checkFile: (ctx: StaticRuleContext) => Diagnostic[];
  checkBatch?: (contexts: readonly StaticRuleContext[]) => Diagnostic[];
}
