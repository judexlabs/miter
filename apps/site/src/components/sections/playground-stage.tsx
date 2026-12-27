import type { Diagnostic } from '@judexlabs/miter-core/diagnostics';
import type { AnalyzedProbe } from '@judexlabs/miter-renderer/browser';
import {
  Grid2x2CheckIcon,
  MoonIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  SunIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { PlaygroundDictionary } from '@/i18n/dictionaries/playground';
import {
  type PlaygroundRenderedResult,
  type PlaygroundStaticResult,
  runPlaygroundRendered,
} from '@/lib/playground-engine';
import { buildSandboxSrcDoc } from '@/lib/playground-sandbox';
import { cn } from '@/lib/utils';

type ZoomLevel = 'fit' | '100' | '150';

interface MeasuredOverlayBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface PlaygroundStageProps {
  readonly dict: PlaygroundDictionary;
  readonly source: string;
  readonly staticResult: PlaygroundStaticResult;
  readonly renderedResult: PlaygroundRenderedResult;
  readonly selectedDiagnostic: Diagnostic | null;
  readonly onRenderedUpdate: (result: PlaygroundRenderedResult) => void;
}

function getDiagnosticTargetSelector(diag: Diagnostic | null): string | null {
  if (!diag) return null;
  return diag.location.selector ?? null;
}

function measureRenderedViewBoxRect(
  svgEl: SVGSVGElement,
  viewBox: AnalyzedProbe['viewBox'],
): MeasuredOverlayBox | null {
  const rect = svgEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }
  const par = (svgEl.getAttribute('preserveAspectRatio') ?? '').trim().toLowerCase();
  if (!viewBox || viewBox.width <= 0 || viewBox.height <= 0 || par.startsWith('none')) {
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
  }
  const scale = Math.min(rect.width / viewBox.width, rect.height / viewBox.height);
  const renderedWidth = viewBox.width * scale;
  const renderedHeight = viewBox.height * scale;
  return {
    left: rect.left + (rect.width - renderedWidth) / 2,
    top: rect.top + (rect.height - renderedHeight) / 2,
    width: renderedWidth,
    height: renderedHeight,
  };
}

