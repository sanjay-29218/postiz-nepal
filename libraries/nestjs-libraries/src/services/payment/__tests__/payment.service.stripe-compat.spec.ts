// Prepaid providers are imported (and so registered) before Stripe on purpose:
// the default web provider must not depend on import order.
import { EsewaProvider } from '@gitroom/nestjs-libraries/services/payment/providers/esewa.provider';
import { KhaltiProvider } from '@gitroom/nestjs-libraries/services/payment/providers/khalti.provider';
import { StripeService } from '@gitroom/nestjs-libraries/services/stripe.service';
import { RevenueCatProvider } from '@gitroom/nestjs-libraries/services/payment/providers/revenuecat.provider';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentProviderManager } from '@gitroom/nestjs-libraries/services/payment/payment.provider.manager';
import { PaymentService } from '@gitroom/nestjs-libraries/services/payment/payment.service';
import { isPrepaidBillingConfigured } from '@gitroom/nestjs-libraries/services/payment/payment.providers';
import { PermissionsService } from '@gitroom/backend/services/auth/permissions/permissions.service';
import {
  AuthorizationActions,
  Sections,
} from '@gitroom/backend/services/auth/permissions/permission.exception.class';

const BILLING_ENV = [
  'STRIPE_PUBLISHABLE_KEY',
  'STRIPE_SECRET_KEY',
  'ESEWA_PRODUCT_CODE',
  'ESEWA_SECRET_KEY',
  'KHALTI_SECRET_KEY',
];

const createPaymentService = () => {
  const subscriptionService = {
    getSubscriptionByOrganizationId: vi.fn().mockResolvedValue(null),
    getSubscriptionByOrgId: vi.fn().mockResolvedValue(null),
    deleteSubscriptionByOrgId: vi.fn().mockResolvedValue(false),
    checkSubscription: vi.fn(),
  };
  const prepaidPaymentService = {
    initiatePayment: vi.fn().mockResolvedValue({ paymentId: 'p' }),
    handleCallback: vi.fn(),
    verifyAndGrant: vi.fn(),
    getOrganizationPayment: vi.fn(),
    listPayments: vi.fn(),
    expireSubscription: vi.fn().mockResolvedValue(true),
  };

  const instances = new Map<any, any>([
    [
      StripeService,
      new StripeService({} as any, {} as any, {} as any, {} as any, {} as any),
    ],
    [
      RevenueCatProvider,
      new RevenueCatProvider(subscriptionService as any, {} as any),
    ],
    [EsewaProvider, new EsewaProvider(subscriptionService as any, {} as any)],
    [KhaltiProvider, new KhaltiProvider(subscriptionService as any, {} as any)],
  ]);
  const manager = new PaymentProviderManager({
    get: (target: any) => instances.get(target),
  } as any);
  const service = new PaymentService(
    manager,
    subscriptionService as any,
    prepaidPaymentService as any
  );

  return {
    service,
    manager,
    subscriptionService,
    prepaidPaymentService,
    stripe: instances.get(StripeService) as StripeService,
    esewa: instances.get(EsewaProvider) as EsewaProvider,
  };
};

const clearBillingEnv = () => {
  for (const key of BILLING_ENV) {
    vi.stubEnv(key, '');
  }
};

