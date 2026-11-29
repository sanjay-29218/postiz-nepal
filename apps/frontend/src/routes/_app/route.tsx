import { createFileRoute, getRouteApi, Outlet } from '@tanstack/react-router';
import { SentryComponent } from '@gitroom/frontend/components/layout/sentry.component';
import LayoutContext from '@gitroom/frontend/components/layout/layout.context';
import { VariableContextComponent } from '@gitroom/react/helpers/variable.context';
import UtmSaver from '@gitroom/helpers/utils/utm.saver';
import { DubAnalytics } from '@gitroom/frontend/components/layout/dubAnalytics';
import { FacebookComponent } from '@gitroom/frontend/components/layout/facebook.component';
import { GoogleTagManagerComponent } from '@gitroom/frontend/components/layout/gtm.component';
import { HtmlComponent } from '@gitroom/frontend/components/layout/html.component';
import { ChangeDirClient } from '@gitroom/frontend/components/new-layout/change.dir.client';
import { rootConfig } from '@gitroom/frontend/components/layout/page.title';
import { TranslationProvider } from '@gitroom/react/translation/get.transation.service.client';

const rootRoute = getRouteApi('__root__');

export const Route = createFileRoute('/_app')({
  head: ({ matches }) => {
    const config = rootConfig(matches as Parameters<typeof rootConfig>[0]);
    return {
      scripts: [
        ...(config?.datafastWebsiteId
          ? [
              {
                defer: true,
                'data-website-id': config.datafastWebsiteId,
                'data-domain': 'postiz.com',
                src: 'https://datafa.st/js/script.js',
              },
            ]
          : []),
        // plausible only runs on the hosted version (billing enabled) and in
        // production, like next-plausible did
        ...(config?.billingEnabled && config.environment === 'production'
          ? [
              {
                async: true,
                defer: true,
                'data-domain': config.isGeneral ? 'postiz.com' : 'gitroom.com',
                src: 'https://plausible.io/js/script.js',
              },
              {
                children: `window.plausible = window.plausible || function() { (window.plausible.q = window.plausible.q || []).push(arguments) }`,
              },
            ]
          : []),
      ],
    };
  },
  component: AppLayout,
});

function AppLayout() {
  const { datafastWebsiteId, ...config } = rootRoute.useLoaderData();
  return (
    <TranslationProvider language={config.language}>
      <ChangeDirClient />
      <VariableContextComponent {...config}>
        <SentryComponent>
          <HtmlComponent />
          <DubAnalytics />
          <FacebookComponent />
          <GoogleTagManagerComponent gtmId={config.googleAdsId} />
          <LayoutContext>
            <UtmSaver />
            <Outlet />
          </LayoutContext>
        </SentryComponent>
      </VariableContextComponent>
    </TranslationProvider>
  );
}
