import { createFileRoute, Outlet } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/integrations/social')({
  component: IntegrationLayout,
});

function IntegrationLayout() {
  return (
    <div className="bg-background text-foreground flex flex-1 min-h-screen w-screen">
      <Outlet />
    </div>
  );
}
