import type { AppConfig } from '@gitroom/frontend/server/app.config';

type HeadMatches = Array<{ routeId: string; loaderData?: unknown }>;

// The runtime configuration loaded by the root route, for route `head`s
export const rootConfig = (matches: HeadMatches) =>
  matches.find((p) => p.routeId === '__root__')?.loaderData as
    | AppConfig
    | undefined;

// Builds a route `head` with the page title, the brand name comes from the
// environment which the root route loads from the server
export const pageTitle =
  (title: string | ((brandName: string) => string), description?: string) =>
  ({ matches }: { matches: HeadMatches }) => {
    const config = rootConfig(matches);
    return {
      meta: [
        {
          title:
            typeof title === 'string'
              ? title
              : title(config?.brandName || 'Your Brand'),
        },
        ...(description ? [{ name: 'description', content: description }] : []),
      ],
    };
  };
