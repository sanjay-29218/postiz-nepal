import { createFileRoute } from '@tanstack/react-router';
import { AgentChat } from '@gitroom/frontend/components/agents/agent.chat';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/_site/agents/$id')({
  head: pageTitle((brandName) => `${brandName} - Agent`),
  component: Page,
});

function Page() {
  return <AgentChat />;
}
