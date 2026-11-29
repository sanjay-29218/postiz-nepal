import { createFileRoute } from '@tanstack/react-router';
import { MediaLayoutComponent } from '@gitroom/frontend/components/new-layout/layout.media.component';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/_site/media')({
  head: pageTitle((isGeneral) => `${isGeneral ? 'Postiz' : 'Gitroom'} Media`),
  component: Page,
});

function Page() {
  return <MediaLayoutComponent />;
}
