import { createFileRoute } from '@tanstack/react-router';
import { SettingsPopup } from '@gitroom/frontend/components/layout/settings.component';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/_site/settings')({
  head: pageTitle((isGeneral) => `${isGeneral ? 'Postiz' : 'Gitroom'} Settings`),
  component: Page,
});

function Page() {
  return <SettingsPopup />;
}
