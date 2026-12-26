import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { MITER_INSTALL_TABS } from '@/data/miter-install';
import { MiterInstaller } from './miter-installer';

afterEach(() => {
  cleanup();
});

const SINGLE_COMMAND_TABS = MITER_INSTALL_TABS.filter((tab) => tab.secondaryCommand === undefined);
const DUAL_COMMAND_TABS = MITER_INSTALL_TABS.filter((tab) => tab.secondaryCommand !== undefined);

describe('MiterInstaller', () => {
  it('switches all 5 Miter install tabs with verbatim commands and pre-npm fallback in English', () => {
    render(<MiterInstaller locale="en" />);

    expect(MITER_INSTALL_TABS.map((tab) => tab.id)).toEqual([
      'antigravity',
      'claude-code',
      'codex',
      'npx',
      'local',
    ]);

    const tabList = screen.getByRole('tablist', { name: 'Miter installation methods' });
    expect(tabList.className.split(/\s+/)).not.toContain('h-8');
    expect(tabList.className).toContain('group-data-horizontal/tabs:h-auto');
    expect(tabList.className).toContain('flex-wrap');

    for (const tab of SINGLE_COMMAND_TABS) {
      const trigger = screen.getByRole('tab', { name: tab.label });
      expect(trigger.className.split(/\s+/)).toContain('h-7');

      fireEvent.click(trigger);
      expect(trigger.getAttribute('aria-selected')).toBe('true');

      const panel = screen.getByRole('tabpanel', { name: tab.label });
      const commandRegion = within(panel).getByRole('region', {
        name: `${tab.label} install command`,
      });

      expect(commandRegion.tabIndex).toBe(0);
      expect(commandRegion.textContent).toContain(tab.command);
      expect(within(panel).getByRole('button', { name: 'Copy command' })).toBeTruthy();
      expect(within(panel).queryByRole('button', { name: 'Copy snippet' })).toBeNull();
    }

    for (const tab of DUAL_COMMAND_TABS) {
      const trigger = screen.getByRole('tab', { name: tab.label });
      expect(trigger.className.split(/\s+/)).toContain('h-7');

      fireEvent.click(trigger);
      expect(trigger.getAttribute('aria-selected')).toBe('true');

      const panel = screen.getByRole('tabpanel', { name: tab.label });
      const commandRegion = within(panel).getByRole('region', {
        name: `${tab.label} install command`,
      });
      const secondaryRegion = within(panel).getByRole('region', {
        name: `${tab.label} secondary command`,
      });

      expect(commandRegion.tabIndex).toBe(0);
      expect(commandRegion.textContent).toContain(tab.command);
      expect(secondaryRegion.tabIndex).toBe(0);
      expect(secondaryRegion.textContent).toContain(tab.secondaryCommand ?? '');
      expect(within(panel).getByRole('button', { name: 'Copy command' })).toBeTruthy();
      expect(within(panel).getByRole('button', { name: 'Copy snippet' })).toBeTruthy();
    }

    fireEvent.click(screen.getByRole('tab', { name: 'npx / Other' }));
    expect(screen.getByRole('tabpanel', { name: 'npx / Other' }).textContent).toContain('Local');

    fireEvent.click(screen.getByRole('tab', { name: 'Local' }));
    expect(screen.getByRole('tabpanel', { name: 'Local' }).textContent).toContain(
      'packages/cli/dist/cli.js',
    );

    const docsLink = screen.getByRole('link', { name: 'miter.judexlabs.com/docs' });
    expect(docsLink.getAttribute('href')).toBe('/docs');
  });

  it('renders localized Simplified Chinese installer controls while keeping commands verbatim', () => {
    const zhLabel = (tabId: (typeof MITER_INSTALL_TABS)[number]['id'], fallback: string) =>
      tabId === 'npx' ? 'npx / 其他' : tabId === 'local' ? '本地' : fallback;

    render(<MiterInstaller locale="zh-cn" />);

    for (const tab of SINGLE_COMMAND_TABS) {
      const trigger = screen.getByRole('tab', { name: zhLabel(tab.id, tab.label) });
      fireEvent.click(trigger);
      expect(trigger.getAttribute('aria-selected')).toBe('true');

      const panel = screen.getByRole('tabpanel');
      expect(panel.textContent ?? '').toContain(tab.command);
      expect(within(panel).getByRole('button', { name: '复制命令' })).toBeTruthy();
      expect(within(panel).queryByRole('button', { name: '复制片段' })).toBeNull();
    }

    for (const tab of DUAL_COMMAND_TABS) {
      const trigger = screen.getByRole('tab', { name: zhLabel(tab.id, tab.label) });
      fireEvent.click(trigger);
      expect(trigger.getAttribute('aria-selected')).toBe('true');

      const panel = screen.getByRole('tabpanel');
      const text = panel.textContent ?? '';
      expect(text).toContain(tab.command);
      expect(text).toContain(tab.secondaryCommand ?? '');
      expect(within(panel).getByRole('button', { name: '复制命令' })).toBeTruthy();
      expect(within(panel).getByRole('button', { name: '复制片段' })).toBeTruthy();
    }

    fireEvent.click(screen.getByRole('tab', { name: '本地' }));
    expect(screen.getByRole('tabpanel').textContent ?? '').toContain('packages/cli/dist/cli.js');

    const docsLink = screen.getByRole('link', { name: 'miter.judexlabs.com/zh-cn/docs' });
    expect(docsLink.getAttribute('href')).toBe('/zh-cn/docs');
  });
});
