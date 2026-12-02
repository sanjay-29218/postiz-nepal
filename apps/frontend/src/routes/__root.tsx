import 'reflect-metadata';
import { ReactNode, useEffect } from 'react';
import {
  createRootRoute,
  ErrorComponentProps,
  HeadContent,
  Outlet,
  Scripts,
  useMatches,
} from '@tanstack/react-router';
import * as Sentry from '@sentry/react';
import { getAppConfig } from '@gitroom/frontend/server/app.config';
import globalCss from '@gitroom/frontend/styles/global.scss?url';
import fontsCss from '@gitroom/frontend/styles/fonts.css?url';
import tooltipCss from 'react-tooltip/dist/react-tooltip.css?url';
import copilotCss from '@copilotkit/react-ui/styles.css?url';

const rtlLanguages = ['he', 'ar'];

export const Route = createRootRoute({
  loader: () => getAppConfig(),
  // the configuration comes from the environment, it never changes while the
  // app is open
  staleTime: Infinity,
  shouldReload: false,
  // the default title and the share meta of every page, routes override the
  // title with pageTitle
  head: ({ loaderData }) => {
    const favicon = loaderData?.brandFaviconUrl || '/favicon.ico';
    return {
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        ...(loaderData
          ? [
              { title: loaderData.brandName },
              { name: 'description', content: loaderData.brandDescription },
              { property: 'og:title', content: loaderData.brandName },
              {
                property: 'og:description',
                content: loaderData.brandDescription,
              },
              { property: 'og:site_name', content: loaderData.brandName },
              ...(loaderData.brandOgImageUrl
                ? [
                    {
                      property: 'og:image',
                      content: loaderData.brandOgImageUrl,
                    },
                  ]
                : []),
              {
                name: 'twitter:card',
                content: loaderData.brandOgImageUrl
                  ? 'summary_large_image'
                  : 'summary',
              },
            ]
          : []),
      ],
      links: [
        { rel: 'icon', href: favicon, sizes: 'any' },
        // a custom favicon is used as the home screen icon too
        {
          rel: 'apple-touch-icon',
          href: favicon === '/favicon.ico' ? '/apple-touch-icon.png' : favicon,
        },
        { rel: 'stylesheet', href: fontsCss },
        { rel: 'stylesheet', href: globalCss },
        { rel: 'stylesheet', href: tooltipCss },
        { rel: 'stylesheet', href: copilotCss },
      ],
    };
  },
  component: RootComponent,
  errorComponent: RootError,
  notFoundComponent: NotFound,
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  const { language } = Route.useLoaderData();
  // only the main app follows the language direction, the extension and
  // mobile shells always render left to right
  const isApp = useMatches({
    select: (matches) => matches.some((p) => p.routeId.startsWith('/_app')),
  });
  return (
    <html
      {...(isApp
        ? {
            lang: language,
            dir: rtlLanguages.includes(language) ? 'rtl' : 'ltr',
          }
        : {})}
      suppressHydrationWarning
    >
      <head>
        <HeadContent />
      </head>
      <body className="font-jakarta dark text-foreground !bg-background">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootError({ error }: ErrorComponentProps) {
  useEffect(() => {
    // the variables context may not be mounted here, so don't gate on its DSN.
    // Without a client this is a no-op, and beforeSend already opens the
    // report dialog for captured exceptions
    Sentry.captureException(error);
  }, [error]);
  return (
    <div className="fixed start-0 top-0 w-full h-full flex justify-center items-center bg-background text-sm text-muted-foreground">
      Application error: a client-side exception has occurred (see the browser
      console for more information).
    </div>
  );
}

function NotFound() {
  return (
    <div className="fixed start-0 top-0 w-full h-full flex justify-center items-center bg-background text-sm text-muted-foreground gap-5">
      <div className="text-2xl font-semibold text-foreground tabular-nums pe-5 border-e border-border">
        404
      </div>
      <div>This page could not be found.</div>
    </div>
  );
}
