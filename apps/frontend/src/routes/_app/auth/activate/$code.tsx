import { createFileRoute } from '@tanstack/react-router';
import { AfterActivate } from '@gitroom/frontend/components/auth/after.activate';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/auth/activate/$code')({
  head: pageTitle((isGeneral) => `${isGeneral ? 'Postiz' : 'Gitroom'} - Activate your account`),
  component: Page,
});

function Page() {
  return <AfterActivate />;
}
