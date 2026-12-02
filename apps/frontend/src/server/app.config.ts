import { createServerFn } from '@tanstack/react-start';
import { getCookie } from '@tanstack/react-start/server';
import { internalFetch } from '@gitroom/helpers/utils/internal.fetch';
import { getBrand } from '@gitroom/helpers/configuration/brand';
import { sanitizePostContent } from '@gitroom/helpers/utils/sanitize.post.content';
import {
  cookieName,
  fallbackLng,
} from '@gitroom/react/translation/i18n.config';

// The environment is read on every request (not at build time) so a docker
// image keeps working with the variables given when the container starts.
// Only what the browser already received in the Next.js layouts is returned.
// The server functions of this app only read, src/start.ts has no CSRF
// middleware: add createCsrfMiddleware there before adding one that writes.
export const getAppConfig = createServerFn({ method: 'GET' }).handler(
  async () => {
    const brand = getBrand();
    return {
      language: getCookie(cookieName) || fallbackLng,
      storageProvider: process.env.STORAGE_PROVIDER! as 'local' | 'cloudflare',
      environment: process.env.NODE_ENV!,
      backendUrl: process.env.NEXT_PUBLIC_BACKEND_URL!,
      plontoKey: process.env.NEXT_PUBLIC_POLOTNO!,
      stripeClient: process.env.STRIPE_PUBLISHABLE_KEY!,
      isChatBase: !!process.env.CHATBASE_TOKEN,
      billingEnabled: !!process.env.STRIPE_PUBLISHABLE_KEY,
      discordUrl: process.env.NEXT_PUBLIC_DISCORD_SUPPORT!,
      frontEndUrl: process.env.FRONTEND_URL!,
      isGeneral: !!process.env.IS_GENERAL,
      genericOauth: !!process.env.POSTIZ_GENERIC_OAUTH,
      oauthLogoUrl: process.env.NEXT_PUBLIC_POSTIZ_OAUTH_LOGO_URL!,
      oauthDisplayName: process.env.NEXT_PUBLIC_POSTIZ_OAUTH_DISPLAY_NAME!,
      uploadDirectory: process.env.NEXT_PUBLIC_UPLOAD_STATIC_DIRECTORY!,
      cloudflareUrl: process.env.CLOUDFLARE_BUCKET_URL || '',
      mainUrl: process.env.MAIN_URL || '',
      mcpUrl: process.env.MCP_URL,
      dub: !!process.env.STRIPE_PUBLISHABLE_KEY,
      facebookPixel: process.env.NEXT_PUBLIC_FACEBOOK_PIXEL!,
      telegramBotName: process.env.TELEGRAM_BOT_NAME!,
      neynarClientId: process.env.NEYNAR_CLIENT_ID!,
      appleClientId: process.env.APPLE_CLIENT_ID!,
      isSecured: !process.env.NOT_SECURED,
      disableImageCompression: !!process.env.DISABLE_IMAGE_COMPRESSION,
      disableXAnalytics: !!process.env.DISABLE_X_ANALYTICS,
      sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN!,
      extensionId: process.env.EXTENSION_ID || '',
      googleAdsId: process.env.NEXT_PUBLIC_GTM_ID,
      googleAdsTrialTracking: process.env.NEXT_PUBLIC_TRACKING_TRIAL,
      recaptchaSiteKey: process.env.RECAPTCHA_SITE_KEY || '',
      mediaProcessing:
        process.env.STORAGE_PROVIDER === 'cloudflare' &&
        !!process.env.RUNPOD_API_KEY &&
        !!process.env.RUNPOD_ENDPOINT_ID,
      datafastWebsiteId: process.env.DATAFAST_WEBSITE_ID || '',
      plausibleDomain: process.env.PLAUSIBLE_DOMAIN || '',
      dubReferDomain: process.env.DUB_REFER_DOMAIN || '',
      mcpClaudeDirectoryUrl: process.env.MCP_CLAUDE_DIRECTORY_URL || '',
      mcpChatgptDirectoryUrl: process.env.MCP_CHATGPT_DIRECTORY_URL || '',
      mcpCursorDirectoryUrl: process.env.MCP_CURSOR_DIRECTORY_URL || '',
      mcpGrokDirectoryUrl: process.env.MCP_GROK_DIRECTORY_URL || '',
      brandName: brand.name,
      brandShortName: brand.shortName,
      brandDescription: brand.description,
      brandLogoUrl: brand.logoUrl,
      brandLogoTextUrl: brand.logoTextUrl,
      brandFaviconUrl: brand.faviconUrl,
      brandOgImageUrl: brand.ogImageUrl,
      supportEmail: brand.supportEmail,
      docsUrl: brand.docsUrl,
      termsUrl: brand.termsUrl,
      privacyUrl: brand.privacyUrl,
      sourceCodeUrl: brand.sourceCodeUrl,
    };
  }
);

export type AppConfig = Awaited<ReturnType<typeof getAppConfig>>;

export const getAuthCookiePresent = createServerFn({ method: 'GET' }).handler(
  async () => {
    return getCookie('auth') !== undefined;
  }
);

export const getPublicPost = createServerFn({ method: 'GET' })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    try {
      const posts = await (await internalFetch(`/public/posts/${id}`)).json();
      if (!Array.isArray(posts)) {
        return [];
      }
      // sanitized on the server, the page renders the same html in the browser
      return posts.map((p) => ({
        ...p,
        content: sanitizePostContent(p.content),
      }));
    } catch {
      return [];
    }
  });

// true when the register form has to be replaced by "registration is disabled"
export const getRegisterDisabled = createServerFn({ method: 'GET' })
  .validator((provider: string) => provider)
  .handler(async ({ data: provider }) => {
    if (process.env.DISABLE_REGISTRATION !== 'true') {
      return false;
    }
    const canRegister = (
      await (await internalFetch('/auth/can-register')).json()
    ).register;
    return !canRegister && !provider;
  });
