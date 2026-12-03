import { createFileRoute, Outlet } from '@tanstack/react-router';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/integrations/connect')({
  head: pageTitle('Connect Channel'),
  component: ConnectLinkLayout,
});

function ConnectLinkLayout() {
  // w-full: the page can be taller than a small window, and w-screen then adds
  // a horizontal scrollbar next to the vertical one
  return (
    <div className="bg-background text-foreground flex flex-1 min-h-screen w-full">
      <Outlet />
    </div>
  );
}
