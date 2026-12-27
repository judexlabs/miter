import type { Diagnostic } from '@judexlabs/miter-core/diagnostics';
import type { MiterProfile } from '@judexlabs/miter-core/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PlaygroundDiagnostics } from '@/components/sections/playground-diagnostics';
import { PlaygroundEditor } from '@/components/sections/playground-editor';
import { PlaygroundStage } from '@/components/sections/playground-stage';
import { PlaygroundToolbar } from '@/components/sections/playground-toolbar';
import { BROKEN_PLAYGROUND_SAMPLES, EXAMPLES_MANIFEST, getExampleBySlug } from '@/data/examples';
import { LUCIDE_MANIFEST } from '@/data/lucide-icons';
import { getPlaygroundDictionary } from '@/i18n/dictionaries/playground';
import type { Locale } from '@/i18n/locales';
import {
  applyPlaygroundFix,
  type PlaygroundRenderedResult,
  runPlaygroundStatic,
} from '@/lib/playground-engine';
import { type FaultKind, injectSampleFault } from '@/lib/playground-sandbox';

const DEFAULT_SLUG = 'edge-verify-pipeline';
const EMPTY_RENDERED: PlaygroundRenderedResult = {
  probe: null,
  diagnostics: [],
  ranRuleIds: [],
  skippedRules: [],
};

export interface PlaygroundPageProps {
  readonly locale: Locale;
}

function resolveInitialExample(): {
  slug: string;
  label: string;
  svg: string;
  profile: MiterProfile | 'auto';
} {
  const fallback = getExampleBySlug(DEFAULT_SLUG) ?? EXAMPLES_MANIFEST.examples[0];
  return {
    slug: fallback?.slug ?? DEFAULT_SLUG,
    label: fallback?.title.en ?? DEFAULT_SLUG,
    svg: fallback?.svg ?? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"></svg>',
    profile: fallback?.profile ?? 'auto',
  };
}

