import type { Diagnostic } from '@judexlabs/miter-core/diagnostics';
import { ArrowUpRightIcon, CheckCircle2Icon, ChevronDownIcon } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import type { PlaygroundDictionary } from '@/i18n/dictionaries/playground';
import type { Locale } from '@/i18n/locales';
import {
  type PlaygroundRenderedResult,
  type PlaygroundStaticResult,
} from '@/lib/playground-engine';
import { getRuleDocHref } from '@/lib/playground-sandbox';
import { cn } from '@/lib/utils';

export interface PlaygroundDiagnosticsProps {
  readonly locale: Locale;
  readonly dict: PlaygroundDictionary;
  readonly staticResult: PlaygroundStaticResult;
  readonly renderedResult: PlaygroundRenderedResult;
  readonly selectedKey: string | null;
  readonly onSelectDiagnostic: (diag: Diagnostic, key: string) => void;
}

function makeDiagKey(diag: Diagnostic, index: number): string {
  return `${diag.ruleId}-${diag.location.line}-${diag.location.column}-${index}`;
}

export function PlaygroundDiagnostics({
  locale,
  dict,
  staticResult,
  renderedResult,
  selectedKey,
  onSelectDiagnostic,
}: PlaygroundDiagnosticsProps) {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const combined = [...staticResult.diagnostics, ...renderedResult.diagnostics];
  const errorCount = combined.filter((d) => d.severity === 'error').length;
  const warningCount = combined.filter((d) => d.severity === 'warn').length;
  const hasFatal = staticResult.fatal !== null;

  const statusTone = hasFatal
    ? 'border-destructive/40 bg-destructive/10 text-destructive'
    : errorCount > 0
      ? 'border-destructive/40 bg-destructive/10 text-destructive'
      : warningCount > 0
        ? 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'
        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400';

  const statusLabel = hasFatal
    ? dict.diagnostics.fatal
    : errorCount > 0
      ? dict.diagnostics.fail
      : dict.diagnostics.pass;

  const rulesSummary = dict.diagnostics.rulesCheckedTemplate
    .replace('{staticCount}', String(staticResult.staticRulesChecked))
    .replace('{renderedCount}', String(renderedResult.ranRuleIds.length));

  const viewBoxText = renderedResult.probe?.viewBox
    ? `${renderedResult.probe.viewBox.x} ${renderedResult.probe.viewBox.y} ${renderedResult.probe.viewBox.width} ${renderedResult.probe.viewBox.height}`
    : 'none';
  const probeSummary = dict.diagnostics.probeMetaTemplate
    .replace('{elements}', String(renderedResult.probe?.elements.length ?? 0))
    .replace('{viewBox}', viewBoxText);

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/25 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className={cn('font-mono text-xs font-semibold', statusTone)}>
            {statusLabel}
          </Badge>
          <span className="font-mono text-xs text-foreground tabular-nums">
            {errorCount} {dict.diagnostics.errors} · {warningCount} {dict.diagnostics.warnings}
          </span>
          <Badge variant="secondary" className="font-mono text-[0.6875rem]">
            {dict.diagnostics.profilePrefix}={staticResult.profile} ({staticResult.profileSource})
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[0.6875rem] text-muted-foreground tabular-nums">
          <span>{rulesSummary}</span>
          <span>{probeSummary}</span>
        </div>
      </div>

      <div className="max-h-96 overflow-y-auto p-3">
        {hasFatal && staticResult.fatal ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 p-3.5 text-xs text-destructive"
          >
            <div className="font-mono font-semibold">{staticResult.fatal.code}</div>
            <p className="mt-1 leading-relaxed">{staticResult.fatal.message}</p>
          </div>
        ) : combined.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-8 text-center">
            <CheckCircle2Icon
              className="size-6 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <div className="text-sm font-medium text-foreground">{dict.diagnostics.emptyTitle}</div>
            <p className="max-w-md text-xs text-muted-foreground">{dict.diagnostics.emptyBody}</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {combined.map((diag, index) => {
              const key = makeDiagKey(diag, index);
              const isSelected = selectedKey === key;
              const isExpanded = expandedKey === key;
              return (
                <li
                  key={key}
                  className={cn(
                    'rounded-lg border p-3 transition-colors',
                    isSelected
                      ? 'border-ring bg-muted/40'
                      : 'border-border bg-background hover:bg-muted/20',
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDiagnostic(diag, key);
                      }}
                      className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={diag.severity === 'error' ? 'destructive' : 'outline'}
                          className="font-mono text-[0.625rem] uppercase"
                        >
                          {diag.severity}
                        </Badge>
                        <span className="font-mono text-xs font-medium text-foreground">
                          {diag.ruleId}
                        </span>
                        <span className="font-mono text-[0.6875rem] text-muted-foreground tabular-nums">
                          {diag.location.line}:{diag.location.column}
                          {diag.location.selector ? ` · ${diag.location.selector}` : ''}
                        </span>
                        {diag.autofixable && (
                          <Badge variant="secondary" className="text-[0.625rem]">
                            {dict.diagnostics.autofixable}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {diag.summary}
                      </p>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <a
                        href={getRuleDocHref(diag.ruleId, locale)}
                        className="inline-flex items-center gap-0.5 rounded px-1.5 py-1 font-mono text-[0.6875rem] text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      >
                        <span>{dict.diagnostics.docLink}</span>
                        <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-label={diag.why}
                        onClick={() => {
                          setExpandedKey(isExpanded ? null : key);
                        }}
                        className="inline-flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <ChevronDownIcon
                          className={cn(
                            'size-3.5 transition-transform',
                            isExpanded && 'rotate-180',
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-2.5 space-y-1.5 border-t border-border pt-2.5 text-xs leading-relaxed text-muted-foreground">
                      <div>
                        <strong className="font-medium text-foreground">
                          {dict.diagnostics.whyLabel}:{' '}
                        </strong>
                        {diag.why}
                      </div>
                      <div>
                        <strong className="font-medium text-foreground">
                          {dict.diagnostics.fixLabel}:{' '}
                        </strong>
                        {diag.fix}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
