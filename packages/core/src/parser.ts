import * as cssTree from 'css-tree';
import type { CssNode } from 'css-tree';
import { DomHandler, type Document, type Element, isCDATA, isTag, isText } from 'domhandler';
import { Parser, Tokenizer } from 'htmlparser2';

export interface ParsedStyleBlock {
  element: Element;
  cssText: string;
  contentStartIndex: number;
  ast: CssNode | null;
  parseErrors: Array<{
    message: string;
    line: number;
    column: number;
    offset: number;
  }>;
}

export interface ParsedSvg {
  ok: true;
  file: string;
  source: string;
  doc: Document;
  root: Element;
  styles: ParsedStyleBlock[];
  indexToLineCol: (index: number) => { line: number; column: number };
}

export interface ParseFatal {
  ok: false;
  fatal: {
    code: 'MTR-PARSE-001';
    message: string;
    file: string;
  };
}

export type ParseResult = ParsedSvg | ParseFatal;

function buildLineStarts(source: string): number[] {
  const starts = [0];
  for (let i = 0; i < source.length; i += 1) {
    if (source.charCodeAt(i) === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

function createIndexToLineCol(source: string): (index: number) => { line: number; column: number } {
  const lineStarts = buildLineStarts(source);
  return (index: number) => {
    const clamped = Math.max(0, Math.min(index, source.length));
    let low = 0;
    let high = lineStarts.length - 1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      const start = lineStarts[mid] ?? 0;
      if (start <= clamped) {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    const lineIdx = Math.max(0, high);
    const lineStart = lineStarts[lineIdx] ?? 0;
    return {
      line: lineIdx + 1,
      column: clamped - lineStart + 1,
    };
  };
}

function checkXmlWellFormedness(source: string): string | null {
  const tagStack: string[] = [];
  let openTagPending = false;
  let sawRootElement = false;
  let rootClosed = false;
  let failure: string | null = null;

  const setFailure = (msg: string): void => {
    if (failure === null) {
      failure = msg;
    }
  };

  const tokenizer = new Tokenizer(
    { xmlMode: true, decodeEntities: true, recognizeSelfClosing: true },
    {
      onattribdata() {},
      onattribentity() {},
      onattribend() {},
      onattribname() {},
      oncdata(_start, _endIndex, endOffset) {
        if (endOffset === 0) {
          setFailure('Unclosed CDATA section');
        }
      },
      onclosetag(start, endIndex) {
        const closeName = source.slice(start, endIndex).trim();
        const expected = tagStack.pop();
        if (expected === undefined) {
          setFailure(`Unexpected closing tag </${closeName}>`);
          return;
        }
        if (expected !== closeName) {
          setFailure(`Mismatched closing tag </${closeName}>, expected </${expected}>`);
          return;
        }
        if (tagStack.length === 0) {
          rootClosed = true;
        }
      },
      oncomment(_start, _endIndex, endOffset) {
        if (endOffset === 0) {
          setFailure('Unclosed XML comment');
        }
      },
      ondeclaration(start, endIndex) {
        const decl = source.slice(start, endIndex).trim();
        if (/^doctype\s+html\b/i.test(decl)) {
          setFailure('HTML document is not a valid SVG');
        }
      },
      onend() {
        if (openTagPending) {
          setFailure('Unclosed opening tag before end of document');
        } else if (tagStack.length > 0) {
          const unclosed = tagStack[tagStack.length - 1] ?? 'unknown';
          setFailure(`Unclosed tag <${unclosed}>`);
        }
      },
      onopentagend() {
        openTagPending = false;
      },
      onopentagname(start, endIndex) {
        const tagName = source.slice(start, endIndex).trim();
        if (tagStack.length === 0) {
          if (sawRootElement) {
            setFailure('Multiple root elements found in SVG document');
          }
          sawRootElement = true;
        }
        tagStack.push(tagName);
        openTagPending = true;
      },
      onprocessinginstruction() {},
      onselfclosingtag() {
        openTagPending = false;
        tagStack.pop();
        if (tagStack.length === 0) {
          rootClosed = true;
        }
      },
      ontext(start, endIndex) {
        if (tagStack.length === 0 && source.slice(start, endIndex).trim().length > 0) {
          setFailure('Unexpected non-whitespace text outside root <svg> element');
        }
      },
      ontextentity() {},
    },
  );

  tokenizer.write(source);
  tokenizer.end();

  if (failure !== null) {
    return failure;
  }
  if (!sawRootElement || !rootClosed) {
    return 'Missing or unclosed root <svg> element';
  }
  return null;
}

function extractStyleBlocks(
  root: Element,
  indexToLineCol: (index: number) => { line: number; column: number },
): ParsedStyleBlock[] {
  const blocks: ParsedStyleBlock[] = [];

  const visit = (node: Element): void => {
    if (node.name === 'style') {
      let cssText = '';
      let contentStartIndex = node.startIndex ?? 0;
      let foundStart = false;

      for (const child of node.children) {
        if (isText(child)) {
          if (!foundStart && child.startIndex !== null) {
            contentStartIndex = child.startIndex;
            foundStart = true;
          }
          cssText += child.data;
        } else if (isCDATA(child)) {
          for (const cdataChild of child.children) {
            if (isText(cdataChild)) {
              if (!foundStart && cdataChild.startIndex !== null) {
                contentStartIndex = cdataChild.startIndex;
                foundStart = true;
              }
              cssText += cdataChild.data;
            }
          }
        }
      }

      const parseErrors: ParsedStyleBlock['parseErrors'] = [];
      let ast: CssNode | null = null;
      if (cssText.trim().length > 0) {
        ast = cssTree.parse(cssText, {
          positions: true,
          onParseError(error) {
            const loc = indexToLineCol(contentStartIndex + error.offset);
            parseErrors.push({
              message: error.formattedMessage || error.message,
              line: loc.line,
              column: loc.column,
              offset: error.offset,
            });
          },
        });
      }

      blocks.push({
        element: node,
        cssText,
        contentStartIndex,
        ast,
        parseErrors,
      });
    }

    for (const child of node.children) {
      if (isTag(child)) {
        visit(child);
      }
    }
  };

  visit(root);
  return blocks;
}

export function parseSvg(source: string, file = '<inline>'): ParseResult {
  if (source.trim().length === 0) {
    return {
      ok: false,
      fatal: {
        code: 'MTR-PARSE-001',
        message: 'SVG input is empty',
        file,
      },
    };
  }

  const xmlError = checkXmlWellFormedness(source);
  if (xmlError !== null) {
    return {
      ok: false,
      fatal: {
        code: 'MTR-PARSE-001',
        message: xmlError,
        file,
      },
    };
  }

  let parseErrorMsg: string | null = null;
  const handler = new DomHandler(
    (err) => {
      if (err) {
        parseErrorMsg = err.message;
      }
    },
    { withStartIndices: true, withEndIndices: true, xmlMode: true },
  );
  const parser = new Parser(handler, {
    xmlMode: true,
    decodeEntities: true,
    recognizeSelfClosing: true,
  });
  parser.write(source);
  parser.end();

  if (parseErrorMsg !== null) {
    return {
      ok: false,
      fatal: {
        code: 'MTR-PARSE-001',
        message: parseErrorMsg,
        file,
      },
    };
  }

  const doc = handler.root;
  const topElements = doc.children.filter(isTag);
  if (topElements.length !== 1) {
    return {
      ok: false,
      fatal: {
        code: 'MTR-PARSE-001',
        message: 'Document must contain exactly one root <svg> element',
        file,
      },
    };
  }

  const root = topElements[0];
  if (!root || root.name !== 'svg') {
    return {
      ok: false,
      fatal: {
        code: 'MTR-PARSE-001',
        message: `Expected root <svg> element, found <${root?.name ?? 'none'}>`,
        file,
      },
    };
  }

  if (root.endIndex !== null) {
    const trailing = source
      .slice(root.endIndex + 1)
      .replace(/<!--[\s\S]*?-->/g, '')
      .trim();
    if (trailing.length > 0) {
      return {
        ok: false,
        fatal: {
          code: 'MTR-PARSE-001',
          message: 'Unexpected trailing tokens outside root <svg> element',
          file,
        },
      };
    }
  }

  const indexToLineCol = createIndexToLineCol(source);
  const styles = extractStyleBlocks(root, indexToLineCol);

  return {
    ok: true,
    file,
    source,
    doc,
    root,
    styles,
    indexToLineCol,
  };
}
