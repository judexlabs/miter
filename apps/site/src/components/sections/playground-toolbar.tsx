import type { MiterProfile } from '@judexlabs/miter-core/types';
import {
  ChevronDownIcon,
  DownloadIcon,
  RotateCcwIcon,
  Undo2Icon,
  UploadIcon,
  WandSparklesIcon,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { CopyButton } from '@/components/shell/copy-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { BROKEN_PLAYGROUND_SAMPLES, EXAMPLES_MANIFEST } from '@/data/examples';
import type { PlaygroundDictionary } from '@/i18n/dictionaries/playground';
import type { Locale } from '@/i18n/locales';

const MAX_UPLOAD_BYTES = 256 * 1024;
const PROFILE_OPTIONS: readonly (MiterProfile | 'auto')[] = [
  'auto',
  'diagram',
  'illustration',
  'standalone',
  'icon',
];

export interface PlaygroundToolbarProps {
  readonly locale: Locale;
  readonly dict: PlaygroundDictionary;
  readonly activeLabel: string;
  readonly activeSlug: string;
  readonly source: string;
  readonly profileOverride: MiterProfile | 'auto';
  readonly autofixableCount: number;
  readonly hasFatal: boolean;
  readonly canUndo: boolean;
  readonly onSelectPreset: (slug: string, source: string, profile: MiterProfile | 'auto') => void;
  readonly onUploadSvg: (name: string, content: string) => void;
  readonly onProfileChange: (profile: MiterProfile | 'auto') => void;
  readonly onAutoFix: () => void;
  readonly onUndo: () => void;
  readonly onReset: () => void;
}

function downloadSvg(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function PlaygroundToolbar({
  locale,
  dict,
  activeLabel,
  activeSlug,
  source,
  profileOverride,
  autofixableCount,
  hasFatal,
  canUndo,
  onSelectPreset,
  onUploadSvg,
  onProfileChange,
  onAutoFix,
  onUndo,
  onReset,
}: PlaygroundToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(dict.toolbar.uploadTooLarge);
      return;
    }
    setUploadError(null);
    void file
      .text()
      .then((text) => {
        onUploadSvg(file.name, text);
      })
      .catch(() => {
        setUploadError(dict.toolbar.uploadError);
      });
  };

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button type="button" variant="outline" size="sm" className="gap-1.5" />}
            >
              <span className="max-w-52 truncate">{activeLabel}</span>
              <ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="max-h-96 w-96 overflow-y-auto bg-popover">
              <DropdownMenuGroup>
                <DropdownMenuLabel>{dict.toolbar.verifiedGroup}</DropdownMenuLabel>
                {EXAMPLES_MANIFEST.examples.map((example) => (
                  <DropdownMenuItem
                    key={example.slug}
                    onClick={() => {
                      onSelectPreset(example.slug, example.svg, example.profile);
                    }}
                  >
                    <div className="flex w-full min-w-0 items-center justify-between gap-3">
                      <span className="truncate">{example.title[locale]}</span>
                      <Badge variant="outline" className="shrink-0 font-mono text-[0.625rem]">
                        {example.profile}
                      </Badge>
                    </div>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>{dict.toolbar.flawedGroup}</DropdownMenuLabel>
                {BROKEN_PLAYGROUND_SAMPLES.map((sample) => (
                  <DropdownMenuItem
                    key={sample.slug}
                    onClick={() => {
                      onSelectPreset(sample.slug, sample.svg, sample.profile);
                    }}
                  >
                    <div className="flex w-full min-w-0 items-center justify-between gap-3">
                      <span className="truncate">{sample.title[locale]}</span>
                      <Badge variant="destructive" className="shrink-0 font-mono text-[0.625rem]">
                        {sample.profile}
                      </Badge>
                    </div>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button type="button" variant="outline" size="sm" className="gap-1.5" />}
            >
              <span className="text-muted-foreground">{dict.toolbar.profileLabel}:</span>
              <span className="font-mono text-xs">
                {profileOverride === 'auto' ? dict.toolbar.profileAuto : profileOverride}
              </span>
              <ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {PROFILE_OPTIONS.map((option) => (
                <DropdownMenuItem
                  key={option}
                  onClick={() => {
                    onProfileChange(option);
                  }}
                >
                  <span className="font-mono text-xs">
                    {option === 'auto' ? dict.toolbar.profileAuto : option}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <input
            ref={fileInputRef}
            type="file"
            accept=".svg,image/svg+xml"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              fileInputRef.current?.click();
            }}
          >
            <UploadIcon className="size-3.5" aria-hidden="true" />
            <span>{dict.toolbar.uploadSvg}</span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={hasFatal || autofixableCount === 0}
            onClick={onAutoFix}
          >
            <WandSparklesIcon className="size-3.5" aria-hidden="true" />
            <span>{dict.toolbar.autoFix}</span>
            {autofixableCount > 0 && (
              <span className="ml-0.5 rounded bg-background/20 px-1.5 font-mono text-[0.6875rem] tabular-nums">
                {autofixableCount}
              </span>
            )}
          </Button>

          <Button type="button" variant="outline" size="sm" disabled={!canUndo} onClick={onUndo}>
            <Undo2Icon className="size-3.5" aria-hidden="true" />
            <span>{dict.toolbar.undo}</span>
          </Button>

          <Button type="button" variant="outline" size="sm" onClick={onReset}>
            <RotateCcwIcon className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{dict.toolbar.reset}</span>
          </Button>

          <CopyButton
            text={source}
            label={dict.toolbar.copySvg}
            copiedLabel={dict.toolbar.copied}
            errorLabel={dict.toolbar.copyError}
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              downloadSvg(`${activeSlug || 'playground'}.svg`, source);
            }}
          >
            <DownloadIcon className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{dict.toolbar.downloadSvg}</span>
          </Button>
        </div>
      </div>

      {uploadError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs text-destructive"
        >
          {uploadError}
        </div>
      )}
    </div>
  );
}
