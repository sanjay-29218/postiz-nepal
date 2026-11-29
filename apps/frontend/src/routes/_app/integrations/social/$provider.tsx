import { createFileRoute } from '@tanstack/react-router';
import { ContinueIntegration } from '@gitroom/frontend/components/launches/continue.integration';
import { getAuthCookiePresent } from '@gitroom/frontend/server/app-config';

export const Route = createFileRoute('/_app/integrations/social/$provider')({
  loader: () => getAuthCookiePresent(),
  component: Page,
});

function Page() {
  const { provider } = Route.useParams();
  // the raw strings of the OAuth callback (codes can start with zeros)
  const searchParams = Route.useSearch() as Record<string, string>;
  const logged = Route.useLoaderData();
  return (
    <ContinueIntegration
      searchParams={searchParams}
      provider={provider}
      logged={logged}
    />
  );
}
