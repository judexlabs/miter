export interface ProbeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ProbePadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ProbeElement {
  path: number[];
  order: number;
  tag: string;
  id?: string;
  selector: string;
  role?: string;
  ignored: boolean;
  clipped: boolean;
  closedShape: boolean;
  isText: boolean;
  hasTextContent: boolean;
  isPatternFill: boolean;
  isInvisible: boolean;
  isOpaqueBackdrop: boolean;
  bbox: ProbeRect;
  viewBoxCheckBox: ProbeRect;
  parentBox?: ProbeRect;
  padding?: ProbePadding;
}

export interface ProbeRawEdge {
  path: number[];
  order: number;
  selector: string;
  bbox: ProbeRect;
  points: Array<{ x: number; y: number }>;
}

export interface ProbeEdgeCrossing {
  edgePath: number[];
  edgeSelector: string;
  textPath: number[];
  textSelector: string;
  edgeBbox: ProbeRect;
  textBbox: ProbeRect;
  hitPoint: { x: number; y: number };
}

export interface ProbeRawResult {
  hasSvg: boolean;
  viewBox: ProbeRect | null;
  naturalSize: { width: number; height: number };
  elements: ProbeElement[];
  edges: ProbeRawEdge[];
  defsIds: string[];
  resolvedFonts: string[];
}
