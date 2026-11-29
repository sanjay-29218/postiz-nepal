import 'reflect-metadata';
import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';

// Keep every search param as the exact string from the url (like Next.js did).
// The default parser turns "00123" into 123 and "true" into true, which breaks
// OAuth codes and states, and re-encodes them with quotes on navigation.
const parseSearch = (searchStr: string) =>
  Object.fromEntries(new URLSearchParams(searchStr));

const stringifySearch = (search: Record<string, unknown>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  }
  const searchStr = params.toString();
  return searchStr ? `?${searchStr}` : '';
};

export const getRouter = () => {
  return createRouter({
    routeTree,
    parseSearch,
    stringifySearch,
    scrollRestoration: true,
    defaultPreload: false,
  });
};

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
