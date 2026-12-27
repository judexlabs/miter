import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_DOC_SLUGS, getSidebarGroups } from '../config/docs.ts';
import { SITE_CONFIG } from '../config/site.ts';
import { getCanonicalUrl, toDocsPath } from '../i18n/urls.ts';
import { normalizeMdxToMarkdown, parseFrontmatter } from './mdx-markdown.ts';

export interface LlmsDocRecord {
  slug: string;
  title: string;
  description: string;
  body: string;
}

export { normalizeMdxToMarkdown };

function resolveEnglishDocsDir(): string {
  const cwdDir = path.resolve(process.cwd(), 'src/content/docs/en');

  return fs.existsSync(cwdDir)
    ? cwdDir
    : fileURLToPath(new URL('../content/docs/en', import.meta.url));
}

function resolveDocFilePath(docsDir: string, slug: string): string {
  if (slug === '') {
    return path.join(docsDir, 'index.mdx');
  }

  const directPath = path.join(docsDir, `${slug}.mdx`);

  return fs.existsSync(directPath) ? directPath : path.join(docsDir, slug, 'index.mdx');
}

function renderLlmsCorpus(records: readonly LlmsDocRecord[], orderedSlugs: readonly string[]) {
  const slugOrder = new Map(orderedSlugs.map((slug, index) => [slug, index]));
  const slugSet = new Set(orderedSlugs);

  const ordered = records
    .filter((record) => slugSet.has(record.slug))
    .toSorted(
      (a, b) =>
        (slugOrder.get(a.slug) ?? Number.MAX_SAFE_INTEGER) -
        (slugOrder.get(b.slug) ?? Number.MAX_SAFE_INTEGER),
    );

  const sections = ordered.map((record) => {
    const canonicalUrl = getCanonicalUrl(toDocsPath(record.slug, 'en'));
    const markdown = normalizeMdxToMarkdown(record.body);

    return [
      `# ${record.title}`,
      '',
      `URL: ${canonicalUrl}`,
      '',
      `> ${record.description}`,
      '',
      markdown,
    ].join('\n');
  });

  return `${sections.join('\n\n---\n\n')}\n`;
}

export function loadEnglishLlmsRecords(): LlmsDocRecord[] {
  const docsDir = resolveEnglishDocsDir();

  return ALL_DOC_SLUGS.map((slug) => {
    const filePath = resolveDocFilePath(docsDir, slug);

    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing English MDX file for slug "${slug}" under ${docsDir}.`);
    }

    const { title, description, body } = parseFrontmatter(
      fs.readFileSync(filePath, 'utf8'),
      filePath,
    );

    return { slug, title, description, body } satisfies LlmsDocRecord;
  });
}

export function buildLlmsIndex(records: readonly LlmsDocRecord[]): string {
  const bySlug = new Map(records.map((record) => [record.slug, record]));

  const sections: string[] = [
    '# Miter',
    `> Official documentation and product portal for Miter (${SITE_CONFIG.cliVersion}) — precision SVG & motion linter, pure-SVG motion compiler, local Chrome getBBox() geometry inspector, safe autofixer, and 7-tool stdio MCP server (${SITE_CONFIG.packageName}).`,
    `For the complete single-file plain-text documentation corpus, see [llms-full.txt](${SITE_CONFIG.siteUrl}/llms-full.txt).`,
    [
      '## Portal & Pages',
      '',
      `- [Miter](${SITE_CONFIG.siteUrl}/): Precision SVG & motion linter, Chrome getBBox() geometry inspector, safe autofixer, and MCP server.`,
      `- [Curated SVG Showcase](${SITE_CONFIG.siteUrl}/examples): 7 finished SVGs across diagram, illustration, standalone, and icon profiles verified with 0 errors and 0 warnings.`,
      `- [Live SVG Playground](${SITE_CONFIG.siteUrl}/playground): Full-width browser workbench running all 20 real Miter rules (16 static/motion + 4 live DOM getBBox() checks) and autofix inside a script-free sandbox.`,
      `- [Animated SVG Icons](${SITE_CONFIG.siteUrl}/icons): Interactive gallery of 32 curated pure-SVG Lucide icons (@judexlabs/miter-lucide) and live @judexlabs/miter-motion playground.`,
      `- [Documentation](${SITE_CONFIG.docsUrl}): Bilingual documentation covering installation, scenario profiles, CLI output formats, SVG motion, safe autofixes, all 20 rules, MCP tools, and CI.`,
      `- [Privacy Policy](${SITE_CONFIG.privacyUrl}): Judex Labs privacy policy and local-first processing guarantees.`,
      `- [Judex Labs](${SITE_CONFIG.orgHomeUrl}/): Organization portal across the Judex Labs engineering pipeline.`,
      `- [Remand](${SITE_CONFIG.remandUrl}): Standalone agent-first static verification gate, Tree-sitter guards, and unidirectional ratchets.`,
      `- [Inquest](${SITE_CONFIG.inquestUrl}): Live-DOM auditing Chrome (MV3) extension, Element Probe, Theme Sandbox, and loopback MCP bridge.`,
      `- [Docket](${SITE_CONFIG.docketUrl}): Open evidence docket for falsifying product and engineering ideas.`,
      `- [Rubric](${SITE_CONFIG.rubricUrl}): Neutral OKLCH React UI component registry.`,
      `- [Miter Repository](${SITE_CONFIG.repoUrl}): Dual-licensed (MIT code / CC BY 4.0 specs) Miter CLI, renderer, rules catalog, and plugins.`,
    ].join('\n'),
  ];

  for (const group of getSidebarGroups()) {
    const lines = group.items
      .map((item) => {
        const record = bySlug.get(item.slug);

        if (record === undefined) {
          return null;
        }

        const canonicalUrl = getCanonicalUrl(toDocsPath(item.slug, 'en'));

        return `- [${record.title}](${canonicalUrl}): ${record.description}`;
      })
      .filter((line): line is string => line !== null);

    if (lines.length > 0) {
      sections.push(`## ${group.label.en}\n\n${lines.join('\n')}`);
    }
  }

  return `${sections.join('\n\n')}\n`;
}

export function buildLlmsFull(records: readonly LlmsDocRecord[]): string {
  return renderLlmsCorpus(records, ALL_DOC_SLUGS);
}
