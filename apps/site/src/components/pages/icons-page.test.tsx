import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { IconsPage } from './icons-page';

afterEach(() => {
  cleanup();
});

describe('IconsPage', () => {
  it('renders all 32 Lucide icons, filters by search/archetype, and opens recipe dialog', async () => {
    const { container } = render(<IconsPage locale="en" />);

    expect(container.querySelectorAll('select')).toHaveLength(0);
    expect(screen.getByRole('button', { name: /bell/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /loader-circle/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Search animated Lucide icons'), {
      target: { value: 'trash-2' },
    });
    expect(screen.getByRole('button', { name: /trash/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /bell/i })).toBeNull();

    fireEvent.change(screen.getByLabelText('Search animated Lucide icons'), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Ambient \(/i }));
    expect(screen.getByRole('button', { name: /loader-circle/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /bell/i })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /^All/i }));
    fireEvent.click(screen.getByRole('button', { name: /bell/i }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('@judexlabs/miter-lucide/bell');
    expect(dialog.textContent).toContain('clapper');
  });

  it('compiles custom SVG live in playground and displays errors for unsafe SVG', () => {
    render(<IconsPage locale="zh-cn" />);

    const textarea = screen.getByLabelText('源 SVG');
    expect(textarea).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'shake' }));
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.change(textarea, {
      target: { value: '<svg viewBox="0 0 24 24"><script>alert(1)</script></svg>' },
    });
    expect(screen.getByRole('alert').textContent).toContain('SVG 无效');
  });
});
