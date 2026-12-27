import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { ExamplesPage } from './examples-page';

afterEach(() => {
  cleanup();
});

describe('ExamplesPage', () => {
  it('renders all 7 curated examples in EN, filters by profile, and opens source dialog', async () => {
    const { container } = render(<ExamplesPage locale="en" />);

    expect(container.querySelectorAll('select')).toHaveLength(0);
    expect(screen.getByText('Dual-Layer Verification Pipeline')).toBeTruthy();
    expect(screen.getByText('Edge Request Topology')).toBeTruthy();
    expect(screen.getByText('Bezier Calibration Board')).toBeTruthy();
    expect(screen.getByText('Verification Trend Card')).toBeTruthy();
    expect(screen.getByText('Miter README Dual-Theme Hero')).toBeTruthy();
    expect(screen.getByText('Release Quality Scorecard Banner')).toBeTruthy();
    expect(screen.getByText('Choreographed UI Icon Suite')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Diagram \(2\)$/i }));
    expect(screen.getByText('Dual-Layer Verification Pipeline')).toBeTruthy();
    expect(screen.queryByText('Bezier Calibration Board')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /^All \(7\)$/i }));
    const playgroundLinks = screen.getAllByRole('link', { name: /Open in Playground/i });
    expect(playgroundLinks[0]?.getAttribute('href')).toBe(
      '/playground?example=edge-verify-pipeline',
    );

    const viewSourceButtons = screen.getAllByRole('button', { name: /View Source/i });
    const firstBtn = viewSourceButtons[0];
    expect(firstBtn).toBeDefined();
    if (firstBtn) {
      fireEvent.click(firstBtn);
    }
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('MITER VERIFICATION PIPELINE');
    expect(dialog.textContent).toContain('Copy SVG');
  });

  it('switches standalone dual-theme preview and localizes ZH-CN links', () => {
    render(<ExamplesPage locale="zh-cn" />);

    fireEvent.click(screen.getByRole('button', { name: /^独立大图 \(2\)$/i }));
    expect(screen.getByText('Miter README 双主题 Hero 横幅')).toBeTruthy();

    const darkButtons = screen.getAllByRole('button', { name: /深色/i });
    const firstDark = darkButtons[0];
    expect(firstDark).toBeDefined();
    if (firstDark) {
      fireEvent.click(firstDark);
    }
    expect(document.querySelector('[data-variant="dark"]')).toBeTruthy();

    const zhPlaygroundLinks = screen.getAllByRole('link', { name: /在 Playground 中打开/i });
    expect(zhPlaygroundLinks[0]?.getAttribute('href')).toBe(
      '/zh-cn/playground?example=miter-readme-hero',
    );
  });
});
