import { createFileRoute, getRouteApi, Outlet } from '@tanstack/react-router';
import LayoutContext from '@gitroom/frontend/components/layout/layout.context';
import { VariableContextComponent } from '@gitroom/react/helpers/variable.context';
import UtmSaver from '@gitroom/helpers/utils/utm.saver';
import { TranslationProvider } from '@gitroom/react/translation/get.transation.service.client';

const rootRoute = getRouteApi('__root__');

export const Route = createFileRoute('/_extension')({
  component: ExtensionLayout,
});

// The window opened by the browser extension: no analytics, no billing
function ExtensionLayout() {
  const {
    datafastWebsiteId,
    plausibleDomain,
    googleAdsId,
    googleAdsTrialTracking,
    recaptchaSiteKey,
    ...config
  } = rootRoute.useLoaderData();
  // english on the server like before, the browser keeps the detected language
  return (
    <TranslationProvider language="en" brandName={config.brandName}>
      <VariableContextComponent
        {...config}
        language="en"
        stripeClient=""
        dub={false}
        isChatBase={false}
      >
        <LayoutContext>
          <UtmSaver />
          <Outlet />
        </LayoutContext>
      </VariableContextComponent>
    </TranslationProvider>
  );
}
