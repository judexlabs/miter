import { SITE_CONFIG } from '@/config/site';
import type { Locale } from '@/i18n/locales';
import { getCanonicalUrl, toSitePath } from '@/i18n/urls';

export function buildMiterSoftwareApplicationJsonLd(locale: Locale): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Miter',
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Cross-platform (Node.js 24+)',
    softwareVersion: SITE_CONFIG.cliVersion,
    license: 'https://opensource.org/licenses/MIT',
    url: getCanonicalUrl(toSitePath('/', locale)),
    publisher: {
      '@type': 'Organization',
      name: 'Judex Labs',
      url: SITE_CONFIG.orgHomeUrl,
    },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };
}
