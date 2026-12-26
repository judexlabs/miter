export type MiterProfile = 'icon' | 'illustration' | 'diagram' | 'standalone';

export type ProfileSource = 'flag' | 'attribute' | 'config' | 'inferred';

export type Severity = 'error' | 'warn' | 'info';

export type RuleLayer = 'static' | 'rendered';

export interface SvgInput {
  file: string;
  source: string;
}

export interface MiterConfig {
  profiles: Record<string, MiterProfile>;
  rules: Record<
    string,
    | 'off'
    | 'warn'
    | 'error'
    | {
        severity?: 'off' | 'warn' | 'error';
        decimals?: number;
        maxNodes?: number;
      }
  >;
  ignore: string[];
}
