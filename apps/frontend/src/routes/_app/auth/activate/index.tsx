import { createFileRoute } from '@tanstack/react-router';
import { Activate } from '@gitroom/frontend/components/auth/activate';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/auth/activate/')({
  head: pageTitle((isGeneral) => `${isGeneral ? 'Postiz' : 'Gitroom'} - Activate your account`),
  component: Page,
});

function Page() {
  return <Activate />;
}
