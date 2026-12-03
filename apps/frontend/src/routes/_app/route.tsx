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
import { AppDirectionProvider } from '@gitroom/frontend/components/new-layout/change.dir';
import { rootConfig } from '@gitroom/frontend/components/layout/page.title';
import { TranslationProvider } from '@gitroom/react/translation/get.transation.service.client';

const rootRoute = getRouteApi('__root__');

export const Route = createFileRoute('/_app')({
  head: ({ matches }) => {
    const config = rootConfig(matches as Parameters<typeof rootConfig>[0]);
    // DataFast counts the visits of our own domain, the script is left out
    // when FRONTEND_URL is not a valid url
    let frontEndHost = '';
    try {
      frontEndHost = new URL(config?.frontEndUrl || '').hostname;
    } catch {}
    return {
      scripts: [
        ...(config?.datafastWebsiteId && frontEndHost
          ? [
              {
                defer: true,
                'data-website-id': config.datafastWebsiteId,
                'data-domain': frontEndHost,
                src: 'https://datafa.st/js/script.js',
              },
            ]
          : []),
        // plausible only runs with its own site (PLAUSIBLE_DOMAIN) and in
        // production, like next-plausible did
        ...(config?.plausibleDomain && config.environment === 'production'
          ? [
              {
                async: true,
                defer: true,
                'data-domain': config.plausibleDomain,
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
  const { datafastWebsiteId, plausibleDomain, ...config } =
    rootRoute.useLoaderData();
  return (
    <TranslationProvider
      language={config.language}
      brandName={config.brandName}
    >
      <ChangeDirClient />
      <AppDirectionProvider language={config.language}>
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
      </AppDirectionProvider>
    </TranslationProvider>
  );
}
