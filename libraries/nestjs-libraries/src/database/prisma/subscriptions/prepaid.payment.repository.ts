import { Injectable } from '@nestjs/common';
import {
  PrismaRepository,
  PrismaTransaction,
} from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { Prisma, PrepaidPaymentStatus } from '@prisma/client';
import dayjs from 'dayjs';
import { timer } from '@gitroom/helpers/utils/timer';
import {
  getPrepaidLowerTierDays,
  getPrepaidPeriodEnd,
  isLowerPrepaidTier,
  pricing,
} from '@gitroom/nestjs-libraries/database/prisma/subscriptions/pricing';

// What a payment row exposes outside of the verification pipeline
const paymentSelect = {
  id: true,
  provider: true,
  transactionUuid: true,
  tier: true,
  periodMonths: true,
  amountNpr: true,
  currency: true,
  status: true,
  grantedAt: true,
  periodStart: true,
  periodEnd: true,
  failureReason: true,
  createdAt: true,
} as const;

// Fields the verification / grant pipeline needs
const verificationSelect = {
  id: true,
  organizationId: true,
  provider: true,
  transactionUuid: true,
  providerReference: true,
  tier: true,
  periodMonths: true,
  amountNpr: true,
  status: true,
  grantedAt: true,
} as const;

type GrantPayment = {
  id: string;
  organizationId: string;
  provider: string;
  transactionUuid: string;
  tier: 'STANDARD' | 'TEAM' | 'PRO' | 'ULTIMATE';
  periodMonths: number;
};

export type PrepaidGrantResult =
  | { status: 'already_granted' }
  | { status: 'conflict'; existingProvider: string }
  | {
      status: 'granted';
      // the plan the organization is on after the grant, the paid tier unless
      // a higher tier is running (late lower tier payment)
      tier: 'STANDARD' | 'TEAM' | 'PRO' | 'ULTIMATE';
      previousTier: 'FREE' | 'STANDARD' | 'TEAM' | 'PRO' | 'ULTIMATE';
      previousTotalChannels: number;
      periodStart: Date;
      periodEnd: Date;
      // days of the running higher tier a late lower tier payment converted to
      lowerTierConvertedDays: number | null;
      // the replaced row looked like another provider's recurring subscription
      replacedRecurringProvider: string | null;
    };

// Two grants for the same organization read the subscription before either
// writes it; Serializable makes the second one fail (P2034) instead of
// overwriting the first extension, and it is retried from a fresh read
const GRANT_ATTEMPTS = 3;

@Injectable()
export class PrepaidPaymentRepository {
  constructor(
    private _prepaidPayment: PrismaRepository<'prepaidPayment'>,
    private _subscription: PrismaRepository<'subscription'>,
    private _transaction: PrismaTransaction
  ) {}

  createPayment(data: {
    organizationId: string;
    userId: string;
    provider: string;
    transactionUuid: string;
    tier: 'STANDARD' | 'TEAM' | 'PRO' | 'ULTIMATE';
    periodMonths: number;
    amountNpr: number;
  }) {
    return this._prepaidPayment.model.prepaidPayment.create({
      data,
      select: verificationSelect,
    });
  }

  setProviderReference(id: string, providerReference: string) {
    return this._prepaidPayment.model.prepaidPayment.update({
      where: { id },
      data: { providerReference },
      select: { id: true },
    });
  }

  getPaymentByTransactionUuid(transactionUuid: string) {
    return this._prepaidPayment.model.prepaidPayment.findUnique({
      where: { transactionUuid },
      select: verificationSelect,
    });
  }

  getPaymentByProviderReference(providerReference: string) {
    return this._prepaidPayment.model.prepaidPayment.findUnique({
      where: { providerReference },
      select: verificationSelect,
    });
  }

  getOrganizationPayment(organizationId: string, transactionUuid: string) {
    return this._prepaidPayment.model.prepaidPayment.findFirst({
      where: { organizationId, transactionUuid },
      select: verificationSelect,
    });
  }

