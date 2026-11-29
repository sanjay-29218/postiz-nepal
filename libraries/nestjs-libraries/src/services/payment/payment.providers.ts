export const STRIPE_PROVIDER = 'stripe';
export const REVENUECAT_PROVIDER = 'revenuecat';
export const ESEWA_PROVIDER = 'esewa';
export const KHALTI_PROVIDER = 'khalti';

// Prepaid (eSewa / Khalti) credentials set: tier limits are enforced the same
// way they are when Stripe is configured. Each billing gate keeps its own
// Stripe key check and adds this one, so with no prepaid provider configured
// every gate behaves exactly as before.
export const isPrepaidBillingConfigured = () =>
  !!(
    (process.env.ESEWA_PRODUCT_CODE && process.env.ESEWA_SECRET_KEY) ||
    process.env.KHALTI_SECRET_KEY
  );
