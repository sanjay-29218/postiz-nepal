import { createFileRoute } from '@tanstack/react-router';
import { LaunchesComponent } from '@gitroom/frontend/components/launches/launches.component';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/_site/launches')({
  head: pageTitle((isGeneral) => (isGeneral ? 'Postiz Calendar' : 'Gitroom Launches')),
  component: Page,
});

function Page() {
  return <LaunchesComponent />;
}
