import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { MDX_COMPONENTS, WebsiteDocsCard } from '@/components/mdx';
import { ProductVersion } from '@/components/mdx/product-version';
import { RuleIndexTable } from '@/components/mdx/rule-index-table';
import { UpstreamCount } from '@/components/mdx/upstream-count';
import { Callout } from '@/components/rubric/docs/callout';
import { DocsCardGrid } from '@/components/rubric/docs/card-grid';
import { CodeBlock } from '@/components/rubric/docs/code-block';
import { DocsBadge } from '@/components/rubric/docs/docs-badge';
import { DocsTabItem, DocsTabs } from '@/components/rubric/docs/docs-tabs';
import { Steps } from '@/components/rubric/docs/steps';
import { formatRuleSeverity, MITER_SITE_DATA } from '@/data/site-data';

afterEach(() => {
  cleanup();
});

describe('MDX components', () => {
  it('renders Callout variants with default and custom titles using note role', () => {
    render(
      <>
        <Callout>Default note body</Callout>
        <Callout type="tip" title="Pro tip">
          Tip body
        </Callout>
        <Callout type="caution">Caution body</Callout>
        <Callout type="danger" title="Stop">
          Danger body
        </Callout>
      </>,
    );

    expect(screen.getByRole('note', { name: 'Note' }).getAttribute('data-callout-type')).toBe(
      'note',
    );
    expect(screen.getByRole('note', { name: 'Pro tip' }).getAttribute('data-callout-type')).toBe(
      'tip',
    );
    expect(screen.getByRole('note', { name: 'Caution' }).getAttribute('data-callout-type')).toBe(
      'caution',
    );
    expect(screen.getByRole('note', { name: 'Stop' }).getAttribute('data-callout-type')).toBe(
      'danger',
    );
  });

  it('renders DocsBadge variants with text and data attribute', () => {
    const { container } = render(
      <>
        <DocsBadge text="Default" />
        <DocsBadge text="error" variant="danger" />
        <DocsBadge text="warn" variant="caution" />
      </>,
    );

    expect(screen.getByText('Default')).toBeInTheDocument();
    expect(container.querySelector('[data-badge-variant="danger"]')?.textContent).toBe('error');
    expect(container.querySelector('[data-badge-variant="caution"]')?.textContent).toBe('warn');
  });

  it('renders DocsCardGrid and WebsiteDocsCard with valid lucide icons and ignores unknown icons', () => {
    const { container } = render(
      <DocsCardGrid>
        <WebsiteDocsCard title="Quick Start" icon="rocket">
          Start here.
        </WebsiteDocsCard>
        <WebsiteDocsCard title="No Icon">Plain card.</WebsiteDocsCard>
        <WebsiteDocsCard title="Invalid Icon" icon="not-an-icon">
          Still renders cleanly.
        </WebsiteDocsCard>
      </DocsCardGrid>,
    );

    expect(screen.getByRole('heading', { level: 3, name: 'Quick Start' })).toBeInTheDocument();
    expect(container.querySelectorAll('[data-card-icon]').length).toBe(1);
    expect(container.querySelector('[data-card-icon="rocket"]')).not.toBeNull();
  });

  it('renders Steps wrapper around an ordered list', () => {
    const { container } = render(
      <Steps>
        <ol>
          <li>First step</li>
          <li>Second step</li>
        </ol>
      </Steps>,
    );

    expect(container.querySelectorAll('.rubric-steps ol > li').length).toBe(2);
  });

  it('renders interactive Rubric DocsTabs and keeps panels mounted via MDX_COMPONENTS', () => {
    const TabsComponent = MDX_COMPONENTS['Tabs'] as typeof DocsTabs;
    const { container } = render(
      <TabsComponent
        items={[
          { value: 'antigravity', label: 'Antigravity' },
          { value: 'local', label: 'Local' },
        ]}
      >
        <DocsTabItem value="antigravity">Install plugin</DocsTabItem>
        <DocsTabItem value="local">Build locally</DocsTabItem>
      </TabsComponent>,
    );

    const tabsRoot = container.querySelector('[data-slot="docs-tabs"]');

    expect(tabsRoot?.className).toContain('[&_[data-slot=tabs-list]]:flex-wrap');
    expect(screen.getByText('Install plugin')).toBeVisible();
    expect(screen.getByText('Build locally')).not.toBeVisible();

    fireEvent.click(screen.getByRole('tab', { name: 'Local' }));
    expect(screen.getByText('Build locally')).toBeVisible();
  });

  it('renders ProductVersion and UpstreamCount directly from MITER_SITE_DATA', () => {
    const { container } = render(
      <>
        <ProductVersion product="miter" />
        <UpstreamCount source="miter" metric="rules" />
        <UpstreamCount source="miter" metric="staticRules" />
        <UpstreamCount source="miter" metric="renderedRules" />
        <UpstreamCount source="miter" metric="autofixRules" />
        <UpstreamCount source="miter" metric="mcpTools" />
        <UpstreamCount source="miter" metric="profiles" />
      </>,
    );

    expect(container.textContent).toContain(MITER_SITE_DATA.cliVersion);
    expect(MITER_SITE_DATA.cliVersion).toMatch(/^\d+\.\d+\.\d+$/);
    expect(container.textContent).toContain('20');
    expect(container.textContent).toContain('16');
    expect(container.textContent).toContain('4');
    expect(container.textContent).toContain('6');
    expect(container.textContent).toContain('7');
  });

  it('renders RuleIndexTable with 20 rows, localized headers, anchors, and explicit profileSeverities divergence', () => {
    const defsRule = MITER_SITE_DATA.rules.find(
      (rule) => rule.id === 'miter/core/defs-id-collision',
    );
    expect(defsRule).toBeDefined();
    const expectedDefsSeverity = defsRule ? formatRuleSeverity(defsRule) : '';

    const { container } = render(
      <>
        <RuleIndexTable source="miter" locale="en" />
        <RuleIndexTable source="miter" locale="zh-cn" />
      </>,
    );

    const regions = container.querySelectorAll('[role="region"][tabindex="0"]');
    expect(regions).toHaveLength(2);

    const enRows = regions[0]?.querySelectorAll('tbody tr');
    const zhRows = regions[1]?.querySelectorAll('tbody tr');
    expect(enRows).toHaveLength(20);
    expect(zhRows).toHaveLength(20);

    expect(
      container.querySelector('a[href="/docs/rules/core#mitercoredefs-id-collision"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('a[href="/zh-cn/docs/rules/diagram#miterdiagramtext-bbox-overflow"]'),
    ).not.toBeNull();

    expect(screen.getAllByText(expectedDefsSeverity)).toHaveLength(2);
    expect(expectedDefsSeverity).toBe('icon/ill/diag: error · standalone: warn');
    expect(screen.getByText('Rule ID')).toBeInTheDocument();
    expect(screen.getByText('规则 ID')).toBeInTheDocument();
  });

  it('renders CodeBlock with title, language label, copy button, and focusable pre', () => {
    render(
      <CodeBlock data-title="miter.config.json" data-lang="json" className="shiki">
        <code>
          <span>{'"profile": "diagram"'}</span>
        </code>
      </CodeBlock>,
    );

    expect(screen.getByText('miter.config.json')).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'miter.config.json code block' }).getAttribute('tabindex'),
    ).toBe('0');
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeInTheDocument();
  });

  it('exports all 10 MDX components plus pre and table overrides in MDX_COMPONENTS', () => {
    expect(Object.keys(MDX_COMPONENTS).toSorted()).toEqual([
      'Aside',
      'Badge',
      'Card',
      'CardGrid',
      'ProductVersion',
      'RuleIndexTable',
      'Steps',
      'TabItem',
      'Tabs',
      'UpstreamCount',
      'pre',
      'table',
    ]);
  });
});
