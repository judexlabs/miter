import { resolveProductVersion } from '@/lib/upstream-markdown';

export interface ProductVersionProps {
  readonly product: 'miter';
}

export function ProductVersion({ product }: ProductVersionProps) {
  const version = resolveProductVersion(product);

  return <span className="tabular-nums">{version}</span>;
}