describe('Stripe / RevenueCat compatibility', () => {
  let ctx: ReturnType<typeof createPaymentService>;

  beforeEach(() => {
    clearBillingEnv();
    ctx = createPaymentService();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('keeps Stripe as the default web provider and RevenueCat for mobile', () => {
    vi.stubEnv('ESEWA_PRODUCT_CODE', 'EPAYTEST');
    vi.stubEnv('ESEWA_SECRET_KEY', 'secret');
    vi.stubEnv('KHALTI_SECRET_KEY', 'secret');

    expect(ctx.manager.getProviders()[0].name).toBe('esewa');
    expect(ctx.service.getDefaultProviderName('web')).toBe('stripe');
    expect(ctx.service.getDefaultProvider('web')).toBe(ctx.stripe);
    expect(ctx.service.getDefaultProviderName('mobile')).toBe('revenuecat');
    expect(ctx.stripe.billingMode).toBe('recurring');
  });

  it('only offers prepaid providers whose credentials are set', () => {
    expect(ctx.service.getPrepaidPlans().providers).toEqual([]);
    vi.stubEnv('ESEWA_PRODUCT_CODE', 'EPAYTEST');
    vi.stubEnv('ESEWA_SECRET_KEY', 'secret');
    expect(ctx.service.getPrepaidPlans().providers).toEqual(['esewa']);
    vi.stubEnv('KHALTI_SECRET_KEY', 'secret');
    expect(ctx.service.getPrepaidPlans().providers).toEqual([
      'esewa',
      'khalti',
    ]);
  });

  it('routes Stripe organizations and Stripe webhooks to Stripe as before', async () => {
    ctx.subscriptionService.getSubscriptionByOrganizationId.mockResolvedValue({
      provider: 'stripe',
    });
    expect(await ctx.service.getProviderForOrganization('org', 'web')).toBe(
      ctx.stripe
    );

    const validate = vi
      .spyOn(ctx.stripe, 'validateWebhook')
      .mockReturnValue({ type: 'x' } as any);
    const process = vi
      .spyOn(ctx.stripe, 'processWebhook')
      .mockResolvedValue({ ok: true } as any);
    await ctx.service.webhook('stripe', Buffer.from('{}'), {});
    expect(validate).toHaveBeenCalled();
    expect(process).toHaveBeenCalledWith({ type: 'x' });
  });

  it('routes prepaid organizations to their prepaid provider', async () => {
    ctx.subscriptionService.getSubscriptionByOrganizationId.mockResolvedValue({
      provider: 'esewa',
    });
    expect(await ctx.service.getProviderForOrganization('org', 'web')).toBe(
      ctx.esewa
    );
  });

  it('account deletion without a subscription row never throws on prepaid providers', async () => {
    const stripeCancel = vi
      .spyOn(ctx.stripe, 'cancelAllSubscriptions')
      .mockResolvedValue(undefined);
    ctx.subscriptionService.deleteSubscriptionByOrgId.mockRejectedValue(
      new Error('db')
    );

    await expect(ctx.service.cancelAllSubscriptions('org')).resolves.toBe(
      undefined
    );
    expect(stripeCancel).toHaveBeenCalledWith('org');
    expect(
      ctx.subscriptionService.deleteSubscriptionByOrgId
    ).toHaveBeenCalledWith('org', 'esewa');
    expect(
      ctx.subscriptionService.deleteSubscriptionByOrgId
    ).toHaveBeenCalledWith('org', 'khalti');
  });

  describe('prepaid checkout eligibility', () => {
    const body = (billing: any, provider = 'esewa') => ({
      provider,
      billing,
      periodMonths: 1 as const,
    });

    beforeEach(() => {
      vi.stubEnv('ESEWA_PRODUCT_CODE', 'EPAYTEST');
      vi.stubEnv('ESEWA_SECRET_KEY', 'secret');
      vi.stubEnv('KHALTI_SECRET_KEY', 'secret');
    });

    it('rejects an unconfigured or unknown provider', async () => {
      vi.stubEnv('KHALTI_SECRET_KEY', '');
      for (const provider of ['khalti', 'stripe', 'nope']) {
        await expect(
          ctx.service.initiatePrepaidPayment(
            'org',
            { id: 'u' },
            body('PRO', provider)
          )
        ).rejects.toMatchObject({ status: 400 });
      }
      expect(ctx.prepaidPaymentService.initiatePayment).not.toHaveBeenCalled();
    });

    it('blocks an organization with an active Stripe / RevenueCat / lifetime subscription', async () => {
      for (const subscription of [
        { provider: 'stripe', subscriptionTier: 'PRO', expiresAt: null },
        { provider: 'revenuecat', subscriptionTier: 'PRO', expiresAt: null },
        {
          provider: 'stripe',
          subscriptionTier: 'ULTIMATE',
          isLifetime: true,
          expiresAt: null,
        },
      ]) {
        ctx.subscriptionService.getSubscriptionByOrganizationId.mockResolvedValueOnce(
          subscription
        );
        await expect(
          ctx.service.initiatePrepaidPayment('org', { id: 'u' }, body('PRO'))
        ).rejects.toMatchObject({ status: 400 });
      }
      expect(ctx.prepaidPaymentService.initiatePayment).not.toHaveBeenCalled();
    });

    it('allows same tier and upgrades on any prepaid provider, blocks downgrades', async () => {
      const active = {
        provider: 'esewa',
        subscriptionTier: 'TEAM',
        expiresAt: new Date(Date.now() + 86400000),
      };
      ctx.subscriptionService.getSubscriptionByOrganizationId.mockResolvedValue(
        active
      );

      await ctx.service.initiatePrepaidPayment(
        'org',
        { id: 'u' },
        body('TEAM')
      );
      await ctx.service.initiatePrepaidPayment(
        'org',
        { id: 'u' },
        body('PRO', 'khalti')
      );
      expect(ctx.prepaidPaymentService.initiatePayment).toHaveBeenCalledTimes(
        2
      );

      await expect(
        ctx.service.initiatePrepaidPayment('org', { id: 'u' }, body('STANDARD'))
      ).rejects.toMatchObject({ status: 400 });
      expect(ctx.prepaidPaymentService.initiatePayment).toHaveBeenCalledTimes(
        2
      );
    });
  });

  describe('recurring checkout after a lapsed prepaid period', () => {
    it('runs the sweep teardown for a lapsed, unswept prepaid row', async () => {
      const row = {
        id: 'sub',
        organizationId: 'org',
        provider: 'khalti',
        subscriptionTier: 'PRO',
        totalChannels: 30,
        isLifetime: false,
        expiresAt: new Date(Date.now() - 1000),
      };
      ctx.subscriptionService.getSubscriptionByOrgId.mockResolvedValue(row);
      await ctx.service.expireLapsedPrepaidSubscription('org');
      expect(ctx.prepaidPaymentService.expireSubscription).toHaveBeenCalledWith(
        row
      );
    });

    it('leaves Stripe, lifetime and still running prepaid rows alone', async () => {
      for (const row of [
        null,
        { provider: 'stripe', isLifetime: false, expiresAt: null },
        {
          provider: 'stripe',
          isLifetime: false,
          expiresAt: new Date(Date.now() - 1000),
        },
        {
          provider: 'esewa',
          isLifetime: false,
          expiresAt: new Date(Date.now() + 60000),
        },
        { provider: 'esewa', isLifetime: true, expiresAt: null },
      ]) {
        ctx.subscriptionService.getSubscriptionByOrgId.mockResolvedValueOnce(
          row
        );
        await ctx.service.expireLapsedPrepaidSubscription('org');
      }
      expect(
        ctx.prepaidPaymentService.expireSubscription
      ).not.toHaveBeenCalled();
    });

    it('never blocks the checkout when the teardown fails', async () => {
      ctx.subscriptionService.getSubscriptionByOrgId.mockRejectedValue(
        new Error('db')
      );
      await expect(
        ctx.service.expireLapsedPrepaidSubscription('org')
      ).resolves.toBe(undefined);
    });
  });
});

describe('billing gates (no provider configured = unlimited, as today)', () => {
  const permissions = (subscription: unknown = null) =>
    new PermissionsService(
      {
        getSubscriptionByOrganizationId: vi
          .fn()
          .mockResolvedValue(subscription),
      } as any,
      {} as any,
      {} as any,
      {} as any
    );

  beforeEach(() => {
    clearBillingEnv();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('isPrepaidBillingConfigured needs eSewa code + secret or a Khalti key', () => {
    expect(isPrepaidBillingConfigured()).toBe(false);
    vi.stubEnv('ESEWA_PRODUCT_CODE', 'EPAYTEST');
    expect(isPrepaidBillingConfigured()).toBe(false);
    vi.stubEnv('ESEWA_SECRET_KEY', 'secret');
    expect(isPrepaidBillingConfigured()).toBe(true);
    clearBillingEnv();
    vi.stubEnv('KHALTI_SECRET_KEY', 'secret');
    expect(isPrepaidBillingConfigured()).toBe(true);
    clearBillingEnv();
    vi.stubEnv('STRIPE_PUBLISHABLE_KEY', 'pk');
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk');
    expect(isPrepaidBillingConfigured()).toBe(false);
  });

  it('with nothing configured every permission is granted (self-hosted)', async () => {
    const ability = await permissions().check('org', new Date(), 'ADMIN', [
      [AuthorizationActions.Create, Sections.CHANNEL],
    ]);
    expect(ability.can(AuthorizationActions.Create, Sections.CHANNEL)).toBe(
      true
    );
    expect(
      (await permissions().getPackageOptions('org')).options
    ).toMatchObject({ current: 'PRO' });
  });

  it('with Stripe keys the FREE plan applies exactly as today', async () => {
    vi.stubEnv('STRIPE_PUBLISHABLE_KEY', 'pk');
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk');
    expect(
      (await permissions().getPackageOptions('org')).options
    ).toMatchObject({ current: 'FREE' });
  });

  it('with only eSewa / Khalti configured the tier limits are enforced too', async () => {
    vi.stubEnv('KHALTI_SECRET_KEY', 'secret');
    expect(
      (await permissions().getPackageOptions('org')).options
    ).toMatchObject({ current: 'FREE' });
    expect(
      (await permissions({ subscriptionTier: 'TEAM' }).getPackageOptions('org'))
        .options
    ).toMatchObject({ current: 'TEAM' });
  });
});
