function escapeRegexChar(ch: string): string {
  return /[\\^$.*+?()[\]{}|]/.test(ch) ? `\\${ch}` : ch;
}

function expandBraces(pattern: string): string[] {
  const open = pattern.indexOf('{');
  if (open === -1) return [pattern];

  let depth = 0;
  let close = -1;
  for (let i = open; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        close = i;
        break;
      }
    }
  }
  if (close === -1) return [pattern];

  const prefix = pattern.slice(0, open);
  const body = pattern.slice(open + 1, close);
  const suffix = pattern.slice(close + 1);
  const parts: string[] = [];
  let start = 0;
  let innerDepth = 0;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === '{') innerDepth += 1;
    else if (ch === '}') innerDepth -= 1;
    else if (ch === ',' && innerDepth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));

  const expanded: string[] = [];
  for (const part of parts) {
    for (const tail of expandBraces(suffix)) {
      expanded.push(`${prefix}${part}${tail}`);
    }
  }
  return expanded;
}

function globToRegexSource(pattern: string): string {
  let out = '';
  let i = 0;
  while (i < pattern.length) {
    const ch = pattern[i] ?? '';
    if (ch === '*') {
      if (pattern[i + 1] === '*') {
        if (pattern[i + 2] === '/') {
          out += '(?:.*/)?';
          i += 3;
          continue;
        }
        out += '.*';
        i += 2;
        continue;
      }
      out += '[^/]*';
      i += 1;
      continue;
    }
    if (ch === '?') {
      out += '[^/]';
      i += 1;
      continue;
    }
    if (ch === '[') {
      const end = pattern.indexOf(']', i + 1);
      if (end !== -1) {
        let content = pattern.slice(i + 1, end);
        if (content.startsWith('!')) {
          content = `^${content.slice(1)}`;
        }
        out += `[${content}]`;
        i = end + 1;
        continue;
      }
    }
    out += escapeRegexChar(ch);
    i += 1;
  }
  return out;
}

export function matchesPosixGlob(filePath: string, pattern: string): boolean {
  const normalizedPath = filePath.replaceAll('\\', '/').replace(/^\.\//, '');
  const normalizedPattern = pattern.replaceAll('\\', '/').replace(/^\.\//, '');
  const variants = expandBraces(normalizedPattern);
  const sources = variants.map((variant) => globToRegexSource(variant));
  const combined = new RegExp(`^(?:${sources.join('|')})$`);
  return combined.test(normalizedPath);
}
