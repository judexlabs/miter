import { ArrowRightIcon } from 'lucide-react';
import { MiterInstaller } from '@/components/sections/miter-installer';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { getExampleBySlug } from '@/data/examples';
import {
  MITER_EXIT_CODES,
  MITER_PILLARS,
  MITER_PROFILES_TABLE,
  MITER_VERDICT_SAMPLE,
} from '@/data/miter-install';
import { getMiterDictionary } from '@/i18n/dictionaries/miter';
import type { Locale } from '@/i18n/locales';
import { toDocsPath, toSitePath } from '@/i18n/urls';
import { cn } from '@/lib/utils';

export interface MiterPageProps {
  readonly locale: Locale;
}

type ExitTone = (typeof MITER_EXIT_CODES)[number]['tone'];

function splitVerdictSample(sample: string): {
  readonly checkOutput: string;
  readonly explainCommand: string;
  readonly explainOutput: string;
} {
  const separator = '\n\n---\n';
  const splitIndex = sample.indexOf(separator);

  if (splitIndex === -1) {
    return {
      checkOutput: sample,
      explainCommand: 'miter explain miter/diagram/text-bbox-overflow',
      explainOutput: '',
    };
  }

  const checkOutput = sample.slice(0, splitIndex);
  const explainBlock = sample.slice(splitIndex + separator.length);
  const firstBreak = explainBlock.indexOf('\n\n');

  if (firstBreak === -1) {
    return {
      checkOutput,
      explainCommand: 'miter explain miter/diagram/text-bbox-overflow',
      explainOutput: explainBlock,
    };
  }

  const rawCommand = explainBlock.slice(0, firstBreak).trim();
  const explainCommand = rawCommand.startsWith('$ ') ? rawCommand.slice(2) : rawCommand;
  const explainOutput = explainBlock.slice(firstBreak + 2);

  return { checkOutput, explainCommand, explainOutput };
}

function renderExitCodeBadge(code: string, tone: ExitTone) {
  if (tone === 'accent') {
    return (
      <Badge variant="destructive" className="min-w-6 justify-center font-mono tabular-nums">
        {code}
      </Badge>
    );
  }

  const toneClass =
    tone === 'pass'
      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
      : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400';

  return (
    <Badge
      variant="outline"
      className={cn('min-w-6 justify-center font-mono tabular-nums', toneClass)}
    >
      {code}
    </Badge>
  );
}

const VERDICT_SECTIONS = splitVerdictSample(MITER_VERDICT_SAMPLE);

