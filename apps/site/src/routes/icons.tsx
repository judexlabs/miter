import { createFileRoute } from '@tanstack/react-router';
import { IconsPage } from '@/components/pages/icons-page';
import { getIconsDictionary } from '@/i18n/dictionaries/icons';
import { buildPageHead } from '@/lib/head';

const dict = getIconsDictionary('en');

export const Route = createFileRoute('/icons')({
  head: () =>
    buildPageHead({
      title: dict.metaTitle,
      description: dict.metaDescription,
      enPath: '/icons',
      locale: 'en',
    }),
  component: EnglishIconsRoute,
});

function EnglishIconsRoute() {
  return <IconsPage locale="en" />;
}
