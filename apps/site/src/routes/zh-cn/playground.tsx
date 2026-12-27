import { createFileRoute } from '@tanstack/react-router';
import { PlaygroundPage } from '@/components/pages/playground-page';
import { getPlaygroundDictionary } from '@/i18n/dictionaries/playground';
import { buildPageHead } from '@/lib/head';

const dict = getPlaygroundDictionary('zh-cn');

export const Route = createFileRoute('/zh-cn/playground')({
  head: () =>
    buildPageHead({
      title: dict.metaTitle,
      description: dict.metaDescription,
      enPath: '/playground',
      locale: 'zh-cn',
    }),
  component: ChinesePlaygroundRoute,
});

function ChinesePlaygroundRoute() {
  return <PlaygroundPage locale="zh-cn" />;
}
