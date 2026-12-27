import {
  animateSvg,
  PRESET_NAMES,
  type MotionTrigger,
  type PresetName,
} from '@judexlabs/miter-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { PlaygroundDictionary } from '@/i18n/dictionaries/playground';
import type { FaultKind } from '@/lib/playground-sandbox';

const FAULT_KINDS: readonly FaultKind[] = [
  'remove-viewbox',
  'hardcode-hex',
  'overflow-text',
  'strip-reduced-motion',
];
const TRIGGERS: readonly MotionTrigger[] = ['hover', 'active', 'mount', 'ambient'];

export interface PlaygroundEditorProps {
  readonly dict: PlaygroundDictionary;
  readonly source: string;
  readonly focusLine: number | null;
  readonly focusNonce: number;
  readonly onChangeSource: (next: string) => void;
  readonly onInjectFault: (fault: FaultKind) => void;
  readonly onApplyMotion: (compiledSvg: string) => void;
}

export function PlaygroundEditor({
  dict,
  source,
  focusLine,
  focusNonce,
  onChangeSource,
  onInjectFault,
  onApplyMotion,
}: PlaygroundEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<PresetName>('pop');
  const [trigger, setTrigger] = useState<MotionTrigger>('hover');
  const [motionNotice, setMotionNotice] = useState<{
    readonly ok: boolean;
    readonly text: string;
  } | null>(null);

  const lineCount = useMemo(() => source.split('\n').length, [source]);
  const lineNumbers = useMemo(
    () => Array.from({ length: lineCount }, (_, index) => index + 1),
    [lineCount],
  );

  useEffect(() => {
    if (!focusLine || !textareaRef.current) return;
    const lines = source.split('\n');
    const targetIdx = Math.max(0, Math.min(lines.length - 1, focusLine - 1));
    let startOffset = 0;
    for (let i = 0; i < targetIdx; i += 1) {
      startOffset += (lines[i]?.length ?? 0) + 1;
    }
    const endOffset = startOffset + (lines[targetIdx]?.length ?? 0);
    const el = textareaRef.current;
    el.focus();
    el.setSelectionRange(startOffset, endOffset);
    const lineHeightPx = 19.5;
    el.scrollTop = Math.max(0, targetIdx * lineHeightPx - el.clientHeight * 0.35);
    if (gutterRef.current) {
      gutterRef.current.scrollTop = el.scrollTop;
    }
  }, [focusLine, focusNonce, source]);

  const handleApplyMotion = (): void => {
    try {
      const compiled = animateSvg(source, preset, { trigger });
      onApplyMotion(compiled.svg);
      setMotionNotice({ ok: true, text: dict.editor.motionApplied });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setMotionNotice({ ok: false, text: `${dict.editor.motionErrorPrefix} ${message}` });
    }
  };

  return (
    <div className="flex min-h-[28rem] flex-col overflow-hidden rounded-xl border border-border bg-card lg:min-h-[42rem]">
      <Tabs defaultValue="source" className="flex flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-border bg-muted/25 px-3 py-2">
          <TabsList>
            <TabsTrigger value="source">{dict.editor.sourceTab}</TabsTrigger>
            <TabsTrigger value="motion">{dict.editor.motionTab}</TabsTrigger>
          </TabsList>
          <span className="font-mono text-[0.6875rem] text-muted-foreground tabular-nums">
            {lineCount} lines
          </span>
        </div>

        <TabsContent value="source" className="mt-0 flex flex-1 flex-col">
          <div className="relative flex min-h-80 flex-1 overflow-hidden border-b border-border bg-background">
            <div
              ref={gutterRef}
              aria-hidden="true"
              className="w-11 shrink-0 overflow-hidden border-r border-border bg-muted/30 py-3 pr-2 text-right font-mono text-xs leading-[1.625] text-muted-foreground select-none tabular-nums"
            >
              {lineNumbers.map((num) => (
                <div
                  key={num}
                  className={focusLine === num ? 'font-semibold text-foreground' : undefined}
                >
                  {num}
                </div>
              ))}
            </div>
            <label htmlFor="miter-workbench-source" className="sr-only">
              {dict.editor.sourceLabel}
            </label>
            <textarea
              id="miter-workbench-source"
              ref={textareaRef}
              value={source}
              spellCheck={false}
              onChange={(event) => {
                setMotionNotice(null);
                onChangeSource(event.target.value);
              }}
              onScroll={(event) => {
                if (gutterRef.current) {
                  gutterRef.current.scrollTop = event.currentTarget.scrollTop;
                }
              }}
              className="min-h-80 flex-1 resize-none bg-transparent p-3 font-mono text-xs leading-[1.625] whitespace-pre text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-muted/20 px-3 py-2.5">
            <span className="mr-1 text-[0.6875rem] font-medium text-muted-foreground">
              {dict.editor.breakHeading}
            </span>
            {FAULT_KINDS.map((fault) => (
              <Button
                key={fault}
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  setMotionNotice(null);
                  onInjectFault(fault);
                }}
              >
                {dict.editor.faults[fault]}
              </Button>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="motion" className="mt-0 flex flex-1 flex-col gap-5 p-4">
          <div className="space-y-2">
            <div className="text-xs font-medium text-foreground">{dict.editor.presetLabel}</div>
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
                  }}
                >
                  {item}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-foreground">{dict.editor.triggerLabel}</div>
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
                  }}
                >
                  {item}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <Button type="button" size="sm" onClick={handleApplyMotion}>
              {dict.editor.applyMotion}
            </Button>
          </div>

          {motionNotice && (
            <div
              role={motionNotice.ok ? 'status' : 'alert'}
              className={
                motionNotice.ok
                  ? 'rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400'
                  : 'rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive'
              }
            >
              {motionNotice.text}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
