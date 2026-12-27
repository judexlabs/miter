import { ArrowUpRightIcon, RotateCcwIcon } from 'lucide-react';
import { useState } from 'react';
import { CopyButton } from '@/components/shell/copy-button';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { SiteLucideIcon } from '@/data/lucide-icons';
import type { IconsDictionary } from '@/i18n/dictionaries/icons';
import type { Locale } from '@/i18n/locales';
import { toSitePath } from '@/i18n/urls';
import { cn } from '@/lib/utils';

export interface IconDetailDialogProps {
  readonly icon: SiteLucideIcon | null;
  readonly locale: Locale;
  readonly dict: IconsDictionary;
  readonly onOpenChange: (open: boolean) => void;
}

function toCamelCase(name: string): string {
  return name.replace(/-([a-z0-9])/g, (_, ch: string) => ch.toUpperCase());
}

export function IconDetailDialog({ icon, locale, dict, onOpenChange }: IconDetailDialogProps) {
  const [replayCount, setReplayCount] = useState(1);

  if (!icon) {
    return null;
  }

  const importSnippet = `import { ${toCamelCase(icon.name)} } from '@judexlabs/miter-lucide/${icon.name}';`;
  const recipeJson = JSON.stringify(icon.recipe, null, 2);
  const partEntries = Object.entries(icon.parts);

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="font-mono text-base">{icon.name}</DialogTitle>
            <Badge variant="outline">{dict.archetypes[icon.archetype]}</Badge>
            <Badge variant="secondary" className="font-mono text-[0.6875rem]">
              {typeof icon.recipe['trigger'] === 'string' ? icon.recipe['trigger'] : 'hover'}
            </Badge>
          </div>
          <DialogDescription>{icon.description}</DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="preview" className="w-full">
          <TabsList>
            <TabsTrigger value="preview">{dict.dialog.previewTab}</TabsTrigger>
            <TabsTrigger value="svg">{dict.dialog.svgTab}</TabsTrigger>
            <TabsTrigger value="recipe">{dict.dialog.recipeTab}</TabsTrigger>
          </TabsList>

          <TabsContent value="preview" className="space-y-4 pt-3">
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border bg-muted/40 py-8">
              <div
                key={`${icon.name}-${replayCount}`}
                data-state="active"
                className="miter-trigger flex size-24 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-xs [&_svg]:size-16"
                dangerouslySetInnerHTML={{ __html: icon.svg }}
              />
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setReplayCount((n) => n + 1);
                  }}
                >
                  <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                  <span>{dict.dialog.replay}</span>
                </Button>
                <a
                  href={`${toSitePath('/playground', locale)}?icon=${encodeURIComponent(icon.name)}`}
                  className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
                >
                  <span>{dict.dialog.openInPlayground}</span>
                  <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {dict.dialog.importLabel}
                </span>
                <CopyButton
                  text={importSnippet}
                  label={dict.dialog.copyImport}
                  copiedLabel={dict.dialog.copied}
                  errorLabel={dict.dialog.copyError}
                />
              </div>
              <pre className="overflow-x-auto rounded-md border border-border bg-muted/50 px-3 py-2 font-mono text-xs text-foreground">
                <code>{importSnippet}</code>
              </pre>
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-md border border-border p-3">
                <div className="font-medium text-muted-foreground">{dict.dialog.hashLabel}</div>
                <div className="mt-1 font-mono text-foreground">{icon.geometryHash}</div>
                {icon.aliases.length > 0 && (
                  <div className="mt-2">
                    <span className="font-medium text-muted-foreground">
                      {dict.dialog.aliasLabel}:{' '}
                    </span>
                    <span className="font-mono text-foreground">{icon.aliases.join(', ')}</span>
                  </div>
                )}
              </div>

              <div className="rounded-md border border-border p-3">
                <div className="font-medium text-muted-foreground">{dict.dialog.partsLabel}</div>
                <ul className="mt-1 space-y-1">
                  {partEntries.map(([partName, meta]) => (
                    <li key={partName} className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-foreground">{partName}</span>
                      <span className="text-muted-foreground">
                        [{meta.index}] {meta.tag}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="svg" className="space-y-2 pt-3">
            <div className="flex justify-end">
              <CopyButton
                text={icon.svg}
                label={dict.dialog.copySvg}
                copiedLabel={dict.dialog.copied}
                errorLabel={dict.dialog.copyError}
              />
            </div>
            <pre className="max-h-72 overflow-auto rounded-md border border-border bg-muted/50 p-3 font-mono text-xs text-foreground">
              <code>{icon.svg}</code>
            </pre>
          </TabsContent>

          <TabsContent value="recipe" className="space-y-2 pt-3">
            <div className="flex justify-end">
              <CopyButton
                text={recipeJson}
                label={dict.dialog.copyRecipe}
                copiedLabel={dict.dialog.copied}
                errorLabel={dict.dialog.copyError}
              />
            </div>
            <pre className="max-h-72 overflow-auto rounded-md border border-border bg-muted/50 p-3 font-mono text-xs text-foreground">
              <code>{recipeJson}</code>
            </pre>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
