import type { MotionArchetype } from '@judexlabs/miter-motion';
import { ArrowRightIcon, RotateCcwIcon, SearchIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { IconDetailDialog } from '@/components/sections/icon-detail-dialog';
import { SvgMotionPlayground } from '@/components/sections/svg-motion-playground';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LUCIDE_MANIFEST, type SiteLucideIcon } from '@/data/lucide-icons';
import { getIconsDictionary } from '@/i18n/dictionaries/icons';
import type { Locale } from '@/i18n/locales';
import { toDocsPath } from '@/i18n/urls';
import { cn } from '@/lib/utils';

const ARCHETYPE_ORDER: readonly MotionArchetype[] = [
  'swing',
  'draw',
  'nudge',
  'rotate',
  'pop',
  'semantic',
  'ambient',
];

export interface IconsPageProps {
  readonly locale: Locale;
}

export function IconsPage({ locale }: IconsPageProps) {
  const dict = getIconsDictionary(locale);
  const [query, setQuery] = useState('');
  const [archetype, setArchetype] = useState<MotionArchetype | 'all'>('all');
  const [replayNonce, setReplayNonce] = useState(0);
  const [selectedIcon, setSelectedIcon] = useState<SiteLucideIcon | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LUCIDE_MANIFEST.icons.filter((icon) => {
      if (archetype !== 'all' && icon.archetype !== archetype) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        icon.name.toLowerCase().includes(q) ||
        icon.aliases.some((alias) => alias.toLowerCase().includes(q)) ||
        icon.description.toLowerCase().includes(q)
      );
    });
  }, [query, archetype]);

  const statsLabel = dict.statsTemplate
    .replace('{lucideVersion}', LUCIDE_MANIFEST.lucideVersion)
    .replace('{count}', String(LUCIDE_MANIFEST.count));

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
            href={toDocsPath('icon-motion', locale)}
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'sm' }),
              'text-muted-foreground hover:text-foreground',
            )}
          >
            <span>{dict.docsLink}</span>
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

      <section className="space-y-5" aria-label={dict.title}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              placeholder={dict.searchPlaceholder}
              aria-label={dict.searchAria}
              className="pl-8"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setReplayNonce((n) => n + 1);
            }}
          >
            <RotateCcwIcon className="size-3.5" aria-hidden="true" />
            <span>{dict.replayAll}</span>
          </Button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="xs"
            variant={archetype === 'all' ? 'default' : 'outline'}
            aria-pressed={archetype === 'all'}
            onClick={() => {
              setArchetype('all');
            }}
          >
            {dict.allArchetypes} ({LUCIDE_MANIFEST.count})
          </Button>
          {ARCHETYPE_ORDER.map((item) => {
            const count = LUCIDE_MANIFEST.icons.filter((icon) => icon.archetype === item).length;
            return (
              <Button
                key={item}
                type="button"
                size="xs"
                variant={archetype === item ? 'default' : 'outline'}
                aria-pressed={archetype === item}
                onClick={() => {
                  setArchetype(item);
                }}
              >
                {dict.archetypes[item]} ({count})
              </Button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
            {dict.emptyState}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {filtered.map((icon) => (
              <button
                key={icon.name}
                type="button"
                title={dict.inspectHint}
                onClick={() => {
                  setSelectedIcon(icon);
                }}
                data-state={replayNonce > 0 ? 'active' : undefined}
                className="miter-trigger group flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card px-2 py-4 text-center text-foreground transition-colors hover:border-ring hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span
                  key={replayNonce}
                  className="flex size-8 items-center justify-center [&_svg]:size-6"
                  dangerouslySetInnerHTML={{ __html: icon.svg }}
                />
                <span className="max-w-full truncate font-mono text-[0.6875rem] text-muted-foreground group-hover:text-foreground">
                  {icon.name}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <SvgMotionPlayground dict={dict} />

      <IconDetailDialog
        icon={selectedIcon}
        locale={locale}
        dict={dict}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedIcon(null);
          }
        }}
      />
    </div>
  );
}
