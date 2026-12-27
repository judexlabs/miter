import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import { PlaygroundPage } from './playground-page';

beforeEach(() => {
  window.history.replaceState({}, '', '/playground');
});

afterEach(() => {
  cleanup();
});

describe('PlaygroundPage', () => {
  it('loads default edge-verify-pipeline cleanly with zero <select> and script-free sandbox iframe', () => {
    const { container } = render(<PlaygroundPage locale="en" />);

    expect(container.querySelectorAll('select')).toHaveLength(0);
    expect(screen.getByText('PASS')).toBeTruthy();
    expect(screen.getByText(/0 errors · 0 warnings/i)).toBeTruthy();

    const iframe = screen.getByTitle('Sandboxed SVG geometry preview');
    expect(iframe.getAttribute('sandbox')).toBe('allow-same-origin');
    expect(iframe.getAttribute('sandbox')).not.toContain('allow-scripts');
  });

  it('falls back safely on unknown ?example= query param and loads ?icon=bell', async () => {
    window.history.replaceState({}, '', '/playground?example=does-not-exist');
    const first = render(<PlaygroundPage locale="en" />);
    expect(first.getAllByText(/Dual-Layer Verification Pipeline/i).length).toBeGreaterThan(0);
    cleanup();

    window.history.replaceState({}, '', '/playground?icon=bell');
    render(<PlaygroundPage locale="en" />);
    await waitFor(() => {
      expect(screen.getByText(/lucide: bell/i)).toBeTruthy();
    });
  });

  it('loads flawed sample, runs Auto-fix, and enables Undo', async () => {
    window.history.replaceState({}, '', '/playground?example=broken-icon');
    render(<PlaygroundPage locale="en" />);

    await waitFor(() => {
      expect(screen.getByText('miter/core/require-viewbox')).toBeTruthy();
    });
    const fixButton = screen.getByRole('button', { name: /Auto-fix/i });
    expect(fixButton.hasAttribute('disabled')).toBe(false);

    fireEvent.click(fixButton);
    await waitFor(() => {
      expect(screen.queryByText('miter/core/require-viewbox')).toBeNull();
    });
    expect(screen.getByRole('button', { name: /Undo/i }).hasAttribute('disabled')).toBe(false);
  });

  it('flags XSS SVG and shows MTR-PARSE-001 fatal alert on malformed input', async () => {
    render(<PlaygroundPage locale="en" />);
    const textarea = screen.getByLabelText('SVG source code');

    fireEvent.change(textarea, {
      target: {
        value: '<svg viewBox="0 0 24 24" onload="alert(1)"><script>alert(1)</script></svg>',
      },
    });
    await waitFor(() => {
      expect(screen.getAllByText('miter/core/no-unsafe-embed').length).toBeGreaterThan(0);
    });

    fireEvent.change(textarea, {
      target: { value: '<svg viewBox="0 0 100' },
    });
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('MTR-PARSE-001');
    });
    expect(screen.getByRole('button', { name: /Auto-fix/i }).hasAttribute('disabled')).toBe(true);
  });

  it('compiles a motion preset onto the source SVG from the Motion tab', async () => {
    render(<PlaygroundPage locale="en" />);
    fireEvent.click(screen.getByRole('tab', { name: 'Motion' }));
    fireEvent.click(screen.getByRole('button', { name: 'shake' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply motion to source' }));

    await waitFor(() => {
      expect(screen.getByText(/Motion CSS compiled/i)).toBeTruthy();
    });
  });
});
