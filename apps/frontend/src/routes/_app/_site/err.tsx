import { createFileRoute } from '@tanstack/react-router';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/_site/err')({
  head: pageTitle('Error'),
  component: Page,
});

function Page() {
  const t = useT();
  return (
    <div className="flex flex-1 items-center justify-center bg-card p-6 text-sm text-muted-foreground">
      {t(
        'we_are_experiencing_some_difficulty_try_to_refresh_the_page',
        'We are experiencing some difficulty, try to refresh the page'
      )}
    </div>
  );
}
