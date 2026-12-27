import { createFileRoute } from '@tanstack/react-router';
import { ExamplesPage } from '@/components/pages/examples-page';
import { getExamplesDictionary } from '@/i18n/dictionaries/examples';
import { buildPageHead } from '@/lib/head';

const dict = getExamplesDictionary('en');

export const Route = createFileRoute('/examples')({
  head: () =>
    buildPageHead({
      title: dict.metaTitle,
      description: dict.metaDescription,
      enPath: '/examples',
      locale: 'en',
    }),
  component: EnglishExamplesRoute,
});

function EnglishExamplesRoute() {
  return <ExamplesPage locale="en" />;
}
