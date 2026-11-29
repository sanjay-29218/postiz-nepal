import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';

dayjs.extend(utc);

export interface PricingInnerInterface {
  current: string;
  month_price: number;
  year_price: number;
  channel?: number;
  posts_per_month: number;
  team_members: boolean;
  community_features: boolean;
  featured_by_gitroom: boolean;
  ai: boolean;
  import_from_channels: boolean;
  image_generator?: boolean;
  image_generation_count: number;
  generate_videos: number;
  clipping_minutes: number;
  public_api: boolean;
  webhooks: number;
  autoPost: boolean;
}
export interface PricingInterface {
  [key: string]: PricingInnerInterface;
}
export const pricing: PricingInterface = {
  FREE: {
    current: 'FREE',
    month_price: 0,
    year_price: 0,
    channel: 0,
    image_generation_count: 0,
    posts_per_month: 0,
    team_members: false,
    community_features: false,
    featured_by_gitroom: false,
    ai: false,
    import_from_channels: false,
    image_generator: false,
    public_api: false,
    webhooks: 0,
    autoPost: false,
    generate_videos: 0,
    clipping_minutes: 0,
  },
  STANDARD: {
    current: 'STANDARD',
    month_price: 29,
    year_price: 278,
    channel: 5,
    posts_per_month: 1000000,
    image_generation_count: 20,
    team_members: false,
    ai: true,
    community_features: false,
    featured_by_gitroom: false,
    import_from_channels: true,
    image_generator: false,
    public_api: true,
    webhooks: 2,
    autoPost: false,
    generate_videos: 3,
    clipping_minutes: 60,
  },
  TEAM: {
    current: 'TEAM',
    month_price: 39,
    year_price: 374,
    channel: 10,
    posts_per_month: 1000000,
    image_generation_count: 100,
    community_features: true,
    team_members: true,
    featured_by_gitroom: true,
    ai: true,
    import_from_channels: true,
    image_generator: true,
    public_api: true,
    webhooks: 10,
    autoPost: true,
    generate_videos: 10,
    clipping_minutes: 120,
  },
  PRO: {
    current: 'PRO',
    month_price: 49,
    year_price: 470,
    channel: 30,
    posts_per_month: 1000000,
    image_generation_count: 300,
    community_features: true,
    team_members: true,
    featured_by_gitroom: true,
    ai: true,
    import_from_channels: true,
    image_generator: true,
    public_api: true,
    webhooks: 30,
    autoPost: true,
    generate_videos: 30,
    clipping_minutes: 300,
  },
  ULTIMATE: {
    current: 'ULTIMATE',
    month_price: 99,
    year_price: 950,
    channel: 100,
    posts_per_month: 1000000,
    image_generation_count: 500,
    community_features: true,
    team_members: true,
    featured_by_gitroom: true,
    ai: true,
    import_from_channels: true,
    image_generator: true,
    public_api: true,
    webhooks: 10000,
    autoPost: true,
    generate_videos: 60,
    clipping_minutes: 600,
  },
};

// Prepaid (eSewa / Khalti) periods are sold in NPR for a fixed number of months
export type PaidSubscriptionTier = 'STANDARD' | 'TEAM' | 'PRO' | 'ULTIMATE';
export type PrepaidPeriodMonths = 1 | 3 | 12;

export const PREPAID_PERIOD_MONTHS: readonly PrepaidPeriodMonths[] = [1, 3, 12];
// Ordered from the lowest to the highest tier
export const PAID_SUBSCRIPTION_TIERS: readonly PaidSubscriptionTier[] = [
  'STANDARD',
  'TEAM',
  'PRO',
  'ULTIMATE',
];

// Placeholder NPR prices, every value can be overridden with
// PREPAID_PRICE_NPR_<TIER>_<MONTHS>M
const prepaidPricingNpr: Record<
  PaidSubscriptionTier,
  Record<PrepaidPeriodMonths, number>
