// The product brand comes from the environment (read on every call, not at
// build time), so a deployment renames the product without a rebuild.
// Empty urls mean "not configured": the links that use them are hidden.
export const getBrand = () => {
  const name = process.env.BRAND_NAME?.trim() || 'Your Brand';
  return {
    name,
    shortName: process.env.BRAND_SHORT_NAME?.trim() || name,
    description:
      process.env.BRAND_DESCRIPTION?.trim() ||
      'Schedule and publish your social media posts',
    logoUrl: process.env.BRAND_LOGO_URL?.trim() || '',
    logoTextUrl: process.env.BRAND_LOGO_TEXT_URL?.trim() || '',
    faviconUrl: process.env.BRAND_FAVICON_URL?.trim() || '/favicon.ico',
    ogImageUrl: process.env.BRAND_OG_IMAGE_URL?.trim() || '',
    supportEmail: process.env.SUPPORT_EMAIL?.trim() || '',
    docsUrl: (process.env.DOCS_URL?.trim() || '').replace(/\/+$/, ''),
    termsUrl: process.env.TERMS_URL?.trim() || '',
    privacyUrl: process.env.PRIVACY_URL?.trim() || '',
    sourceCodeUrl: process.env.SOURCE_CODE_URL?.trim() || '',
  };
};
