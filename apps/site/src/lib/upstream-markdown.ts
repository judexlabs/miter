import { formatRuleSeverity, MITER_SITE_DATA, toAnchorId } from '../data/site-data.ts';
import type { Locale } from '../i18n/locales.ts';
import { toDocsPath } from '../i18n/urls.ts';

type ProductKey = 'miter';
type UpstreamSource = 'miter';
type UpstreamMetric =
  | 'rules'
  | 'staticRules'
  | 'renderedRules'
  | 'coreRules'
  | 'motionRules'
  | 'diagramRules'
  | 'autofixRules'
  | 'mcpTools'
  | 'profiles';

interface RuleIndexRow {
  readonly id: string;
  readonly groupOrDomain: string;
  readonly meta: string;
  readonly badgeOrAction: string;
  readonly scopeOrLanguages: string;
  readonly severityLabel: string;
  readonly href: string;
}

export function resolveProductVersion(product: ProductKey): string {
  if (product !== 'miter') {
    throw new Error(`Unsupported product "${String(product)}".`);
  }

  return MITER_SITE_DATA.cliVersion;
}

export function resolveUpstreamCount(source: UpstreamSource, metric: UpstreamMetric): number {
  if (source !== 'miter') {
    throw new Error(`Unsupported source "${String(source)}".`);
  }

  switch (metric) {
    case 'rules':
      return MITER_SITE_DATA.rules.length;
    case 'staticRules':
      return MITER_SITE_DATA.rules.filter((rule) => rule.layer === 'static').length;
    case 'renderedRules':
      return MITER_SITE_DATA.rules.filter((rule) => rule.layer === 'rendered').length;
    case 'coreRules':
      return MITER_SITE_DATA.rules.filter((rule) => rule.category === 'core').length;
    case 'motionRules':
      return MITER_SITE_DATA.rules.filter((rule) => rule.category === 'motion').length;
    case 'diagramRules':
      return MITER_SITE_DATA.rules.filter((rule) => rule.category === 'diagram').length;
    case 'autofixRules':
      return MITER_SITE_DATA.autofixRuleIds.length;
    case 'mcpTools':
      return MITER_SITE_DATA.mcpTools.length;
    case 'profiles':
      return MITER_SITE_DATA.profiles.length;
    default:
      throw new Error(`Unsupported metric "${String(metric)}" for source "miter".`);
  }
}

export function getRuleIndexHeaders(
  source: UpstreamSource,
  locale: Locale,
): readonly [string, string, string, string, string] {
  if (source !== 'miter') {
    throw new Error(`Unsupported source "${String(source)}".`);
  }

  return locale === 'zh-cn'
    ? ['规则 ID', '分类', '层级', '级别', '自动修复']
    : ['Rule ID', 'Category', 'Layer', 'Severity', 'Autofix'];
}

export function renderRuleIndexRows(
  source: UpstreamSource,
  locale: Locale,
): ReadonlyArray<RuleIndexRow> {
  if (source !== 'miter') {
    throw new Error(`Unsupported source "${String(source)}".`);
  }

  return MITER_SITE_DATA.rules.map((rule) => ({
    id: rule.id,
    groupOrDomain: rule.category,
    meta: rule.layer,
    badgeOrAction: rule.autofixable
      ? locale === 'zh-cn'
        ? '是'
        : 'yes'
      : locale === 'zh-cn'
        ? '否'
        : 'no',
    scopeOrLanguages: rule.profiles.join(', '),
    severityLabel: formatRuleSeverity(rule),
    href: `${toDocsPath(`rules/${rule.category}`, locale)}#${toAnchorId(rule.id)}`,
  }));
}

export function renderRuleIndexMarkdown(source: UpstreamSource, locale: Locale): string {
  const headers = getRuleIndexHeaders(source, locale);
  const rows = renderRuleIndexRows(source, locale);

  return [
    `| ${headers.join(' | ')} |`,
    '| --- | --- | --- | --- | --- |',
    ...rows.map(
      (row) =>
        `| [\`${row.id}\`](${row.href}) | \`${row.groupOrDomain}\` | \`${row.meta}\` | ${row.severityLabel} | \`${row.badgeOrAction}\` |`,
    ),
  ].join('\n');
}
