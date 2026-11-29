import { createFileRoute } from '@tanstack/react-router';
import { ForgotReturn } from '@gitroom/frontend/components/auth/forgot-return';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/auth/forgot/$token')({
  head: pageTitle(
    (isGeneral) => `${isGeneral ? 'Postiz' : 'Gitroom'} Forgot Password`
  ),
  component: Page,
});

function Page() {
  const { token } = Route.useParams();
  return <ForgotReturn token={token} />;
}