export function PlaygroundStage({
  dict,
  source,
  staticResult,
  renderedResult,
  selectedDiagnostic,
  onRenderedUpdate,
}: PlaygroundStageProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [stageTheme, setStageTheme] = useState<'light' | 'dark'>('light');
  const [overlayEnabled, setOverlayEnabled] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [replayNonce, setReplayNonce] = useState(0);
  const [zoom, setZoom] = useState<ZoomLevel>('fit');
  const [svgFrameRect, setSvgFrameRect] = useState<MeasuredOverlayBox | null>(null);

  const srcDoc = useMemo(
    () =>
      buildSandboxSrcDoc({
        svg: source,
        mountMode: staticResult.mountMode,
        theme: stageTheme,
        reducedMotion,
        replayNonce,
        fitMode: zoom === 'fit',
        profile: staticResult.profile,
        zoomPercent: zoom === '150' ? 150 : 100,
      }),
    [
      source,
      staticResult.mountMode,
      staticResult.profile,
      stageTheme,
      reducedMotion,
      replayNonce,
      zoom,
    ],
  );

  const runProbeFromIframe = useCallback((): void => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    let doc: Document | null = null;
    try {
      doc = iframe.contentDocument;
    } catch {
      doc = null;
    }
    if (!doc) return;

    const result = runPlaygroundRendered(doc, staticResult);
    onRenderedUpdate(result);

    const svgEl = doc.querySelector('svg');
    if (svgEl) {
      setSvgFrameRect(measureRenderedViewBoxRect(svgEl, result.probe?.viewBox ?? null));
    } else {
      setSvgFrameRect(null);
    }
  }, [staticResult, onRenderedUpdate]);

  const handleIframeLoad = useCallback((): void => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    let doc: Document | null = null;
    try {
      doc = iframe.contentDocument;
    } catch {
      doc = null;
    }
    if (doc?.fonts?.ready) {
      void doc.fonts.ready.then(
        () => {
          runProbeFromIframe();
        },
        () => {
          runProbeFromIframe();
        },
      );
      return;
    }
    runProbeFromIframe();
  }, [runProbeFromIframe]);

  useEffect(() => {
    const onResize = (): void => {
      runProbeFromIframe();
    };
    window.addEventListener('resize', onResize);
    const iframe = iframeRef.current;
    const observer =
      iframe && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    if (iframe && observer) {
      observer.observe(iframe);
    }
    const rafId =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(() => {
            runProbeFromIframe();
          })
        : 0;
    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
      if (rafId !== 0 && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
    };
  }, [runProbeFromIframe, zoom]);

  const probe: AnalyzedProbe | null = renderedResult.probe;
  const viewBox = probe?.viewBox ?? null;
  const selectedSelector = getDiagnosticTargetSelector(selectedDiagnostic);
  const issueSelectors = useMemo(
    () =>
      new Set(
        renderedResult.diagnostics
          .map((d) => d.location.selector)
          .filter((sel): sel is string => Boolean(sel)),
      ),
    [renderedResult.diagnostics],
  );

  const visibleElements = useMemo(
    () =>
      probe?.elements.filter((el) => !el.ignored && el.bbox.width > 0 && el.bbox.height > 0) ?? [],
    [probe],
  );
  const hasOverlayContent =
    overlayEnabled &&
    viewBox !== null &&
    svgFrameRect !== null &&
    (visibleElements.length > 0 || (probe?.edgeCrossings.length ?? 0) > 0);

  const scaleFactor = zoom === '150' ? 1.5 : 1;
  const iframeStyle =
    zoom === 'fit'
      ? { width: '100%', height: '340px' }
      : {
          width: `${Math.max(480, Math.round((viewBox?.width ?? 640) * scaleFactor + 48))}px`,
          height: `${Math.max(300, Math.round((viewBox?.height ?? 360) * scaleFactor + 48))}px`,
        };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/25 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center rounded-md border border-border bg-background p-0.5">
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
              <span>{dict.stage.light}</span>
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
              <span>{dict.stage.dark}</span>
            </Button>
          </div>

          <Button
            type="button"
            size="xs"
            variant={overlayEnabled ? 'default' : 'outline'}
            aria-pressed={overlayEnabled}
            onClick={() => {
              setOverlayEnabled((v) => !v);
            }}
          >
            <Grid2x2CheckIcon className="size-3" aria-hidden="true" />
            <span>{dict.stage.overlay}</span>
          </Button>

          <Button
            type="button"
            size="xs"
            variant={reducedMotion ? 'default' : 'outline'}
            aria-pressed={reducedMotion}
            onClick={() => {
              setReducedMotion((v) => !v);
            }}
          >
            {reducedMotion ? (
              <PlayIcon className="size-3" aria-hidden="true" />
            ) : (
              <PauseIcon className="size-3" aria-hidden="true" />
            )}
            <span>{dict.stage.reducedMotion}</span>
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
            <span>{dict.stage.replay}</span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['fit', '100', '150'] as const).map((level) => (
            <Button
              key={level}
              type="button"
              size="xs"
              variant={zoom === level ? 'secondary' : 'ghost'}
              aria-pressed={zoom === level}
              onClick={() => {
                setZoom(level);
              }}
            >
              {level === 'fit' ? dict.stage.zoomFit : `${level}%`}
            </Button>
          ))}
        </div>
      </div>

      <div
        className={cn(
          'relative overflow-auto border-b border-border',
          stageTheme === 'dark' ? 'bg-[#0c0d10]' : 'bg-[#fafaf9]',
        )}
      >
        <div className="relative mx-auto w-fit min-w-full" style={iframeStyle}>
          <iframe
            ref={iframeRef}
            title={dict.stage.iframeTitle}
            sandbox="allow-same-origin"
            srcDoc={srcDoc}
            onLoad={handleIframeLoad}
            className="block size-full border-0"
          />

          {hasOverlayContent && viewBox && svgFrameRect && (
            <svg
              aria-hidden="true"
              data-miter-overlay="true"
              viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
              preserveAspectRatio="none"
              className="pointer-events-none absolute"
              style={{
                left: `${svgFrameRect.left}px`,
                top: `${svgFrameRect.top}px`,
                width: `${svgFrameRect.width}px`,
                height: `${svgFrameRect.height}px`,
              }}
            >
              {visibleElements.map((el) => {
                const isSelected = selectedSelector !== null && el.selector === selectedSelector;
                const isIssue = issueSelectors.has(el.selector);
                const stroke =
                  isSelected || isIssue ? '#ef4444' : el.isText ? '#f59e0b' : '#3b82f6';
                return (
                  <rect
                    key={`${el.order}-${el.selector}`}
                    x={el.bbox.x}
                    y={el.bbox.y}
                    width={el.bbox.width}
                    height={el.bbox.height}
                    fill={isSelected ? 'rgba(239,68,68,0.12)' : 'none'}
                    stroke={stroke}
                    strokeWidth={isSelected ? 2 : 1}
                    strokeDasharray={isSelected || isIssue ? undefined : '4 3'}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
              {probe?.edgeCrossings.map((crossing, index) => (
                <g key={`${crossing.edgeSelector}-${crossing.textSelector}-${index}`}>
                  <circle
                    cx={crossing.hitPoint.x}
                    cy={crossing.hitPoint.y}
                    r={6}
                    fill="rgba(217,56,41,0.2)"
                    stroke="#d93829"
                    strokeWidth={1.5}
                    vectorEffect="non-scaling-stroke"
                  />
                  <line
                    x1={crossing.hitPoint.x - 9}
                    y1={crossing.hitPoint.y}
                    x2={crossing.hitPoint.x + 9}
                    y2={crossing.hitPoint.y}
                    stroke="#d93829"
                    strokeWidth={1.5}
                    vectorEffect="non-scaling-stroke"
                  />
                  <line
                    x1={crossing.hitPoint.x}
                    y1={crossing.hitPoint.y - 9}
                    x2={crossing.hitPoint.x}
                    y2={crossing.hitPoint.y + 9}
                    stroke="#d93829"
                    strokeWidth={1.5}
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              ))}
            </svg>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/20 px-3 py-2 text-[0.6875rem] text-muted-foreground">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-mono text-[0.625rem]">
            {staticResult.mountMode === 'web' ? dict.stage.mountWeb : dict.stage.mountStandalone}
          </Badge>
          {overlayEnabled && (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2 rounded-xs bg-[#3b82f6]" />
                {dict.stage.legendElements}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2 rounded-xs bg-[#f59e0b]" />
                {dict.stage.legendText}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2 rounded-xs bg-[#ef4444]" />
                {dict.stage.legendIssue}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block size-2 rounded-full bg-[#d93829]" />
                {dict.stage.legendCrossing}
              </span>
            </div>
          )}
        </div>
        <span className="font-mono text-[0.625rem]">{dict.stage.sandboxNote}</span>
      </div>
    </div>
  );
}
