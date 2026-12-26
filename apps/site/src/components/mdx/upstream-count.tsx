import { resolveUpstreamCount } from '@/lib/upstream-markdown';

export interface UpstreamCountProps {
  readonly source: 'miter';
  readonly metric:
    | 'rules'
    | 'staticRules'
    | 'renderedRules'
    | 'coreRules'
    | 'motionRules'
    | 'diagramRules'
    | 'autofixRules'
    | 'mcpTools'
    | 'profiles';
}

export function UpstreamCount({ source, metric }: UpstreamCountProps) {
  const count = resolveUpstreamCount(source, metric);

  return <span className="tabular-nums">{count}</span>;
}
