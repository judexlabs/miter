// WHY: Preserve GitHub-style heading anchors so #mitercore... rule IDs and CJK anchors match toAnchorId() and cross-doc links.
export function slugifyHeading(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\p{Cc}/gu, '')
    .replace(/[^\p{L}\p{N}\p{M}_\- ]+/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
}
