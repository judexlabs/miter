import { probeSvgDocument } from './probe-dom.js';

export function buildProbeExpression(options?: { includeStrokeInViewBox?: boolean }): string {
  const payload = JSON.stringify({
    includeStrokeInViewBox: Boolean(options?.includeStrokeInViewBox),
  });
  return `(${probeSvgDocument.toString()})(document, ${payload})`;
}
