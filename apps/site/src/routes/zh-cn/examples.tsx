import { createFileRoute } from '@tanstack/react-router';
import { ExamplesPage } from '@/components/pages/examples-page';
import { getExamplesDictionary } from '@/i18n/dictionaries/examples';
import { buildPageHead } from '@/lib/head';

const dict = getExamplesDictionary('zh-cn');

export const Route = createFileRoute('/zh-cn/examples')({
  head: () =>
    buildPageHead({
      title: dict.metaTitle,
      description: dict.metaDescription,
      enPath: '/examples',
      locale: 'zh-cn',
    }),
  component: ChineseExamplesRoute,
});

function ChineseExamplesRoute() {
  return <ExamplesPage locale="zh-cn" />;
}
