import { createFileRoute, Outlet } from '@tanstack/react-router';
import { Agent } from '@gitroom/frontend/components/agents/agent';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/_site/agents')({
  head: pageTitle((brandName) => `${brandName} - Agent`, 'agents'),
  component: AgentsLayout,
});

function AgentsLayout() {
  return (
    <Agent>
      <Outlet />
    </Agent>
  );
}
