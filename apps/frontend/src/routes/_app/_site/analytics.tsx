import { createFileRoute } from '@tanstack/react-router';
import { PlatformAnalytics } from '@gitroom/frontend/components/platform-analytics/platform.analytics';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/_site/analytics')({
  head: pageTitle((isGeneral) => `${isGeneral ? 'Postiz' : 'Gitroom'} Analytics`),
  component: Page,
});

function Page() {
  return <PlatformAnalytics />;
}