  listPayments(organizationId: string) {
    return this._prepaidPayment.model.prepaidPayment.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: paymentSelect,
    });
  }

  // A granted payment is final, only pending attempts can change status
  updatePendingStatus(
    id: string,
    status: PrepaidPaymentStatus,
    failureReason: string | null,
    rawVerification: string | null
  ) {
    return this._prepaidPayment.model.prepaidPayment.updateMany({
      where: { id, grantedAt: null },
      data: { status, failureReason, rawVerification },
    });
  }

  // Claims the payment and extends the organization prepaid period in one
  // transaction. The `grantedAt: null` claim makes concurrent callbacks /
  // verify calls grant at most once. Throws when every attempt failed, the
  // transaction rolled back and the payment can be verified again.
  async grantPayment(
    payment: GrantPayment,
    providerTransactionId: string | null,
    rawVerification: string | null
  ): Promise<PrepaidGrantResult> {
    let lastError: unknown;
    for (let attempt = 0; attempt < GRANT_ATTEMPTS; attempt++) {
      try {
        return await this._transaction.model.$transaction(
          (tx) =>
            this.grantInTransaction(
              tx,
              payment,
              providerTransactionId,
              rawVerification
            ),
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
        );
      } catch (err) {
        if (
          !(err instanceof Prisma.PrismaClientKnownRequestError) ||
          err.code !== 'P2034'
        ) {
          throw err;
        }

        lastError = err;
        if (attempt < GRANT_ATTEMPTS - 1) {
          await timer(100 * (attempt + 1));
        }
      }
    }

    throw lastError;
  }

  private async grantInTransaction(
    tx: Prisma.TransactionClient,
    payment: GrantPayment,
    providerTransactionId: string | null,
    rawVerification: string | null
  ): Promise<PrepaidGrantResult> {
    const now = new Date();
    const existing = await tx.subscription.findUnique({
      where: { organizationId: payment.organizationId },
      select: {
        subscriptionTier: true,
        totalChannels: true,
        provider: true,
        period: true,
        isLifetime: true,
        expiresAt: true,
        deletedAt: true,
      },
    });

    const previous = existing && !existing.deletedAt ? existing : null;
    // only decides where the new period starts, a lapsed row that wasn't swept
    // yet still holds the plan the organization has right now
    const active =
      !!previous &&
      (previous.isLifetime || !previous.expiresAt || previous.expiresAt > now);

    // A recurring or lifetime subscription appeared while the checkout was
    // in flight, never overwrite it. Support refunds / applies it manually.
    if (active && (previous!.isLifetime || !previous!.expiresAt)) {
      await tx.prepaidPayment.updateMany({
        where: { id: payment.id, grantedAt: null },
        data: {
          status: 'COMPLETED',
          providerTransactionId,
          rawVerification,
          failureReason: 'CONFLICTING_ACTIVE_SUBSCRIPTION',
        },
      });
      return { status: 'conflict', existingProvider: previous!.provider };
    }

    const claimed = await tx.prepaidPayment.updateMany({
      where: { id: payment.id, grantedAt: null },
      data: {
        status: 'COMPLETED',
        grantedAt: now,
        providerTransactionId,
        rawVerification,
        failureReason: null,
      },
    });

    if (!claimed.count) {
      return { status: 'already_granted' };
    }

    const current = active
      ? {
          subscriptionTier: previous!.subscriptionTier,
          expiresAt: previous!.expiresAt!,
        }
      : null;
    const keepsCurrentTier =
      !!current && isLowerPrepaidTier(payment.tier, current.subscriptionTier);
    const tier = keepsCurrentTier ? current!.subscriptionTier : payment.tier;

    // Same tier and a late lower tier payment extend from the current end
    // date, an upgrade starts now
    const periodStart =
      current && (keepsCurrentTier || current.subscriptionTier === payment.tier)
        ? current.expiresAt
        : now;
    const periodEnd = getPrepaidPeriodEnd(
      now,
      current,
      payment.tier,
      payment.periodMonths
    );

    const subscription = {
      subscriptionTier: tier,
      provider: payment.provider,
      identifier: payment.transactionUuid,
      totalChannels: pricing[tier].channel!,
      // a converted lower tier payment doesn't change the billing period
      period: keepsCurrentTier
        ? previous!.period
        : payment.periodMonths === 12
        ? ('YEARLY' as const)
        : ('MONTHLY' as const),
      isLifetime: false,
      cancelAt: null,
      expiresAt: periodEnd,
      // reminders start over only when the end date moved
      ...(current?.expiresAt.getTime() === periodEnd.getTime()
        ? {}
        : { lastReminderDaysSent: null }),
      deletedAt: null,
    };

    await tx.subscription.upsert({
      where: { organizationId: payment.organizationId },
      update: subscription,
      create: {
        organizationId: payment.organizationId,
        ...subscription,
      },
      select: { id: true },
    });

    await tx.organization.update({
      where: { id: payment.organizationId },
      data: { isTrailing: false, allowTrial: false },
      select: { id: true },
    });

    await tx.prepaidPayment.update({
      where: { id: payment.id },
      data: { periodStart, periodEnd },
      select: { id: true },
    });

    return {
      status: 'granted',
      tier,
      previousTier: previous ? previous.subscriptionTier : 'FREE',
      previousTotalChannels: previous ? previous.totalChannels : 0,
      periodStart,
      periodEnd,
      lowerTierConvertedDays: keepsCurrentTier
        ? getPrepaidLowerTierDays(current!, payment.tier, payment.periodMonths)
        : null,
      // recurring subscriptions have no expiresAt
      replacedRecurringProvider:
        existing &&
        !existing.isLifetime &&
        !existing.expiresAt &&
        existing.provider !== payment.provider
          ? existing.provider
          : null,
    };
  }

  getExpiredPrepaidSubscriptions() {
    return this._subscription.model.subscription.findMany({
      where: {
        deletedAt: null,
        isLifetime: false,
        expiresAt: {
          lte: new Date(),
        },
      },
      take: 100,
      select: {
        id: true,
        organizationId: true,
        provider: true,
        subscriptionTier: true,
        totalChannels: true,
        expiresAt: true,
      },
    });
  }

  getPrepaidSubscriptionsExpiringWithin(days: number) {
    return this._subscription.model.subscription.findMany({
      where: {
        deletedAt: null,
        isLifetime: false,
        expiresAt: {
          gt: new Date(),
          lte: dayjs().add(days, 'day').toDate(),
        },
      },
      select: {
        id: true,
        organizationId: true,
        subscriptionTier: true,
        expiresAt: true,
        lastReminderDaysSent: true,
      },
    });
  }

  // Compare-and-set, so a retried activity never sends the same reminder twice
  claimReminderMilestone(
    id: string,
    lastReminderDaysSent: number | null,
    expiresAt: Date,
    milestone: number
  ) {
    return this._subscription.model.subscription.updateMany({
      where: { id, lastReminderDaysSent, expiresAt },
      data: { lastReminderDaysSent: milestone },
    });
  }
}
