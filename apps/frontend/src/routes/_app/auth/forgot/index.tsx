import { createFileRoute } from '@tanstack/react-router';
import { Forgot } from '@gitroom/frontend/components/auth/forgot';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/auth/forgot/')({
  head: pageTitle((brandName) => `${brandName} Forgot Password`),
  component: Page,
});

function Page() {
  return <Forgot />;
}
