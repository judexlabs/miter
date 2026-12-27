import { createFileRoute } from '@tanstack/react-router';
import { IconsPage } from '@/components/pages/icons-page';
import { getIconsDictionary } from '@/i18n/dictionaries/icons';
import { buildPageHead } from '@/lib/head';

const dict = getIconsDictionary('zh-cn');

export const Route = createFileRoute('/zh-cn/icons')({
  head: () =>
    buildPageHead({
      title: dict.metaTitle,
      description: dict.metaDescription,
      enPath: '/icons',
      locale: 'zh-cn',
    }),
  component: ChineseIconsRoute,
});

function ChineseIconsRoute() {
  return <IconsPage locale="zh-cn" />;
}
