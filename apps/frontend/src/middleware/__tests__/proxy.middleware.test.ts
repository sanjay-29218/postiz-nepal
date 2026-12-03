import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const cookies = vi.hoisted(() => ({ value: {} as Record<string, string> }));
const internalFetch = vi.hoisted(() => vi.fn());

vi.mock('@tanstack/react-start/server', () => ({
  getCookie: (name: string) => cookies.value[name],
}));
vi.mock('@gitroom/helpers/utils/internal.fetch', () => ({ internalFetch }));

import { proxyMiddleware } from '@gitroom/frontend/middleware/proxy.middleware';

const run = async (
  path: string,
  {
    cookie = {},
    headers = {},
    handlerType = 'router',
  }: {
    cookie?: Record<string, string>;
    headers?: Record<string, string>;
    handlerType?: 'router' | 'serverFn';
  } = {}
) => {
  cookies.value = cookie;
  const request = new Request(`http://localhost:4200${path}`, { headers });
  const next = vi.fn(async () => ({
    response: new Response('page', { status: 200 }),
  }));
  const result: any = await (proxyMiddleware as any).options.server({
    request,
    pathname: new URL(request.url).pathname,
    context: {},
    handlerType,
    next,
  });
  const response: Response = result instanceof Response ? result : result.response;
  return { response, next };
};

const signedIn = { auth: 'jwt' };

