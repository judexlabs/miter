import { describe, expect, it } from 'vite-plus/test';
import { getCatalog, getCatalogRule } from './catalog.js';

describe('catalog', () => {
  it('loads all 20 compiled rules and supports lookup by id', () => {
    const rules = getCatalog();
    expect(rules).toHaveLength(20);
    expect(getCatalogRule('miter/core/require-viewbox')).toMatchObject({
      id: 'miter/core/require-viewbox',
      category: 'core',
      layer: 'static',
      severity: 'error',
      autofixable: true,
    });
    expect(getCatalogRule('miter/core/does-not-exist')).toBeUndefined();
  });
});
