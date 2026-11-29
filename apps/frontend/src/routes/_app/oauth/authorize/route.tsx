import { createFileRoute, Outlet } from '@tanstack/react-router';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/oauth/authorize')({
  head: pageTitle('Authorize Application'),
  component: OAuthLayout,
});

function OAuthLayout() {
  return (
    <div className="bg-[#0B0A0A] flex flex-1 min-h-screen w-screen">
      <Outlet />
    </div>
  );
}