describe('proxy middleware', () => {
  const env = { ...process.env };
  beforeEach(() => {
    delete process.env.NOT_SECURED;
    delete process.env.IS_GENERAL;
    delete process.env.DISABLE_REGISTRATION;
    delete process.env.POSTIZ_GENERIC_OAUTH;
    process.env.FRONTEND_URL = 'https://app.postiz.com';
    internalFetch.mockReset();
  });
  afterEach(() => {
    process.env = { ...env };
  });

  describe('skipped requests', () => {
    it.each([
      '/_serverFn/abc',
      '/api/uploads/a.png',
      '/favicon.ico',
      '/postiz.svg',
      '/favicon.svg',
      '/apple-touch-icon.png',
      '/g.js',
      '/assets/main-123.js',
      '/auth/bg-login.png',
      '/auth/avatars/ali.jpg',
      '/icons/platforms/x.png',
    ])('passes %s through without any redirect', async (path) => {
      const { response, next } = await run(path, { cookie: signedIn });
      expect(next).toHaveBeenCalled();
      expect(response.status).toBe(200);
      const signedOut = await run(path);
      expect(signedOut.next).toHaveBeenCalled();
    });

    it('never redirects a server function call', async () => {
      const { next } = await run('/p/123', { handlerType: 'serverFn' });
      expect(next).toHaveBeenCalled();
    });
  });

  describe('signed out', () => {
    it.each([
      '/p/123',
      '/p/123?share=true',
      '/provider/x',
      '/provider/add',
      '/uploads/a/b.png',
      '/icons/platforms',
      '/oauth/authorize?client_id=1',
      '/oauth/authorize',
      '/integrations/social/x?oauth_token=00123&oauth_verifier=abc',
      '/integrations/connect/test-token',
      '/auth',
      '/auth/login',
      '/auth/login-required',
      '/auth/activate',
      '/auth/activate/test',
      '/auth/forgot',
      '/auth/forgot/test',
    ])('opens the public page %s', async (path) => {
      const { response, next } = await run(path);
      expect(next).toHaveBeenCalled();
      expect(response.status).toBe(200);
      expect(response.headers.get('Document-Policy')).toBe('js-profiling');
    });

    it.each([
      '/',
      '/launches',
      '/analytics',
      '/media',
      '/billing',
      '/agents/new',
    ])('sends %s to /auth', async (path) => {
      const { response, next } = await run(path);
      expect(next).not.toHaveBeenCalled();
      expect(response.status).toBe(307);
      expect(response.headers.get('Location')).toBe('/auth');
    });

    it('keeps the query string', async () => {
      const { response } = await run('/launches?utm_source=x');
      expect(response.headers.get('Location')).toBe('/auth?utm_source=x');
    });

    it('asks for the google provider on a google login callback', async () => {
      const { response } = await run('/integrations/social/google?state=login');
      expect(response.status).toBe(307);
      expect(response.headers.get('Location')).toBe(
        '/auth?state=login&provider=GOOGLE'
      );
    });

    it('asks for github, or the generic oauth, on settings urls', async () => {
      expect(
        (await run('/settings')).response.headers.get('Location')
      ).toBe('/auth?provider=GITHUB');
      process.env.POSTIZ_GENERIC_OAUTH = 'true';
      expect(
        (await run('/settings?tab=x')).response.headers.get('Location')
      ).toBe('/auth?tab=x&provider=GENERIC');
    });

    it('requires a login for the extension modal', async () => {
      const { response } = await run('/modal/dark/all');
      expect(response.status).toBe(307);
      expect(response.headers.get('Location')).toBe('/auth/login-required');
    });

    it('opens the extension modal with an auth header or loggedAuth', async () => {
      expect(
        (await run('/modal/dark/all', { headers: { auth: 'jwt' } })).next
      ).toHaveBeenCalled();
      expect(
        (await run('/modal/dark/all?loggedAuth=jwt')).next
      ).toHaveBeenCalled();
    });

    it('treats an empty auth cookie as signed out', async () => {
      const { response } = await run('/launches', { cookie: { auth: '' } });
      expect(response.headers.get('Location')).toBe('/auth');
    });

    it('saves the invite in an org cookie', async () => {
      const { response } = await run('/auth?org=abc');
      expect(response.status).toBe(307);
      expect(response.headers.get('Location')).toBe('/');
      const cookie = response.headers.get('Set-Cookie')!;
      expect(cookie).toMatch(
        /^org=abc; Path=\/; Expires=.+; Domain=\.postiz\.com; Secure; HttpOnly$/
      );
    });

    it('saves a plain org cookie without https', async () => {
      process.env.NOT_SECURED = 'true';
      const { response } = await run('/auth?org=abc');
      expect(response.headers.get('Set-Cookie')).toMatch(
        /^org=abc; Path=\/; Expires=[^;]+$/
      );
    });
  });

  describe('signed in', () => {
    it('sends / to the analytics, or the calendar for postiz', async () => {
      const { response } = await run('/', { cookie: signedIn });
      expect(response.status).toBe(307);
      expect(response.headers.get('Location')).toBe('/analytics');
      process.env.IS_GENERAL = 'true';
      expect(
        (await run('/', { cookie: signedIn })).response.headers.get('Location')
      ).toBe('/launches');
    });

    it('sends the auth pages back to the app', async () => {
      const { response } = await run('/auth/login?x=1', { cookie: signedIn });
      expect(response.status).toBe(307);
      expect(response.headers.get('Location')).toBe('/?x=1');
    });

    it.each([
      '/auth/activate/eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.abcDEF_123',
      '/auth/forgot/eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.abc-DEF123',
    ])('sends the token link %s back to the app', async (path) => {
      const { response, next } = await run(path, { cookie: signedIn });
      expect(next).not.toHaveBeenCalled();
      expect(response.status).toBe(307);
      expect(response.headers.get('Location')).toBe('/');
    });

    it('opens the app pages', async () => {
      const { response, next } = await run('/launches', { cookie: signedIn });
      expect(next).toHaveBeenCalled();
      expect(response.status).toBe(200);
    });

    it('joins an organization from an invite', async () => {
      internalFetch.mockResolvedValue(
        new Response(JSON.stringify({ id: 'org-1' }))
      );
      const { response } = await run('/launches?org=abc', { cookie: signedIn });
      expect(internalFetch).toHaveBeenCalledWith('/user/join-org', {
        body: JSON.stringify({ org: 'abc' }),
        method: 'POST',
        headers: { showorg: '' },
      });
      expect(response.status).toBe(307);
      expect(response.headers.get('Location')).toBe('/?added=true');
      expect(response.headers.get('Set-Cookie')).toMatch(
        /^showorg=org-1; Path=\/; Expires=.+; Domain=\.postiz\.com; Secure; HttpOnly$/
      );
    });

    it('logs out when joining fails', async () => {
      internalFetch.mockRejectedValue(new Error('down'));
      const { response } = await run('/launches?org=abc', { cookie: signedIn });
      expect(response.status).toBe(307);
      expect(response.headers.get('Location')).toBe('/auth/logout');
    });
  });

  describe('logout', () => {
    it('clears a secured auth cookie', async () => {
      const { response } = await run('/auth/logout', { cookie: signedIn });
      expect(response.status).toBe(307);
      expect(response.headers.get('Location')).toBe('/auth/login');
      expect(response.headers.getSetCookie()).toEqual([
        'auth=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; Domain=.postiz.com; Secure; HttpOnly',
      ]);
    });

    it('clears the domain and the host cookie without https', async () => {
      process.env.NOT_SECURED = 'true';
      process.env.FRONTEND_URL = 'http://localhost:4200';
      const { response } = await run('/auth/logout');
      expect(response.headers.getSetCookie()).toEqual([
        'auth=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; Domain=localhost',
        'auth=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0',
      ]);
    });
  });

  it('redirects registration to login when it is disabled', async () => {
    process.env.DISABLE_REGISTRATION = 'true';
    const { response } = await run('/auth/register');
    expect(response.status).toBe(307);
    expect(response.headers.get('Location')).toBe('/auth/login');
  });

  describe('language', () => {
    it('answers with the language of the cookie', async () => {
      const { response } = await run('/auth', {
        cookie: { i18next: 'ar' },
        headers: { 'accept-language': 'fr' },
      });
      expect(response.headers.get('i18next')).toBe('ar');
    });

    it('falls back to the browser language', async () => {
      const { response } = await run('/auth', {
        headers: { 'accept-language': 'fr-FR,fr;q=0.9' },
      });
      expect(response.headers.get('i18next')).toBe('fr');
    });
  });

  it('only redirects to relative urls', async () => {
    for (const path of ['/', '/launches', '/modal/a/b', '/auth/logout']) {
      const location = (await run(path)).response.headers.get('Location');
      expect(location?.startsWith('/')).toBe(true);
    }
  });
});
