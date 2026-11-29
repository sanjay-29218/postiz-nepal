import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import dayjs from 'dayjs';
import { plainToInstance } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { validate } from 'class-validator';
import { PrepaidPaymentService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/prepaid.payment.service';
import { PrepaidPaymentRepository } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/prepaid.payment.repository';
import {
  getAllPrepaidPricesNpr,
  getPrepaidLowerTierDays,
  getPrepaidPeriodEnd,
  getPrepaidPriceNpr,
} from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';
import { PrepaidInitiateDto } from '@gitroom/nestjs-libraries/dtos/billing/prepaid.initiate.dto';
import { SubscriptionService } from '@gitroom/nestjs-libraries/database/prisma/subscriptions/subscription.service';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-03-10T12:00:00.000Z');

const basePayment = {
  id: 'pay-1',
  organizationId: 'org-1',
  provider: 'esewa',
  transactionUuid: 'tx-1',
  providerReference: null,
  tier: 'PRO' as const,
  periodMonths: 1,
  amountNpr: 6000,
  status: 'INITIATED' as const,
  grantedAt: null as Date | null,
};

const createService = () => {
  const repository = {
    createPayment: vi.fn(),
    setProviderReference: vi.fn(),
    getPaymentByTransactionUuid: vi.fn(),
    getPaymentByProviderReference: vi.fn(),
    getOrganizationPayment: vi.fn(),
    listPayments: vi.fn().mockResolvedValue([]),
    updatePendingStatus: vi.fn().mockResolvedValue({ count: 1 }),
    grantPayment: vi.fn(),
    getExpiredPrepaidSubscriptions: vi.fn().mockResolvedValue([]),
    getPrepaidSubscriptionsExpiringWithin: vi.fn().mockResolvedValue([]),
    claimReminderMilestone: vi.fn().mockResolvedValue({ count: 1 }),
  };
  const subscriptionService = {
    applySubscriptionChangeByOrg: vi.fn().mockResolvedValue(true),
    expirePrepaidSubscription: vi.fn().mockResolvedValue(true),
    getSubscriptionByOrganizationId: vi.fn().mockResolvedValue(null),
  };
  const notificationService = {
    inAppNotification: vi.fn().mockResolvedValue(undefined),
    sendEmail: vi.fn().mockResolvedValue(undefined),
  };
  const organizationService = {
    getTeam: vi.fn().mockResolvedValue({
      users: [
        { role: 'SUPERADMIN', user: { email: 'owner@test.com' } },
        { role: 'ADMIN', user: { email: 'admin@test.com' } },
        { role: 'USER', user: { email: 'member@test.com' } },
      ],
    }),
  };
  const provider = {
    initiatePrepaidPayment: vi.fn(),
    parseCallback: vi.fn(),
    verifyPrepaidPayment: vi.fn(),
  };

  const service = new PrepaidPaymentService(
    repository as any,
    subscriptionService as any,
    notificationService as any,
    organizationService as any
  );

  return {
    service,
    repository,
    subscriptionService,
    notificationService,
    organizationService,
    provider,
  };
};

const granted = (overrides = {}) => ({
  status: 'granted',
  tier: 'PRO',
  lowerTierConvertedDays: null,
  replacedRecurringProvider: null,
  previousTier: 'STANDARD',
  previousTotalChannels: 5,
  periodStart: NOW,
  periodEnd: dayjs(NOW).add(1, 'month').toDate(),
  ...overrides,
});

describe('PrepaidPaymentService', () => {
  let ctx: ReturnType<typeof createService>;

  beforeEach(() => {
    ctx = createService();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('NEXT_PUBLIC_BACKEND_URL', 'https://api.test/');
    vi.stubEnv('FRONTEND_URL', 'https://app.test');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('initiatePayment', () => {
    beforeEach(() => {
      ctx.repository.createPayment.mockImplementation(async (data) => ({
        ...basePayment,
        ...data,
        id: 'pay-new',
      }));
    });

    it('prices server side and persists a fresh transaction per attempt', async () => {
      ctx.provider.initiatePrepaidPayment.mockResolvedValue({
        type: 'redirect',
        redirectUrl: 'https://pay',
        providerReference: 'PIDX',
      });

      const first = await ctx.service.initiatePayment(
        'khalti',
        ctx.provider as any,
        'org-1',
        { id: 'user-1', email: 'a@b.c' },
        'TEAM',
        3
      );
      const second = await ctx.service.initiatePayment(
        'khalti',
        ctx.provider as any,
        'org-1',
        { id: 'user-1' },
        'TEAM',
        3
      );

      expect(first).toMatchObject({
        amountNpr: 13000,
        currency: 'NPR',
        tier: 'TEAM',
        periodMonths: 3,
        provider: 'khalti',
      });
      expect(first.transactionUuid).not.toBe(second.transactionUuid);
      expect(ctx.repository.setProviderReference).toHaveBeenCalledWith(
        'pay-new',
        'PIDX'
      );
      expect(
        ctx.provider.initiatePrepaidPayment.mock.calls[0][0]
      ).toMatchObject({
        amountNpr: 13000,
        callbackSuccessUrl: 'https://api.test/payment/khalti/callback/success',
        callbackFailureUrl: 'https://api.test/payment/khalti/callback/failure',
      });
    });

    it('marks the attempt failed when the provider rejects it', async () => {
      ctx.provider.initiatePrepaidPayment.mockRejectedValue(new Error('boom'));
      await expect(
        ctx.service.initiatePayment(
          'khalti',
          ctx.provider as any,
          'org-1',
          { id: 'user-1' },
          'PRO',
          1
        )
      ).rejects.toMatchObject({ status: 502 });
      expect(ctx.repository.updatePendingStatus).toHaveBeenCalledWith(
        'pay-new',
        'FAILED',
        'INITIATE_FAILED',
        null
      );
    });
  });

  describe('verifyAndGrant', () => {
    it('grants a verified payment, re-enables the plan and notifies admins only', async () => {
      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'COMPLETED',
        verifiedAmountNpr: 6000,
        providerTransactionId: 'REF',
        rawResponse: { ok: true },
      });
      ctx.repository.grantPayment.mockResolvedValue(granted());

      const result = await ctx.service.verifyAndGrant(
        ctx.provider as any,
        basePayment
      );

      expect(result).toMatchObject({ status: 'COMPLETED', granted: true });
      expect(ctx.provider.verifyPrepaidPayment).toHaveBeenCalledWith({
        transactionUuid: 'tx-1',
        providerReference: null,
        amountNpr: 6000,
      });
      expect(ctx.repository.grantPayment).toHaveBeenCalledWith(
        basePayment,
        'REF',
        '{"ok":true}'
      );
      expect(
        ctx.subscriptionService.applySubscriptionChangeByOrg
      ).toHaveBeenCalledWith('org-1', 'STANDARD', 5, 'PRO', 30);
      expect(ctx.notificationService.inAppNotification).toHaveBeenCalledTimes(
        1
      );
      expect(
        ctx.notificationService.sendEmail.mock.calls.map((c) => c[0])
      ).toEqual(['owner@test.com', 'admin@test.com']);
    });

    it('is a no-op for an already granted payment (replayed callback)', async () => {
      const result = await ctx.service.verifyAndGrant(ctx.provider as any, {
        ...basePayment,
        grantedAt: NOW,
      });
      expect(result).toMatchObject({ granted: false, alreadyGranted: true });
      expect(ctx.provider.verifyPrepaidPayment).not.toHaveBeenCalled();
      expect(ctx.repository.grantPayment).not.toHaveBeenCalled();
    });

    it('lets only one concurrent caller grant (claim count 0)', async () => {
      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'COMPLETED',
        verifiedAmountNpr: 6000,
      });
      ctx.repository.grantPayment
        .mockResolvedValueOnce(granted())
        .mockResolvedValueOnce({ status: 'already_granted' });

      const [a, b] = await Promise.all([
        ctx.service.verifyAndGrant(ctx.provider as any, basePayment),
        ctx.service.verifyAndGrant(ctx.provider as any, basePayment),
      ]);

      expect([a.granted, b.granted].sort()).toEqual([false, true]);
      expect(
        ctx.subscriptionService.applySubscriptionChangeByOrg
      ).toHaveBeenCalledTimes(1);
      expect(ctx.notificationService.inAppNotification).toHaveBeenCalledTimes(
        1
      );
    });

    it('records non completed statuses and grants nothing', async () => {
      for (const status of [
        'PENDING',
        'AMBIGUOUS',
        'CANCELED',
        'REFUNDED',
        'FAILED',
      ]) {
        ctx.provider.verifyPrepaidPayment.mockResolvedValueOnce({
          status,
          reason: 'why',
        });
        const result = await ctx.service.verifyAndGrant(
          ctx.provider as any,
          basePayment
        );
        expect(result).toMatchObject({ status, granted: false });
        expect(ctx.repository.updatePendingStatus).toHaveBeenLastCalledWith(
          'pay-1',
          status,
          'why',
          null
        );
      }
      expect(ctx.repository.grantPayment).not.toHaveBeenCalled();
    });

    it('never grants an underpaid amount even if the provider says completed', async () => {
      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'COMPLETED',
        verifiedAmountNpr: 100,
      });
      const result = await ctx.service.verifyAndGrant(
        ctx.provider as any,
        basePayment
      );
      expect(result).toMatchObject({
        status: 'FAILED',
        granted: false,
        failureReason: 'AMOUNT_MISMATCH',
      });
      expect(ctx.repository.grantPayment).not.toHaveBeenCalled();
    });

    it('does not overwrite a conflicting recurring / lifetime subscription', async () => {
      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'COMPLETED',
        verifiedAmountNpr: 6000,
      });
      ctx.repository.grantPayment.mockResolvedValue({
        status: 'conflict',
        existingProvider: 'stripe',
      });
      const result = await ctx.service.verifyAndGrant(
        ctx.provider as any,
        basePayment
      );
      expect(result).toMatchObject({
        granted: false,
        failureReason: 'CONFLICTING_ACTIVE_SUBSCRIPTION',
      });
      expect(
        ctx.subscriptionService.applySubscriptionChangeByOrg
      ).not.toHaveBeenCalled();
    });

    it('keeps the running higher tier for a late lower tier payment and logs the converted days', async () => {
      const log = vi.spyOn(console, 'log').mockImplementation(() => {});
      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'COMPLETED',
        verifiedAmountNpr: 6000,
      });
      ctx.repository.grantPayment.mockResolvedValue(
        granted({
          tier: 'ULTIMATE',
          previousTier: 'ULTIMATE',
          previousTotalChannels: 100,
          lowerTierConvertedDays: 15,
        })
      );

      const result = await ctx.service.verifyAndGrant(
        ctx.provider as any,
        basePayment
      );

      expect(result).toMatchObject({ granted: true, tier: 'ULTIMATE' });
      expect(
        ctx.subscriptionService.applySubscriptionChangeByOrg
      ).toHaveBeenCalledWith('org-1', 'ULTIMATE', 100, 'ULTIMATE', 100);
      expect(log).toHaveBeenCalledWith(
        'prepaid_grant_lower_tier_converted',
        expect.objectContaining({
          paidTier: 'PRO',
          currentTier: 'ULTIMATE',
          convertedDays: 15,
        })
      );
      expect(ctx.notificationService.inAppNotification.mock.calls[0][2]).toBe(
        'Thank you! Your PRO payment was added to your current ULTIMATE plan as 15 extra days. It is active until 10 Apr, 2026 (UTC).'
      );
    });

    it('still grants a late lower tier payment worth 0 days and logs it clearly', async () => {
      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'COMPLETED',
        verifiedAmountNpr: 6000,
      });
      ctx.repository.grantPayment.mockResolvedValue(
        granted({ tier: 'ULTIMATE', lowerTierConvertedDays: 0 })
      );

      const result = await ctx.service.verifyAndGrant(
        ctx.provider as any,
        basePayment
      );

      expect(result).toMatchObject({ granted: true, tier: 'ULTIMATE' });
      expect(console.warn).toHaveBeenCalledWith(
        'prepaid_grant_lower_tier_converted_to_zero_days',
        expect.objectContaining({ convertedDays: 0, transactionUuid: 'tx-1' })
      );
    });

    it('logs when the grant replaced another provider recurring row', async () => {
      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'COMPLETED',
        verifiedAmountNpr: 6000,
      });
      ctx.repository.grantPayment.mockResolvedValue(
        granted({ replacedRecurringProvider: 'stripe' })
      );

      await ctx.service.verifyAndGrant(ctx.provider as any, basePayment);

      expect(console.warn).toHaveBeenCalledWith(
        'prepaid_grant_replaced_recurring_subscription',
        expect.objectContaining({ replacedProvider: 'stripe' })
      );
    });

    it('formats the paid until date in UTC whatever the server timezone', async () => {
      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'COMPLETED',
        verifiedAmountNpr: 6000,
      });
      ctx.repository.grantPayment.mockResolvedValue(
        granted({ periodEnd: new Date('2026-04-10T23:30:00.000Z') })
      );
      vi.stubEnv('TZ', 'Asia/Kathmandu');

      await ctx.service.verifyAndGrant(ctx.provider as any, basePayment);

      expect(ctx.notificationService.inAppNotification.mock.calls[0][2]).toBe(
        'Thank you! Your PRO plan is active until 10 Apr, 2026 (UTC).'
      );
    });

    it('never throws on provider, DB, plan change or email errors', async () => {
      ctx.provider.verifyPrepaidPayment.mockRejectedValueOnce(new Error('x'));
      expect(
        await ctx.service.verifyAndGrant(ctx.provider as any, basePayment)
      ).toMatchObject({ status: 'PENDING', granted: false });

      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'COMPLETED',
        verifiedAmountNpr: 6000,
      });
      ctx.repository.grantPayment.mockRejectedValueOnce(new Error('db'));
      expect(
        await ctx.service.verifyAndGrant(ctx.provider as any, basePayment)
      ).toMatchObject({
        status: 'PENDING',
        granted: false,
        failureReason: 'GRANT_FAILED',
      });

      ctx.repository.grantPayment.mockResolvedValue(granted());
      ctx.subscriptionService.applySubscriptionChangeByOrg.mockRejectedValue(
        new Error('apply')
      );
      ctx.notificationService.inAppNotification.mockRejectedValue(
        new Error('notify')
      );
      ctx.notificationService.sendEmail.mockRejectedValue(new Error('email'));
      expect(
        await ctx.service.verifyAndGrant(ctx.provider as any, basePayment)
      ).toMatchObject({ status: 'COMPLETED', granted: true });

      ctx.repository.updatePendingStatus.mockRejectedValueOnce(new Error('db'));
      ctx.provider.verifyPrepaidPayment.mockResolvedValueOnce({
        status: 'FAILED',
      });
      expect(
        await ctx.service.verifyAndGrant(ctx.provider as any, basePayment)
      ).toMatchObject({ granted: false });
    });
  });

  describe('handleCallback', () => {
    const callback = (outcome: 'success' | 'failure' = 'success') => ({
      outcome,
      query: {},
      headers: {},
    });

    it('fails an invalid or unparseable callback without throwing', async () => {
      ctx.provider.parseCallback.mockResolvedValueOnce({
        valid: false,
        reason: 'invalid_signature',
      });
      expect(
        await ctx.service.handleCallback(
          'esewa',
          ctx.provider as any,
          callback()
        )
      ).toEqual({ status: 'failed' });

      ctx.provider.parseCallback.mockRejectedValueOnce(new Error('x'));
      expect(
        await ctx.service.handleCallback(
          'esewa',
          ctx.provider as any,
          callback()
        )
      ).toEqual({ status: 'failed' });
      expect(ctx.provider.verifyPrepaidPayment).not.toHaveBeenCalled();
    });

    it('fails unknown payments, other providers and mismatched transactions', async () => {
      ctx.provider.parseCallback.mockResolvedValue({
        valid: true,
        lookupKey: { providerReference: 'PIDX', transactionUuid: 'tx-1' },
      });

      for (const payment of [
        null,
        { ...basePayment, provider: 'khalti', transactionUuid: 'tx-other' },
        { ...basePayment, provider: 'esewa' },
      ]) {
        ctx.repository.getPaymentByProviderReference.mockResolvedValueOnce(
          payment
        );
        expect(
          await ctx.service.handleCallback(
            'khalti',
            ctx.provider as any,
            callback()
          )
        ).toEqual({ status: 'failed' });
      }
      expect(ctx.provider.verifyPrepaidPayment).not.toHaveBeenCalled();
    });

    it('verifies a failure redirect: a paid order still grants', async () => {
      ctx.provider.parseCallback.mockResolvedValue({
        valid: true,
        lookupKey: { transactionUuid: 'tx-1' },
      });
      ctx.repository.getPaymentByTransactionUuid.mockResolvedValue(basePayment);
      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'COMPLETED',
        verifiedAmountNpr: 6000,
      });
      ctx.repository.grantPayment.mockResolvedValue(granted());

      expect(
        await ctx.service.handleCallback(
          'esewa',
          ctx.provider as any,
          callback('failure')
        )
      ).toEqual({ status: 'success', transactionUuid: 'tx-1' });
    });

    it('reports an unpaid failure redirect as canceled and grants nothing', async () => {
      ctx.provider.parseCallback.mockResolvedValue({
        valid: true,
        lookupKey: { transactionUuid: 'tx-1' },
      });
      ctx.repository.getPaymentByTransactionUuid.mockResolvedValue(basePayment);
      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'FAILED',
        reason: 'NOT_FOUND',
      });

      expect(
        await ctx.service.handleCallback(
          'esewa',
          ctx.provider as any,
          callback('failure')
        )
      ).toEqual({ status: 'canceled', transactionUuid: 'tx-1' });
      expect(ctx.repository.grantPayment).not.toHaveBeenCalled();
    });

    it('never redirects a grant blocked by a recurring / lifetime plan to success', async () => {
      ctx.provider.parseCallback.mockResolvedValue({
        valid: true,
        lookupKey: { transactionUuid: 'tx-1' },
      });
      ctx.repository.getPaymentByTransactionUuid.mockResolvedValue(basePayment);
      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'COMPLETED',
        verifiedAmountNpr: 6000,
      });
      ctx.repository.grantPayment.mockResolvedValue({
        status: 'conflict',
        existingProvider: 'stripe',
      });

      for (const outcome of ['success', 'failure'] as const) {
        expect(
          await ctx.service.handleCallback(
            'esewa',
            ctx.provider as any,
            callback(outcome)
          )
        ).toEqual({ status: 'failed', transactionUuid: 'tx-1' });
      }
    });

    it('keeps an unreachable provider pending', async () => {
      ctx.provider.parseCallback.mockResolvedValue({
        valid: true,
        lookupKey: { transactionUuid: 'tx-1' },
      });
      ctx.repository.getPaymentByTransactionUuid.mockResolvedValue(basePayment);
      ctx.provider.verifyPrepaidPayment.mockResolvedValue({
        status: 'PENDING',
        reason: 'esewa_status_check_unreachable',
      });
      expect(
        await ctx.service.handleCallback(
          'esewa',
          ctx.provider as any,
          callback()
        )
      ).toEqual({ status: 'pending', transactionUuid: 'tx-1' });
    });
  });

  describe('history & renewal', () => {
    it('returns empty history and no renewal date for a new org', async () => {
      expect(await ctx.service.getInvoices('org-1')).toEqual([]);
      expect(await ctx.service.getRenewalDate('org-1', 'esewa')).toEqual({
        renewsAt: null,
        trialing: false,
      });
    });

    it('formats paid periods as NPR invoices and reports expiresAt as renewal', async () => {
      ctx.repository.listPayments.mockResolvedValue([
        {
          id: 'p1',
          provider: 'khalti',
          transactionUuid: 'tx-1',
          tier: 'PRO',
          periodMonths: 3,
          amountNpr: 16500,
          currency: 'NPR',
          status: 'COMPLETED',
          grantedAt: NOW,
          periodStart: NOW,
          periodEnd: dayjs(NOW).add(3, 'month').toDate(),
          failureReason: null,
          createdAt: NOW,
        },
        {
          id: 'p2',
          provider: 'esewa',
          transactionUuid: 'tx-2',
          tier: 'PRO',
          periodMonths: 1,
          amountNpr: 6000,
          currency: 'NPR',
          status: 'INITIATED',
          grantedAt: null,
          periodStart: null,
          periodEnd: null,
          failureReason: null,
          createdAt: NOW,
        },
        {
          id: 'p3',
          provider: 'esewa',
          transactionUuid: 'tx-3',
          tier: 'PRO',
          periodMonths: 1,
          amountNpr: 6000,
          currency: 'NPR',
          status: 'COMPLETED',
          grantedAt: null,
          periodStart: null,
          periodEnd: null,
          failureReason: 'CONFLICTING_ACTIVE_SUBSCRIPTION',
          createdAt: NOW,
        },
      ]);
      // only granted periods are invoices, not abandoned or conflicting attempts
      const invoices = await ctx.service.getInvoices('org-1');
      expect(invoices).toHaveLength(1);
      expect(invoices[0]).toMatchObject({
        amount: 1650000,
        currency: 'npr',
        period: '3M',
        status: 'paid',
      });

      ctx.subscriptionService.getSubscriptionByOrganizationId.mockResolvedValue(
        { provider: 'esewa', expiresAt: NOW }
      );
      expect(await ctx.service.getRenewalDate('org-1', 'esewa')).toEqual({
        renewsAt: dayjs(NOW).unix(),
        trialing: false,
      });
    });
  });

  describe('renewal reminders', () => {
    const subscription = (
      daysLeft: number,
      lastReminderDaysSent: number | null
    ) => ({
      id: 'sub-1',
      organizationId: 'org-1',
      subscriptionTier: 'PRO',
      expiresAt: new Date(NOW.getTime() + daysLeft * DAY),
      lastReminderDaysSent,
    });

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(NOW);
    });

    it('sends each milestone once: 7 -> 3 -> 1', async () => {
      const cases: [number, number | null, number | null][] = [
        [6.5, null, 7],
        [6.5, 7, null],
        [2.9, 7, 3],
        [2.9, 3, null],
        [0.5, 3, 1],
        [0.5, 1, null],
        [0.5, null, 1],
      ];

      for (const [daysLeft, last, expected] of cases) {
        ctx.repository.claimReminderMilestone.mockClear();
        ctx.notificationService.inAppNotification.mockClear();
        ctx.repository.getPrepaidSubscriptionsExpiringWithin.mockResolvedValueOnce(
          [subscription(daysLeft, last)]
        );
        await ctx.service.processRenewalReminders();

        if (expected === null) {
          expect(ctx.repository.claimReminderMilestone).not.toHaveBeenCalled();
          expect(
            ctx.notificationService.inAppNotification
          ).not.toHaveBeenCalled();
        } else {
          expect(ctx.repository.claimReminderMilestone.mock.calls[0][3]).toBe(
            expected
          );
          expect(
            ctx.notificationService.inAppNotification
          ).toHaveBeenCalledTimes(1);
        }
      }
      expect(
        ctx.repository.getPrepaidSubscriptionsExpiringWithin
      ).toHaveBeenCalledWith(7);
    });

    it('does not send when another run already claimed the milestone', async () => {
      ctx.repository.getPrepaidSubscriptionsExpiringWithin.mockResolvedValue([
        subscription(2, 7),
      ]);
      ctx.repository.claimReminderMilestone.mockResolvedValue({ count: 0 });
      expect(await ctx.service.processRenewalReminders()).toEqual({ sent: 0 });
      expect(ctx.notificationService.inAppNotification).not.toHaveBeenCalled();
      expect(ctx.notificationService.sendEmail).not.toHaveBeenCalled();
    });

    it('reads PREPAID_REMINDER_DAYS', async () => {
      vi.stubEnv('PREPAID_REMINDER_DAYS', '14, 2, abc');
      ctx.repository.getPrepaidSubscriptionsExpiringWithin.mockResolvedValue([
        subscription(10, null),
      ]);
      await ctx.service.processRenewalReminders();
      expect(
        ctx.repository.getPrepaidSubscriptionsExpiringWithin
      ).toHaveBeenCalledWith(14);
      expect(ctx.repository.claimReminderMilestone.mock.calls[0][3]).toBe(14);
    });
  });

  describe('expiry sweep', () => {
    const lapsed = (id: string) => ({
      id,
      organizationId: `org-${id}`,
      provider: 'esewa',
      subscriptionTier: 'PRO' as const,
      totalChannels: 30,
      expiresAt: new Date(NOW.getTime() - DAY),
    });

    it('lapses every expired period with the shared teardown, one failure never stops the batch', async () => {
      ctx.repository.getExpiredPrepaidSubscriptions
        .mockResolvedValueOnce([lapsed('a'), lapsed('b'), lapsed('c')])
        .mockResolvedValue([]);
      ctx.subscriptionService.expirePrepaidSubscription
        .mockResolvedValueOnce(true)
        .mockRejectedValueOnce(new Error('db'))
        .mockResolvedValueOnce(true);

      expect(await ctx.service.expireLapsedSubscriptions()).toEqual({
        expired: 2,
      });
      expect(
        ctx.subscriptionService.expirePrepaidSubscription
      ).toHaveBeenCalledTimes(3);
      expect(ctx.notificationService.inAppNotification).toHaveBeenCalledTimes(
        2
      );
    });

    it('does not notify when the period was renewed meanwhile', async () => {
      ctx.subscriptionService.expirePrepaidSubscription.mockResolvedValue(
        false
      );
      expect(await ctx.service.expireSubscription(lapsed('a'))).toBe(false);
      expect(ctx.notificationService.inAppNotification).not.toHaveBeenCalled();
    });
  });
});

