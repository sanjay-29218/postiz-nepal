import { createFileRoute } from '@tanstack/react-router';
import { AdminStatsComponent } from '@gitroom/frontend/components/admin/admin-stats.component';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/_site/admin/stats')({
  head: pageTitle((isGeneral) => `${isGeneral ? 'Postiz' : 'Gitroom'} Admin Stats`),
  component: Page,
});

function Page() {
  return (
    <div className="bg-newBgColorInner flex-1 min-w-0 flex-col flex p-[20px] gap-[12px]">
      <AdminStatsComponent />
    </div>
  );
}
