import fs from 'node:fs/promises';
import path from 'node:path';
import { ALL_DOC_SLUGS, getSidebarGroups } from '../../src/config/docs.ts';
import { SITE_CONFIG } from '../../src/config/site.ts';
import { getCanonicalUrl, toDocsPath } from '../../src/i18n/urls.ts';
import { normalizeVitepressMarkdown, parseFrontmatter } from './markdown-normalize.ts';
import { buildSitemapXml } from './sitemap.ts';

export interface LlmsDocRecord {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly body: string;
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function resolveDocFilePath(docsDir: string, slug: string): Promise<string> {
  if (slug === '') {
    return path.join(docsDir, 'index.md');
  }
  const directPath = path.join(docsDir, `${slug}.md`);
  return (await exists(directPath)) ? directPath : path.join(docsDir, slug, 'index.md');
}

async function loadEnglishDocRecords(siteRoot: string): Promise<LlmsDocRecord[]> {
  const docsDir = path.join(siteRoot, 'docs');
  const records: LlmsDocRecord[] = [];

  for (const slug of ALL_DOC_SLUGS) {
    const filePath = await resolveDocFilePath(docsDir, slug);
    if (!(await exists(filePath))) {
      throw new Error(`Missing English markdown file for slug "${slug}" under ${docsDir}.`);
    }
    const source = await fs.readFile(filePath, 'utf8');
    const { title, description, body } = parseFrontmatter(source, filePath);
    records.push({ slug, title, description, body });
  }

  return records;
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
        if (record === undefined) return null;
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
  const slugOrder = new Map(ALL_DOC_SLUGS.map((slug, index) => [slug, index]));
  const slugSet = new Set(ALL_DOC_SLUGS);

  const ordered = records
    .filter((record) => slugSet.has(record.slug))
    .toSorted(
      (a, b) =>
        (slugOrder.get(a.slug) ?? Number.MAX_SAFE_INTEGER) -
        (slugOrder.get(b.slug) ?? Number.MAX_SAFE_INTEGER),
    );

  const sections = ordered.map((record) => {
    const canonicalUrl = getCanonicalUrl(toDocsPath(record.slug, 'en'));
    const markdown = normalizeVitepressMarkdown(record.body);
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

export async function emitStaticEndpoints(distDir: string, siteRoot: string): Promise<void> {
  const records = await loadEnglishDocRecords(siteRoot);
  await fs.mkdir(distDir, { recursive: true });
  await Promise.all([
    fs.writeFile(path.join(distDir, 'llms.txt'), buildLlmsIndex(records), 'utf8'),
    fs.writeFile(path.join(distDir, 'llms-full.txt'), buildLlmsFull(records), 'utf8'),
    fs.writeFile(path.join(distDir, 'sitemap.xml'), buildSitemapXml(), 'utf8'),
  ]);
}
