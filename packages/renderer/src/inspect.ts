import { parseSvg } from '@judexlabs/miter-core/parser';
import { resolveProfile } from '@judexlabs/miter-core/profile';
import type {
  MiterConfig,
  MiterProfile,
  ProfileSource,
  SvgInput,
} from '@judexlabs/miter-core/types';
import { analyzeProbe, getMountMode } from './probe-analysis.js';
import { buildProbeExpression } from './probe-script.js';
import type { ProbeRawResult, ProbeRect } from './probe-types.js';
import { createBrowserSession } from './session.js';
import type { BrowserSession } from './types.js';

export interface InspectOptions {
  flagProfile?: MiterProfile;
  config?: MiterConfig;
  chromePath?: string;
  session?: BrowserSession;
  renderPng?: boolean;
  pngWidth?: number;
  pngHeight?: number;
  idleTimeoutMs?: number;
  launchTimeoutMs?: number;
  commandTimeoutMs?: number;
}

export interface ElementGeometry {
  tag: string;
  id?: string;
  selector: string;
  role?: string;
  ignored: boolean;
  bbox: ProbeRect;
  parentBox?: ProbeRect;
  padding?: { top: number; right: number; bottom: number; left: number };
}

export interface InspectReport {
  file: string;
  profile: MiterProfile;
  profileSource: ProfileSource;
  viewBox: ProbeRect | null;
  elements: ElementGeometry[];
  defsIds: string[];
  resolvedFonts: string[];
  png?: Buffer;
}

const DEFAULT_CONFIG: MiterConfig = {
  profiles: {},
  rules: {},
  ignore: [],
};

export async function inspectSvg(
  input: SvgInput,
  options?: InspectOptions,
): Promise<InspectReport> {
  const parsed = parseSvg(input.source, input.file);
  if (!parsed.ok) {
    throw new Error(`${parsed.fatal.code}: ${parsed.fatal.message} (${parsed.fatal.file})`);
  }

  const config = options?.config ?? DEFAULT_CONFIG;
  const resolved = resolveProfile(parsed, {
    flagProfile: options?.flagProfile,
    config,
  });

  const externalSession = options?.session;
  const session =
    externalSession ??
    (await createBrowserSession({
      chromePath: options?.chromePath,
      idleTimeoutMs: options?.idleTimeoutMs,
      launchTimeoutMs: options?.launchTimeoutMs,
      commandTimeoutMs: options?.commandTimeoutMs,
    }));

  try {
    await session.loadSvg(parsed.source, getMountMode(resolved.profile));
    const rawProbe = await session.evaluate<ProbeRawResult>(buildProbeExpression());
    const probe = analyzeProbe(rawProbe);

    const elements: ElementGeometry[] = probe.elements.map((el) => ({
      tag: el.tag,
      id: el.id,
      selector: el.selector,
      role: el.role,
      ignored: el.ignored,
      bbox: el.bbox,
      parentBox: el.parentBox,
      padding: el.padding,
    }));

    let png: Buffer | undefined;
    if (options?.renderPng) {
      const width = options.pngWidth ?? probe.naturalSize.width;
      const height = options.pngHeight ?? probe.naturalSize.height;
      png = await session.capturePng(width, height);
    }

    return {
      file: parsed.file,
      profile: resolved.profile,
      profileSource: resolved.source,
      viewBox: probe.viewBox,
      elements,
      defsIds: probe.defsIds,
      resolvedFonts: probe.resolvedFonts,
      png,
    };
  } finally {
    if (!externalSession) {
      await session.close();
    }
  }
}