> = {
  STANDARD: { 1: 3500, 3: 9500, 12: 35000 },
  TEAM: { 1: 4800, 3: 13000, 12: 48000 },
  PRO: { 1: 6000, 3: 16500, 12: 60000 },
  ULTIMATE: { 1: 12000, 3: 33000, 12: 120000 },
};

// Integer rupees only, an invalid override falls back to the default so we
// never start a 0 NPR or fractional paisa payment
export const getPrepaidPriceNpr = (
  tier: PaidSubscriptionTier,
  periodMonths: PrepaidPeriodMonths
) => {
  const key = `PREPAID_PRICE_NPR_${tier}_${periodMonths}M`;
  const value = process.env[key];
  if (value === undefined || value === '') {
    return prepaidPricingNpr[tier][periodMonths];
  }

  if (!/^\d+$/.test(value.trim()) || +value <= 0) {
    console.warn(`Invalid ${key}="${value}", using the default price`);
    return prepaidPricingNpr[tier][periodMonths];
  }

  return +value;
};

export const isLowerPrepaidTier = (
  tier: PaidSubscriptionTier,
  than: PaidSubscriptionTier
) =>
  PAID_SUBSCRIPTION_TIERS.indexOf(tier) < PAID_SUBSCRIPTION_TIERS.indexOf(than);

// A payment for a lower tier that lands while a higher tier is running (it
// was started before the upgrade) never downgrades: the purchased days, counted
// from the current end date, convert into days of the current tier by the
// 1 month price of both tiers
export const getPrepaidLowerTierDays = (
  current: {
    subscriptionTier: PaidSubscriptionTier;
    expiresAt: Date;
  },
  tier: PaidSubscriptionTier,
  periodMonths: number
) => {
  const from = dayjs.utc(current.expiresAt);
  const purchasedDays = from.add(periodMonths, 'month').diff(from, 'day');

  return Math.floor(
    (purchasedDays * getPrepaidPriceNpr(tier, 1)) /
      getPrepaidPriceNpr(current.subscriptionTier, 1)
  );
};

// End of the prepaid period a verified payment grants, from the organization
// subscription as it is at grant time. Calendar months are added in UTC, a
// day that doesn't exist clamps to the end of the month (Jan 31 -> Feb 28).
// - nothing running (or lapsed): now + purchased months
// - same tier running: extend from the current end date
// - lower tier running: switch now, the unused whole days convert pro rata
//   by the 1 month price of both tiers, then the purchased months are added
// - higher tier running: keep it, see getPrepaidLowerTierDays
export const getPrepaidPeriodEnd = (
  now: Date,
  current: {
    subscriptionTier: PaidSubscriptionTier;
    expiresAt: Date;
  } | null,
  tier: PaidSubscriptionTier,
  periodMonths: number
) => {
  if (!current || current.expiresAt <= now) {
    return dayjs.utc(now).add(periodMonths, 'month').toDate();
  }

  if (current.subscriptionTier === tier) {
    return dayjs.utc(current.expiresAt).add(periodMonths, 'month').toDate();
  }

  if (isLowerPrepaidTier(tier, current.subscriptionTier)) {
    return dayjs
      .utc(current.expiresAt)
      .add(getPrepaidLowerTierDays(current, tier, periodMonths), 'day')
      .toDate();
  }

  const remainingDays = Math.max(
    0,
    Math.floor(
      (current.expiresAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)
    )
  );
  const convertedDays = Math.floor(
    (remainingDays * getPrepaidPriceNpr(current.subscriptionTier, 1)) /
      getPrepaidPriceNpr(tier, 1)
  );

  return dayjs
    .utc(now)
    .add(convertedDays, 'day')
    .add(periodMonths, 'month')
    .toDate();
};

export const getAllPrepaidPricesNpr = () =>
  PAID_SUBSCRIPTION_TIERS.map((tier) => ({
    tier,
    channels: pricing[tier].channel!,
    periods: PREPAID_PERIOD_MONTHS.map((periodMonths) => ({
      periodMonths,
      amountNpr: getPrepaidPriceNpr(tier, periodMonths),
    })),
  }));