export function MiterPage({ locale }: MiterPageProps) {
  const dict = getMiterDictionary(locale);
  const docsHref = toDocsPath('', locale);
  const examplesHref = toSitePath('/examples', locale);
  const playgroundHref = toSitePath('/playground', locale);
  const previewExamples = [
    getExampleBySlug('edge-verify-pipeline'),
    getExampleBySlug('precision-drafting-grid'),
    getExampleBySlug('release-scorecard-banner'),
  ].filter((item) => item !== undefined);

  const docsLinks = [
    { label: dict.install.docsLinks.overview, href: docsHref },
    { label: dict.install.docsLinks.rules, href: toDocsPath('rules', locale) },
    { label: dict.install.docsLinks.profiles, href: toDocsPath('profiles-and-config', locale) },
    { label: dict.install.docsLinks.mcp, href: toDocsPath('mcp-and-skills', locale) },
  ] as const;

  return (
    <div data-pagefind-body className="flex flex-col">
      <section aria-labelledby="miter-hero-heading" className="bg-background">
        <div className="mx-auto w-full max-w-6xl px-4 pt-16 pb-12 sm:px-6 sm:pt-24 sm:pb-16">
          <div className="max-w-3xl">
            <h1
              id="miter-hero-heading"
              className="text-[clamp(2.125rem,4.5vw,3.375rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-foreground text-balance"
            >
              {dict.hero.heading}
            </h1>
            <p className="mt-4 max-w-[60ch] text-[1.0625rem] leading-[1.65] text-muted-foreground text-pretty">
              {dict.hero.lead}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#install"
                className={cn(buttonVariants({ variant: 'default', size: 'lg' }), 'px-4.5')}
              >
                {dict.hero.installCta}
              </a>
              <a
                href={docsHref}
                className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'px-4.5')}
              >
                {dict.hero.docsCta}
              </a>
            </div>

            <p className="mt-6 font-mono text-xs leading-relaxed text-muted-foreground tabular-nums">
              {dict.hero.metaLine}
            </p>
          </div>
        </div>
      </section>

      <section
        id="showcase-preview"
        aria-labelledby="showcase-preview-heading"
        className="scroll-mt-20 border-t border-border bg-background"
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-18">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h2
                id="showcase-preview-heading"
                className="text-2xl font-semibold tracking-[-0.02em] text-foreground text-balance sm:text-3xl"
              >
                {dict.showcase.heading}
              </h2>
              <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted-foreground text-pretty">
                {dict.showcase.lead}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={playgroundHref}
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
              >
                {dict.showcase.playgroundCta}
              </a>
              <a
                href={examplesHref}
                className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
              >
                <span>{dict.showcase.browseCta}</span>
                <ArrowRightIcon className="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            {previewExamples.map((example) => (
              <a
                key={example.slug}
                href={`${playgroundHref}?example=${encodeURIComponent(example.slug)}`}
                className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <div className="flex aspect-[16/10] items-center justify-center overflow-hidden border-b border-border bg-muted/35 p-3">
                  {example.dualTheme && example.darkSvg ? (
                    <>
                      <span
                        className="block w-full dark:hidden [&_svg]:h-auto [&_svg]:w-full"
                        dangerouslySetInnerHTML={{ __html: example.svg }}
                      />
                      <span
                        className="hidden w-full dark:block [&_svg]:h-auto [&_svg]:w-full"
                        dangerouslySetInnerHTML={{ __html: example.darkSvg }}
                      />
                    </>
                  ) : (
                    <span
                      className="block max-h-full w-full [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-h-full [&_svg]:w-full"
                      dangerouslySetInnerHTML={{ __html: example.svg }}
                    />
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="font-mono text-[0.6875rem]">
                      {example.profile}
                    </Badge>
                    <span className="font-mono text-[0.6875rem] text-muted-foreground tabular-nums">
                      {dict.showcase.badge}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-foreground group-hover:underline">
                    {example.title[locale]}
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {example.summary[locale]}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section
        id="protocol"
        aria-labelledby="protocol-heading"
        className="scroll-mt-20 border-t border-border bg-background"
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-18">
          <div className="max-w-2xl">
            <h2
              id="protocol-heading"
              className="text-2xl font-semibold tracking-[-0.02em] text-foreground text-balance sm:text-3xl"
            >
              {dict.protocol.heading}
            </h2>
            <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted-foreground text-pretty">
              {dict.protocol.leadBeforeCode}
              <code className="font-mono text-foreground">{dict.protocol.leadCode}</code>
              {dict.protocol.leadAfterCode}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
            <Card
              role="region"
              aria-label={dict.protocol.sampleAria}
              className="gap-0 overflow-hidden py-0"
            >
              <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-2.5 font-mono text-xs text-muted-foreground tabular-nums">
                <span>{dict.protocol.terminalCommand}</span>
                <span>{dict.protocol.terminalExit}</span>
              </div>
              <pre
                tabIndex={0}
                aria-label={dict.protocol.terminalCommand}
                className="overflow-x-auto p-4 font-mono text-xs leading-[1.65] text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:p-5"
              >
                <code>{VERDICT_SECTIONS.checkOutput}</code>
              </pre>

              {VERDICT_SECTIONS.explainOutput.length > 0 && (
                <>
                  <div className="flex items-center justify-between border-y border-border bg-muted/40 px-4 py-2.5 font-mono text-xs text-muted-foreground tabular-nums">
                    <span>{VERDICT_SECTIONS.explainCommand}</span>
                  </div>
                  <pre
                    tabIndex={0}
                    aria-label={VERDICT_SECTIONS.explainCommand}
                    className="overflow-x-auto p-4 font-mono text-xs leading-[1.65] text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:p-5"
                  >
                    <code>{VERDICT_SECTIONS.explainOutput}</code>
                  </pre>
                </>
              )}
            </Card>

            <dl className="divide-y divide-border rounded-xl border border-border bg-muted/30">
              {MITER_EXIT_CODES.map((entry) => (
                <div key={entry.code} className="flex flex-col gap-1 px-4 py-3.5">
                  <dt className="flex items-center gap-2 font-mono text-xs font-medium">
                    {renderExitCodeBadge(entry.code, entry.tone)}
                    <span className="text-foreground">
                      {dict.protocol.exitCodes[entry.code].label}
                    </span>
                  </dt>
                  <dd className="text-xs leading-relaxed text-muted-foreground">
                    {dict.protocol.exitCodes[entry.code].meaning}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section
        id="capabilities"
        aria-labelledby="capabilities-heading"
        className="scroll-mt-20 border-t border-border bg-background"
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <h2
              id="capabilities-heading"
              className="text-2xl font-semibold tracking-[-0.02em] text-foreground text-balance sm:text-3xl"
            >
              {dict.capabilities.heading}
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            {MITER_PILLARS.map((pillar) => {
              const pillarCopy = dict.capabilities.pillars[pillar.id];

              return (
                <Card key={pillar.id}>
                  <CardHeader>
                    <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                      {pillarCopy.badge}
                    </span>
                    <CardTitle>{pillarCopy.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                      {pillarCopy.body}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="mt-14 border-t border-border pt-12">
            <h3 className="text-lg font-semibold tracking-[-0.01em] text-foreground">
              {dict.capabilities.profilesHeading}
            </h3>
            <div
              tabIndex={0}
              role="region"
              aria-label={dict.capabilities.profilesHeading}
              className="mt-4 overflow-x-auto rounded-xl border border-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&_[data-slot=table-container]]:overflow-visible"
            >
              <Table className="min-w-[44rem]">
                <TableHeader className="bg-muted/40 font-mono text-xs">
                  <TableRow>
                    <TableHead className="px-4 font-medium text-muted-foreground">
                      {dict.capabilities.profileColumns.profile}
                    </TableHead>
                    <TableHead className="px-4 font-medium text-muted-foreground">
                      {dict.capabilities.profileColumns.useCase}
                    </TableHead>
                    <TableHead className="px-4 font-medium text-muted-foreground">
                      {dict.capabilities.profileColumns.colorPolicy}
                    </TableHead>
                    <TableHead className="px-4 font-medium text-muted-foreground">
                      {dict.capabilities.profileColumns.nodeBudget}
                    </TableHead>
                    <TableHead className="px-4 font-medium text-muted-foreground">
                      {dict.capabilities.profileColumns.renderedChecks}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="text-xs text-muted-foreground">
                  {MITER_PROFILES_TABLE.map((row) => {
                    const profileCopy = dict.capabilities.profiles[row.profile];

                    return (
                      <TableRow key={row.profile}>
                        <th
                          scope="row"
                          className="px-4 py-3.5 text-left font-mono text-xs font-medium whitespace-nowrap text-foreground"
                        >
                          {row.profile}
                        </th>
                        <TableCell className="px-4 py-3.5 text-foreground">
                          {profileCopy.useCase}
                        </TableCell>
                        <TableCell className="px-4 py-3.5">{profileCopy.colorPolicy}</TableCell>
                        <TableCell className="px-4 py-3.5 font-mono whitespace-nowrap tabular-nums">
                          {row.nodeBudget}
                        </TableCell>
                        <TableCell className="px-4 py-3.5 font-mono text-foreground">
                          {profileCopy.renderedChecks}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>
      </section>

      <section
        id="install"
        aria-labelledby="miter-install-heading"
        className="scroll-mt-20 border-t border-border bg-background"
      >
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <h2
              id="miter-install-heading"
              className="text-2xl font-semibold tracking-[-0.02em] text-foreground text-balance sm:text-3xl"
            >
              {dict.install.heading}
            </h2>
            <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted-foreground text-pretty">
              {dict.install.leadBeforePkg}
              <code className="font-mono text-foreground">{dict.install.pkgCode}</code>
              {dict.install.leadAfterPkg}
            </p>
          </div>

          <div className="mt-8">
            <MiterInstaller locale={locale} />
          </div>

          <nav
            aria-label={dict.install.docsNavAria}
            className="mt-10 grid grid-cols-1 gap-3 border-t border-border pt-8 sm:grid-cols-2 lg:grid-cols-4"
          >
            {docsLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span>{link.label}</span>
                <ArrowRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </a>
            ))}
          </nav>
        </div>
      </section>
    </div>
  );
}
