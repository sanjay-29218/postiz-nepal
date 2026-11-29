import { Injectable } from '@nestjs/common';
import {
  PrismaRepository,
  PrismaTransaction,
} from '@gitroom/nestjs-libraries/database/prisma/prisma.service';
import { PrepaidPaymentStatus } from '@prisma/client';
import dayjs from 'dayjs';
import {
  getPrepaidPeriodEnd,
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

export type PrepaidGrantResult =
  | { status: 'already_granted' }
  | { status: 'conflict' }
  | {
      status: 'granted';
      previousTier: 'FREE' | 'STANDARD' | 'TEAM' | 'PRO' | 'ULTIMATE';
      previousTotalChannels: number;
      periodStart: Date;
      periodEnd: Date;
    };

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
  // verify calls grant at most once.
  grantPayment(
    payment: {
      id: string;
      organizationId: string;
      provider: string;
      transactionUuid: string;
      tier: 'STANDARD' | 'TEAM' | 'PRO' | 'ULTIMATE';
      periodMonths: number;
    },
    providerTransactionId: string | null,
    rawVerification: string | null
  ): Promise<PrepaidGrantResult> {
    return this._transaction.model.$transaction(async (tx) => {
      const now = new Date();
      const existing = await tx.subscription.findUnique({
        where: { organizationId: payment.organizationId },
        select: {
          subscriptionTier: true,
          totalChannels: true,
          isLifetime: true,
          expiresAt: true,
          deletedAt: true,
        },
      });

      const active =
        !!existing &&
        !existing.deletedAt &&
        (existing.isLifetime ||
          !existing.expiresAt ||
          existing.expiresAt > now);

      // A recurring or lifetime subscription appeared while the checkout was
      // in flight, never overwrite it. Support refunds / applies it manually.
      if (active && (existing!.isLifetime || !existing!.expiresAt)) {
        await tx.prepaidPayment.updateMany({
          where: { id: payment.id, grantedAt: null },
          data: {
            status: 'COMPLETED',
            providerTransactionId,
            rawVerification,
            failureReason: 'CONFLICTING_ACTIVE_SUBSCRIPTION',
          },
        });
        return { status: 'conflict' };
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
            subscriptionTier: existing!.subscriptionTier,
            expiresAt: existing!.expiresAt!,
          }
        : null;
      // Same tier extends from the current end date, a tier change starts now
      const periodStart =
        current && current.subscriptionTier === payment.tier
          ? current.expiresAt
          : now;
      const periodEnd = getPrepaidPeriodEnd(
        now,
        current,
        payment.tier,
        payment.periodMonths
      );

      const subscription = {
        subscriptionTier: payment.tier,
        provider: payment.provider,
        identifier: payment.transactionUuid,
        totalChannels: pricing[payment.tier].channel!,
        period:
          payment.periodMonths === 12
            ? ('YEARLY' as const)
            : ('MONTHLY' as const),
        isLifetime: false,
        cancelAt: null,
        expiresAt: periodEnd,
        lastReminderDaysSent: null,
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
        previousTier: active ? existing!.subscriptionTier : 'FREE',
        previousTotalChannels: active ? existing!.totalChannels : 0,
        periodStart,
        periodEnd,
      };
    });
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
