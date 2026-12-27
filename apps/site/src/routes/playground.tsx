import { createFileRoute } from '@tanstack/react-router';
import { PlaygroundPage } from '@/components/pages/playground-page';
import { getPlaygroundDictionary } from '@/i18n/dictionaries/playground';
import { buildPageHead } from '@/lib/head';

const dict = getPlaygroundDictionary('en');

export const Route = createFileRoute('/playground')({
  head: () =>
    buildPageHead({
      title: dict.metaTitle,
      description: dict.metaDescription,
      enPath: '/playground',
      locale: 'en',
    }),
  component: EnglishPlaygroundRoute,
});

function EnglishPlaygroundRoute() {
  return <PlaygroundPage locale="en" />;
}
