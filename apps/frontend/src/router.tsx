import 'reflect-metadata';
import { createRouter } from '@tanstack/react-router';
import { routeTree } from './routeTree.gen';
import {
  parseSearch,
  stringifySearch,
} from '@gitroom/helpers/utils/navigation';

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