export function PlaygroundPage({ locale }: PlaygroundPageProps) {
  const dict = getPlaygroundDictionary(locale);
  const initial = useMemo(() => resolveInitialExample(), []);
  const [activeSlug, setActiveSlug] = useState(initial.slug);
  const [activeLabel, setActiveLabel] = useState(() => {
    const ex = getExampleBySlug(initial.slug);
    return ex ? ex.title[locale] : initial.label;
  });
  const [baselineSvg, setBaselineSvg] = useState(initial.svg);
  const [source, setSource] = useState(initial.svg);
  const [debouncedSource, setDebouncedSource] = useState(initial.svg);
  const [undoSource, setUndoSource] = useState<string | null>(null);
  const [profileOverride, setProfileOverride] = useState<MiterProfile | 'auto'>(initial.profile);
  const [renderedResult, setRenderedResult] = useState<PlaygroundRenderedResult>(EMPTY_RENDERED);
  const [selectedDiag, setSelectedDiag] = useState<Diagnostic | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [focusLine, setFocusLine] = useState<number | null>(null);
  const [focusNonce, setFocusNonce] = useState(0);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const commitImmediate = useCallback((nextSource: string): void => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setSource(nextSource);
    setDebouncedSource(nextSource);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const exampleSlug = params.get('example');
    const iconName = params.get('icon');

    if (exampleSlug) {
      const curated = getExampleBySlug(exampleSlug);
      if (curated) {
        setActiveSlug(curated.slug);
        setActiveLabel(curated.title[locale]);
        setBaselineSvg(curated.svg);
        setProfileOverride(curated.profile);
        setUndoSource(null);
        commitImmediate(curated.svg);
        return;
      }
      const broken = BROKEN_PLAYGROUND_SAMPLES.find((s) => s.slug === exampleSlug);
      if (broken) {
        setActiveSlug(broken.slug);
        setActiveLabel(broken.title[locale]);
        setBaselineSvg(broken.svg);
        setProfileOverride(broken.profile);
        setUndoSource(null);
        commitImmediate(broken.svg);
        return;
      }
    }

    if (iconName) {
      const lucide = LUCIDE_MANIFEST.icons.find((item) => item.name === iconName);
      if (lucide) {
        setActiveSlug(`icon-${lucide.name}`);
        setActiveLabel(`lucide: ${lucide.name}`);
        setBaselineSvg(lucide.svg);
        setProfileOverride('icon');
        setUndoSource(null);
        commitImmediate(lucide.svg);
      }
    }
  }, [locale, commitImmediate]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const handleSourceTyping = useCallback((next: string): void => {
    setSource(next);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      setDebouncedSource(next);
      debounceTimerRef.current = null;
    }, 150);
  }, []);

  const staticResult = useMemo(
    () => runPlaygroundStatic(debouncedSource, profileOverride),
    [debouncedSource, profileOverride],
  );

  const handleSelectPreset = useCallback(
    (slug: string, presetSvg: string, profile: MiterProfile | 'auto'): void => {
      const curated = getExampleBySlug(slug);
      const broken = BROKEN_PLAYGROUND_SAMPLES.find((s) => s.slug === slug);
      setActiveSlug(slug);
      setActiveLabel(curated?.title[locale] ?? broken?.title[locale] ?? slug);
      setBaselineSvg(presetSvg);
      setProfileOverride(profile);
      setUndoSource(null);
      setSelectedDiag(null);
      setSelectedKey(null);
      setRenderedResult(EMPTY_RENDERED);
      commitImmediate(presetSvg);
    },
    [locale, commitImmediate],
  );

  const handleUploadSvg = useCallback(
    (name: string, content: string): void => {
      setActiveSlug(name.replace(/\.svg$/i, '') || 'uploaded');
      setActiveLabel(name);
      setBaselineSvg(content);
      setProfileOverride('auto');
      setUndoSource(null);
      setSelectedDiag(null);
      setSelectedKey(null);
      commitImmediate(content);
    },
    [commitImmediate],
  );

  const handleAutoFix = useCallback((): void => {
    const fixed = applyPlaygroundFix(source, profileOverride);
    if (!fixed.changed) return;
    setUndoSource(source);
    commitImmediate(fixed.source);
  }, [source, profileOverride, commitImmediate]);

  const handleUndo = useCallback((): void => {
    if (undoSource === null) return;
    commitImmediate(undoSource);
    setUndoSource(null);
  }, [undoSource, commitImmediate]);

  const handleReset = useCallback((): void => {
    setUndoSource(null);
    setSelectedDiag(null);
    setSelectedKey(null);
    commitImmediate(baselineSvg);
  }, [baselineSvg, commitImmediate]);

  const handleInjectFault = useCallback(
    (fault: FaultKind): void => {
      setUndoSource(source);
      commitImmediate(injectSampleFault(source, fault));
    },
    [source, commitImmediate],
  );

  const handleApplyMotion = useCallback(
    (compiledSvg: string): void => {
      setUndoSource(source);
      commitImmediate(compiledSvg);
    },
    [source, commitImmediate],
  );

  const handleSelectDiagnostic = useCallback((diag: Diagnostic, key: string): void => {
    setSelectedDiag(diag);
    setSelectedKey(key);
    setFocusLine(diag.location.line);
    setFocusNonce((n) => n + 1);
  }, []);

  return (
    <div
      data-pagefind-body
      className="mx-auto w-full max-w-7xl space-y-5 px-4 py-8 sm:px-6 sm:py-10"
    >
      <section className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {dict.title}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{dict.subtitle}</p>
      </section>

      <PlaygroundToolbar
        locale={locale}
        dict={dict}
        activeLabel={activeLabel}
        activeSlug={activeSlug}
        source={source}
        profileOverride={profileOverride}
        autofixableCount={staticResult.autofixableCount}
        hasFatal={staticResult.fatal !== null}
        canUndo={undoSource !== null}
        onSelectPreset={handleSelectPreset}
        onUploadSvg={handleUploadSvg}
        onProfileChange={setProfileOverride}
        onAutoFix={handleAutoFix}
        onUndo={handleUndo}
        onReset={handleReset}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
        <PlaygroundEditor
          dict={dict}
          source={source}
          focusLine={focusLine}
          focusNonce={focusNonce}
          onChangeSource={handleSourceTyping}
          onInjectFault={handleInjectFault}
          onApplyMotion={handleApplyMotion}
        />

        <div className="flex flex-col gap-4">
          <PlaygroundStage
            dict={dict}
            source={debouncedSource}
            staticResult={staticResult}
            renderedResult={renderedResult}
            selectedDiagnostic={selectedDiag}
            onRenderedUpdate={setRenderedResult}
          />

          <PlaygroundDiagnostics
            locale={locale}
            dict={dict}
            staticResult={staticResult}
            renderedResult={renderedResult}
            selectedKey={selectedKey}
            onSelectDiagnostic={handleSelectDiagnostic}
          />
        </div>
      </div>
    </div>
  );
}
