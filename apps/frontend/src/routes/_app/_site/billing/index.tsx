import { createFileRoute } from '@tanstack/react-router';
import { BillingComponent } from '@gitroom/frontend/components/billing/billing.component';
import { pageTitle } from '@gitroom/frontend/components/layout/page.title';

export const Route = createFileRoute('/_app/_site/billing/')({
  head: pageTitle((brandName) => `${brandName} Billing`),
  component: Page,
});

function Page() {
  return (
    <div className="bg-newBgColorInner flex-1 flex-col flex p-[20px] gap-[12px]">
      <BillingComponent />
    </div>
  );
}
