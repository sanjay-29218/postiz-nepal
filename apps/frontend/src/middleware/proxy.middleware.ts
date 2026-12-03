import { createMiddleware } from '@tanstack/react-start';
import { getCookie } from '@tanstack/react-start/server';
import { getCookieUrlFromDomain } from '@gitroom/helpers/subdomain/subdomain.management';
import { internalFetch } from '@gitroom/helpers/utils/internal.fetch';
import acceptLanguage from 'accept-language';
import {
  cookieName,
  languages,
} from '@gitroom/react/translation/i18n.config';
acceptLanguage.languages(languages);

// What the Next.js matcher excluded (/api/, /_next/, /_static/, /_vercel and
// files at the root like /favicon.ico), plus the server functions and dev
// server files of TanStack Start, and the images of public/ sub folders
// (only image extensions, /auth/activate/<jwt> and /auth/forgot/<jwt> have dots)
const skipPaths = [
  /^\/(api\/|_next\/|_static\/|_vercel|[\w-]+\.\w+)/,
  /^\/(_serverFn|@vite|@fs|@id|@react-refresh|node_modules|src|assets)\//,
  /^\/(auth|icons|form)\/.+\.(png|jpe?g|svg|webp|gif|ico)$/,
];

type CookieOptions = {
  path?: string;
  expires?: Date;
  maxAge?: number;
  domain?: string;
  secure?: boolean;
  httpOnly?: boolean;
};

// Same format as the cookies Next.js wrote
const serializeCookie = (
  name: string,
  value: string,
  options: CookieOptions
) => {
  return [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${options.path || '/'}`,
    options.expires && `Expires=${options.expires.toUTCString()}`,
    typeof options.maxAge === 'number' && `Max-Age=${options.maxAge}`,
    options.domain && `Domain=${options.domain}`,
    options.secure && 'Secure',
    options.httpOnly && 'HttpOnly',
  ]
    .filter(Boolean)
    .join('; ');
};

const cookieDomain = () => {
  if (!process.env.FRONTEND_URL) {
    return undefined;
  }
  return getCookieUrlFromDomain(process.env.FRONTEND_URL);
};

// a cookie only the server can read, unless the instance runs without https
const securedCookie = (): CookieOptions =>
  !process.env.NOT_SECURED
    ? {
        path: '/',
        secure: true,
        httpOnly: true,
        domain: cookieDomain(),
      }
    : {};

// Relative locations, so the browser stays on the public address when the
// app is behind a reverse proxy
const redirect = (location: string, cookies: string[] = []) => {
  const headers = new Headers({ Location: location });
  for (const cookie of cookies) {
    headers.append('Set-Cookie', cookie);
  }
  return new Response(null, { status: 307, headers });
};

export const proxyMiddleware = createMiddleware({ type: 'request' }).server(
  async ({ request, pathname, next, handlerType }) => {
    if (
      handlerType === 'serverFn' ||
      skipPaths.some((path) => path.test(pathname))
    ) {
      return next();
    }

    const url = new URL(request.url);
    const authCookie =
      getCookie('auth') ||
      request.headers.get('auth') ||
      url.searchParams.get('loggedAuth');
    const languageCookie = getCookie(cookieName);
    const lng =
      languageCookie !== undefined
        ? acceptLanguage.get(languageCookie)
        : acceptLanguage.get(request.headers.get('accept-language'));

    const pass = async () => {
      const result = await next();
      result.response.headers.set('Document-Policy', 'js-profiling');
      if (lng) {
        result.response.headers.set(cookieName, lng);
      }
      return result;
    };

    if (pathname.startsWith('/modal/') && !authCookie) {
      return redirect('/auth/login-required');
    }

    if (
      pathname.startsWith('/uploads/') ||
      pathname.startsWith('/p/') ||
      pathname.startsWith('/provider/') ||
      pathname.startsWith('/icons/') ||
      // the consent screen of MCP / OAuth clients handles signed-out visitors
      // itself (sign in and come back, or connect a self-hosted instance)
      pathname.startsWith('/oauth/authorize')
    ) {
      return pass();
    }

    if (
      pathname.startsWith('/integrations/social/') &&
      url.href.indexOf('state=login') === -1
    ) {
      return pass();
    }

    // the page of a connect link (public API), opened by people with no account
    if (pathname.startsWith('/integrations/connect/')) {
      return pass();
    }

    // If the URL is logout, delete the cookie and redirect to login
    if (url.href.indexOf('/auth/logout') > -1) {
      const deleteCookie = {
        ...(!process.env.NOT_SECURED ? { secure: true, httpOnly: true } : {}),
        path: '/',
        expires: new Date(0),
        maxAge: 0,
      };
      return redirect('/auth/login', [
        serializeCookie('auth', '', { ...deleteCookie, domain: cookieDomain() }),
        // without https the cookie is written by the browser for the host only
        ...(process.env.NOT_SECURED
          ? [serializeCookie('auth', '', deleteCookie)]
          : []),
      ]);
    }

    if (
      pathname.startsWith('/auth/register') &&
      process.env.DISABLE_REGISTRATION === 'true'
    ) {
      return redirect('/auth/login');
    }

    const org = url.searchParams.get('org');
    const search = url.search;
    if (!pathname.startsWith('/auth') && !authCookie) {
      const providers = ['google', 'settings'];
      const findIndex = providers.find((p) => url.href.indexOf(p) > -1);
      const additional = !findIndex
        ? ''
        : (search.indexOf('?') > -1 ? '&' : '?') +
          `provider=${(findIndex === 'settings'
            ? process.env.POSTIZ_GENERIC_OAUTH
              ? 'generic'
              : 'github'
            : findIndex
          ).toUpperCase()}`;
      return redirect(`/auth${search}${additional}`);
    }

    // If the url is /auth and the cookie exists, redirect to /
    if (pathname.startsWith('/auth') && authCookie) {
      return redirect(`/${search}`);
    }

    if (pathname.startsWith('/auth') && !authCookie) {
      if (org) {
        return redirect('/', [
          serializeCookie('org', org, {
            ...securedCookie(),
            expires: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
          }),
        ]);
      }
      return pass();
    }

    try {
      if (org) {
        const { id } = await (
          await internalFetch('/user/join-org', {
            body: JSON.stringify({
              org,
            }),
            method: 'POST',
            // joining doesn't depend on the selected org, and a stale one
            // would be refused
            headers: { showorg: '' },
          })
        ).json();
        return redirect(
          '/?added=true',
          id
            ? [
                serializeCookie('showorg', id, {
                  ...securedCookie(),
                  expires: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365),
                }),
              ]
            : []
        );
      }

      if (pathname === '/') {
        return redirect(!!process.env.IS_GENERAL ? '/launches' : '/analytics');
      }
    } catch (err) {
      console.log('err', err);
      return redirect('/auth/logout');
    }

    return pass();
  }
);
