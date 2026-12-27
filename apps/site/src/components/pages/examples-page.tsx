import type { MiterProfile } from '@judexlabs/miter-core/types';
import { ArrowRightIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ExampleCard } from '@/components/sections/example-card';
import { ExampleSourceDialog } from '@/components/sections/example-source-dialog';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { EXAMPLES_MANIFEST, type SiteExample } from '@/data/examples';
import { getExamplesDictionary } from '@/i18n/dictionaries/examples';
import type { Locale } from '@/i18n/locales';
import { toSitePath } from '@/i18n/urls';
import { cn } from '@/lib/utils';

const PROFILE_ORDER: readonly MiterProfile[] = ['diagram', 'illustration', 'standalone', 'icon'];

export interface ExamplesPageProps {
  readonly locale: Locale;
}

export function ExamplesPage({ locale }: ExamplesPageProps) {
  const dict = getExamplesDictionary(locale);
  const [selectedProfile, setSelectedProfile] = useState<MiterProfile | 'all'>('all');
  const [sourceExample, setSourceExample] = useState<SiteExample | null>(null);

  const filtered = useMemo(() => {
    if (selectedProfile === 'all') {
      return EXAMPLES_MANIFEST.examples;
    }
    return EXAMPLES_MANIFEST.examples.filter((entry) => entry.profile === selectedProfile);
  }, [selectedProfile]);

  const statsLabel = dict.statsTemplate.replace('{count}', String(EXAMPLES_MANIFEST.count));

  return (
    <div
      data-pagefind-body
      className="mx-auto w-full max-w-6xl space-y-10 px-4 py-10 sm:px-6 sm:py-14"
    >
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge variant="outline" className="font-mono text-xs font-normal">
            {statsLabel}
          </Badge>
          <a
            href={toSitePath('/playground', locale)}
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'text-foreground')}
          >
            <span>{dict.openPlaygroundCta}</span>
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </a>
        </div>

        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {dict.title}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {dict.subtitle}
        </p>
      </section>

      <section className="space-y-6" aria-label={dict.title}>
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={selectedProfile === 'all' ? 'default' : 'outline'}
            aria-pressed={selectedProfile === 'all'}
            onClick={() => {
              setSelectedProfile('all');
            }}
          >
            {dict.allProfiles} ({EXAMPLES_MANIFEST.count})
          </Button>
          {PROFILE_ORDER.map((profile) => {
            const count = EXAMPLES_MANIFEST.examples.filter(
              (entry) => entry.profile === profile,
            ).length;
            return (
              <Button
                key={profile}
                type="button"
                size="xs"
                variant={selectedProfile === profile ? 'default' : 'outline'}
                aria-pressed={selectedProfile === profile}
                onClick={() => {
                  setSelectedProfile(profile);
                }}
              >
                {dict.profiles[profile]} ({count})
              </Button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
            {dict.emptyState}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {filtered.map((example) => (
              <ExampleCard
                key={example.slug}
                example={example}
                locale={locale}
                dict={dict}
                onInspectSource={setSourceExample}
              />
            ))}
          </div>
        )}
      </section>

      <ExampleSourceDialog
        example={sourceExample}
        locale={locale}
        dict={dict}
        onOpenChange={(open) => {
          if (!open) {
            setSourceExample(null);
          }
        }}
      />
    </div>
  );
}
