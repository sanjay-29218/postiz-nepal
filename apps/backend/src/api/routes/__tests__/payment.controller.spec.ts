import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentController } from '@gitroom/backend/api/routes/payment.controller';
import { BillingController } from '@gitroom/backend/api/routes/billing.controller';
import { PaymentService } from '@gitroom/nestjs-libraries/services/payment/payment.service';
import { CHECK_POLICIES_KEY } from '@gitroom/backend/services/auth/permissions/permissions.ability';
import {
  AuthorizationActions,
  Sections,
} from '@gitroom/backend/services/auth/permissions/permission.exception.class';

const response = () => ({ redirect: vi.fn() });

describe('PaymentController prepaid callback', () => {
  beforeEach(() => {
    vi.stubEnv('FRONTEND_URL', 'https://app.test/');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('redirects to the url built by the payment service', async () => {
    const paymentService = {
      handlePrepaidCallback: vi
        .fn()
        .mockResolvedValue('https://app.test/billing?payment=success'),
    };
    const controller = new PaymentController(paymentService as any);
    const res = response();

    await controller.prepaidCallback(
      'esewa',
      'success',
      { data: 'abc' },
      { headers: { a: 'b' } } as any,
      res as any
    );

    expect(paymentService.handlePrepaidCallback).toHaveBeenCalledWith(
      'esewa',
      'success',
      { data: 'abc' },
      { a: 'b' }
    );
    expect(res.redirect).toHaveBeenCalledWith(
      302,
      'https://app.test/billing?payment=success'
    );
  });

  it('never throws: a failing service still redirects to the billing page', async () => {
    const controller = new PaymentController({
      handlePrepaidCallback: vi.fn().mockRejectedValue(new Error('db down')),
    } as any);
    const res = response();

    await expect(
      controller.prepaidCallback(
        'esewa',
        'success',
        {},
        { headers: {} } as any,
        res as any
      )
    ).resolves.not.toThrow();
    expect(res.redirect).toHaveBeenCalledWith(
      302,
      'https://app.test/billing?payment=failed'
    );
  });

  it('is unauthenticated (no policies) while the prepaid billing routes require ADMIN', () => {
    expect(
      Reflect.getMetadata(
        CHECK_POLICIES_KEY,
        PaymentController.prototype.prepaidCallback
      )
    ).toBe(undefined);

    for (const route of [
      'getPrepaidPlans',
      'initiatePrepaid',
      'verifyPrepaid',
      'listPrepaidPayments',
    ] as const) {
      expect(
        Reflect.getMetadata(
          CHECK_POLICIES_KEY,
          BillingController.prototype[route]
        )
      ).toEqual([[AuthorizationActions.Create, Sections.ADMIN]]);
    }
  });
});

describe('PaymentService.handlePrepaidCallback redirect url', () => {
  const createService = (handleCallback = vi.fn()) => {
    const provider = { billingMode: 'prepaid', isConfigured: () => true };
    const manager = {
      getPrepaidProviders: () => [{ name: 'esewa', provider }],
    };
    return {
      service: new PaymentService(
        manager as any,
        {} as any,
        { handleCallback } as any
      ),
      handleCallback,
    };
  };

  beforeEach(() => {
    vi.stubEnv('FRONTEND_URL', 'https://app.test/');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('builds the redirect from FRONTEND_URL only', async () => {
    const { service, handleCallback } = createService(
      vi.fn().mockResolvedValue({ status: 'success', transactionUuid: 'tx 1' })
    );
    const url = await service.handlePrepaidCallback(
      'esewa',
      'success',
      { redirect: 'https://evil.test', next: '//evil.test' },
      {}
    );
    expect(url).toBe(
      'https://app.test/billing?payment=success&provider=esewa&tx=tx+1'
    );
    expect(handleCallback.mock.calls[0][2]).toMatchObject({
      outcome: 'success',
    });
  });

  it('fails unknown providers and outcomes without calling the provider', async () => {
    const { service, handleCallback } = createService();
    expect(
      await service.handlePrepaidCallback('<script>', 'success', {}, {})
    ).toBe('https://app.test/billing?payment=failed');
    expect(await service.handlePrepaidCallback('esewa', 'maybe', {}, {})).toBe(
      'https://app.test/billing?payment=failed'
    );
    expect(handleCallback).not.toHaveBeenCalled();
  });
});

describe('BillingController prepaid routes', () => {
  const createController = (otherAccount: unknown = null) => {
    const paymentService = {
      initiatePrepaidPayment: vi.fn().mockResolvedValue({ paymentId: 'p' }),
      verifyPrepaidPayment: vi.fn().mockResolvedValue({ status: 'COMPLETED' }),
      expireLapsedPrepaidSubscription: vi.fn().mockResolvedValue(undefined),
      getProviderForOrganization: vi.fn().mockResolvedValue({
        subscribe: vi.fn().mockResolvedValue({ url: 'https://checkout' }),
        embedded: vi.fn().mockResolvedValue({ client_secret: 'x' }),
      }),
    };
    const usersService = {
      getUserWithActiveSubscriptionByEmail: vi
        .fn()
        .mockResolvedValue(otherAccount),
    };
    const controller = new BillingController(
      {} as any,
      {} as any,
      usersService as any,
      paymentService as any
    );
    return { controller, paymentService };
  };
  const org = { id: 'org-1', allowTrial: false } as any;
  const user = { id: 'u', email: 'a@b.c' } as any;
  const body = { provider: 'esewa', billing: 'PRO', periodMonths: 1 } as any;

  it('blocks a prepaid checkout when another account with the same email is subscribed', async () => {
    const { controller, paymentService } = createController({ id: 'other' });
    expect(await controller.initiatePrepaid(org, user, body)).toEqual({
      blocked: true,
    });
    expect(paymentService.initiatePrepaidPayment).not.toHaveBeenCalled();
  });

  it('initiates and verifies scoped to the request organization', async () => {
    const { controller, paymentService } = createController();
    await controller.initiatePrepaid(org, user, body);
    expect(paymentService.initiatePrepaidPayment).toHaveBeenCalledWith(
      'org-1',
      user,
      body
    );
    await controller.verifyPrepaid(org, { transactionUuid: 'tx-1' });
    expect(paymentService.verifyPrepaidPayment).toHaveBeenCalledWith(
      'org-1',
      'tx-1'
    );
  });

  it('lapses an unswept prepaid period before a recurring checkout', async () => {
    const { controller, paymentService } = createController();
    const order: string[] = [];
    paymentService.expireLapsedPrepaidSubscription.mockImplementation(
      async () => {
        order.push('expire');
      }
    );
    paymentService.getProviderForOrganization.mockImplementation(async () => {
      order.push('provider');
      return { subscribe: vi.fn(), embedded: vi.fn() };
    });

    await controller.subscribe(org, user, {} as any, { cookies: {} } as any);
    await controller.embedded(org, user, {} as any, { cookies: {} } as any);
    expect(order).toEqual(['expire', 'provider', 'expire', 'provider']);
  });
});
