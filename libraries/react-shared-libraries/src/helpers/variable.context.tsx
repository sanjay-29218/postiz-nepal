'use client';

import { createContext, FC, ReactNode, useContext, useEffect } from 'react';
interface VariableContextInterface {
  stripeClient: string;
  billingEnabled: boolean;
  isChatBase: boolean;
  isGeneral: boolean;
  genericOauth: boolean;
  oauthLogoUrl: string;
  oauthDisplayName: string;
  mcpUrl?: string;
  cloudflareUrl: string;
  mainUrl: string;
  frontEndUrl: string;
  plontoKey: string;
  storageProvider: 'local' | 'cloudflare';
  backendUrl: string;
  environment: string;
  discordUrl: string;
  uploadDirectory: string;
  facebookPixel: string;
  telegramBotName: string;
  neynarClientId: string;
  appleClientId: string;
  isSecured: boolean;
  disableImageCompression: boolean;
  disableXAnalytics: boolean;
  language: string;
  dub: boolean;
  dubReferDomain: string;
  mcpClaudeDirectoryUrl: string;
  mcpChatgptDirectoryUrl: string;
  mcpCursorDirectoryUrl: string;
  mcpGrokDirectoryUrl: string;
  mediaProcessing: boolean;
  sentryDsn: string;
  extensionId: string;
  googleAdsId?: string;
  googleAdsTrialTracking?: string;
  recaptchaSiteKey?: string;
  brandName: string;
  brandShortName: string;
  brandDescription: string;
  brandLogoUrl: string;
  brandLogoTextUrl: string;
  brandFaviconUrl: string;
  brandOgImageUrl: string;
  supportEmail: string;
  docsUrl: string;
  termsUrl: string;
  privacyUrl: string;
  sourceCodeUrl: string;
}
const VariableContext = createContext({
  stripeClient: '',
  billingEnabled: false,
  isGeneral: true,
  genericOauth: false,
  isChatBase: false,
  oauthLogoUrl: '',
  googleAdsId: '',
  googleAdsTrialTracking: '',
  oauthDisplayName: '',
  mcpUrl: '',
  cloudflareUrl: '',
  mainUrl: '',
  frontEndUrl: '',
  storageProvider: 'local',
  plontoKey: '',
  backendUrl: '',
  discordUrl: '',
  uploadDirectory: '',
  isSecured: false,
  telegramBotName: '',
  facebookPixel: '',
  neynarClientId: '',
  appleClientId: '',
  disableImageCompression: false,
  disableXAnalytics: false,
  language: '',
  dub: false,
  dubReferDomain: '',
  mcpClaudeDirectoryUrl: '',
  mcpChatgptDirectoryUrl: '',
  mcpCursorDirectoryUrl: '',
  mcpGrokDirectoryUrl: '',
  mediaProcessing: false,
  sentryDsn: '',
  extensionId: '',
  recaptchaSiteKey: '',
  brandName: 'Your Brand',
  brandShortName: 'Your Brand',
  brandDescription: 'Schedule and publish your social media posts',
  brandLogoUrl: '',
  brandLogoTextUrl: '',
  brandFaviconUrl: '/favicon.ico',
  brandOgImageUrl: '',
  supportEmail: '',
  docsUrl: '',
  termsUrl: '',
  privacyUrl: '',
  sourceCodeUrl: '',
} as VariableContextInterface);
export const VariableContextComponent: FC<
  VariableContextInterface & {
    children: ReactNode;
  }
> = (props) => {
  const { children, ...otherProps } = props;
  useEffect(() => {
    if (typeof window !== 'undefined') {
      // @ts-ignore
      window.vars = otherProps;
    }
  }, []);
  return (
    <VariableContext.Provider value={otherProps}>
      {children}
    </VariableContext.Provider>
  );
};
export const useVariables = () => {
  return useContext(VariableContext);
};
export const loadVars = () => {
  // @ts-ignore
  return window.vars as VariableContextInterface;
};
