import { createHash } from 'node:crypto';
import { QuoteType, Tokenizer } from 'htmlparser2';

export interface TextEdit {
  start: number;
  end: number;
  replacement: string;
}

interface AttrSpan {
  name: string;
  nameStart: number;
  nameEnd: number;
  valueStart: number;
  valueEnd: number;
  rawValue: string;
  quote: string;
}

export interface TagSpan {
  tagName: string;
  startIndex: number;
  openTagEndIndex: number;
  insertAttrOffset: number;
  selfClosing: boolean;
  attrs: AttrSpan[];
}

export function applyTextEdits(source: string, edits: readonly TextEdit[]): string {
  if (edits.length === 0) {
    return source;
  }
  const sorted = [...edits].sort((a, b) => {
    if (a.start !== b.start) {
      return b.start - a.start;
    }
    return b.end - a.end;
  });

  let result = source;
  let lastStart = source.length + 1;
  for (const edit of sorted) {
    if (edit.end > lastStart) {
      continue;
    }
    result = result.slice(0, edit.start) + edit.replacement + result.slice(edit.end);
    lastStart = edit.start;
  }
  return result;
}

function findValueStart(source: string, nameEnd: number, valueEnd: number, quote: string): number {
  let idx = nameEnd;
  while (idx < valueEnd && /\s/.test(source[idx] ?? '')) {
    idx += 1;
  }
  if (source[idx] === '=') {
    idx += 1;
  }
  while (idx < valueEnd && /\s/.test(source[idx] ?? '')) {
    idx += 1;
  }
  if (quote && source[idx] === quote) {
    idx += 1;
  }
  return idx;
}

export function scanTagSpans(source: string): Map<number, TagSpan> {
  const spans = new Map<number, TagSpan>();
  let current: TagSpan | null = null;
  let pendingAttrName: string | null = null;
  let pendingNameStart = 0;
  let pendingNameEnd = 0;

  const finalizeAttr = (quote: QuoteType, endIndex: number): void => {
    if (!current || pendingAttrName === null) {
      return;
    }
    let quoteChar = '';
    let valueEnd = endIndex;
    if (quote === QuoteType.Double) {
      quoteChar = '"';
      valueEnd = Math.max(pendingNameEnd, endIndex - 1);
    } else if (quote === QuoteType.Single) {
      quoteChar = "'";
      valueEnd = Math.max(pendingNameEnd, endIndex - 1);
    } else if (quote === QuoteType.NoValue) {
      valueEnd = pendingNameEnd;
    }
    const valueStart =
      quote === QuoteType.NoValue
        ? pendingNameEnd
        : findValueStart(source, pendingNameEnd, valueEnd, quoteChar);
    current.attrs.push({
      name: pendingAttrName,
      nameStart: pendingNameStart,
      nameEnd: pendingNameEnd,
      valueStart,
      valueEnd,
      rawValue: source.slice(valueStart, valueEnd),
      quote: quoteChar,
    });
    pendingAttrName = null;
  };

  const tokenizer = new Tokenizer(
    { xmlMode: true, decodeEntities: true, recognizeSelfClosing: true },
    {
      onattribdata() {},
      onattribentity() {},
      onattribend(quote, endIndex) {
        finalizeAttr(quote, endIndex);
      },
      onattribname(start, endIndex) {
        pendingAttrName = source.slice(start, endIndex);
        pendingNameStart = start;
        pendingNameEnd = endIndex;
      },
      oncdata() {},
      onclosetag() {},
      oncomment() {},
      ondeclaration() {},
      onend() {},
      onopentagend(endIndex) {
        if (!current) {
          return;
        }
        current.openTagEndIndex = endIndex;
        current.insertAttrOffset = endIndex;
        current.selfClosing = false;
        spans.set(current.startIndex, current);
        current = null;
      },
      onopentagname(start, endIndex) {
        current = {
          tagName: source.slice(start, endIndex),
          startIndex: Math.max(0, start - 1),
          openTagEndIndex: endIndex,
          insertAttrOffset: endIndex,
          selfClosing: false,
          attrs: [],
        };
      },
      onprocessinginstruction() {},
      onselfclosingtag(endIndex) {
        if (!current) {
          return;
        }
        current.openTagEndIndex = endIndex;
        current.insertAttrOffset = Math.max(current.startIndex, endIndex - 1);
        current.selfClosing = true;
        spans.set(current.startIndex, current);
        current = null;
      },
      ontext() {},
      ontextentity() {},
    },
  );

  tokenizer.write(source);
  tokenizer.end();
  return spans;
}

export function upsertAttrEdit(
  source: string,
  span: TagSpan,
  attrName: string,
  value: string,
): TextEdit {
  const existing = span.attrs.find((attr) => attr.name === attrName);
  if (existing) {
    if (!existing.quote) {
      return {
        start: existing.nameStart,
        end: existing.valueEnd,
        replacement: `${attrName}="${value}"`,
      };
    }
    return {
      start: existing.valueStart,
      end: existing.valueEnd,
      replacement: value,
    };
  }
  const prevChar = span.insertAttrOffset > 0 ? source[span.insertAttrOffset - 1] : '';
  const lead = prevChar && /\s/.test(prevChar) ? '' : ' ';
  return {
    start: span.insertAttrOffset,
    end: span.insertAttrOffset,
    replacement: `${lead}${attrName}="${value}"`,
  };
}

export function computeHash6(file: string, source: string): string {
  const normalizedFile = file.trim().replaceAll('\\', '/').replace(/^\.\//, '');
  const seed =
    normalizedFile.length > 0 && normalizedFile !== '<inline>'
      ? normalizedFile
      : source.trim().replace(/\r\n/g, '\n').replace(/\s+/g, ' ');
  return createHash('sha256').update(seed, 'utf8').digest('hex').slice(0, 6);
}
