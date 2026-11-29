import 'reflect-metadata';
import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import {
  parseSearch,
  stringifySearch,
} from '@gitroom/helpers/utils/navigation';

export const getRouter = () => {
  // TanStack Router's types require strictNullChecks, which this codebase has
  // turned off, so the options can't be type checked
  return createRouter({
    routeTree,
    parseSearch,
    stringifySearch,
    scrollRestoration: true,
    defaultPreload: false,
  } as any);
};

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
