import {
  ArrowRightIcon,
  CodeIcon,
  MoonIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  SunIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import type { SiteExample } from '@/data/examples';
import { LUCIDE_MANIFEST } from '@/data/lucide-icons';
import type { ExamplesDictionary } from '@/i18n/dictionaries/examples';
import type { Locale } from '@/i18n/locales';
import { toSitePath } from '@/i18n/urls';
import { getRuleDocHref } from '@/lib/playground-sandbox';
import { cn } from '@/lib/utils';

export interface ExampleCardProps {
  readonly example: SiteExample;
  readonly locale: Locale;
  readonly dict: ExamplesDictionary;
  readonly onInspectSource: (example: SiteExample) => void;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatRuleShort(ruleId: string): string {
  const parts = ruleId.split('/');
  return parts[2] ?? ruleId;
}

export function ExampleCard({ example, locale, dict, onInspectSource }: ExampleCardProps) {
  const [stageTheme, setStageTheme] = useState<'auto' | 'light' | 'dark'>('auto');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [replayNonce, setReplayNonce] = useState(0);

  const isWide =
    example.profile === 'diagram' || example.profile === 'standalone' || example.profile === 'icon';
  const playgroundHref = `${toSitePath('/playground', locale)}?example=${encodeURIComponent(example.slug)}`;
  const iconsHref = toSitePath('/icons', locale);
  const suiteIcons = example.lucideIcons
    ? example.lucideIcons
        .map((name) => LUCIDE_MANIFEST.icons.find((item) => item.name === name))
        .filter((item) => item !== undefined)
    : [];

  const stageThemeClass =
    stageTheme === 'light'
      ? 'miter-stage-light'
      : stageTheme === 'dark'
        ? 'miter-stage-dark'
        : 'bg-muted/30';

  const verifiedText = dict.badges.verifiedTemplate
    .replace('{errors}', String(example.metrics.errors))
    .replace('{warnings}', String(example.metrics.warnings));

  return (
    <article
      className={cn(
        'flex flex-col overflow-hidden rounded-xl border border-border bg-card',
        isWide ? 'lg:col-span-2' : 'lg:col-span-1',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/25 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-mono text-[0.6875rem]">
            {dict.profiles[example.profile]} · {example.profile}
          </Badge>
          {example.dualTheme && (
            <Badge variant="secondary" className="font-mono text-[0.6875rem]">
              {dict.badges.camoPair}
            </Badge>
          )}
          {example.animated && (
            <Badge variant="secondary" className="font-mono text-[0.6875rem]">
              {dict.badges.animated}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <div
            role="group"
            aria-label={dict.controls.themeToggleAria}
            className="inline-flex items-center rounded-md border border-border bg-background p-0.5"
          >
            <Button
              type="button"
              size="xs"
              variant={stageTheme === 'light' ? 'secondary' : 'ghost'}
              aria-pressed={stageTheme === 'light'}
              onClick={() => {
                setStageTheme('light');
              }}
            >
              <SunIcon className="size-3" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{dict.controls.light}</span>
            </Button>
            <Button
              type="button"
              size="xs"
              variant={stageTheme === 'dark' ? 'secondary' : 'ghost'}
              aria-pressed={stageTheme === 'dark'}
              onClick={() => {
                setStageTheme('dark');
              }}
            >
              <MoonIcon className="size-3" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{dict.controls.dark}</span>
            </Button>
          </div>

          {example.animated && (
            <>
              <Button
                type="button"
                size="xs"
                variant={reducedMotion ? 'default' : 'outline'}
                aria-pressed={reducedMotion}
                onClick={() => {
                  setReducedMotion((value) => !value);
                }}
              >
                {reducedMotion ? (
                  <PlayIcon className="size-3" aria-hidden="true" />
                ) : (
                  <PauseIcon className="size-3" aria-hidden="true" />
                )}
                <span>{dict.controls.reducedMotion}</span>
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => {
                  setReplayNonce((n) => n + 1);
                }}
              >
                <RotateCcwIcon className="size-3" aria-hidden="true" />
                <span>{dict.controls.replay}</span>
              </Button>
            </>
          )}
        </div>
      </div>

      <div
        className={cn(
          'relative flex min-h-56 items-center justify-center border-b border-border p-5 sm:p-8',
          stageThemeClass,
          reducedMotion && 'miter-reduced-motion',
        )}
      >
        {suiteIcons.length > 0 ? (
          <div className="flex w-full flex-col gap-6">
            <div className="space-y-2">
              <div className="font-mono text-[0.6875rem] text-muted-foreground">
                {dict.iconSuite.toolbarLabel}
              </div>
              <div className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 shadow-xs">
                {suiteIcons.map((icon) => (
                  <span
                    key={`${icon.name}-tb-${replayNonce}`}
                    data-state={replayNonce > 0 ? 'active' : undefined}
                    title={icon.name}
                    className="miter-trigger inline-flex size-8 items-center justify-center rounded-md text-foreground hover:bg-muted [&_svg]:size-5"
                    dangerouslySetInnerHTML={{ __html: icon.svg }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-[0.6875rem] text-muted-foreground">
                {dict.iconSuite.magnifiedLabel}
              </div>
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                {suiteIcons.map((icon) => (
                  <div
                    key={`${icon.name}-lg-${replayNonce}`}
                    data-state={replayNonce > 0 ? 'active' : undefined}
                    className="miter-trigger flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card px-2 py-4 text-foreground"
                  >
                    <span
                      className="flex size-10 items-center justify-center [&_svg]:size-9"
                      dangerouslySetInnerHTML={{ __html: icon.svg }}
                    />
                    <span className="font-mono text-[0.6875rem] whitespace-nowrap text-muted-foreground">
                      {icon.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : example.dualTheme && example.darkSvg ? (
          <div key={replayNonce} className="w-full max-w-5xl [&_svg]:h-auto [&_svg]:w-full">
            {stageTheme === 'light' && (
              <span data-variant="light" dangerouslySetInnerHTML={{ __html: example.svg }} />
            )}
            {stageTheme === 'dark' && (
              <span data-variant="dark" dangerouslySetInnerHTML={{ __html: example.darkSvg }} />
            )}
            {stageTheme === 'auto' && (
              <>
                <span
                  data-variant="light"
                  className="block dark:hidden"
                  dangerouslySetInnerHTML={{ __html: example.svg }}
                />
                <span
                  data-variant="dark"
                  className="hidden dark:block"
                  dangerouslySetInnerHTML={{ __html: example.darkSvg }}
                />
              </>
            )}
          </div>
        ) : (
          <div
            key={replayNonce}
            className="w-full max-w-5xl [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:w-full"
            dangerouslySetInnerHTML={{ __html: example.svg }}
          />
        )}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              {example.title[locale]}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {example.summary[locale]}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[0.6875rem]">
            <Badge
              variant="outline"
              className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
            >
              {verifiedText}
            </Badge>
            {example.metrics.chromeVerified && (
              <Badge variant="outline" className="text-muted-foreground">
                {dict.badges.chromeVerified}
              </Badge>
            )}
          </div>
        </div>

        <p className="rounded-lg border border-border bg-muted/25 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
          <strong className="font-medium text-foreground">{dict.meta.craftNote}: </strong>
          {example.craftNotes[locale]}
        </p>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[0.6875rem] text-muted-foreground tabular-nums">
          <span>
            {dict.meta.viewBox}: <strong className="text-foreground">{example.viewBox}</strong>
          </span>
          <span>
            {dict.meta.primitives}:{' '}
            <strong className="text-foreground">{example.metrics.primitiveCount}</strong>
          </span>
          <span>
            {dict.meta.size}:{' '}
            <strong className="text-foreground">{formatByteSize(example.metrics.byteSize)}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-muted-foreground">
            {dict.meta.rulesLabel}:
          </span>
          {example.highlightRules.map((ruleId) => (
            <a
              key={ruleId}
              href={getRuleDocHref(ruleId, locale)}
              className="rounded border border-border bg-background px-2 py-0.5 font-mono text-[0.6875rem] text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {formatRuleShort(ruleId)}
            </a>
          ))}
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={playgroundHref}
              className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
            >
              <span>{dict.actions.openInPlayground}</span>
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </a>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onInspectSource(example);
              }}
            >
              <CodeIcon className="size-3.5" aria-hidden="true" />
              <span>{dict.actions.viewSource}</span>
            </Button>
          </div>

          {suiteIcons.length > 0 && (
            <a
              href={iconsHref}
              className={cn(
                buttonVariants({ variant: 'ghost', size: 'sm' }),
                'text-muted-foreground hover:text-foreground',
              )}
            >
              <span>{dict.actions.exploreIcons}</span>
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