describe('PrepaidPaymentRepository.grantPayment', () => {
  const createRepository = (
    existing: Record<string, unknown> | null,
    claimCount = 1
  ) => {
    const transaction = vi.fn((fn: any, _options?: any) => fn(tx));
    const tx = {
      subscription: {
        findUnique: vi.fn().mockResolvedValue(existing),
        upsert: vi.fn().mockResolvedValue({ id: 'sub' }),
      },
      prepaidPayment: {
        updateMany: vi.fn().mockResolvedValue({ count: claimCount }),
        update: vi.fn().mockResolvedValue({ id: 'pay-1' }),
      },
      organization: {
        update: vi.fn().mockResolvedValue({ id: 'org-1' }),
      },
    };
    const repository = new PrepaidPaymentRepository(
      {} as any,
      {} as any,
      { model: { $transaction: transaction } } as any
    );
    return { repository, tx, transaction };
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('claims, starts a first period now and clears trial flags with a select', async () => {
    const { repository, tx } = createRepository(null);
    const result = await repository.grantPayment(basePayment, 'REF', null);

    expect(result).toMatchObject({
      status: 'granted',
      previousTier: 'FREE',
      previousTotalChannels: 0,
      periodStart: NOW,
      periodEnd: dayjs(NOW).add(1, 'month').toDate(),
    });
    expect(tx.prepaidPayment.updateMany.mock.calls[0][0].where).toEqual({
      id: 'pay-1',
      grantedAt: null,
    });
    const upsert = tx.subscription.upsert.mock.calls[0][0];
    expect(upsert.update).toMatchObject({
      subscriptionTier: 'PRO',
      provider: 'esewa',
      identifier: 'tx-1',
      totalChannels: 30,
      period: 'MONTHLY',
      isLifetime: false,
      cancelAt: null,
      lastReminderDaysSent: null,
      deletedAt: null,
    });
    expect(upsert.select).toEqual({ id: true });
    expect(tx.organization.update).toHaveBeenCalledWith({
      where: { id: 'org-1' },
      data: { isTrailing: false, allowTrial: false },
      select: { id: true },
    });
  });

  it('extends a running same tier period from its end date (also across providers)', async () => {
    const expiresAt = new Date(NOW.getTime() + 10 * DAY);
    const { repository, tx } = createRepository({
      subscriptionTier: 'PRO',
      totalChannels: 30,
      isLifetime: false,
      expiresAt,
      deletedAt: null,
    });
    const result = await repository.grantPayment(
      { ...basePayment, provider: 'khalti', periodMonths: 12 },
      null,
      null
    );
    expect(result).toMatchObject({
      status: 'granted',
      previousTier: 'PRO',
      periodStart: expiresAt,
      periodEnd: dayjs(expiresAt).add(12, 'month').toDate(),
    });
    expect(tx.subscription.upsert.mock.calls[0][0].update).toMatchObject({
      provider: 'khalti',
      period: 'YEARLY',
    });
  });

  it('starts from now after a lapse but reports the lapsed plan it replaces', async () => {
    // lapsed TEAM that the sweep didn't remove yet, then STANDARD is bought:
    // the plan change must still see TEAM to disable the team members
    const { repository, tx } = createRepository({
      subscriptionTier: 'TEAM',
      totalChannels: 10,
      provider: 'esewa',
      period: 'MONTHLY',
      isLifetime: false,
      expiresAt: new Date(NOW.getTime() - DAY),
      deletedAt: null,
    });
    expect(
      await repository.grantPayment(
        { ...basePayment, tier: 'STANDARD' },
        null,
        null
      )
    ).toMatchObject({
      tier: 'STANDARD',
      previousTier: 'TEAM',
      previousTotalChannels: 10,
      periodStart: NOW,
      periodEnd: dayjs(NOW).add(1, 'month').toDate(),
      lowerTierConvertedDays: null,
    });
    expect(tx.subscription.upsert.mock.calls[0][0].update).toMatchObject({
      subscriptionTier: 'STANDARD',
      totalChannels: 5,
    });
  });

  it('reports a deleted row as FREE', async () => {
    const { repository } = createRepository({
      subscriptionTier: 'PRO',
      totalChannels: 30,
      provider: 'esewa',
      isLifetime: false,
      expiresAt: new Date(NOW.getTime() - DAY),
      deletedAt: new Date(NOW.getTime() - DAY),
    });
    expect(
      await repository.grantPayment(basePayment, null, null)
    ).toMatchObject({
      previousTier: 'FREE',
      previousTotalChannels: 0,
      periodStart: NOW,
    });
  });

  it('keeps a running higher tier for a late lower tier payment (PRO after ULTIMATE)', async () => {
    const expiresAt = new Date('2026-04-10T12:00:00.000Z');
    const { repository, tx } = createRepository({
      subscriptionTier: 'ULTIMATE',
      totalChannels: 100,
      provider: 'khalti',
      period: 'YEARLY',
      isLifetime: false,
      expiresAt,
      deletedAt: null,
    });

    const result = await repository.grantPayment(basePayment, 'REF', null);

    // 30 purchased days (Apr 10 -> May 10) x 6000 / 12000 = 15 days
    expect(result).toEqual({
      status: 'granted',
      tier: 'ULTIMATE',
      previousTier: 'ULTIMATE',
      previousTotalChannels: 100,
      periodStart: expiresAt,
      periodEnd: new Date('2026-04-25T12:00:00.000Z'),
      lowerTierConvertedDays: 15,
      replacedRecurringProvider: null,
    });
    expect(tx.subscription.upsert.mock.calls[0][0].update).toMatchObject({
      subscriptionTier: 'ULTIMATE',
      totalChannels: 100,
      period: 'YEARLY',
      expiresAt: new Date('2026-04-25T12:00:00.000Z'),
      lastReminderDaysSent: null,
    });
    expect(tx.prepaidPayment.update).toHaveBeenCalledWith({
      where: { id: 'pay-1' },
      data: {
        periodStart: expiresAt,
        periodEnd: new Date('2026-04-25T12:00:00.000Z'),
      },
      select: { id: true },
    });
  });

  it('records a late lower tier payment worth 0 days as granted without moving the end date', async () => {
    vi.stubEnv('PREPAID_PRICE_NPR_ULTIMATE_1M', '10000000');
    const expiresAt = new Date('2026-04-10T12:00:00.000Z');
    const { repository, tx } = createRepository({
      subscriptionTier: 'ULTIMATE',
      totalChannels: 100,
      provider: 'esewa',
      period: 'MONTHLY',
      isLifetime: false,
      expiresAt,
      deletedAt: null,
    });

    const result = await repository.grantPayment(basePayment, null, null);
    vi.unstubAllEnvs();

    expect(result).toMatchObject({
      status: 'granted',
      tier: 'ULTIMATE',
      periodStart: expiresAt,
      periodEnd: expiresAt,
      lowerTierConvertedDays: 0,
    });
    expect(
      tx.prepaidPayment.updateMany.mock.calls[0][0].data.grantedAt
    ).toEqual(NOW);
    const update = tx.subscription.upsert.mock.calls[0][0].update;
    expect(update.expiresAt).toEqual(expiresAt);
    // the reminders already sent for this end date stay sent
    expect('lastReminderDaysSent' in update).toBe(false);
  });

  it('grants the same late lower tier payment only once', async () => {
    const { repository, tx } = createRepository({
      subscriptionTier: 'ULTIMATE',
      totalChannels: 100,
      provider: 'esewa',
      period: 'MONTHLY',
      isLifetime: false,
      expiresAt: new Date('2026-04-10T12:00:00.000Z'),
      deletedAt: null,
    });
    tx.prepaidPayment.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    expect(
      await repository.grantPayment(basePayment, null, null)
    ).toMatchObject({ status: 'granted', lowerTierConvertedDays: 15 });
    expect(await repository.grantPayment(basePayment, null, null)).toEqual({
      status: 'already_granted',
    });
    expect(tx.subscription.upsert).toHaveBeenCalledTimes(1);
    expect(tx.prepaidPayment.update).toHaveBeenCalledTimes(1);
  });

  it('flags a replaced row of another provider recurring subscription', async () => {
    const { repository } = createRepository({
      subscriptionTier: 'PRO',
      totalChannels: 30,
      provider: 'stripe',
      period: 'MONTHLY',
      isLifetime: false,
      expiresAt: null,
      deletedAt: new Date(NOW.getTime() - DAY),
    });
    expect(
      await repository.grantPayment(basePayment, null, null)
    ).toMatchObject({ status: 'granted', replacedRecurringProvider: 'stripe' });
  });

  it('runs the grant at Serializable isolation', async () => {
    const { repository, transaction } = createRepository(null);
    await repository.grantPayment(basePayment, null, null);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(transaction.mock.calls[0][1]).toEqual({
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('retries a serialization failure (P2034) from a fresh read and then grants', async () => {
    const { repository, tx, transaction } = createRepository(null);
    const conflict = new Prisma.PrismaClientKnownRequestError(
      'Transaction failed due to a write conflict or a deadlock',
      { code: 'P2034', clientVersion: 'test' }
    );
    transaction.mockRejectedValueOnce(conflict);

    expect(
      await repository.grantPayment(basePayment, null, null)
    ).toMatchObject({ status: 'granted' });
    expect(transaction).toHaveBeenCalledTimes(2);
    // the failed attempt never ran, the retry read everything itself
    expect(tx.subscription.findUnique).toHaveBeenCalledTimes(1);
    expect(tx.subscription.upsert).toHaveBeenCalledTimes(1);
  });

  it('gives up after 3 serialization failures and rethrows, nothing granted', async () => {
    const { repository, tx, transaction } = createRepository(null);
    const conflict = new Prisma.PrismaClientKnownRequestError(
      'Transaction failed due to a write conflict or a deadlock',
      { code: 'P2034', clientVersion: 'test' }
    );
    transaction.mockRejectedValue(conflict);

    await expect(repository.grantPayment(basePayment, null, null)).rejects.toBe(
      conflict
    );
    expect(transaction).toHaveBeenCalledTimes(3);
    expect(tx.subscription.upsert).not.toHaveBeenCalled();
  });

  it('does not retry other errors', async () => {
    const { repository, transaction } = createRepository(null);
    transaction.mockRejectedValueOnce(new Error('connection lost'));

    await expect(
      repository.grantPayment(basePayment, null, null)
    ).rejects.toThrow('connection lost');
    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('returns already_granted when the claim loses the race', async () => {
    const { repository, tx } = createRepository(null, 0);
    expect(await repository.grantPayment(basePayment, null, null)).toEqual({
      status: 'already_granted',
    });
    expect(tx.subscription.upsert).not.toHaveBeenCalled();
  });

  it('refuses to overwrite an active recurring or lifetime subscription', async () => {
    for (const existing of [
      { isLifetime: false, expiresAt: null },
      { isLifetime: true, expiresAt: null },
      // a lifetime code redeemed over an old prepaid row keeps its expiresAt
      { isLifetime: true, expiresAt: new Date(NOW.getTime() - DAY) },
    ]) {
      const { repository, tx } = createRepository({
        subscriptionTier: 'TEAM',
        totalChannels: 10,
        provider: 'stripe',
        deletedAt: null,
        ...existing,
      });
      expect(await repository.grantPayment(basePayment, null, null)).toEqual({
        status: 'conflict',
        existingProvider: 'stripe',
      });
      expect(tx.subscription.upsert).not.toHaveBeenCalled();
      expect(tx.prepaidPayment.updateMany.mock.calls[0][0].data).toMatchObject({
        failureReason: 'CONFLICTING_ACTIVE_SUBSCRIPTION',
      });
      expect(tx.prepaidPayment.updateMany.mock.calls[0][0].data.grantedAt).toBe(
        undefined
      );
    }
  });
});

describe('prepaid pricing', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('uses the defaults and valid env overrides', () => {
    expect(getPrepaidPriceNpr('STANDARD', 1)).toBe(3500);
    expect(getPrepaidPriceNpr('ULTIMATE', 12)).toBe(120000);
    vi.stubEnv('PREPAID_PRICE_NPR_PRO_3M', '17000');
    expect(getPrepaidPriceNpr('PRO', 3)).toBe(17000);
  });

  it('falls back to the default on invalid overrides', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const value of ['0', '-500', '12.5', 'abc', '1e3']) {
      vi.stubEnv('PREPAID_PRICE_NPR_PRO_1M', value);
      expect(getPrepaidPriceNpr('PRO', 1)).toBe(6000);
    }
  });

  it('lists every tier and period with channels', () => {
    const plans = getAllPrepaidPricesNpr();
    expect(plans.map((p) => p.tier)).toEqual([
      'STANDARD',
      'TEAM',
      'PRO',
      'ULTIMATE',
    ]);
    expect(plans[0]).toEqual({
      tier: 'STANDARD',
      channels: 5,
      periods: [
        { periodMonths: 1, amountNpr: 3500 },
        { periodMonths: 3, amountNpr: 9500 },
        { periodMonths: 12, amountNpr: 35000 },
      ],
    });
  });
});

describe('getPrepaidPeriodEnd (tier change rules)', () => {
  const at = (days: number, from = NOW) =>
    new Date(from.getTime() + days * DAY);
  const plusMonths = (date: Date, months: number) =>
    dayjs(date).add(months, 'month').toDate();

  it('starts now for a first purchase or after a lapse', () => {
    expect(getPrepaidPeriodEnd(NOW, null, 'PRO', 1)).toEqual(
      plusMonths(NOW, 1)
    );
    expect(
      getPrepaidPeriodEnd(
        NOW,
        { subscriptionTier: 'PRO', expiresAt: at(-1) },
        'PRO',
        3
      )
    ).toEqual(plusMonths(NOW, 3));
  });

  it('same tier extends from expiresAt', () => {
    const expiresAt = at(10.5);
    expect(
      getPrepaidPeriodEnd(
        NOW,
        { subscriptionTier: 'TEAM', expiresAt },
        'TEAM',
        12
      )
    ).toEqual(plusMonths(expiresAt, 12));
  });

  it('upgrade converts remaining whole days pro rata by the 1 month prices', () => {
    // 30 days of STANDARD (3500) -> floor(30 * 3500 / 6000) = 17 days of PRO
    expect(
      getPrepaidPeriodEnd(
        NOW,
        { subscriptionTier: 'STANDARD', expiresAt: at(30) },
        'PRO',
        1
      )
    ).toEqual(plusMonths(at(17), 1));
  });

  it('upgrade on the last day: a partial day floors to 0 converted days', () => {
    expect(
      getPrepaidPeriodEnd(
        NOW,
        { subscriptionTier: 'STANDARD', expiresAt: at(0.9) },
        'PRO',
        1
      )
    ).toEqual(plusMonths(NOW, 1));
  });

  it('upgrade with 0 remaining days', () => {
    expect(
      getPrepaidPeriodEnd(
        NOW,
        { subscriptionTier: 'STANDARD', expiresAt: at(0.0001) },
        'ULTIMATE',
        3
      )
    ).toEqual(plusMonths(NOW, 3));
  });

  it('upgrade rounding floors converted days', () => {
    // 7 days of TEAM (4800) -> 7 * 4800 / 6000 = 5.6 -> 5 days of PRO
    expect(
      getPrepaidPeriodEnd(
        NOW,
        { subscriptionTier: 'TEAM', expiresAt: at(7.99) },
        'PRO',
        1
      )
    ).toEqual(plusMonths(at(5), 1));
  });

  it('upgrade right after a same tier extension counts the extended days', () => {
    // STANDARD with 5 days left, extended by 1 month of STANDARD
    const extended = getPrepaidPeriodEnd(
      NOW,
      { subscriptionTier: 'STANDARD', expiresAt: at(5) },
      'STANDARD',
      1
    );
    const remaining = Math.floor((extended.getTime() - NOW.getTime()) / DAY);
    expect(remaining).toBe(5 + 31); // March 15 -> April 15

    expect(
      getPrepaidPeriodEnd(
        NOW,
        { subscriptionTier: 'STANDARD', expiresAt: extended },
        'PRO',
        1
      )
    ).toEqual(plusMonths(at(Math.floor((remaining * 3500) / 6000)), 1));
  });

  it('uses calendar months in UTC at month end (Jan 31 -> Feb 28 -> Mar 28), whatever the server timezone', () => {
    const jan31 = new Date('2027-01-31T10:00:00.000Z');
    // UTC+14 is already Feb 1 locally, UTC-8 is still Jan 31
    for (const tz of ['UTC', 'Pacific/Kiritimati', 'America/Los_Angeles']) {
      vi.stubEnv('TZ', tz);
      const feb28 = getPrepaidPeriodEnd(jan31, null, 'PRO', 1);
      expect(feb28.toISOString()).toBe('2027-02-28T10:00:00.000Z');
      expect(
        getPrepaidPeriodEnd(
          new Date('2027-02-01T00:00:00.000Z'),
          { subscriptionTier: 'PRO', expiresAt: feb28 },
          'PRO',
          1
        ).toISOString()
      ).toBe('2027-03-28T10:00:00.000Z');
    }
    vi.unstubAllEnvs();
  });

  it('converts a late lower tier payment into days of the running tier, never downgrades', () => {
    const expiresAt = new Date('2026-04-10T12:00:00.000Z');
    const ultimate = { subscriptionTier: 'ULTIMATE' as const, expiresAt };
    // 30 days x 6000 / 12000
    expect(getPrepaidLowerTierDays(ultimate, 'PRO', 1)).toBe(15);
    // 31 days (May) x 3500 / 6000 = 18.08
    expect(
      getPrepaidLowerTierDays(
        {
          subscriptionTier: 'PRO',
          expiresAt: new Date('2026-05-10T00:00:00.000Z'),
        },
        'STANDARD',
        1
      )
    ).toBe(18);
    expect(getPrepaidPeriodEnd(NOW, ultimate, 'PRO', 1)).toEqual(
      new Date('2026-04-25T12:00:00.000Z')
    );
  });

  it('a lower tier conversion can round down to 0 days', () => {
    vi.stubEnv('PREPAID_PRICE_NPR_ULTIMATE_1M', '10000000');
    const expiresAt = new Date('2026-04-10T12:00:00.000Z');
    const ultimate = { subscriptionTier: 'ULTIMATE' as const, expiresAt };
    expect(getPrepaidLowerTierDays(ultimate, 'STANDARD', 1)).toBe(0);
    expect(getPrepaidPeriodEnd(NOW, ultimate, 'STANDARD', 1)).toEqual(
      expiresAt
    );
    vi.unstubAllEnvs();
  });
});

describe('PrepaidInitiateDto', () => {
  const check = async (body: Record<string, unknown>) =>
    validate(plainToInstance(PrepaidInitiateDto, body));

  it('accepts the supported tiers and periods', async () => {
    for (const periodMonths of [1, 3, 12, '3']) {
      expect(
        await check({ provider: 'esewa', billing: 'PRO', periodMonths })
      ).toHaveLength(0);
    }
  });

  it('rejects unsupported periods and tiers', async () => {
    for (const periodMonths of [0, -1, 2, 6, 999, 'abc', 1.5]) {
      expect(
        (await check({ provider: 'esewa', billing: 'PRO', periodMonths }))
          .length
      ).toBeGreaterThan(0);
    }
    for (const billing of ['FREE', 'ENTERPRISE']) {
      expect(
        (await check({ provider: 'esewa', billing, periodMonths: 1 })).length
      ).toBeGreaterThan(0);
    }
    expect(
      (await check({ billing: 'PRO', periodMonths: 1 })).length
    ).toBeGreaterThan(0);
  });
});

describe('SubscriptionService prepaid lapse', () => {
  const createSubscriptionService = (deleted: number, recreated: unknown) => {
    const repository = {
      deleteExpiredSubscription: vi.fn().mockResolvedValue({ count: deleted }),
      getSubscriptionByOrgId: vi.fn().mockResolvedValue(recreated),
    };
    const integrationService = {
      getIntegrationsList: vi
        .fn()
        .mockResolvedValue([{ disabled: false }, { disabled: false }]),
      disableIntegrations: vi.fn(),
      enableAllIntegrations: vi.fn(),
      changeActiveCron: vi.fn(),
    };
    const organizationService = {
      disableOrEnableNonSuperAdminUsers: vi.fn(),
    };
    const service = new SubscriptionService(
      repository as any,
      integrationService as any,
      organizationService as any
    );
    return { service, repository, integrationService, organizationService };
  };
  const subscription = {
    id: 'sub',
    organizationId: 'org-1',
    subscriptionTier: 'TEAM' as const,
    totalChannels: 10,
  };

  it('runs the same teardown as a lapsed Stripe subscription', async () => {
    const ctx = createSubscriptionService(1, null);
    expect(await ctx.service.expirePrepaidSubscription(subscription)).toBe(
      true
    );
    expect(ctx.integrationService.disableIntegrations).toHaveBeenCalledWith(
      'org-1',
      2
    );
    expect(
      ctx.organizationService.disableOrEnableNonSuperAdminUsers
    ).toHaveBeenCalledWith('org-1', true);
    expect(ctx.integrationService.changeActiveCron).toHaveBeenCalledWith(
      'org-1'
    );
  });

  it('does nothing when the period was renewed before or right after the delete', async () => {
    for (const [deleted, recreated] of [
      [0, null],
      [1, { id: 'renewed' }],
    ] as const) {
      const ctx = createSubscriptionService(deleted, recreated);
      await ctx.service.expirePrepaidSubscription(subscription);
      expect(ctx.integrationService.disableIntegrations).not.toHaveBeenCalled();
      expect(ctx.integrationService.changeActiveCron).not.toHaveBeenCalled();
    }
  });
});
