import { createFileRoute } from '@tanstack/react-router';
import { MiterPage } from '@/components/pages/miter-page';
import { getMiterDictionary } from '@/i18n/dictionaries/miter';
import { buildPageHead } from '@/lib/head';
import { buildMiterSoftwareApplicationJsonLd } from '@/lib/product-jsonld';

const dict = getMiterDictionary('zh-cn');

export const Route = createFileRoute('/zh-cn/')({
  head: () =>
    buildPageHead({
      title: dict.metaTitle,
      description: dict.metaDescription,
      enPath: '/',
      locale: 'zh-cn',
      jsonLd: [buildMiterSoftwareApplicationJsonLd('zh-cn')],
    }),
  component: ChineseIndexRoute,
});

function ChineseIndexRoute() {
  return <MiterPage locale="zh-cn" />;
}
