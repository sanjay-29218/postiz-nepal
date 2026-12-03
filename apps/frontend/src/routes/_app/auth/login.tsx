import { createFileRoute } from '@tanstack/react-router';
import { Login } from '@gitroom/frontend/components/auth/login';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/auth/login')({
  head: pageTitle((brandName) => `${brandName} Login`),
  component: Page,
});

function Page() {
  return <Login />;
}
