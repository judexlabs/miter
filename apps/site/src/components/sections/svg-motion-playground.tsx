import {
  animateSvg,
  PRESET_NAMES,
  type MotionTrigger,
  type PresetName,
} from '@judexlabs/miter-motion';
import { RotateCcwIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CopyButton } from '@/components/shell/copy-button';
import { Button } from '@/components/ui/button';
import type { IconsDictionary } from '@/i18n/dictionaries/icons';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <rect x="4" y="4" width="16" height="16" rx="3" />
  <path d="m9 12 2 2 4-4" />
</svg>`;

const TRIGGERS: readonly MotionTrigger[] = ['hover', 'active', 'mount', 'ambient'];

export interface SvgMotionPlaygroundProps {
  readonly dict: IconsDictionary;
}

export function SvgMotionPlayground({ dict }: SvgMotionPlaygroundProps) {
  const [source, setSource] = useState(SAMPLE_SVG);
  const [preset, setPreset] = useState<PresetName>('draw');
  const [trigger, setTrigger] = useState<MotionTrigger>('hover');
  const [replayCount, setReplayCount] = useState(1);

  const compiled = useMemo(() => {
    try {
      return {
        ok: true as const,
        result: animateSvg(source, preset, { trigger }),
      };
    } catch (error) {
      return {
        ok: false as const,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }, [source, preset, trigger]);

  return (
    <section
      id="playground"
      className="rounded-xl border border-border bg-card p-5 sm:p-6"
      aria-labelledby="svg-motion-playground-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="svg-motion-playground-heading"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            {dict.playground.title}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {dict.playground.description}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setSource(SAMPLE_SVG);
          }}
        >
          {dict.playground.sampleLabel}
        </Button>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="miter-playground-svg" className="text-xs font-medium text-foreground">
              {dict.playground.inputLabel}
            </label>
            <textarea
              id="miter-playground-svg"
              value={source}
              onChange={(event) => {
                setSource(event.target.value);
              }}
              rows={6}
              spellCheck={false}
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs text-foreground shadow-xs placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-muted-foreground">
              {dict.playground.presetLabel}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_NAMES.map((item) => (
                <Button
                  key={item}
                  type="button"
                  size="xs"
                  variant={preset === item ? 'default' : 'outline'}
                  aria-pressed={preset === item}
                  onClick={() => {
                    setPreset(item);
                    setReplayCount((n) => n + 1);
                  }}
                >
                  {item}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-muted-foreground">
              {dict.playground.triggerLabel}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TRIGGERS.map((item) => (
                <Button
                  key={item}
                  type="button"
                  size="xs"
                  variant={trigger === item ? 'default' : 'outline'}
                  aria-pressed={trigger === item}
                  onClick={() => {
                    setTrigger(item);
                    setReplayCount((n) => n + 1);
                  }}
                >
                  {item}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-muted/35 p-4">
          {compiled.ok ? (
            <>
              <div className="flex flex-1 flex-col items-center justify-center gap-3 py-6">
                <div
                  key={`${compiled.result.scopeId}-${replayCount}`}
                  data-state="active"
                  className="miter-trigger flex size-24 items-center justify-center rounded-xl border border-border bg-background text-foreground shadow-xs [&_svg]:size-14"
                  dangerouslySetInnerHTML={{ __html: compiled.result.svg }}
                />
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setReplayCount((n) => n + 1);
                    }}
                  >
                    <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                    <span>{dict.playground.replay}</span>
                  </Button>
                  <CopyButton
                    text={compiled.result.svg}
                    label={dict.playground.copySvg}
                    copiedLabel={dict.dialog.copied}
                    errorLabel={dict.dialog.copyError}
                  />
                </div>
              </div>
              <p className="text-center text-xs text-muted-foreground">
                {dict.playground.complianceNote}
              </p>
            </>
          ) : (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <strong>{dict.playground.errorPrefix}</strong> {compiled.message}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
