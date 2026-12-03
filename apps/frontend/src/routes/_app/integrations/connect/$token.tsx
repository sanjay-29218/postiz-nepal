import { createFileRoute } from '@tanstack/react-router';
import { ConnectLink } from '@gitroom/frontend/components/launches/connect.link';

export const Route = createFileRoute('/_app/integrations/connect/$token')({
  component: Page,
});

// The person who opens a connect link may have no Postiz account
function Page() {
  const { token } = Route.useParams();
  return <ConnectLink token={token} />;
}
