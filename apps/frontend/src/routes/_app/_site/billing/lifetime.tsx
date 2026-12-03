import { createFileRoute } from '@tanstack/react-router';
import { LifetimeDeal } from '@gitroom/frontend/components/billing/lifetime.deal';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/_site/billing/lifetime')({
  head: pageTitle((isGeneral) => `${isGeneral ? 'Postiz' : 'Gitroom'} Lifetime deal`),
  component: Page,
});

function Page() {
  return <LifetimeDeal />;
}
