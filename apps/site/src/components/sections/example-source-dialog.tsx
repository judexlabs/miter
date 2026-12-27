import { DownloadIcon } from 'lucide-react';
import { useState } from 'react';
import { CopyButton } from '@/components/shell/copy-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { SiteExample } from '@/data/examples';
import type { ExamplesDictionary } from '@/i18n/dictionaries/examples';
import type { Locale } from '@/i18n/locales';

export interface ExampleSourceDialogProps {
  readonly example: SiteExample | null;
  readonly locale: Locale;
  readonly dict: ExamplesDictionary;
  readonly onOpenChange: (open: boolean) => void;
}

function triggerSvgDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function ExampleSourceDialog({
  example,
  locale,
  dict,
  onOpenChange,
}: ExampleSourceDialogProps) {
  const [variant, setVariant] = useState<'light' | 'dark'>('light');

  if (!example) {
    return null;
  }

  const activeSource =
    example.dualTheme && variant === 'dark' && example.darkSvg ? example.darkSvg : example.svg;
  const activeFilename = example.dualTheme
    ? `${example.slug}-${variant}.svg`
    : `${example.slug}.svg`;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] overflow-hidden sm:max-w-3xl">
        <DialogHeader className="min-w-0 pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle>{example.title[locale]}</DialogTitle>
            <Badge variant="outline" className="font-mono text-[0.6875rem]">
              {example.profile}
            </Badge>
          </div>
          <DialogDescription>{dict.sourceDialog.subtitle}</DialogDescription>
        </DialogHeader>

        {example.dualTheme && example.darkSvg ? (
          <Tabs
            value={variant}
            onValueChange={(value) => {
              setVariant(value === 'dark' ? 'dark' : 'light');
            }}
            className="w-full min-w-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TabsList>
                <TabsTrigger value="light">{dict.actions.lightSourceTab}</TabsTrigger>
                <TabsTrigger value="dark">{dict.actions.darkSourceTab}</TabsTrigger>
              </TabsList>
              <div className="flex items-center gap-2">
                <CopyButton
                  text={activeSource}
                  label={dict.actions.copySvg}
                  copiedLabel={dict.actions.copied}
                  errorLabel={dict.actions.copyError}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    triggerSvgDownload(activeFilename, activeSource);
                  }}
                >
                  <DownloadIcon className="size-3.5" aria-hidden="true" />
                  <span>{dict.actions.downloadSvg}</span>
                </Button>
              </div>
            </div>
            <TabsContent value="light" className="min-w-0 pt-2">
              <pre className="max-h-96 w-full max-w-full overflow-auto rounded-lg border border-border bg-muted/40 p-3 font-mono text-xs leading-relaxed text-foreground">
                <code>{example.svg}</code>
              </pre>
            </TabsContent>
            <TabsContent value="dark" className="min-w-0 pt-2">
              <pre className="max-h-96 w-full max-w-full overflow-auto rounded-lg border border-border bg-muted/40 p-3 font-mono text-xs leading-relaxed text-foreground">
                <code>{example.darkSvg}</code>
              </pre>
            </TabsContent>
          </Tabs>
        ) : (
          <div className="min-w-0 space-y-3">
            <div className="flex items-center justify-end gap-2">
              <CopyButton
                text={activeSource}
                label={dict.actions.copySvg}
                copiedLabel={dict.actions.copied}
                errorLabel={dict.actions.copyError}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  triggerSvgDownload(activeFilename, activeSource);
                }}
              >
                <DownloadIcon className="size-3.5" aria-hidden="true" />
                <span>{dict.actions.downloadSvg}</span>
              </Button>
            </div>
            <pre className="max-h-96 w-full max-w-full overflow-auto rounded-lg border border-border bg-muted/40 p-3 font-mono text-xs leading-relaxed text-foreground">
              <code>{activeSource}</code>
            </pre>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
