import { createFileRoute } from '@tanstack/react-router';
import { OAuthAuthorize } from '@gitroom/frontend/components/oauth/authorize.component';
import { getAuthCookiePresent } from '@gitroom/frontend/server/app-config';

export const Route = createFileRoute('/_app/oauth/authorize/')({
  loader: () => getAuthCookiePresent(),
  component: OAuthAuthorizePage,
});

// signed-out visitors get the page too (sign in, or use self-hosted)
function OAuthAuthorizePage() {
  const logged = Route.useLoaderData();
  return <OAuthAuthorize logged={logged} />;
}
