import type { AppConfig } from '@gitroom/frontend/server/app-config';

// Builds a route `head` with the page title, the brand depends on IS_GENERAL
// which the root route loads from the server
export const pageTitle =
  (title: string | ((isGeneral: boolean) => string), description?: string) =>
  ({
    matches,
  }: {
    matches: Array<{ routeId: string; loaderData?: unknown }>;
  }) => {
    const config = matches.find((p) => p.routeId === '__root__')
      ?.loaderData as AppConfig | undefined;
    return {
      meta: [
        {
          title:
            typeof title === 'string' ? title : title(!!config?.isGeneral),
        },
        ...(description ? [{ name: 'description', content: description }] : []),
      ],
    };
  };
