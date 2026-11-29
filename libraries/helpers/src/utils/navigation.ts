'use client';

import { useCallback, useMemo } from 'react';
import {
  useLocation,
  useParams as useRouterParams,
  useRouter as useTanstackRouter,
} from '@tanstack/react-router';

// The same hooks the components used from next/navigation, on top of
// TanStack Router. Full urls work like they did with the Next.js router.

// Every search param stays the exact string from the url (like Next.js).
// TanStack Router's default parser turns "00123" into 123 and "true" into
// true, which breaks OAuth codes and states, and quotes them on navigation.
export const parseSearch = (searchStr: string) =>
  Object.fromEntries(new URLSearchParams(searchStr));

export const stringifySearch = (search: Record<string, unknown>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  }
  const searchStr = params.toString();
  return searchStr ? `?${searchStr}` : '';
};

// Returns the path to navigate to inside the app, or null when the url points
// to another site and needs a full page load
export const toAppHref = (url: string, origin: string) => {
  const parsed = new URL(url, origin);
  if (parsed.origin !== origin) {
    return null;
  }
  return parsed.pathname + parsed.search + parsed.hash;
};

export const useRouter = () => {
  const router = useTanstackRouter();

  const go = useCallback(
    (url: string, replace: boolean) => {
      const href = toAppHref(url, window.location.origin);
      if (href === null) {
        if (replace) {
          window.location.replace(url);
        } else {
          window.location.assign(url);
        }
        return;
      }
      router.navigate({ href, replace });
    },
    [router]
  );

  return useMemo(
    () => ({
      push: (url: string) => go(url, false),
      replace: (url: string) => go(url, true),
      refresh: () => {
        router.invalidate();
      },
      back: () => router.history.back(),
    }),
    [go, router]
  );
};

export const useSearchParams = () => {
  const searchStr = useLocation({ select: (location) => location.searchStr });
  return useMemo(() => new URLSearchParams(searchStr), [searchStr]);
};

export const usePathname = () => {
  return useLocation({ select: (location) => location.pathname });
};

export const useParams = <
  T extends Record<string, string> = Record<string, string>
>() => {
  // the params of every matched route, like Next.js gave them
  return useRouterParams({ strict: false } as any) as T;
};
