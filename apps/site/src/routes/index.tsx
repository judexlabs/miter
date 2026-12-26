import { createFileRoute } from '@tanstack/react-router';
import { MiterPage } from '@/components/pages/miter-page';
import { getMiterDictionary } from '@/i18n/dictionaries/miter';
import { buildPageHead } from '@/lib/head';
import { buildMiterSoftwareApplicationJsonLd } from '@/lib/product-jsonld';

const dict = getMiterDictionary('en');

export const Route = createFileRoute('/')({
  head: () =>
    buildPageHead({
      title: dict.metaTitle,
      description: dict.metaDescription,
      enPath: '/',
      locale: 'en',
      jsonLd: [buildMiterSoftwareApplicationJsonLd('en')],
    }),
  component: EnglishIndexRoute,
});

function EnglishIndexRoute() {
  return <MiterPage locale="en" />;
}
